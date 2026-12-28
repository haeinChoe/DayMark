// 역할 전용 PreToolUse 훅. 역할 파일의 dm_reads / dm_writes 밖의 경로를 막는다.
// 사용: node tools/team/role-guard.ts <역할>   (훅 입력 JSON을 stdin으로 받음)
// 허용이면 종료 코드 0, 거부면 이유를 stderr에 쓰고 종료 코드 2 (Claude Code가 도구 호출을 막음).
// 판정할 수 없으면 거부한다 (fail closed).

import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STAMP_FILE, trackReview } from './review-stamp.ts';
import { dirFullyAllowed, loadRole, matchesAny, type Role } from './roles.ts';

export type HookInput = {
  tool_name?: string;
  tool_input?: Record<string, unknown>;
  cwd?: string;
  agent_type?: string;
};

export type Decision = { allow: true } | { allow: false; reason: string };

// 파일 경로가 없는 도구 중 허용하는 것. 역할이 실제로 쓸 수 있는지는 역할 파일의 tools 목록이 정한다.
const PATHLESS_ALLOWED = new Set(['WebSearch', 'WebFetch', 'TodoWrite']);
// Claude Code가 서브에이전트에 붙이는 도구 중 허용하는 것. 역할 파일의 tools 목록에는 적지 않는다.
// SubagentHandback: 대화형 세션의 서브에이전트가 결과 보고를 오케스트레이터에게 돌려주는 도구. 파일에 접근하지 않는다.
// 이것을 막으면 어떤 역할도 보고를 돌려주지 못한다 (Issue #11).
const HARNESS_ALLOWED = new Set(['SubagentHandback']);
// 어떤 역할도 쓰면 안 되는 경로 (역할 정의와 강제 장치 자체).
const PROTECTED = ['.claude', 'tools', '.git', '.github', 'package.json'];

const deny = (reason: string): Decision => ({ allow: false, reason });

function realpathNearest(abs: string): string {
  const rest: string[] = [];
  let cur = abs;
  while (!existsSync(cur)) {
    const parent = dirname(cur);
    if (parent === cur) break;
    rest.unshift(basename(cur));
    cur = parent;
  }
  return join(realpathSync(cur), ...rest);
}

// Issue 워크트리(.worktrees/<이름>/) 안의 경로는 그 워크트리 기준으로 바꾼다.
// 메인 폴더에서 시작한 세션은 워크트리에서 일해도 루트가 메인 폴더로 남기 때문이다 (Issue #15).
// 바꾼 경로에도 같은 규칙이 적용되므로 금지 경로는 워크트리 안에서도 막힌다.
const WORKTREE_PREFIX = /^\.worktrees\/[^/]+(?:\/|$)/;

// 저장소(또는 그 안의 워크트리) 루트 기준 상대 경로. 저장소 밖이면 null.
export function toRepoPath(root: string, cwd: string, p: string): string | null {
  const realRoot = realpathSync(root);
  const real = realpathNearest(resolve(cwd, p));
  const rel = relative(realRoot, real);
  if (rel === '') return '';
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel.split(sep).join('/').replace(WORKTREE_PREFIX, '');
}

function isProtected(rel: string): boolean {
  return PROTECTED.some((p) => rel === p || rel.startsWith(`${p}/`));
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v !== '' ? v : undefined;
}

export function decide(root: string, roleName: string, input: HookInput): Decision {
  let role: Role;
  try {
    role = loadRole(root, roleName);
  } catch (e) {
    return deny(`역할 '${roleName}'의 정의를 읽지 못함: ${(e as Error).message}`);
  }
  if (input.agent_type && input.agent_type !== roleName && !input.agent_type.endsWith(`:${roleName}`)) {
    return deny(`훅의 역할(${roleName})과 실행 중인 에이전트(${input.agent_type})가 다름`);
  }
  const tool = input.tool_name ?? '';
  const ti = input.tool_input ?? {};
  const cwd = input.cwd ?? root;
  const where = (p: string) => toRepoPath(root, cwd, p);

  switch (tool) {
    case 'Read': {
      const p = str(ti.file_path);
      if (!p) return deny('Read: file_path가 없음');
      const rel = where(p);
      if (rel === null) return deny(`저장소 밖 파일은 읽을 수 없음: ${p}`);
      if (!matchesAny(role.reads, rel)) return deny(`${roleName} 역할이 읽을 수 없는 파일: ${rel}. 허용: ${role.reads.join(', ')}`);
      return { allow: true };
    }
    case 'Glob':
    case 'Grep': {
      const p = str(ti.path);
      if (!p) return deny(`${tool}: path를 허용된 디렉터리로 지정해야 함. 허용: ${role.reads.join(', ')}`);
      for (const key of ['pattern', 'glob']) {
        const v = tool === 'Glob' || key === 'glob' ? str(ti[key]) : undefined;
        if (v && (v.includes('..') || v.startsWith('/'))) return deny(`${tool}: ${key}에 상위 경로나 절대 경로를 쓸 수 없음: ${v}`);
      }
      const rel = where(p);
      if (rel === null) return deny(`저장소 밖은 검색할 수 없음: ${p}`);
      if (dirFullyAllowed(role.reads, rel) || matchesAny(role.reads, rel)) return { allow: true };
      return deny(`${roleName} 역할이 검색할 수 없는 경로: ${rel || '(저장소 루트)'}. 허용: ${role.reads.join(', ')}`);
    }
    case 'Write':
    case 'Edit':
    case 'NotebookEdit': {
      const p = str(ti.file_path) ?? str(ti.notebook_path);
      if (!p) return deny(`${tool}: 파일 경로가 없음`);
      const rel = where(p);
      if (rel === null) return deny(`저장소 밖 파일은 쓸 수 없음: ${p}`);
      if (isProtected(rel)) return deny(`역할 정의와 강제 장치는 어떤 역할도 고칠 수 없음: ${rel}`);
      if (!matchesAny(role.writes, rel)) return deny(`${roleName} 역할이 쓸 수 없는 파일: ${rel}. 허용: ${role.writes.join(', ')}`);
      return { allow: true };
    }
    case 'Bash':
      return deny('디자인 팀 역할은 Bash를 쓰지 않음. 명령 실행이 필요하면 오케스트레이터에게 요청할 것');
    default:
      if (PATHLESS_ALLOWED.has(tool) || HARNESS_ALLOWED.has(tool)) return { allow: true };
      return deny(`역할 가드가 허용하지 않는 도구: ${tool || '(이름 없음)'}`);
  }
}

// 행동 기록: 판정 하나를 JSON 한 줄로 남긴다. 에이전트가 실제로 무엇을 읽고 쓰려 했는지 보려는 것.
// 기본 위치는 .claude/logs/role-guard.jsonl (git에 올리지 않음. 역할은 .claude를 읽지 못함).
// DM_GUARD_LOG 로 위치를 바꾸고, off 면 남기지 않는다. 기록에 실패해도 판정은 바뀌지 않는다.
export const DEFAULT_LOG = '.claude/logs/role-guard.jsonl';

export function describeTarget(input: HookInput): string {
  const ti = input.tool_input ?? {};
  for (const key of ['file_path', 'notebook_path', 'url', 'query']) {
    const v = str(ti[key]);
    if (v) return v;
  }
  const path = str(ti.path);
  const pattern = str(ti.pattern) ?? str(ti.glob);
  return [path ?? '(path 없음)', pattern].filter(Boolean).join(' ');
}

function writeLog(root: string, roleName: string, input: HookInput & { agent_id?: string }, d: Decision): void {
  const target = process.env.DM_GUARD_LOG;
  if (target === 'off') return;
  const file = target || join(root, DEFAULT_LOG);
  const entry = {
    ts: new Date().toISOString(),
    role: roleName,
    agent_type: input.agent_type ?? null,
    agent_id: input.agent_id ?? null,
    tool: input.tool_name ?? null,
    target: describeTarget(input),
    decision: d.allow ? 'allow' : 'deny',
    reason: d.allow ? null : d.reason,
  };
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${JSON.stringify(entry)}\n`);
  } catch {
    // 기록은 관찰용이다. 실패해도 판정을 바꾸지 않는다.
  }
}

// 검토자가 본 산출물의 지문을 행동 기록 옆에 남긴다 (Issue #33). push와 PR 만들기 때 check-pr.ts가 읽는다.
// 남기지 못하면 검토로 인정되지 않아 push가 막힌다. 검토자의 도구 호출은 막지 않는다.
function writeReviewStamp(root: string, roleName: string, input: HookInput & { agent_id?: string }, d: Decision): void {
  if (roleName !== 'reviewer' || !d.allow || process.env.DM_GUARD_LOG === 'off') return;
  const dir = dirname(process.env.DM_GUARD_LOG || join(root, DEFAULT_LOG));
  const p = str(input.tool_input?.file_path) ?? str(input.tool_input?.path);
  const cwd = input.cwd ?? root;
  try {
    trackReview(join(dir, STAMP_FILE), input.agent_id ?? '', input.tool_name ?? '', p ? resolve(cwd, p) : null, p ? toRepoPath(root, cwd, p) : null);
  } catch (e) {
    process.stderr.write(`역할 가드: 검토 지문을 남기지 못함: ${(e as Error).message.split('\n')[0]}\n`);
  }
}

function main(): void {
  const roleName = process.argv[2] ?? '';
  let input: HookInput;
  try {
    input = JSON.parse(readFileSync(0, 'utf8')) as HookInput;
  } catch {
    process.stderr.write('역할 가드: 훅 입력을 읽지 못해 거부함\n');
    process.exit(2);
  }
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const d = decide(root, roleName, input);
  writeLog(root, roleName, input, d);
  writeReviewStamp(root, roleName, input, d);
  if (d.allow) process.exit(0);
  process.stderr.write(`역할 가드: ${d.reason}\n`);
  process.exit(2);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
