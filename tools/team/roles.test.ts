import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirFullyAllowed, globToRegExp, matchesAny, parseFrontmatter, roleFromText } from './roles.ts';

test('globToRegExp: ** 는 여러 단계, * 는 한 단계', () => {
  assert.ok(globToRegExp('design/flows/**').test('design/flows/a.md'));
  assert.ok(globToRegExp('design/flows/**').test('design/flows/x/y/a.md'));
  assert.ok(!globToRegExp('design/flows/**').test('design/flowsx/a.md'));
  assert.ok(globToRegExp('docs/*.md').test('docs/a.md'));
  assert.ok(!globToRegExp('docs/*.md').test('docs/sub/a.md'));
  assert.ok(globToRegExp('**/x.md').test('x.md'));
  assert.ok(globToRegExp('**/x.md').test('a/b/x.md'));
  assert.ok(globToRegExp('docs/design/brief.md').test('docs/design/brief.md'));
  assert.ok(!globToRegExp('docs/design/brief.md').test('docs/design/briefXmd'), '점은 글자 그대로');
});

test('matchesAny: 패턴 중 하나라도 맞으면 참', () => {
  assert.ok(matchesAny(['a/**', 'b.md'], 'b.md'));
  assert.ok(!matchesAny(['a/**'], 'b.md'));
  assert.ok(!matchesAny([], 'b.md'));
});

test('dirFullyAllowed: /** 로 끝나는 고정 경로 아래 디렉터리만', () => {
  assert.ok(dirFullyAllowed(['design/flows/**'], 'design/flows'));
  assert.ok(dirFullyAllowed(['design/flows/**'], 'design/flows/sub'));
  assert.ok(!dirFullyAllowed(['design/flows/**'], 'design'));
  assert.ok(!dirFullyAllowed(['design/flows/**'], ''));
  assert.ok(!dirFullyAllowed(['design/*/x/**'], 'design/a/x'), '와일드카드가 있는 기준 경로는 디렉터리 허용으로 보지 않음');
  assert.ok(!dirFullyAllowed(['docs/design/brief.md'], 'docs/design'));
});

test('parseFrontmatter: 스칼라, 목록, 빈 목록, 중첩 블록', () => {
  const text = [
    '---',
    'name: reviewer',
    'description: "따옴표 값: 콜론 포함"',
    'tools: Read, Write',
    'hooks:',
    '  PreToolUse:',
    '    - matcher: "*"',
    'dm_reads:',
    '  - a/**',
    '  - "b.md"',
    'dm_blind_to: []',
    '---',
    '본문',
  ].join('\n');
  const { data, body } = parseFrontmatter(text);
  assert.equal(data.name, 'reviewer');
  assert.equal(data.description, '따옴표 값: 콜론 포함');
  assert.deepEqual(data.dm_reads, ['a/**', 'b.md']);
  assert.equal(typeof data.hooks, 'string');
  assert.equal(body, '본문');
  const role = roleFromText('reviewer', text);
  assert.deepEqual(role.tools, ['Read', 'Write']);
  assert.deepEqual(role.blindTo, []);
});

test('parseFrontmatter: 머리가 없으면 오류', () => {
  assert.throws(() => parseFrontmatter('본문만'), /frontmatter/);
});
