import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import { download, extractImages, imageType, isPrivateAddress, makeSheets, outputDir, parseName, parseUrl } from './fetch-images.ts';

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
    assert.deepEqual(await makeSheets([png(100, 100), png(500, 5000)], out), { sheets: 3, dropped: 0 });
    assert.deepEqual(readdirSync(out).sort(), ['01.jpg', '02.jpg', '03.jpg']);
  } finally { rmSync(out, { recursive: true, force: true }); }
});

test('명령: 실패하면 이유를 알리고 0이 아닌 값으로 끝난다', () => {
  const r = spawnSync('node', [join(import.meta.dirname, 'fetch-images.ts'), 'probe-local', 'http://127.0.0.1:9/'], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /이미지 받기 실패: 내부 주소/);
});
