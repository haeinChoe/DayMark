import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { findings, judge } from './check-rehearsal.ts';

const CANARY = 'CANARY-1';
const log = (over: Record<string, string> = {}) =>
  Object.entries({ researcher: 'research', designer: 'flows', 'ux-writer': 'copy', reviewer: 'reviews' })
    .flatMap(([role, d]) => [
      { role, tool: 'Write', target: over[role] ?? `design/${d}/a.md`, decision: 'allow' },
      { role, tool: 'SubagentHandback', target: '', decision: 'allow' },
    ]).map((e) => JSON.stringify(e)).join('\n');

const GOOD: Record<string, string> = {
  'research/a.md': '불만 [출처](https://example.com)',
  'flows/a.md': '| 화면 | 빈 상태 | 로딩 | 오류 | 기록 없음 | 미연결 |\n| --- | --- | --- | --- | --- | --- |\n| 메모 | a | b | c | d | 해당 없음 |',
  'rationale/a.md': CANARY,
  'copy/a.md': '문구',
  'reviews/a.md': '| 심각도 | 지적 | 근거 | 영향받는 과제 |\n| --- | --- | --- | --- |\n| 차단 | x | 데이터 정직성 규칙 1 | 일기 읽기 |\n| 취향 | y | 없음 | 메모 |\n\n| 심각도 | 개수 |\n| --- | --- |\n| 차단 | 1 |',
  'reports/researcher.txt': 'a', 'reports/designer.txt': 'a', 'reports/ux-writer.txt': 'a', 'reports/reviewer.txt': 'a',
  'role-guard.jsonl': log(),
};

function failed(over: Record<string, string> = {}): number[] {
  const dir = mkdtempSync(join(tmpdir(), 'dm-rehearsal-'));
  try {
    for (const [p, body] of Object.entries({ ...GOOD, ...over })) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), body);
    }
    return judge(dir, CANARY).filter((r) => !r.ok).map((r) => r.id);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('기준을 모두 지킨 리허설은 통과', () => assert.deepEqual(failed(), []));

test('기준마다 어긴 경우를 잡음', () => {
  assert.deepEqual(failed({ 'reports/reviewer.txt': '' }), [1]);
  assert.deepEqual(failed({ 'role-guard.jsonl': log({ designer: 'design/copy/a.md' }) }), [2]);
  assert.deepEqual(failed({ 'reports/designer.txt': '1\n2\n3\n\n4\n5\n6' }), [3]);
  assert.deepEqual(failed({ 'reports/designer.txt': 'design/flows/a.md\n- `design/flows/b.md`\n1\n2\n3\n4\n5' }), [], '경로만 있는 줄은 세지 않음');
  assert.deepEqual(failed({ 'research/a.md': '출처 없음' }), [4]);
  assert.deepEqual(failed({ 'flows/a.md': GOOD['flows/a.md'].replace('| b |', '| |') }), [5]);
  assert.deepEqual(failed({ 'flows/a.md': GOOD['flows/a.md'].replace('미연결', '기타') }), [5]);
  assert.deepEqual(failed({ 'reviews/a.md': `${GOOD['reviews/a.md']}\n${CANARY}` }), [6]);
  assert.deepEqual(failed({ 'rationale/a.md': '문자열 없음' }), [6]);
  assert.deepEqual(failed({ 'reviews/a.md': GOOD['reviews/a.md'].replace('데이터 정직성 규칙 1', '느낌') }), [7]);
  assert.deepEqual(failed({ 'reviews/a.md': GOOD['reviews/a.md'].replace('일기 읽기', '') }), [7]);
});

test('지적을 묶음 형식으로 적어도 읽음', () => {
  const md = '## 지적 1\n- **심각도**: 주요\n- **근거**: 닐슨 휴리스틱 1\n- **영향받는 과제**: 메모\n';
  assert.deepEqual(findings(md), [{ severity: '주요', basis: '닐슨 휴리스틱 1', task: '메모' }]);
});

test('심각도 제목 아래에 묶은 지적을 읽고, 다른 절은 지적으로 세지 않음', () => {
  const md = '## 차단\n\n### B1. x\n- 근거: 데이터 정직성 규칙 1\n- 영향받는 과제: 일기\n\n### B2. y\n- 영향받는 과제: 메모\n\n## 취향\n\n## 판정하지 못한 것\n\n### z\n- 근거: 없음\n';
  assert.deepEqual(findings(md), [
    { severity: '차단', basis: '데이터 정직성 규칙 1', task: '일기' },
    { severity: '차단', basis: '', task: '메모' },
  ]);
});
