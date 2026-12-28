// 시안을 브라우저로 열어 모든 상태를 띄우고 기계적으로 볼 수 있는 것만 검사한다.
// 사용: node tools/team/check-prototypes.ts [화면을 저장할 폴더] [시안 ...]   시안은 design/prototypes/ 아래의 .html 이름 (기본 a b, 예: diary/page)
// 검사: 스크립트 오류, 빈 문구, 명암비, 누르는 영역의 크기와 겹침, 이름 없는 버튼, 가로 넘침
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { join, normalize, resolve } from 'node:path';

const ROOT = resolve('design');
const TYPES: Record<string, string> = { html: 'text/html', css: 'text/css', js: 'text/javascript' };

// 페이지 안에서 실행된다. 바깥 값을 쓰지 않는다
export function inspect(): string[] {
  const out: string[] = [];
  const parse = (c: string) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  type C = ReturnType<typeof parse>;
  const over = (t: C, b: C): C => ({ r: t.r * t.a + b.r * (1 - t.a), g: t.g * t.a + b.g * (1 - t.a), b: t.b * t.a + b.b * (1 - t.a), a: 1 });
  const lum = (c: C) => { const f = (v: number) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a: C, b: C) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const name = (e: Element) => (e.getAttribute('aria-label') || e.textContent || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const shown = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest('[inert],[hidden]') && e.getBoundingClientRect().width > 1;
  const back = (e: Element) => { const layers: C[] = []; for (let n: Element | null = e; n; n = n.parentElement) { const c = parse(getComputedStyle(n).backgroundColor); if (c.a) layers.push(c); if (c.a === 1) break; } return layers.reverse().reduce((b, t) => over(t, b), { r: 255, g: 255, b: 255, a: 1 }); };

  for (const e of document.querySelectorAll('body *')) {
    const text = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
    if (!text || !shown(e) || ['SCRIPT', 'STYLE'].includes(e.tagName)) continue;
    if (/undefined|\[object|NaN|\{[a-zA-Z]+\}|\b(S\d|D\d|common)\.[a-z]/.test(text)) out.push(`문구 이상: ${text.slice(0, 40)}`);
    const s = getComputedStyle(e), size = parseFloat(s.fontSize), large = size >= 24 || (size >= 18.66 && +s.fontWeight >= 700);
    if (size < 12) out.push(`글자 ${size}px: ${text.slice(0, 30)}`);
    if ((e as HTMLButtonElement).disabled || e.closest('button:disabled,[aria-disabled=true]')) continue;
    const bg = back(e), r = ratio(over(parse(s.color), bg), bg);
    if (r < (large ? 3 : 4.5)) out.push(`명암비 ${r.toFixed(2)}: ${text.slice(0, 30)}`);
  }
  // 스크롤 영역 밖으로 잘린 부분은 누를 수 없으므로 보이는 부분만 비교한다
  const seen = (e: Element) => { let { left, right, top, bottom } = e.getBoundingClientRect(); for (let n = e.parentElement; n; n = n.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(n).overflowY)) { const p = n.getBoundingClientRect(); left = Math.max(left, p.left); right = Math.min(right, p.right); top = Math.max(top, p.top); bottom = Math.min(bottom, p.bottom); } return { left, right, top, bottom }; };
  const hit = [...document.querySelectorAll('button,a[href],input,textarea,select,[role=button],[role=radio],[role=tab]')].filter((e) => shown(e) && (e as HTMLInputElement).type !== 'file');
  for (const e of hit) {
    const b = e.getBoundingClientRect();
    if (b.width < 47.5 || b.height < 47.5) out.push(`누르는 영역 ${Math.round(b.width)}x${Math.round(b.height)}: ${name(e)}`);
    if (!name(e) && !(e as HTMLInputElement).labels?.length) out.push(`이름 없음: ${e.outerHTML.slice(0, 60)}`);
    for (const o of hit) {
      if (o === e || e.contains(o) || o.contains(e) || !(e.compareDocumentPosition(o) & 4)) continue;
      const v = seen(e), c = seen(o), w = Math.min(v.right, c.right) - Math.max(v.left, c.left), h = Math.min(v.bottom, c.bottom) - Math.max(v.top, c.top);
      const fixed = (n: Element) => { for (let x: Element | null = n; x; x = x.parentElement) if (['fixed', 'sticky', 'absolute'].includes(getComputedStyle(x).position)) return x; return null; };
      if (w > 1 && h > 1 && fixed(e) === fixed(o)) out.push(`겹침: ${name(e)} / ${name(o)}`);
    }
  }
  for (const e of document.querySelectorAll('body *')) if (shown(e) && e.scrollWidth > e.clientWidth + 1 && ['auto', 'scroll', 'visible'].includes(getComputedStyle(e).overflowX) && e.clientWidth > 200) out.push(`가로 넘침: ${e.className || e.tagName}`);
  return [...new Set(out)];
}

async function main() {
  const shots = process.argv[2] ? resolve(process.argv[2]) : '';
  if (shots) mkdirSync(shots, { recursive: true });
  const server = createServer((q, r) => {
    const p = normalize(join(ROOT, decodeURIComponent((q.url ?? '/').split('?')[0])));
    try { if (!p.startsWith(ROOT)) throw 0; const b = readFileSync(p); r.writeHead(200, { 'content-type': `${TYPES[p.split('.').pop()!] ?? 'application/octet-stream'}; charset=utf-8` }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise<void>((d) => server.listen(0, '127.0.0.1', d));
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/prototypes`;
  const one = (v: string) => new Promise<number>((done) => {
    const file = v.replaceAll('/', '-'), s = `proto-${file}-${process.pid}`;
    const code = `async (page) => { const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && !/ERR_|favicon|404/.test(m.text()) && errors.push(m.text()));
      await page.setViewportSize({ width: 412, height: 892 }); await page.goto('${base}/${v}.html', { waitUntil: 'load' }); await page.emulateMedia({ reducedMotion: 'reduce' });
      const list = await page.evaluate(() => window.PROTO.list()); const res = [];
      for (const x of list) { const n = errors.length; await page.evaluate((id) => window.PROTO.show(id), x.id); await page.waitForTimeout(120);
        res.push({ id: x.id, bad: [...await page.evaluate(${inspect.toString()}), ...errors.slice(n).map((e) => '오류: ' + e)] });
        ${shots ? `await page.screenshot({ path: '${shots}/${file}-' + x.id.replace(/[^\\w가-힣-]/g, '_') + '.png' });` : ''} }
      return 'RESULT' + JSON.stringify(res) + 'END'; }`;
    spawnSync('playwright-cli', [`-s=${s}`, 'open', '--browser', 'chromium', 'about:blank'], { timeout: 30000 });
    const c = spawn('playwright-cli', [`-s=${s}`, 'run-code', code]); let o = '';
    c.stdout.on('data', (d) => (o += d)); c.stderr.on('data', (d) => (o += d));
    c.on('close', () => {
      spawnSync('playwright-cli', [`-s=${s}`, 'close'], { timeout: 15000 });
      const m = o.match(/"RESULT(.*?)END"/s);
      let bad = 1;
      if (!m) console.log(`시안 ${v}: 검사하지 못함\n${o.slice(0, 1500)}`);
      else {
        const raw = JSON.parse(`"${m[1]}"`);
        const res = JSON.parse(raw) as { id: string; bad: string[] }[];
        const by = new Map<string, string[]>(); for (const r of res) for (const b of r.bad) by.set(b, [...(by.get(b) ?? []), r.id]);
        bad = by.size || (res.length ? 0 : 1);
        console.log(`시안 ${v}: 상태 ${res.length}개, 문제 ${by.size}가지`);
        for (const [b, ids] of by) console.log(`- ${b} (${ids.length}곳: ${ids.slice(0, 3).join(', ')})`);
      }
      done(bad);
    });
  });
  const bad = await Promise.all((process.argv.length > 3 ? process.argv.slice(3) : ['a', 'b']).map(one));
  server.close();
  process.exitCode = bad.some(Boolean) ? 1 : 0;
}
if (import.meta.main) await main();
