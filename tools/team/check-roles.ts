// 역할 파일 검사. 모든 역할이 네 요소(입력, 안 주는 입력, 산출물, 완료 기준)와 강제 설정을 갖췄는지 본다.
// 사용: node tools/team/check-roles.ts [저장소 루트]   문제가 있으면 종료 코드 1.

import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENTS_DIR, globToRegExp, matchesAny, roleFromText } from './roles.ts';

const ALLOWED_TOOLS = new Set(['Read', 'Glob', 'Grep', 'Write', 'Edit', 'WebSearch', 'WebFetch', 'TodoWrite']);
const WRITE_ROOT = 'design/';

// 패턴이 가리키는 가장 구체적인 고정 경로 (예: `design/rationale/**` → `design/rationale`).
function patternBase(p: string): string {
  const parts = p.split('/');
  const fixed: string[] = [];
  for (const part of parts) {
    if (/[*?]/.test(part)) break;
    fixed.push(part);
  }
  return fixed.join('/');
}

export function checkRoleText(fileName: string, text: string): string[] {
  const problems: string[] = [];
  const stem = fileName.replace(/\.md$/, '');
  const add = (msg: string) => problems.push(`${fileName}: ${msg}`);

  let role;
  try {
    role = roleFromText(stem, text);
  } catch (e) {
    return [`${fileName}: ${(e as Error).message}`];
  }
  const d = role.raw;

  if (d.name !== stem) add(`name(${String(d.name)})이 파일 이름(${stem})과 다름`);
  if (typeof d.description !== 'string' || d.description.trim() === '') add('description이 없음');
  if (d.model !== 'sonnet') add(`model은 sonnet이어야 함 (지금: ${String(d.model ?? '없음')})`);
  if ('permissionMode' in d) add('permissionMode를 쓰지 않음. 메인 세션이 auto 모드면 무시되어 강제 장치가 되지 못함');

  if (role.tools.length === 0) add('tools 허용 목록이 없음. 없으면 모든 도구를 물려받음');
  for (const t of role.tools) {
    if (!ALLOWED_TOOLS.has(t)) add(`허용하지 않는 도구: ${t}`);
  }

  // Claude Code 훅은 종료 코드 2일 때만 도구 호출을 막는다. node가 없거나 실행에 실패하면(1, 127 등)
  // 호출이 그대로 진행되므로, 명령 끝의 `|| exit 2` 로 어떤 실패든 막히게 한다.
  // 훅이 Claude Code의 시간 제한(timeout:)을 넘겨도 호출이 그대로 진행된다 (실제 세션에서 확인).
  // 그래서 셸 timeout 으로 그보다 먼저 끊고, 끊기면 `|| exit 2` 로 막는다.
  const guard = new RegExp(`^\\s*command:\\s*(timeout\\s+-k\\s+(\\d+)\\s+(\\d+)\\s+)?node\\s+"?\\$CLAUDE_PROJECT_DIR/tools/team/role-guard\\.ts"?\\s+${stem}\\s*(\\|\\|\\s*exit\\s+2)?\\s*$`, 'm');
  if (!/^hooks:\s*$/m.test(role.frontmatterText) || !/PreToolUse:/.test(role.frontmatterText)) add('역할 전용 PreToolUse 훅이 없음');
  else {
    const m = guard.exec(role.frontmatterText);
    if (!m) add(`훅이 role-guard.ts ${stem} 를 실행하지 않음`);
    else {
      if (!m[4]) add('훅 명령 끝에 `|| exit 2` 가 없음. 가드가 실행되지 못하면 도구 호출이 그대로 진행됨');
      if (!m[1]) add('훅 명령이 `timeout -k <초> <초>` 로 감싸여 있지 않음. 가드가 멈추면 Claude Code 시간 제한에 걸려 도구 호출이 그대로 진행됨');
      else {
        const limit = /^\s*timeout:\s*(\d+)\s*$/m.exec(role.frontmatterText);
        const shell = Number(m[2]) + Number(m[3]);
        if (!limit || Number(limit[1]) < shell + 10) add(`훅의 timeout: 초가 없거나 셸 timeout(${shell}초)보다 10초 이상 길지 않음`);
      }
    }
    if (!/matcher:\s*["']\*["']/.test(role.frontmatterText)) add('훅 matcher가 모든 도구("*")가 아님');
  }

  if (role.reads.length === 0) add('입력(dm_reads)이 없음');
  if (!('dm_blind_to' in d)) add('안 주는 입력(dm_blind_to)이 없음. 없으면 [] 로 적음');
  if (role.writes.length === 0) add('산출물(dm_writes)이 없음');
  if (role.doneWhen.length === 0) add('완료 기준(dm_done_when)이 없음');

  for (const w of role.writes) {
    if (!w.startsWith(WRITE_ROOT)) add(`산출물 경로는 ${WRITE_ROOT} 아래여야 함: ${w}`);
  }
  for (const b of role.blindTo) {
    const base = patternBase(b);
    if (matchesAny(role.reads, base) || matchesAny(role.reads, `${base}/x`)) add(`안 주는 입력이 읽기 허용과 겹침: ${b}`);
  }
  for (const p of [...role.reads, ...role.writes, ...role.blindTo]) {
    if (p.startsWith('/') || p.split('/').includes('..')) add(`경로 패턴은 저장소 루트 기준 상대 경로여야 함: ${p}`);
    try { globToRegExp(p); } catch { add(`경로 패턴을 해석할 수 없음: ${p}`); }
  }
  return problems;
}

export function checkRoles(root: string): { roles: string[]; problems: string[] } {
  const dir = join(root, AGENTS_DIR);
  const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
  const problems = files.flatMap((f) => checkRoleText(f, readFileSync(join(dir, f), 'utf8')));
  if (files.length === 0) problems.push(`${AGENTS_DIR}에 역할 파일이 없음`);
  return { roles: files.map((f) => f.replace(/\.md$/, '')), problems };
}

function main(): void {
  const root = resolve(process.argv[2] ?? process.cwd());
  const { roles, problems } = checkRoles(root);
  console.log(`역할 ${roles.length}개 검사: ${roles.join(', ')}`);
  if (problems.length > 0) {
    console.log(problems.join('\n'));
    process.exit(1);
  }
  console.log('문제 없음');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
