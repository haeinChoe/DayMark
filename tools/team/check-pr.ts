// PreToolUse(Bash) 훅. 고친 뒤 재검토하지 않은 산출물의 push와 PR 만들기를 막는다.
// PR을 만들 때 저장소 주인이 담당자로 지정됐는지도 본다.
// 사용: node tools/team/check-pr.ts   (훅 입력 JSON을 stdin으로 받음)
// 통과면 종료 코드 0, 막으면 이유를 stderr에 쓰고 종료 코드 2. 판정할 수 없으면 막는다.
// 켜는 법과 한계: docs/design/team.md '재검토 강제'

import { readFileSync, realpathSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commitFingerprint, DEFAULT_STAMPS, git, readStamps, REVIEWED } from './review-stamp.ts';

const BASE = 'origin/dev';
const MOVES_HEAD = /(?:^|[\s(])git(?:\s+-[Cc]\s+\S+)*\s+(?:commit|merge|rebase|pull|cherry-pick|revert|am|reset|switch|checkout)(?=\s|$)/;
const PUSH = /(?:^|[\s(])git((?:\s+-[Cc]\s+\S+)*)\s+push(?=[\s)]|$)([^)]*)/;
const PR_CREATE = /(?:^|[\s(/])gh\s+pr\s+(?:create|new)(?=[\s)]|$)([^)]*)/;

type Action = { kind: 'push' | 'pr'; dir: string; args: string[] };

// 명령에서 push와 PR 만들기를 찾는다. 따옴표 안의 글과 heredoc 본문은 명령으로 보지 않는다.
export function findActions(command: string, cwd: string): { actions: Action[]; movesHead: boolean } {
  const quoted: string[] = [];
  const text = command
    .replace(/\\\n/g, ' ')
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n(?:[\s\S]*?\n)?[ \t]*\2(?=\n|$)/g, '$3')
    .replace(/'([^']*)'|"((?:\\.|[^"\\])*)"/g, (_, a, b) => `\u0001${quoted.push(a ?? b) - 1}\u0001`);
  const restore = (s: string) => s.replace(/\u0001(\d+)\u0001/g, (_, i) => quoted[Number(i)]);
  const words = (s: string) => s.split(/\s+/).filter(Boolean).map(restore);

  let dir = cwd;
  let movesHead = false;
  const actions: Action[] = [];
  for (const part of text.split(/&&|\|\||[;|&\n]/)) {
    const cd = /^[\s(]*cd\s+([^\s)]+)/.exec(part);
    if (cd) dir = resolve(dir, restore(cd[1]));
    if (MOVES_HEAD.test(part)) movesHead = true;
    const push = PUSH.exec(part);
    if (push) {
      const c = [...push[1].matchAll(/-C\s+(\S+)/g)].reduce((d, m) => resolve(d, restore(m[1])), dir);
      actions.push({ kind: 'push', dir: c, args: words(push[2]) });
    }
    const pr = PR_CREATE.exec(part);
    if (pr) actions.push({ kind: 'pr', dir, args: words(pr[1]) });
  }
  return { actions, movesHead };
}

function option(args: string[], long: string, short: string): string[] {
  return args.flatMap((a, i) => {
    if (a === long || a === short) return args[i + 1] ? [args[i + 1]] : [];
    if (a.startsWith(`${long}=`)) return [a.slice(long.length + 1)];
    return a.startsWith(short) && !a.startsWith('--') && a.length > 2 ? [a.slice(2)] : [];
  });
}

// 올리려는 커밋. 브랜치 이름을 적지 않으면 지금 커밋이다.
function revisions(a: Action): string[] {
  if (a.kind === 'pr') {
    const head = option(a.args, '--head', '-H').map((h) => h.replace(/^[^:]*:/, ''));
    return head.length ? head : ['HEAD'];
  }
  const refs = a.args.filter((x) => !x.startsWith('-') && !/^\d*[<>]/.test(x)).slice(1).map((r) => r.replace(/^\+/, '').split(':')[0]);
  return refs.length ? refs : ['HEAD'];
}

const commonDir = (dir: string) => realpathSync(git(dir, 'rev-parse', '--path-format=absolute', '--git-common-dir').trim());

// 막을 이유를 돌려준다. 없으면 null.
export function check(root: string, command: string, cwd: string): string | null {
  const { actions, movesHead } = findActions(command, cwd);
  for (const a of actions) {
    if (commonDir(a.dir) !== commonDir(root)) continue; // 다른 저장소
    if (movesHead) return '커밋을 바꾸는 명령과 push·PR 만들기를 한 번에 하지 않는다. 커밋한 뒤 따로 실행할 것 (올릴 내용을 미리 확인할 수 없음)';
    if (a.kind === 'pr') {
      const owner = /[:/]([^/:]+)\/[^/]+$/.exec(git(a.dir, 'remote', 'get-url', 'origin').trim())?.[1];
      if (!owner) return '저장소 주인을 알아내지 못함 (origin 주소 확인)';
      const names = option(a.args, '--assignee', '-a').flatMap((n) => n.split(','));
      if (!names.includes(owner)) return `PR 담당자가 없음. --assignee ${owner} 를 붙일 것`;
    }
    for (const rev of revisions(a)) {
      const base = git(a.dir, 'merge-base', BASE, rev).trim();
      const changed = git(a.dir, 'diff', '--name-only', base, rev, '--', ...REVIEWED).split('\n').filter(Boolean);
      if (changed.length === 0) continue;
      const now = commitFingerprint(a.dir, rev);
      const reviews = readStamps(join(root, DEFAULT_STAMPS)).filter((s) => s.kind === 'review');
      if (reviews.some((s) => s.valid && s.fingerprint === now)) continue;
      const why = reviews.some((s) => s.fingerprint === now)
        ? '검토하는 동안 산출물이 바뀌어 그 검토를 인정할 수 없음'
        : '마지막 검토 뒤에 산출물이 바뀌었거나 검토한 적이 없음';
      return `재검토 필요. ${why}. 검토자(reviewer)에게 지금 내용을 검토하게 한 뒤 다시 할 것. "재검토하지 않음"이라고 적고 올리지 않는다. 이 브랜치가 바꾼 산출물 ${changed.length}개: ${changed.slice(0, 5).join(', ')}`;
    }
  }
  return null;
}

function main(): void {
  let reason: string | null;
  try {
    const input = JSON.parse(readFileSync(0, 'utf8')) as { cwd?: string; tool_input?: { command?: string } };
    const cwd = input.cwd ?? process.cwd();
    reason = check(process.env.CLAUDE_PROJECT_DIR || cwd, input.tool_input?.command ?? '', cwd);
  } catch (e) {
    reason = `확인하지 못해 막음: ${(e as Error).message.split('\n')[0]}`;
  }
  if (reason === null) process.exit(0);
  process.stderr.write(`PR 가드: ${reason}\n`);
  process.exit(2);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
