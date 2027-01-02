// 페이지를 실제 브라우저로 끝까지 내려 보며 화면과 큰 이미지를 받아, 리서처가 Read로 읽을 수 있는 크기로 나눈다.
// 사용: node tools/team/fetch-images.ts <이름> <페이지 주소>
// 결과: design/research/screens/<이름>/ (git에서 제외)
//   page-NN.jpg  페이지를 위에서부터 내려 본 화면
//   NN.jpg       큰 이미지. 한 장에 조각 3개가 왼쪽부터 순서대로 놓인다
//   overview-NN.jpg  큰 이미지 전체를 작게 모은 것. 여기서 볼 장을 고른다
//   report.txt   받은 것과 빠진 것, 그 이유
// 로그인이나 접속 차단은 우회하지 않는다. PC에 설치된 playwright-cli 와 Chromium 을 쓴다.
import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { BlockList, connect, isIP } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, '../..');
const MAX_IMAGES = 160;
const MAX_SHEETS = 60;
const MAX_VIEWS = 60;
const VIEW = { width: 1440, height: 1600 };
const MAX_BYTES = 30 * 1024 * 1024;
const MIN_WIDTH = 400; // 이보다 좁으면 아이콘이나 추천 상품 썸네일로 본다
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; image-fetch)' };

const blocked = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]] as const) blocked.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]] as const) blocked.addSubnet(net, bits, 'ipv6');

export function isPrivateAddress(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 0) return true;
  return blocked.check(ip, kind === 6 ? 'ipv6' : 'ipv4');
}

export function parseName(name: string | undefined): string {
  if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) throw new Error(`이름은 영어 소문자, 숫자, 하이픈만 쓴다: ${name ?? '(없음)'}`);
  return name;
}

export function parseUrl(text: string | undefined): URL {
  if (!text || !URL.canParse(text)) throw new Error(`주소가 아니다: ${text ?? '(없음)'}`);
  const url = new URL(text);
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error(`http(s) 주소만 받는다: ${text}`);
  return url;
}

/** 페이지에 나온 순서대로 이미지 주소를 모은다. 아이콘과 버튼은 뺀다. 스크립트 속 주소는 사이트 공통 목록일 때가 많아 본문 뒤로 미룬다. */
export function extractImages(html: string, base: string): string[] {
  const found: string[] = [];
  const attr = /<img\b[^>]*>/gi;
  const quoted = /["'(]([^"'()\s<>]+\.(?:jpe?g|png|webp|avif)(?:\?[^"'()\s<>]*)?)["')]/gi;
  const hits: [number, string][] = [];
  for (const m of html.matchAll(attr)) {
    for (const a of m[0].matchAll(/\s(?:ec-data-src|data-src|data-original|data-lazy-src|src)\s*=\s*["']([^"']+)["']/gi)) hits.push([m.index, a[1]]);
  }
  for (const m of html.matchAll(quoted)) hits.push([m.index, m[1]]);
  const scripts = [...html.matchAll(/<script\b[\s\S]*?<\/script>/gi)].map((m) => [m.index, m.index + m[0].length]);
  const inScript = (i: number) => (scripts.some(([from, to]) => i >= from && i < to) ? 1 : 0);
  hits.sort((a, b) => inScript(a[0]) - inScript(b[0]) || a[0] - b[0]);
  for (const [, raw] of hits) {
    const text = raw.replaceAll('&amp;', '&').replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replaceAll('\\/', '/').replace(/\\+$/, '');
    if (!URL.canParse(text, base)) continue;
    const url = new URL(text, base);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') continue;
    if (/(?:^|[\/_.-])(?:icon|ico|btn|logo|sprite|badge|emblem)(?:[\/_.-]|$)/i.test(url.pathname)) continue;
    // Play 스토어는 주소 끝의 크기 지정 때문에 작은 그림을 준다
    if (url.hostname === 'play-lh.googleusercontent.com') url.pathname = url.pathname.replace(/=[^\/=]*$/, '') + '=w1200';
    if (!found.includes(url.href)) found.push(url.href);
  }
  return found;
}

/** 파일 내용으로 종류를 판정한다. 서버가 말하는 종류는 믿지 않는다. */
export function imageType(b: Uint8Array): 'jpeg' | 'png' | 'webp' | 'gif' | 'avif' | null {
  const s = Buffer.from(b.subarray(0, 12)).toString('latin1');
  if (s.startsWith('\xff\xd8\xff')) return 'jpeg';
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('GIF8')) return 'gif';
  if (/^ftypavi[fs]$/.test(s.slice(4, 12))) return 'avif';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp';
  return null;
}

type Resolver = (host: string) => Promise<string[]>;
const resolveHost: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/** 공개 주소 하나를 고른다. 하나라도 내부 주소면 거부한다. */
async function publicAddress(hostname: string, resolver: Resolver, isPrivate = isPrivateAddress): Promise<string> {
  const host = hostname.replace(/^\[|\]$/g, '');
  const ips = isIP(host) ? [host] : await resolver(host);
  if (ips.length === 0 || ips.some(isPrivate)) throw new Error(`내부 주소로는 요청하지 않는다: ${hostname}`);
  return ips.find((ip) => isIP(ip) === 4) ?? ips[0];
}

/** 브라우저의 모든 요청이 지나는 프록시. 확인한 주소로만 연결하므로 페이지가 내부 주소를 불러도 막힌다. */
export async function startProxy(resolver: Resolver = resolveHost, isPrivate = isPrivateAddress): Promise<{ port: number; close: () => void }> {
  const server = createServer(async (req, res) => {
    try {
      const url = parseUrl(req.url);
      const host = await publicAddress(url.hostname, resolver, isPrivate);
      const up = httpRequest({ host, port: url.port || 80, method: req.method, path: url.pathname + url.search, headers: { ...req.headers, host: url.host } }, (r) => {
        res.writeHead(r.statusCode ?? 502, r.headers);
        r.on('error', () => res.destroy()).pipe(res);
      });
      up.on('error', () => (res.headersSent ? res.destroy() : res.writeHead(502).end()));
      res.on('close', () => up.destroy());
      req.pipe(up);
    } catch { res.writeHead(403).end(); }
  });
  server.on('connect', async (req, socket, head) => {
    socket.on('error', () => {});
    try {
      const url = new URL(`https://${req.url}`);
      const up = connect(Number(url.port || 443), await publicAddress(url.hostname, resolver, isPrivate), () => {
        socket.write('HTTP/1.1 200 OK\r\n\r\n');
        up.write(head);
        up.pipe(socket).pipe(up);
      });
      up.on('error', () => socket.destroy());
      socket.on('close', () => up.destroy());
    } catch { socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  return { port: (server.address() as { port: number }).port, close: () => { server.close(); server.closeAllConnections(); } };
}

/** 이동(redirect)할 때마다 주소를 다시 확인하며 받는다. 막힌 페이지는 우회하지 않고 오류로 끝낸다. */
export async function download(target: string, opts: { resolver?: Resolver; fetcher?: typeof fetch; referer?: string } = {}): Promise<Uint8Array> {
  const { resolver = resolveHost, fetcher = fetch, referer } = opts;
  let url = parseUrl(target);
  const signal = AbortSignal.timeout(25_000);
  for (let hop = 0; hop < 6; hop++) {
    await publicAddress(url.hostname, resolver);
    const res = await fetcher(url, { redirect: 'manual', signal, headers: referer ? { ...HEADERS, referer } : HEADERS });
    const next = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && next) {
      await res.body?.cancel();
      url = parseUrl(new URL(next, url).href);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} 응답: ${url.hostname}`);
    const parts: Uint8Array[] = [];
    let size = 0;
    for await (const part of res.body ?? []) {
      size += part.length;
      if (size > MAX_BYTES) throw new Error(`너무 큰 파일: ${url.hostname}`);
      parts.push(part);
    }
    return Buffer.concat(parts);
  }
  throw new Error(`이동이 너무 많다: ${target}`);
}

export type Seen = { status: number; url: string; title: string; password: boolean; views: number; covered: number; reachedEnd: boolean; images: string[]; inline: number };

/** 막혔거나 로그인을 요구하는 페이지면 이유를 돌려준다. 우회하지 않고 알리기 위해서다. */
export function blockedReason(s: Pick<Seen, 'status' | 'url' | 'title' | 'password'>): string | null {
  if (s.status >= 400) return `${s.status} 응답`;
  if (/just a moment|captcha|are you a robot|access denied|attention required|보안문자|자동입력 방지/i.test(s.title)) return `사람 확인 화면: ${s.title}`;
  if (s.password && /(?:^|[\/._-])(?:log-?in|sign-?in|nidlogin)(?:[\/._-]|$)/i.test(new URL(s.url).pathname)) return '로그인이 필요한 페이지';
  return null;
}

/** 연결이 끊긴 것만 한 번 더 시도한다. 사이트의 거절과 내부 주소 거부는 다시 두드리지 않는다. */
export async function retryNetwork<T>(job: () => Promise<T>, waitMs = 3000): Promise<T> {
  try { return await job(); } catch (e) {
    if (!isNetworkError(e)) throw e;
    await new Promise((done) => setTimeout(done, waitMs));
    return job();
  }
}

export function isNetworkError(e: unknown): boolean {
  const { name = '', message = '' } = e as Error;
  return name === 'TimeoutError' || /fetch failed|terminated|EAI_AGAIN|ECONNRESET|ETIMEDOUT|net::ERR_(?!HTTP_RESPONSE)|Timeout \d+ms/.test(message);
}

/** 브라우저 안에서 실행된다. 한 화면씩 내려가며 이미지를 기다렸다가 찍고, 끝에서 이미지 주소를 모은다. */
function captureCode(target: string, out: string): string {
  return `async page => {
  await page.setViewportSize(${JSON.stringify(VIEW)});
  let status = 0;
  page.on('response', (r) => { if (r.request().isNavigationRequest() && r.frame() === page.mainFrame()) status = r.status(); });
  // 본문이 빈 오류 응답이면 goto가 예외를 던진다. 상태를 알면 그대로 알린다
  await page.goto(${JSON.stringify(target)}, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch((e) => { if (status < 400) throw e; });
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  let views = 0, covered = 0, reachedEnd = false;
  // 화면을 가리는 안내 창은 그 창의 닫기 버튼으로 닫는다. 로그인, 가입, 쿠키 동의, 나이 확인 창은 건드리지 않는다
  const closePopup = () => page.evaluate(() => {
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const isClose = (el) => /^(?:close|닫기|창 ?닫기|[×✕✖xX])$/i.test((el.getAttribute('aria-label') || el.textContent || el.getAttribute('alt') || el.title || '').trim()) || /(?:^|[-_ ])close(?:$|[-_ ])/i.test(el.id + ' ' + el.getAttribute('class'));
    // 창은 화면 한가운데를 덮은 고정 요소로 찾는다. 바깥 요소의 크기가 0인 창도 있어 크기로 찾지 않는다
    const boxes = new Set();
    for (const y of [0.3, 0.4, 0.5, 0.6]) {
      for (const top of document.elementsFromPoint(innerWidth / 2, innerHeight * y)) for (let el = top; el && el !== document.body; el = el.parentElement) if (getComputedStyle(el).position === 'fixed') boxes.add(el);
    }
    for (const box of boxes) {
      if (box.querySelector('input[type=password]') || /log ?in|sign ?(?:in|up)|로그인|회원가입|cookie|쿠키|consent|만 ?19세|성인/i.test(box.innerText)) continue;
      const button = [...box.querySelectorAll('button, a, [role=button], span, div, img')].find((el) => shown(el) && el.getBoundingClientRect().width < 120 && isClose(el) && !(el.href && !/^(?:javascript:|#)/.test(el.getAttribute('href'))));
      if (button) { button.click(); return 'closed'; }
    }
    return [...boxes].some((b) => shown(b) && b.innerText.trim()) ? 'covered' : '';
  }).catch(() => '');
  while (status < 400 && views < ${MAX_VIEWS}) {
    // 화면 안 이미지가 다 뜰 때까지 최대 3초 기다린다
    await page.waitForTimeout(350);
    await page.waitForFunction(() => [...document.images].every((im) => { const r = im.getBoundingClientRect(); return r.bottom < 0 || r.top > innerHeight || im.complete; }), null, { timeout: 3000 }).catch(() => {});
    let popup = await closePopup();
    for (let i = 0; i < 3 && popup === 'closed'; i++) { await page.waitForTimeout(500); popup = await closePopup(); }
    if (popup) covered++;
    await page.screenshot({ path: ${JSON.stringify(out)} + '/page-' + String(views + 1).padStart(2, '0') + '.jpg', type: 'jpeg', quality: 80 });
    views++;
    const moved = await page.evaluate(() => {
      // 따라다니는 머리말과 버튼이 매 화면을 가리지 않게 숨긴다. 화면 절반을 넘는 창(로그인 요구 등)은 그대로 둔다
      for (const el of document.querySelectorAll('body *')) {
        const p = getComputedStyle(el).position;
        if (p !== 'fixed' && p !== 'sticky') continue;
        const r = el.getBoundingClientRect();
        if (r.width * r.height < innerWidth * innerHeight / 2 && !(p === 'sticky' && r.height > 300)) el.style.setProperty('visibility', 'hidden', 'important');
      }
      const before = scrollY;
      scrollTo({ top: before + innerHeight - 60, behavior: 'instant' });
      return scrollY > before + 1;
    });
    if (!moved) {
      // 끝에서 더 불러오는 페이지인지 한 번 더 본다
      await page.waitForTimeout(1200);
      if (!(await page.evaluate(() => { const b = scrollY; scrollTo({ top: b + innerHeight - 60, behavior: 'instant' }); return scrollY > b + 1; }))) { reachedEnd = true; break; }
    }
  }
  const images = []; let inline = 0;
  for (const frame of page.frames()) {
    const list = await frame.evaluate(() => {
      const out = [];
      for (const im of document.images) {
        const best = im.srcset.split(/,\\s+/).map((c) => c.trim().split(/\\s+/)).filter((c) => c[0]).sort((a, b) => parseFloat(b[1] || '1') - parseFloat(a[1] || '1'))[0];
        const src = best ? best[0] : im.currentSrc || im.src;
        if (src && (im.naturalWidth === 0 || im.naturalWidth >= 200)) out.push(new URL(src, document.baseURI).href);
      }
      for (const el of document.querySelectorAll('body *')) {
        if (el.clientWidth < 200) continue;
        for (const m of getComputedStyle(el).backgroundImage.matchAll(/url\\("([^"]+)"\\)/g)) out.push(new URL(m[1], document.baseURI).href);
      }
      return out;
    }).catch(() => []);
    for (const u of list) { if (/^https?:/.test(u)) images.push(u); else inline++; }
  }
  const info = await page.evaluate(() => ({ url: location.href, title: document.title, password: !!document.querySelector('input[type=password]') }));
  const data = { status, views, covered, reachedEnd, inline, images: [...new Set(images)], ...info };
  return 'DATA=' + await page.evaluate((t) => btoa(encodeURIComponent(t)), JSON.stringify(data));
}`;
}

/** 페이지를 브라우저로 열어 화면을 out 폴더에 찍고, 본 이미지 주소를 돌려준다. */
export async function capturePage(target: string, out: string, resolver: Resolver = resolveHost, isPrivate = isPrivateAddress): Promise<Seen> {
  const work = mkdtempSync(join(tmpdir(), 'dm-capture-'));
  const proxy = await startProxy(resolver, isPrivate);
  // '<-loopback>'이 없으면 Chromium이 localhost 요청을 프록시로 보내지 않는다
  const env = { ...process.env, PLAYWRIGHT_MCP_PROXY_SERVER: `http://127.0.0.1:${proxy.port}`, PLAYWRIGHT_MCP_PROXY_BYPASS: '<-loopback>' };
  const cli = (args: string[], timeout: number) => run('playwright-cli', [`-s=dm-capture-${process.pid}`, ...args], { cwd: work, env, timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 24 });
  try {
    await cli(['open', '--browser', 'chromium', 'about:blank'], 30_000);
    const file = join(work, 'capture.js');
    writeFileSync(file, captureCode(target, out));
    const { stdout } = await cli(['run-code', '--filename', file], 300_000);
    const data = stdout.match(/DATA=([A-Za-z0-9+\/=]{8,})/)?.[1];
    if (!data) throw new Error(`화면을 보지 못함: ${stdout.replace(/\s+/g, ' ').slice(0, 200)}`);
    return JSON.parse(decodeURIComponent(Buffer.from(data, 'base64').toString()));
  } catch (e) {
    const err = e as NodeJS.ErrnoException & { stdout?: string; killed?: boolean };
    if (err.code === 'ENOENT') throw new Error('playwright-cli 가 없다. 화면을 보려면 설치해야 한다');
    if (err.killed) throw new Error('시간 안에 화면을 다 보지 못함');
    if (err.stdout) throw new Error(`브라우저 오류: ${err.stdout.replace(/\s+/g, ' ').slice(0, 200)}`);
    throw e;
  } finally {
    await cli(['close'], 10_000).catch(() => {});
    proxy.close();
    rmSync(work, { recursive: true, force: true });
  }
}

/** 브라우저 안에서 실행된다. 이미지를 폭 760으로 맞추고 높이 1150씩 잘라 3개씩 한 장에 놓는다. */
function sheetCode(origin: string, count: number, out: string): string {
  return `async page => {
  await page.goto(${JSON.stringify(origin)});
  const sizes = await page.evaluate(async (n) => {
    const all = [];
    for (let i = 0; i < n; i++) {
      const im = new Image(); im.src = '/' + i;
      try { await im.decode(); all.push([im.naturalWidth, im.naturalHeight]); } catch { all.push([0, 0]); }
    }
    return all;
  }, ${count});
  const W = 760, H = 1150, slices = [];
  sizes.forEach(([w, h], i) => {
    if (w < ${MIN_WIDTH}) return;
    const full = Math.round(h * W / w);
    for (let y = 0; y < full; y += H) slices.push({ i, y, h: Math.min(H, full - y) });
  });
  const total = Math.ceil(slices.length / 3);
  for (let k = 0; k < Math.min(total, ${MAX_SHEETS}); k++) {
    const g = slices.slice(k * 3, k * 3 + 3);
    await page.setViewportSize({ width: W * 3 + 20, height: Math.max(...g.map((s) => s.h)) });
    await page.evaluate(async (g) => {
      document.body.style.cssText = 'margin:0;background:#fff;display:flex;gap:10px;align-items:flex-start';
      document.body.innerHTML = g.map((s) => '<div style="width:760px;height:' + s.h + 'px;overflow:hidden;flex:none"><img src="/' + s.i + '" style="display:block;width:760px;margin-top:-' + s.y + 'px"></div>').join('');
      await Promise.all([...document.images].map((im) => im.decode()));
    }, g);
    await page.screenshot({ path: ${JSON.stringify(out)} + '/' + String(k + 1).padStart(2, '0') + '.jpg', type: 'jpeg', quality: 82 });
  }
  // 모아보기: 큰 이미지 장을 5개씩 5줄로 놓고 번호를 붙인다
  const made = Math.min(total, ${MAX_SHEETS});
  for (let k = 0; k * 25 < made; k++) {
    const g = slices.slice(k * 75, Math.min((k + 1) * 75, made * 3));
    await page.setViewportSize({ width: 1900, height: 100 });
    await page.evaluate(async ([g, first]) => {
      document.body.style.cssText = 'margin:0;background:#999;display:grid;grid-template-columns:repeat(5,1fr);gap:6px;font:bold 18px sans-serif';
      const cells = [];
      for (let n = 0; n < g.length; n += 3) cells.push('<div style="background:#fff"><div>' + String(first + n / 3).padStart(2, '0') + '.jpg</div><div style="display:flex;gap:2px;align-items:flex-start">' + g.slice(n, n + 3).map((s) => '<div style="width:123px;height:' + Math.round(s.h * 123 / 760) + 'px;overflow:hidden;flex:none"><img src="/' + s.i + '" style="display:block;width:123px;margin-top:-' + Math.round(s.y * 123 / 760) + 'px"></div>').join('') + '</div></div>');
      document.body.innerHTML = cells.join('');
      await Promise.all([...document.images].map((im) => im.decode()));
    }, [g, k * 25 + 1]);
    await page.screenshot({ path: ${JSON.stringify(out)} + '/overview-' + String(k + 1).padStart(2, '0') + '.jpg', type: 'jpeg', quality: 82, fullPage: true });
  }
  return 'TOTAL=' + total + ',' + sizes.filter(([w]) => w > 0 && w < ${MIN_WIDTH}).length + ',' + sizes.filter(([w]) => w === 0).length + ';';
}`;
}

/** 이미지들을 읽기 좋은 장으로 나눠 out 폴더에 쓴다. 상한에 걸린 장(dropped), 좁아서 뺀 이미지(narrow), 열리지 않은 이미지(broken) 수도 돌려준다. */
export async function makeSheets(images: Uint8Array[], out: string): Promise<{ sheets: number; dropped: number; narrow: number; broken: number }> {
  const work = mkdtempSync(join(tmpdir(), 'dm-sheets-'));
  const server = createServer((req, res) => {
    const im = images[Number(req.url?.slice(1) || NaN)];
    if (im) res.writeHead(200, { 'content-type': `image/${imageType(im)}` }).end(im);
    else res.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><body></body>');
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as { port: number };
  const session = `dm-images-${process.pid}`;
  const cli = (args: string[], timeout: number) => run('playwright-cli', [`-s=${session}`, ...args], { cwd: work, timeout, killSignal: 'SIGKILL', maxBuffer: 1 << 24 });
  try {
    await cli(['open', '--browser', 'chromium', 'about:blank'], 30_000);
    const file = join(work, 'sheet.js');
    writeFileSync(file, sheetCode(`http://127.0.0.1:${port}/`, images.length, out));
    const { stdout } = await cli(['run-code', '--filename', file], 120_000);
    const counts = stdout.match(/TOTAL=(\d+),(\d+),(\d+);/);
    if (!counts) throw new Error(`이미지를 나누지 못함: ${stdout.slice(0, 300)}`);
    const [total, narrow, broken] = counts.slice(1).map(Number);
    const sheets = Math.min(total, MAX_SHEETS);
    return { sheets, dropped: total - sheets, narrow, broken };
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new Error('playwright-cli 가 없다. 이미지를 나누려면 설치해야 한다');
    throw e;
  } finally {
    await cli(['close'], 10_000).catch(() => {});
    server.close();
    server.closeAllConnections();
    rmSync(work, { recursive: true, force: true });
  }
}

export function outputDir(root: string, name: string): string {
  const base = join(root, 'design/research/screens');
  mkdirSync(base, { recursive: true });
  if (realpathSync(base) !== join(realpathSync(root), 'design', 'research', 'screens')) throw new Error(`저장 폴더가 다른 곳을 가리킨다: ${base}`);
  const dir = join(base, parseName(name));
  if (!dir.startsWith(base + sep) || existsSync(dir)) throw new Error(`이미 있는 이름이다. 다른 이름을 쓴다: ${name}`);
  return dir;
}

async function main(args: string[]): Promise<void> {
  if (args.length !== 2) throw new Error('사용: node tools/team/fetch-images.ts <이름> <페이지 주소>');
  const dir = outputDir(ROOT, args[0]);
  const page = parseUrl(args[1]).href;
  // 자동 요청임을 밝힌 요청을 거절하면 여기서 끝난다. 브라우저로 바꿔 다시 두드리지 않는다
  const inHtml = extractImages(new TextDecoder().decode(await retryNetwork(() => download(page))), page);
  const temp = mkdtempSync(join(tmpdir(), 'dm-images-'));
  try {
    const missed: string[] = [];
    let incomplete = false;
    let seen: Seen | null = null;
    try { seen = await retryNetwork(() => capturePage(page, temp)); } catch (e) { incomplete = true; missed.push(`화면 전체: ${(e as Error).message.split('\n')[0]}`); }
    const reason = seen && blockedReason(seen);
    if (reason) throw new Error(`막힌 페이지 (${reason}). 우회하지 않는다`);
    const inView = seen?.images ?? [];
    // src가 빈 이미지는 페이지 자신의 주소로 풀린다
    const all = [...new Set([...inView, ...inHtml])].filter((u) => u !== page && u !== seen?.url);
    const urls = all.slice(0, MAX_IMAGES);
    const got: Uint8Array[] = [];
    const failed: string[] = [];
    for (let i = 0; i < urls.length; i += 6) {
      const batch = urls.slice(i, i + 6);
      const part = await Promise.allSettled(batch.map((u) => retryNetwork(() => download(u, { referer: page }))));
      part.forEach((r, k) => {
        if (r.status === 'fulfilled' && imageType(r.value)) got.push(r.value);
        else {
          if (r.status === 'rejected' && isNetworkError(r.reason)) incomplete = true;
          failed.push(`${batch[k]} (${r.status === 'rejected' ? (r.reason as Error).message : '지원하지 않는 형식'})`);
        }
      });
    }
    const made = got.length > 0 ? await makeSheets(got, temp) : { sheets: 0, dropped: 0, narrow: 0, broken: 0 };
    const views = seen?.views ?? 0;
    if (views === 0 && made.sheets === 0) throw new Error(`받은 화면과 이미지가 없다 (이미지 주소 ${all.length}개). ${missed.join(' ')}`);
    if (seen && !seen.reachedEnd) missed.push(`페이지 아래쪽: ${MAX_VIEWS}화면까지만 봄. 그 아래가 더 있음`);
    if (seen && seen.covered > 0) missed.push(`가려진 화면: ${seen.covered}장에 닫지 않은 창(로그인, 동의 등)이 떠 있음`);
    if (failed.length > 0) missed.push(`받지 못한 이미지 ${failed.length}개:`, ...failed.map((f) => `  ${f}`));
    if (made.narrow > 0) missed.push(`폭 ${MIN_WIDTH}px 미만이라 크게 싣지 않은 이미지 ${made.narrow}개. 화면에 나온 것은 page-NN.jpg에서 본다`);
    if (made.broken > 0) missed.push(`열리지 않은 이미지 ${made.broken}개`);
    if (seen && seen.inline > 0) missed.push(`주소가 없는 이미지 ${seen.inline}개. page-NN.jpg에서 본다`);
    if (all.length > urls.length) {
      const cut = Math.max(0, inView.length - MAX_IMAGES);
      missed.push(`상한(${MAX_IMAGES})을 넘어 받지 않은 이미지 ${all.length - urls.length}개. 화면에서 본 것 ${cut}개, HTML에만 있던 것 ${all.length - urls.length - cut}개`);
    }
    if (made.dropped > 0) missed.push(`상한(${MAX_SHEETS})을 넘어 만들지 않은 큰 이미지 ${made.dropped}장`);
    const report = [...(incomplete ? ['불완전: 연결 문제로 빠진 것이 있다. 다른 이름으로 다시 받는다', ''] : []), `주소: ${page}`, `화면: ${views}장 (page-NN.jpg)`, `큰 이미지: ${made.sheets}장 (NN.jpg), 이미지 ${got.length - made.narrow - made.broken}개. overview-NN.jpg에서 한눈에 본다`, '', '빠진 것:', ...(missed.length > 0 ? missed.map((m) => (m.startsWith('  ') ? m : `- ${m}`)) : ['- 확인된 것 없음'])].join('\n');
    writeFileSync(join(temp, 'report.txt'), `${report}\n`);
    try { renameSync(temp, dir); } catch { cpSync(temp, dir, { recursive: true, errorOnExist: true, force: false }); }
    console.log(`${dir}\n${report}`);
    if (incomplete) process.exitCode = 2;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(`이미지 받기 실패: ${(e as Error).message}`);
    process.exitCode = 1;
  });
}
