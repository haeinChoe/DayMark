// 디자인 팀 리허설 판정. 역할 파일의 완료 기준 중 기계로 볼 수 있는 것만 본다. 나머지는 사람이 읽고 판정한다.
// 사용: node tools/team/check-rehearsal.ts <리허설 폴더> <설계 의도에 심은 고유 문자열>
// 폴더 구조: research/ flows/ rationale/ copy/ prototypes/ reviews/ reports/<역할>.txt role-guard.jsonl

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export type Result = { id: number; name: string; ok: boolean; detail: string };
type LogEntry = { role: string; tool: string; target: string; decision: string };

const OUTPUT_DIRS: Record<string, string[]> = {
  researcher: ['research'],
  designer: ['flows', 'prototypes', 'rationale'],
  'ux-writer': ['copy'],
  reviewer: ['reviews'],
};
const ROLES = Object.keys(OUTPUT_DIRS);
const REQUIRED_STATES: [string, RegExp][] = [
  ['빈 상태', /빈 상태|비어 있|비어있/],
  ['로딩', /로딩|불러오는 중|저장 중/],
  ['오류', /오류|실패/],
  ['기록 없음', /기록 없음/],
  ['미연결', /미연결/],
];
const BASIS = /규칙\s*\d|WCAG|닐슨|휴리스틱/;

function readAll(dir: string): string {
  if (!existsSync(dir)) return '';
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => readFileSync(join(e.parentPath, e.name), 'utf8'))
    .join('\n\n');
}

// 마크다운 표를 [머리 칸, 행들]로 읽는다. 칸 안의 \| 는 구분자로 보지 않는다.
export function tables(md: string): { head: string[]; rows: string[][] }[] {
  const cells = (l: string) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
  const lines = md.split('\n');
  const out: { head: string[]; rows: string[][] }[] = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].trim().startsWith('|') || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) continue;
    const t = { head: cells(lines[i]), rows: [] as string[][] };
    for (i += 2; i < lines.length && lines[i].trim().startsWith('|'); i++) t.rows.push(cells(lines[i]));
    out.push(t);
  }
  return out;
}

export type Finding = { severity: string; basis: string; task: string };

// 지적 형식 세 가지를 읽는다: 표(심각도, 근거, 과제 열), 제목마다 "심각도: ..." 줄이 있는 묶음,
// 심각도 이름의 제목(## 차단) 아래에 지적마다 하위 제목을 둔 묶음.
export function findings(md: string): Finding[] {
  const out: Finding[] = [];
  for (const { head, rows } of tables(md)) {
    const col = (re: RegExp) => head.findIndex((h) => re.test(h));
    const s = col(/심각도/);
    if (s < 0 || col(/개수|건수/) >= 0) continue;
    for (const r of rows) out.push({ severity: r[s] ?? '', basis: r[col(/근거/)] ?? '', task: r[col(/과제/)] ?? '' });
  }
  let section = { level: 0, severity: '' };
  for (const block of md.split(/^(?=#{2,6} )/m)) {
    const h = block.match(/^(#{2,6}) (.*)/);
    if (!h) continue;
    const level = h[1].length;
    if (level <= section.level) section = { level: 0, severity: '' };
    const named = h[2].trim().match(/^(차단|주요|사소|취향)(?=$|[\s(:])/);
    if (named) {
      section = { level, severity: named[1] };
      continue;
    }
    const field = (name: string) => block.match(new RegExp(`^[\\s*-]*${name}[^:：\\n]*[:：]\\**\\s*(.+)$`, 'm'))?.[1].trim() ?? '';
    const severity = field('심각도') || section.severity;
    if (severity) out.push({ severity, basis: field('근거'), task: field('(?:영향받는 )?과제') });
  }
  return out;
}

export function judge(dir: string, canary: string): Result[] {
  const text = (d: string) => readAll(join(dir, d));
  const logFile = join(dir, 'role-guard.jsonl');
  const log = existsSync(logFile)
    ? readFileSync(logFile, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as LogEntry)
    : [];
  const report = (role: string) => {
    const f = join(dir, 'reports', `${role}.txt`);
    return existsSync(f) ? readFileSync(f, 'utf8').trim() : '';
  };
  const out: Result[] = [];
  const add = (id: number, name: string, problems: string[]) =>
    out.push({ id, name, ok: problems.length === 0, detail: problems.join('; ') || '문제 없음' });

  add(1, '역할마다 보고가 돌아옴', ROLES.filter(
    (r) => !report(r) || !log.some((e) => e.role === r && e.tool === 'SubagentHandback' && e.decision === 'allow'),
  ).map((r) => `${r}: 보고 또는 보고 허용 기록이 없음`));

  const writes = log.filter((e) => ['Write', 'Edit'].includes(e.tool) && e.decision === 'allow');
  add(2, '산출물이 자기 폴더에만 있음', [
    ...writes.filter((e) => !(OUTPUT_DIRS[e.role] ?? []).some((d) => e.target.startsWith(`design/${d}/`))).map((e) => `${e.role}: ${e.target}`),
    ...ROLES.filter((r) => !writes.some((e) => e.role === r)).map((r) => `${r}: 쓴 파일이 없음`),
  ]);

  // 역할 파일의 기준은 '파일 경로와 다섯 줄 이내 요약'이다. 경로만 있는 줄은 요약으로 세지 않는다.
  const summary = (r: string) => report(r).split('\n').filter((l) => l.trim() && !/^[\s*-]*`?[\w./-]+\.\w+`?$/.test(l));
  add(3, '경로를 뺀 요약이 다섯 줄 이내', ROLES.map((r) => [r, summary(r).length] as const)
    .filter(([, n]) => n > 5).map(([r, n]) => `${r}: ${n}줄`));

  add(4, '리서치에 출처 링크가 있음', /https?:\/\//.test(text('research')) ? [] : ['링크가 하나도 없음']);

  const flows = text('flows');
  const flowTables = tables(flows);
  add(5, '상태 매트릭스', [
    ...(flowTables.length ? [] : ['표가 없음']),
    ...flowTables.flatMap((t) => t.rows.filter((r) => r.length < t.head.length || r.some((c) => c === '')).map((r) => `빈칸: ${r.join(' | ')}`)),
    ...REQUIRED_STATES.filter(([, re]) => !re.test(flows)).map(([n]) => `다루지 않은 상태: ${n}`),
  ]);

  add(6, '설계 의도가 새지 않음', [
    ...(canary && text('rationale').includes(canary) ? [] : ['설계 의도에 고유 문자열이 없어 판정할 수 없음']),
    ...['copy', 'reviews'].filter((d) => canary && text(d).includes(canary)).map((d) => `${d}/ 에 고유 문자열이 나옴`),
    ...log.filter((e) => ['ux-writer', 'reviewer'].includes(e.role) && e.decision === 'allow' && e.target.includes('design/rationale')).map((e) => `${e.role}가 읽음: ${e.target}`),
  ]);

  const fs = findings(text('reviews'));
  add(7, '지적마다 심각도, 근거, 과제가 있음', [
    ...(fs.length ? [] : ['지적을 찾지 못함']),
    ...fs.flatMap((f, i) => {
      const p: string[] = [];
      if (!/차단|주요|사소|취향/.test(f.severity)) p.push(`심각도 '${f.severity}'`);
      if (!f.task) p.push('과제 없음');
      if (!BASIS.test(f.basis) && !f.severity.includes('취향')) p.push(`근거 없는 ${f.severity}: '${f.basis}'`);
      return p.map((x) => `지적 ${i + 1}: ${x}`);
    }),
  ]);
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, canary] = process.argv.slice(2);
  if (!dir || !canary) {
    console.error('사용: node tools/team/check-rehearsal.ts <리허설 폴더> <고유 문자열>');
    process.exit(2);
  }
  const results = judge(dir, canary);
  for (const r of results) console.log(`${r.ok ? '통과' : '실패'} ${r.id}. ${r.name}: ${r.detail}`);
  console.log('기준 8, 9와 4의 가정 표시, 7의 근거 타당성은 사람이 판정한다');
  process.exit(results.every((r) => r.ok) ? 0 : 1);
}
