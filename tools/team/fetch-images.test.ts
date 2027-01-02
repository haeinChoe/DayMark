import assert from 'node:assert/strict';
import { execFile, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import { blockedReason, capturePage, download, extractImages, imageType, isPrivateAddress, makeSheets, outputDir, parseName, parseUrl, retryNetwork, startProxy } from './fetch-images.ts';

const PUBLIC = async () => ['93.184.216.34'];

test('이미지 주소: 늦게 불러오는 속성과 상대 주소를 페이지 순서대로 모으고 중복과 아이콘을 뺀다', () => {
  const html = `<img src="/skin/btn_buy.png"><img ec-data-src="/web/upload/NNEditor/a.jpg" src="data:image/gif;base64,AA">
    <img src="//cdn.example.com/b.webp?w=1&amp;h=2"><img src='/web/upload/NNEditor/a.jpg'>
    <div style="background:url(/c.png)"></div><img src="https://img.example.com/view/123">`;
  assert.deepEqual(extractImages(html, 'https://shop.example.com/product/1/'), [
    'https://shop.example.com/web/upload/NNEditor/a.jpg',
    'https://cdn.example.com/b.webp?w=1&h=2',
    'https://shop.example.com/c.png',
    'https://img.example.com/view/123',
  ]);
});

test('이미지 주소: Play 스토어 화면은 큰 크기로 바꾼다', () => {
  assert.deepEqual(extractImages('<img src="https://play-lh.googleusercontent.com/abc=w526-h296-rw">', 'https://play.google.com/'), ['https://play-lh.googleusercontent.com/abc=w1200']);
});

test('이미지 주소: 스크립트 속 주소는 본문 이미지 뒤로 미룬다', () => {
  const html = '<script>var all = {"1":"/shared.jpg"}</script><img src="/detail.jpg">';
  assert.deepEqual(extractImages(html, 'https://a.example.com/'), ['https://a.example.com/detail.jpg', 'https://a.example.com/shared.jpg']);
});

test('이미지 주소: 스크립트 속 이스케이프를 푼다', () => {
  const html = String.raw`<script>x = "{\"a\":\"https:\/\/cdn.example.com\/a.jpg?w=1\u0026h=2\"}"</script>`;
  assert.deepEqual(extractImages(html, 'https://a.example.com/'), ['https://cdn.example.com/a.jpg?w=1&h=2']);
});

test('이름과 주소: 폴더 탈출과 http(s) 아닌 주소를 거부한다', () => {
  assert.equal(parseName('onul-3'), 'onul-3');
  for (const bad of ['../x', 'a/b', '', '.', 'A', undefined]) assert.throws(() => parseName(bad));
  for (const bad of ['file:///etc/passwd', 'ftp://a.b/', 'abc', undefined]) assert.throws(() => parseUrl(bad));
});

test('내부 주소를 판정한다', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.0.1', '169.254.169.254', '0.0.0.0', '::1', '::', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '이상한 값']) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ['93.184.216.34', '172.32.0.1', '2606:2800:220:1::1']) assert.equal(isPrivateAddress(ip), false, ip);
});

test('받기: 내부 주소와, 내부 주소로 이동시키는 응답에는 요청하지 않는다', async () => {
  const asked: string[] = [];
  const fetcher = (async (u: URL) => { asked.push(u.href); return new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest' } }); }) as unknown as typeof fetch;
  await assert.rejects(download('http://127.0.0.1/', { fetcher }), /내부 주소/);
  await assert.rejects(download('http://[::1]/', { fetcher }), /내부 주소/);
  await assert.rejects(download('https://in.example.com/', { fetcher, resolver: async () => ['10.0.0.1'] }), /내부 주소/);
  assert.deepEqual(asked, []);
  await assert.rejects(download('https://a.example.com/', { fetcher, resolver: PUBLIC }), /내부 주소/);
  assert.deepEqual(asked, ['https://a.example.com/']);
});

test('받기: 접속을 막은 페이지는 다시 시도하지 않고 오류로 끝낸다', async () => {
  let n = 0;
  const fetcher = (async () => { n++; return new Response('no', { status: 403 }); }) as unknown as typeof fetch;
  await assert.rejects(download('https://a.example.com/', { fetcher, resolver: PUBLIC }), /403/);
  assert.equal(n, 1);
});

test('파일 종류는 내용으로 판정한다', () => {
  assert.equal(imageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'jpeg');
  assert.equal(imageType(Buffer.from('\x89PNG\r\n\x1a\n', 'latin1')), 'png');
  assert.equal(imageType(Buffer.from('RIFF0000WEBP')), 'webp');
  assert.equal(imageType(Buffer.from('<svg onload=x>')), null);
});

test('저장 폴더: 이미 있는 이름과 다른 곳을 가리키는 폴더를 거부한다', () => {
  const root = mkdtempSync(join(tmpdir(), 'dm-out-'));
  try {
    const dir = outputDir(root, 'a');
    assert.equal(dir, join(root, 'design/research/screens/a'));
    mkdirSync(dir);
    assert.throws(() => outputDir(root, 'a'), /이미 있는/);
    rmSync(join(root, 'design/research/screens'), { recursive: true });
    symlinkSync(tmpdir(), join(root, 'design/research/screens'));
    assert.throws(() => outputDir(root, 'b'), /다른 곳/);
  } finally { rmSync(root, { recursive: true, force: true }); }
});

test('저장 폴더는 git에서 제외되어 있다', () => {
  const r = spawnSync('git', ['check-ignore', '-q', 'design/research/screens/a/01.jpg'], { cwd: resolve(import.meta.dirname, '../..') });
  assert.equal(r.status, 0);
});

function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8;
  return Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', head), chunk('IDAT', deflateSync(Buffer.alloc((width + 1) * height))), chunk('IEND', Buffer.alloc(0))]);
}

const hasCli = spawnSync('playwright-cli', ['--version']).status === 0;
test('나누기: 긴 이미지를 조각 3개씩 나누고 좁은 이미지는 뺀다', { skip: !hasCli && 'playwright-cli 없음' }, async () => {
  const out = mkdtempSync(join(tmpdir(), 'dm-sheet-test-'));
  try {
    // 폭 760으로 맞추면 높이 7600, 1150씩 7조각, 3장
    assert.deepEqual(await makeSheets([png(100, 100), png(500, 5000)], out), { sheets: 3, dropped: 0, narrow: 1, broken: 0 });
    assert.deepEqual(readdirSync(out).sort(), ['01.jpg', '02.jpg', '03.jpg', 'overview-01.jpg']);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('명령: 실패하면 이유를 알리고 0이 아닌 값으로 끝난다', () => {
  const r = spawnSync('node', [join(import.meta.dirname, 'fetch-images.ts'), 'probe-local', 'http://127.0.0.1:9/'], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /이미지 받기 실패: 내부 주소/);
});

test('막힌 페이지: 오류 응답, 사람 확인, 로그인 화면을 이유와 함께 알리고 보통 페이지는 통과시킨다', () => {
  const ok = { status: 200, url: 'https://a.example.com/p/1', title: '다이어리', password: false };
  assert.equal(blockedReason(ok), null);
  assert.equal(blockedReason({ ...ok, password: true }), null, '상품 페이지에 숨은 로그인 칸');
  assert.match(blockedReason({ ...ok, status: 403 }) ?? '', /403/);
  assert.match(blockedReason({ ...ok, title: 'Just a moment...' }) ?? '', /사람 확인/);
  assert.match(blockedReason({ ...ok, url: 'https://a.example.com/accounts/login/', password: true }) ?? '', /로그인/);
});

test('프록시: 내부 주소로 가는 요청과 연결을 거절한다', async () => {
  let hits = 0;
  const inner = createServer((_, res) => { hits++; res.end('secret'); });
  await new Promise<void>((done) => inner.listen(0, '127.0.0.1', done));
  const { port } = inner.address() as { port: number };
  const proxy = await startProxy();
  try {
    for (const args of [[`http://127.0.0.1:${port}/`], [`http://localhost:${port}/`], ['-k', `https://127.0.0.1:${port}/`]]) {
      const r = curlVia(proxy.port, args);
      assert.doesNotMatch(await r, /secret/);
    }
    assert.equal(hits, 0);
  } finally { proxy.close(); inner.close(); inner.closeAllConnections(); }
});

function curlVia(port: number, args: string[]): Promise<string> {
  return new Promise((done) => execFile('curl', ['-s', '-m', '5', '--noproxy', '', '-x', `http://127.0.0.1:${port}`, ...args], (_, out) => done(out)));
}

test('화면: 내부 주소만 있는 페이지는 브라우저로도 열리지 않는다', { skip: !hasCli && 'playwright-cli 없음' }, async () => {
  let hits = 0;
  const inner = createServer((_, res) => { hits++; res.end('<title>secret</title>'); });
  await new Promise<void>((done) => inner.listen(0, '127.0.0.1', done));
  const { port } = inner.address() as { port: number };
  const out = mkdtempSync(join(tmpdir(), 'dm-capture-test-'));
  try {
    const seen = await capturePage(`http://localhost:${port}/`, out);
    assert.equal(seen.status, 403);
    assert.equal(hits, 0);
    assert.deepEqual(readdirSync(out), []);
  } finally { inner.close(); inner.closeAllConnections(); rmSync(out, { recursive: true, force: true }); }
});

test('다시 시도: 끊긴 연결은 한 번 더, 사이트의 거절은 한 번으로 끝낸다', async () => {
  const count = async (message: string) => {
    let n = 0;
    await assert.rejects(retryNetwork(async () => { n++; throw new Error(message); }, 1));
    return n;
  };
  assert.equal(await count('fetch failed'), 2);
  assert.equal(await count('브라우저 오류: page.goto: Timeout 30000ms exceeded'), 2);
  assert.equal(await count('403 응답: a.example.com'), 1);
  assert.equal(await count('내부 주소로는 요청하지 않는다: localhost'), 1);
});

test('화면: 안내 창은 닫고 로그인 창은 그대로 두며, 내려야 나오는 이미지와 가장 큰 주소를 찾는다', { skip: !hasCli && 'playwright-cli 없음' }, async () => {
  const clicks: string[] = [];
  const modal = (id: string, text: string) => `<div role="dialog" style="position:fixed;inset:100px;background:#fff">${text}<button aria-label="닫기" onclick="fetch('/click-${id}');this.parentNode.remove()">×</button></div>`;
  const site = createServer((req, res) => {
    if (req.url?.startsWith('/click-')) clicks.push(req.url);
    if (req.url !== '/') return void res.writeHead(200, { 'content-type': 'image/png' }).end(png(500, 300));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<title>시험</title>${modal('notice', '배송 안내')}${modal('login', '로그인하세요')}
      <img srcset="/small.png 300w, /large.png 900w" src="/small.png"><div style="height:4000px"></div><div id="end"></div>
      <script>new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); const i = new Image(); i.src = '/lazy.png'; document.body.append(i); } }).observe(document.getElementById('end'));</script>`);
  });
  await new Promise<void>((done) => site.listen(0, '127.0.0.1', done));
  const { port } = site.address() as { port: number };
  // 시험 서버는 내부 주소라, 이 시험에서만 주소 판정을 바꿔 끼운다
  const out = mkdtempSync(join(tmpdir(), 'dm-capture-test-'));
  try {
    const seen = await capturePage(`http://site.example.com:${port}/`, out, async () => ['127.0.0.1'], () => false);
    assert.equal(seen.status, 200);
    assert.equal(seen.reachedEnd, true);
    assert.deepEqual(seen.images.map((u) => new URL(u).pathname).sort(), ['/large.png', '/lazy.png']);
    assert.equal(readdirSync(out).length, seen.views);
    assert.deepEqual(clicks, ['/click-notice']);
    assert.equal(seen.covered, seen.views, '남은 로그인 창을 알린다');
  } finally { site.close(); site.closeAllConnections(); rmSync(out, { recursive: true, force: true }); }
});
