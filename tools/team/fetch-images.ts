// 상품 페이지나 스토어 페이지의 상세 이미지를 받아, 리서처가 Read로 읽을 수 있는 크기로 나눈다.
// 사용: node tools/team/fetch-images.ts <이름> <페이지 주소>
// 결과: design/research/screens/<이름>/NN.jpg (git에서 제외). 한 장에 조각 3개가 왼쪽부터 순서대로 놓인다.
// 이미지 나누기에는 PC에 설치된 playwright-cli 와 Chromium 을 쓴다.
import { execFile } from 'node:child_process';
import { lookup } from 'node:dns/promises';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, cpSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { BlockList, isIP } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const ROOT = resolve(import.meta.dirname, '../..');
const MAX_IMAGES = 80;
const MAX_SHEETS = 40;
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
  const quoted = /["'(]([^"'()\s<>]+\.(?:jpe?g|png|webp)(?:\?[^"'()\s<>]*)?)["')]/gi;
  const hits: [number, string][] = [];
  for (const m of html.matchAll(attr)) {
    for (const a of m[0].matchAll(/\s(?:ec-data-src|data-src|data-original|data-lazy-src|src)\s*=\s*["']([^"']+)["']/gi)) hits.push([m.index, a[1]]);
  }
  for (const m of html.matchAll(quoted)) hits.push([m.index, m[1]]);
  const scripts = [...html.matchAll(/<script\b[\s\S]*?<\/script>/gi)].map((m) => [m.index, m.index + m[0].length]);
  const inScript = (i: number) => (scripts.some(([from, to]) => i >= from && i < to) ? 1 : 0);
  hits.sort((a, b) => inScript(a[0]) - inScript(b[0]) || a[0] - b[0]);
  for (const [, raw] of hits) {
    const text = raw.replaceAll('&amp;', '&').replaceAll('\\/', '/');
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
export function imageType(b: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  const s = Buffer.from(b.subarray(0, 12)).toString('latin1');
  if (s.startsWith('\xff\xd8\xff')) return 'jpeg';
  if (s.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP') return 'webp';
  return null;
}

type Resolver = (host: string) => Promise<string[]>;
const resolveHost: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/** 이동(redirect)할 때마다 주소를 다시 확인하며 받는다. 막힌 페이지는 우회하지 않고 오류로 끝낸다. */
export async function download(target: string, opts: { resolver?: Resolver; fetcher?: typeof fetch; referer?: string } = {}): Promise<Uint8Array> {
  const { resolver = resolveHost, fetcher = fetch, referer } = opts;
  let url = parseUrl(target);
  const signal = AbortSignal.timeout(25_000);
  for (let hop = 0; hop < 6; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const ips = isIP(host) ? [host] : await resolver(host);
    if (ips.length === 0 || ips.some(isPrivateAddress)) throw new Error(`내부 주소로는 요청하지 않는다: ${url.hostname}`);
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
  return 'TOTAL=' + total;
}`;
}

/** 이미지들을 읽기 좋은 장으로 나눠 out 폴더에 쓴다. 잘려 나간 장 수를 돌려준다. */
export async function makeSheets(images: Uint8Array[], out: string): Promise<{ sheets: number; dropped: number }> {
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
    const total = Number(stdout.match(/TOTAL=(\d+)/)?.[1] ?? NaN);
    if (Number.isNaN(total)) throw new Error(`이미지를 나누지 못함: ${stdout.slice(0, 300)}`);
    const sheets = readdirSync(out).filter((f) => f.endsWith('.jpg')).length;
    return { sheets, dropped: total - sheets };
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
  const all = extractImages(new TextDecoder().decode(await download(page)), page);
  const urls = all.slice(0, MAX_IMAGES);
  const got: Uint8Array[] = [];
  let failed = 0;
  for (let i = 0; i < urls.length; i += 6) {
    const part = await Promise.allSettled(urls.slice(i, i + 6).map((u) => download(u, { referer: page })));
    for (const r of part) r.status === 'fulfilled' && imageType(r.value) ? got.push(r.value) : failed++;
  }
  if (got.length === 0) throw new Error(`받은 이미지가 없다 (주소 ${all.length}개, 실패 ${failed}개). 화면을 스크립트로 그리는 페이지일 수 있다`);
  const temp = mkdtempSync(join(tmpdir(), 'dm-images-'));
  try {
    const { sheets, dropped } = await makeSheets(got, temp);
    if (sheets === 0) throw new Error(`폭 ${MIN_WIDTH}px 이상인 이미지가 없다 (받은 이미지 ${got.length}개)`);
    try { renameSync(temp, dir); } catch { cpSync(temp, dir, { recursive: true, errorOnExist: true, force: false }); }
    console.log(`${dir}\n장 ${sheets}, 이미지 ${got.length}, 받지 못한 이미지 ${failed}`);
    if (all.length > urls.length) console.log(`주의: 이미지 주소 ${all.length - urls.length}개는 상한(${MAX_IMAGES})을 넘어 받지 않음`);
    if (dropped > 0) console.log(`주의: ${dropped}장은 상한(${MAX_SHEETS})을 넘어 만들지 않음`);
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
