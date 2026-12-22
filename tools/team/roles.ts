// 역할 파일(.claude/agents/<역할>.md)을 읽고, 역할의 경로 규칙을 판정하는 공용 모듈.
// 역할 파일 머리(frontmatter)의 dm_ 키는 Claude Code가 무시하고 이 도구만 읽는다.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const AGENTS_DIR = '.claude/agents';

export type Frontmatter = Record<string, string | string[]>;

export type Role = {
  name: string;
  reads: string[];
  writes: string[];
  blindTo: string[];
  doneWhen: string[];
  tools: string[];
  raw: Frontmatter;
  frontmatterText: string;
};

// 이 저장소의 역할 파일이 쓰는 YAML의 부분집합만 읽는다:
// 맨 앞 열의 `키: 값`, 그리고 `키:` 아래 `  - 항목` 목록.
// 그 밖의 중첩 블록(hooks 등)은 원문 문자열로만 남긴다.
export function parseFrontmatter(text: string): { data: Frontmatter; body: string; frontmatterText: string } {
  const normalized = text.replace(/\r\n/g, '\n');
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(normalized);
  if (!match) throw new Error('frontmatter가 없음 (파일 맨 앞의 --- 블록)');
  const [, fm, body] = match;
  const lines = fm.split('\n');
  const data: Frontmatter = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const key = /^([A-Za-z_][\w-]*):(?:\s+(.*))?$/.exec(line);
    if (!key) { i++; continue; }
    const name = key[1];
    const value = (key[2] ?? '').trim();
    i++;
    if (value !== '') { data[name] = unquote(value); continue; }
    const block: string[] = [];
    while (i < lines.length && (lines[i].startsWith(' ') || lines[i].trim() === '')) {
      if (lines[i].trim() !== '') block.push(lines[i]);
      i++;
    }
    const items = block.map((l) => /^\s+-\s+(.*)$/.exec(l));
    if (block.length > 0 && items.every(Boolean)) {
      data[name] = items.map((m) => unquote((m as RegExpExecArray)[1].trim()));
    } else if (block.length === 0) {
      data[name] = [];
    } else {
      data[name] = block.join('\n');
    }
  }
  return { data, body, frontmatterText: fm };
}

function unquote(v: string): string {
  if (v === '[]') return v;
  const q = /^(["'])(.*)\1$/.exec(v);
  return q ? q[2] : v;
}

function asList(v: string | string[] | undefined): string[] {
  if (v === undefined) return [];
  if (Array.isArray(v)) return v;
  if (v === '[]') return [];
  return [v];
}

export function roleFromText(name: string, text: string): Role {
  const { data, frontmatterText } = parseFrontmatter(text);
  const tools = typeof data.tools === 'string' ? data.tools.split(',').map((t) => t.trim()).filter(Boolean) : asList(data.tools);
  return {
    name,
    reads: asList(data.dm_reads),
    writes: asList(data.dm_writes),
    blindTo: asList(data.dm_blind_to),
    doneWhen: asList(data.dm_done_when),
    tools,
    raw: data,
    frontmatterText,
  };
}

export function loadRole(root: string, name: string): Role {
  if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`역할 이름이 올바르지 않음: ${name}`);
  const text = readFileSync(join(root, AGENTS_DIR, `${name}.md`), 'utf8');
  return roleFromText(name, text);
}

// 저장소 루트 기준 상대 경로 패턴. `**`는 여러 단계 경로, `*`는 한 단계 안의 문자열.
export function globToRegExp(pattern: string): RegExp {
  let re = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i];
    if (c === '*' && pattern[i + 1] === '*') {
      if (pattern[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
    } else if (c === '*') {
      re += '[^/]*';
    } else if (c === '?') {
      re += '[^/]';
    } else {
      re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${re}$`);
}

export function matchesAny(patterns: string[], relPath: string): boolean {
  return patterns.some((p) => globToRegExp(p).test(relPath));
}

// 디렉터리 검색(Glob, Grep)을 허용해도 되는지: 그 디렉터리 아래가 통째로 허용된 경우만.
// 예: 패턴 `design/flows/**` 는 `design/flows` 와 그 하위 디렉터리를 허용한다.
export function dirFullyAllowed(patterns: string[], relDir: string): boolean {
  return patterns.some((p) => {
    if (!p.endsWith('/**')) return false;
    const base = p.slice(0, -3);
    if (base.includes('*')) return false;
    return relDir === base || relDir.startsWith(`${base}/`);
  });
}
