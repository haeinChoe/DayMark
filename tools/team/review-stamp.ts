// 검토 지문: 검토자가 실제로 본 산출물의 내용을 남겨, 그 뒤에 바뀌었는지 알 수 있게 한다.
// 역할 가드가 자동으로 남긴다. 사람이나 오케스트레이터가 적는 값이 아니다.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

// 검토를 받아야 하는 산출물.
export const REVIEWED = ['design/flows', 'design/copy', 'design/prototypes'];
export const STAMP_FILE = 'review-stamps.jsonl';
export const DEFAULT_STAMPS = `.claude/logs/${STAMP_FILE}`;

export type Stamp = {
  ts: string;
  kind: 'start' | 'review' | 'end';
  agent_id: string;
  tree?: string;
  fingerprint?: string;
  file?: string;
  // review에만 있다. 이번 검토를 시작한 뒤 산출물이 그대로였는가
  valid?: boolean;
};

export function git(dir: string, ...args: string[]): string {
  return execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
}

const digest = (lines: string[]) => createHash('sha256').update(lines.sort().join('\n')).digest('hex');

// 작업 폴더에 지금 있는 내용. 아직 커밋하지 않은 파일도 넣고, git이 무시하는 파일은 뺀다.
export function worktreeFingerprint(top: string): string {
  const files = git(top, 'ls-files', '-co', '--exclude-standard', '-z', '--', ...REVIEWED).split('\0').filter(Boolean);
  const lines = [...new Set(files)].filter((f) => existsSync(join(top, f))).map((f) => {
    const body = readFileSync(join(top, f));
    return `${f} ${createHash('sha1').update(`blob ${body.length}\0`).update(body).digest('hex')}`;
  });
  return digest(lines);
}

// 커밋에 들어 있는 내용. 같은 내용이면 worktreeFingerprint와 값이 같다.
export function commitFingerprint(dir: string, rev: string): string {
  const out = git(dir, 'ls-tree', '-r', '-z', '--full-tree', rev, '--', ...REVIEWED).split('\0').filter(Boolean);
  return digest(out.map((l) => {
    const [meta, path] = l.split('\t');
    return `${path} ${meta.split(' ')[2]}`;
  }));
}

export function topOf(path: string): string {
  let dir = path;
  while (!existsSync(dir) || !statSync(dir).isDirectory()) dir = dirname(dir);
  return git(dir, 'rev-parse', '--show-toplevel').trim();
}

export function readStamps(file: string): Stamp[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => {
    try {
      return [JSON.parse(l) as Stamp];
    } catch {
      return [];
    }
  });
}

function append(file: string, s: Omit<Stamp, 'ts'>): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify({ ts: new Date().toISOString(), ...s })}\n`);
}

// 지금 진행 중인 검토의 시작 기록. 보고를 돌려주면(end) 한 회차가 끝난다.
function currentStart(stamps: Stamp[], agentId: string, tree: string): Stamp | undefined {
  const mine = stamps.filter((s) => s.agent_id === agentId);
  const lastEnd = mine.map((s) => s.kind).lastIndexOf('end');
  return mine.slice(lastEnd + 1).find((s) => s.kind === 'start' && s.tree === tree);
}

const inReviewed = (rel: string) => REVIEWED.some((d) => rel === d || rel.startsWith(`${d}/`));

// 검토자의 허용된 도구 호출마다 부른다. rel은 저장소 기준 경로, abs는 실제 경로.
export function trackReview(file: string, agentId: string, tool: string, abs: string | null, rel: string | null): void {
  if (tool === 'SubagentHandback') {
    append(file, { kind: 'end', agent_id: agentId });
    return;
  }
  if (abs === null || rel === null) return;
  if (['Read', 'Glob', 'Grep'].includes(tool) && inReviewed(rel)) {
    const tree = topOf(abs);
    if (!currentStart(readStamps(file), agentId, tree)) {
      append(file, { kind: 'start', agent_id: agentId, tree, fingerprint: worktreeFingerprint(tree) });
    }
  } else if (tool === 'Write' && rel.startsWith('design/reviews/')) {
    const tree = topOf(abs);
    const fingerprint = worktreeFingerprint(tree);
    const start = currentStart(readStamps(file), agentId, tree);
    append(file, { kind: 'review', agent_id: agentId, tree, fingerprint, file: rel, valid: start?.fingerprint === fingerprint });
  }
}
