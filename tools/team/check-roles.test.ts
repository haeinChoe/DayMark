import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkRoles, checkRoleText } from './check-roles.ts';

const repo = resolve(fileURLToPath(import.meta.url), '../../..');

const VALID = `---
name: sample
description: 시험용 역할
model: sonnet
tools: Read, Write
hooks:
  PreToolUse:
    - matcher: "*"
      hooks:
        - type: command
          command: timeout -k 2 10 node "$CLAUDE_PROJECT_DIR/tools/team/role-guard.ts" sample || exit 2
          timeout: 30
dm_reads:
  - docs/design/brief.md
  - design/flows/**
dm_blind_to:
  - design/rationale/**
dm_writes:
  - design/reviews/**
dm_done_when:
  - 지적마다 근거가 있다
---
본문
`;

const check = (text: string) => checkRoleText('sample.md', text);
const swap = (from: string, to: string) => {
  assert.ok(VALID.includes(from), `시험 원본에 없는 문자열: ${from}`);
  return check(VALID.replace(from, to));
};
const has = (problems: string[], re: RegExp) => assert.ok(problems.some((p) => re.test(p)), `기대한 문제 없음 ${re}: ${problems.join(' | ')}`);

test('저장소의 역할 파일 4개가 모두 검사를 통과함', () => {
  const { roles, problems } = checkRoles(repo);
  assert.deepEqual(roles, ['designer', 'researcher', 'reviewer', 'ux-writer']);
  assert.deepEqual(problems, []);
});

test('올바른 역할은 문제 없음', () => {
  assert.deepEqual(check(VALID), []);
});

test('네 요소 중 하나라도 빠지면 실패', () => {
  has(swap('dm_reads:\n  - docs/design/brief.md\n  - design/flows/**\n', ''), /입력\(dm_reads\)/);
  has(swap('dm_blind_to:\n  - design/rationale/**\n', ''), /안 주는 입력/);
  has(swap('dm_writes:\n  - design/reviews/**\n', ''), /산출물\(dm_writes\)/);
  has(swap('dm_done_when:\n  - 지적마다 근거가 있다\n', ''), /완료 기준/);
});

test('모델, 도구, 훅 설정이 어긋나면 실패', () => {
  has(swap('model: sonnet', 'model: opus'), /sonnet/);
  has(swap('tools: Read, Write', 'tools: Read, Bash'), /허용하지 않는 도구: Bash/);
  has(swap('tools: Read, Write\n', ''), /tools 허용 목록이 없음/);
  has(swap('role-guard.ts" sample', 'role-guard.ts" other'), /role-guard\.ts sample/);
  has(swap(' || exit 2', ''), /\|\| exit 2/);
  has(swap('timeout -k 2 10 node', 'node'), /timeout/);
  has(swap('          timeout: 30\n', ''), /timeout: 초/);
  has(swap('timeout: 30', 'timeout: 12'), /timeout: 초/);
  has(swap('matcher: "*"', 'matcher: "Read"'), /matcher/);
  has(swap('hooks:\n', 'nohooks:\n'), /PreToolUse 훅이 없음/);
  has(swap('model: sonnet', 'model: sonnet\npermissionMode: plan'), /permissionMode/);
  has(swap('name: sample', 'name: other'), /파일 이름/);
});

test('경로 규칙: 산출물은 design/ 아래, 안 주는 입력은 읽기와 겹치지 않음, 상대 경로만', () => {
  has(swap('  - design/reviews/**', '  - docs/design/**'), /design\/ 아래/);
  has(swap('  - design/rationale/**', '  - design/flows/**'), /겹침/);
  has(swap('  - design/flows/**\ndm_blind_to', '  - design/**\ndm_blind_to'), /겹침/);
  has(swap('  - docs/design/brief.md', '  - ../secret.md'), /상대 경로/);
});

test('머리가 없는 파일은 실패', () => {
  has(check('본문만'), /frontmatter/);
});
