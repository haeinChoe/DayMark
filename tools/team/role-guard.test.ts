import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decide, type HookInput } from './role-guard.ts';

const repo = resolve(fileURLToPath(import.meta.url), '../../..');
const GUARD = join(repo, 'tools/team/role-guard.ts');

const call = (role: string, tool: string, toolInput: Record<string, unknown>, extra: Partial<HookInput> = {}) =>
  decide(repo, role, { tool_name: tool, tool_input: toolInput, cwd: repo, ...extra });
const allowed = (d: ReturnType<typeof decide>) => d.allow;
const read = (role: string, p: string) => call(role, 'Read', { file_path: p.startsWith('/') ? p : join(repo, p) });

test('검토자: 산출물과 기준은 읽고, 설계 의도와 리서치는 못 읽음', () => {
  assert.ok(allowed(read('reviewer', 'docs/design/brief.md')));
  assert.ok(allowed(read('reviewer', 'design/flows/screens.md')));
  assert.ok(allowed(read('reviewer', 'design/checks/contrast.json')));
  assert.ok(!allowed(read('reviewer', 'design/rationale/why.md')));
  assert.ok(!allowed(read('reviewer', 'design/research/insights.md')));
  assert.ok(!allowed(read('reviewer', 'CLAUDE.md')));
});

test('UX 라이터: 시안과 설계 의도를 못 읽음', () => {
  assert.ok(allowed(read('ux-writer', 'design/flows/state-matrix.md')));
  assert.ok(!allowed(read('ux-writer', 'design/prototypes/a/index.html')));
  assert.ok(!allowed(read('ux-writer', 'design/rationale/why.md')));
});

test('리서처: 우리 산출물을 못 읽음. 디자이너: 설계 의도를 읽음', () => {
  assert.ok(allowed(read('researcher', 'docs/design/brief.md')));
  assert.ok(!allowed(read('researcher', 'design/flows/screens.md')));
  assert.ok(allowed(read('designer', 'design/rationale/why.md')));
});

test('상대 경로는 cwd 기준으로 풀고, 상위 경로로 빠져나가면 거부', () => {
  assert.ok(allowed(call('reviewer', 'Read', { file_path: 'design/flows/a.md' })));
  assert.ok(!allowed(call('reviewer', 'Read', { file_path: 'design/flows/../rationale/a.md' })));
  assert.ok(!allowed(call('reviewer', 'Read', { file_path: '../outside.md' })));
  assert.ok(!allowed(call('reviewer', 'Read', { file_path: '/etc/passwd' })));
  assert.ok(!allowed(call('reviewer', 'Read', {})), 'file_path가 없으면 거부');
});

test('메인 폴더에서 시작한 세션: 워크트리 안의 경로도 같은 규칙으로 판정 (Issue #15)', () => {
  const root = mkdtempSync(join(tmpdir(), 'dm-guard-wt-'));
  try {
    cpSync(join(repo, '.claude/agents'), join(root, '.claude/agents'), { recursive: true });
    const wt = join(root, '.worktrees/agent-1-x');
    mkdirSync(join(wt, 'design/rationale'), { recursive: true });
    mkdirSync(join(wt, 'design/flows'), { recursive: true });
    symlinkSync(join(wt, 'design/rationale'), join(wt, 'design/flows/link'));
    // 세션이 메인 폴더에 있을 때와 워크트리로 옮겼을 때 모두 확인
    for (const cwd of [root, wt]) {
      const run = (role: string, tool: string, ti: Record<string, unknown>) =>
        decide(root, role, { tool_name: tool, tool_input: ti, cwd }).allow;
      assert.ok(run('reviewer', 'Read', { file_path: join(wt, 'docs/design/brief.md') }));
      assert.ok(run('reviewer', 'Grep', { pattern: 'x', path: join(wt, 'design/flows') }));
      assert.ok(run('reviewer', 'Write', { file_path: join(wt, 'design/reviews/r1.md') }));
      assert.ok(!run('reviewer', 'Read', { file_path: join(wt, 'design/rationale/why.md') }), '설계 의도');
      assert.ok(!run('reviewer', 'Read', { file_path: join(wt, 'design/flows/link/why.md') }), '심볼릭 링크 우회');
      assert.ok(!run('reviewer', 'Read', { file_path: `${wt}/design/flows/../rationale/why.md` }), '상위 경로 우회');
      assert.ok(!run('reviewer', 'Write', { file_path: join(wt, 'design/flows/a.md') }), '남의 산출물');
      assert.ok(!run('designer', 'Write', { file_path: join(wt, '.claude/agents/designer.md') }), '역할 정의');
      assert.ok(!run('designer', 'Write', { file_path: join(wt, 'tools/team/role-guard.ts') }), '강제 장치');
      for (const p of [wt, join(root, '.worktrees')]) assert.ok(!run('designer', 'Grep', { pattern: 'x', path: p }), '워크트리 전체 검색');
    }
    assert.ok(decide(root, 'reviewer', { tool_name: 'Read', tool_input: { file_path: 'docs/design/brief.md' }, cwd: wt }).allow, '워크트리 cwd 기준 상대 경로');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('쓰기는 자기 산출물 폴더에만', () => {
  assert.ok(allowed(call('reviewer', 'Write', { file_path: join(repo, 'design/reviews/r1.md') })));
  assert.ok(!allowed(call('reviewer', 'Write', { file_path: join(repo, 'design/flows/a.md') })));
  assert.ok(allowed(call('designer', 'Edit', { file_path: join(repo, 'design/prototypes/a/index.html') })));
  assert.ok(!allowed(call('designer', 'Write', { file_path: join(repo, 'design/copy/strings.md') })));
  assert.ok(!allowed(call('ux-writer', 'Write', { file_path: join(repo, 'docs/design/brief.md') })));
  assert.ok(!allowed(call('designer', 'NotebookEdit', { notebook_path: join(repo, 'x.ipynb') })));
});

test('Glob과 Grep은 허용된 디렉터리를 path로 지정해야 함', () => {
  assert.ok(!allowed(call('reviewer', 'Grep', { pattern: 'x' })), 'path가 없으면 저장소 전체 검색이 되므로 거부');
  assert.ok(allowed(call('reviewer', 'Grep', { pattern: 'x', path: join(repo, 'design/flows') })));
  assert.ok(!allowed(call('reviewer', 'Grep', { pattern: 'x', path: join(repo, 'design') })));
  assert.ok(!allowed(call('reviewer', 'Grep', { pattern: 'x', path: repo })));
  assert.ok(allowed(call('reviewer', 'Grep', { pattern: 'a..b', path: join(repo, 'design/copy') })), 'Grep의 정규식 pattern에는 .. 이 있어도 됨');
  assert.ok(allowed(call('reviewer', 'Grep', { pattern: 'x', path: join(repo, 'docs/design/brief.md') })), '허용된 파일 하나는 검색 가능');
  assert.ok(allowed(call('reviewer', 'Glob', { pattern: '**/*.md', path: join(repo, 'design/copy') })));
  assert.ok(!allowed(call('reviewer', 'Glob', { pattern: '../rationale/**', path: join(repo, 'design/copy') })));
  assert.ok(!allowed(call('reviewer', 'Glob', { pattern: '/etc/*', path: join(repo, 'design/copy') })));
  assert.ok(!allowed(call('reviewer', 'Grep', { pattern: 'x', glob: '../**', path: join(repo, 'design/copy') })));
});

test('Bash와 모르는 도구는 거부, 경로 없는 웹 도구는 허용', () => {
  assert.ok(!allowed(call('designer', 'Bash', { command: 'cat design/rationale/a.md' })));
  assert.ok(!allowed(call('designer', 'mcp__x__y', {})));
  assert.ok(!allowed(call('designer', '', {})));
  assert.ok(allowed(call('researcher', 'WebSearch', { query: 'diary app reviews' })));
});

test('서브에이전트의 보고 도구(SubagentHandback)는 모든 역할에 허용 (Issue #11)', () => {
  for (const role of ['researcher', 'designer', 'ux-writer', 'reviewer']) {
    assert.ok(allowed(call(role, 'SubagentHandback', { report: '요약 다섯 줄' })), role);
  }
  // 이름이 비슷한 다른 도구는 계속 거부
  assert.ok(!allowed(call('reviewer', 'subagenthandback', {})));
  assert.ok(!allowed(call('reviewer', 'SubagentHandbackX', {})));
});

test('역할 정의를 읽지 못하거나 실행 중인 에이전트가 다르면 거부', () => {
  assert.ok(!allowed(read('no-such-role', 'docs/design/brief.md')));
  assert.ok(!allowed(read('../reviewer', 'docs/design/brief.md')));
  assert.ok(!allowed(call('reviewer', 'Read', { file_path: join(repo, 'docs/design/brief.md') }, { agent_type: 'designer' })));
  assert.ok(allowed(call('reviewer', 'Read', { file_path: join(repo, 'docs/design/brief.md') }, { agent_type: 'reviewer' })));
});

test('심볼릭 링크로 허용 폴더를 우회하지 못함, 보호 경로는 어떤 역할도 못 씀', () => {
  const root = mkdtempSync(join(tmpdir(), 'role-guard-'));
  try {
    cpSync(join(repo, '.claude/agents'), join(root, '.claude/agents'), { recursive: true });
    mkdirSync(join(root, 'design/flows'), { recursive: true });
    mkdirSync(join(root, 'design/rationale'), { recursive: true });
    writeFileSync(join(root, 'design/rationale/secret.md'), '의도');
    symlinkSync(join(root, 'design/rationale'), join(root, 'design/flows/sneaky'));
    symlinkSync('/etc', join(root, 'design/flows/out'));
    const r = (p: string) => decide(root, 'reviewer', { tool_name: 'Read', tool_input: { file_path: join(root, p) }, cwd: root });
    assert.ok(!r('design/flows/sneaky/secret.md').allow, '링크를 따라가면 design/rationale');
    assert.ok(!r('design/flows/out/passwd').allow, '링크를 따라가면 저장소 밖');

    writeFileSync(join(root, '.claude/agents/greedy.md'), [
      '---', 'name: greedy', 'tools: Write', 'dm_reads:', '  - "**"', 'dm_writes:', '  - "**"', '---', '',
    ].join('\n'));
    const w = (p: string) => decide(root, 'greedy', { tool_name: 'Write', tool_input: { file_path: join(root, p) }, cwd: root });
    assert.ok(w('design/x.md').allow);
    for (const p of ['.claude/agents/reviewer.md', 'tools/team/role-guard.ts', '.git/config', '.github/x.yml', 'package.json']) {
      assert.ok(!w(p).allow, `보호 경로: ${p}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('훅으로 실행: 허용은 종료 코드 0, 거부는 2와 이유, 입력이 깨지면 2. 판정마다 행동 기록을 남김', () => {
  const dir = mkdtempSync(join(tmpdir(), 'role-guard-log-'));
  const log = join(dir, 'guard.jsonl');
  try {
    const run = (role: string, stdin: string) =>
      spawnSync(process.execPath, [GUARD, role], { input: stdin, encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: repo, DM_GUARD_LOG: log } });
    const ok = run('reviewer', JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'docs/design/brief.md') }, cwd: repo, agent_type: 'reviewer', agent_id: 'a1' }));
    assert.equal(ok.status, 0, ok.stderr);
    const no = run('reviewer', JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'design/rationale/a.md') }, cwd: repo }));
    assert.equal(no.status, 2);
    assert.match(no.stderr, /역할 가드: reviewer 역할이 읽을 수 없는 파일: design\/rationale\/a\.md/);
    const web = run('researcher', JSON.stringify({ tool_name: 'WebSearch', tool_input: { query: 'diary app reviews' }, cwd: repo }));
    assert.equal(web.status, 0, web.stderr);
    const bad = run('reviewer', '{깨진 JSON');
    assert.equal(bad.status, 2);

    const entries = readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.equal(entries.length, 3, '입력이 깨진 호출은 판정 전에 거부되어 기록 없음');
    assert.deepEqual(
      entries.map((e) => [e.role, e.tool, e.decision]),
      [['reviewer', 'Read', 'allow'], ['reviewer', 'Read', 'deny'], ['researcher', 'WebSearch', 'allow']],
    );
    assert.equal(entries[0].agent_id, 'a1');
    assert.equal(entries[0].target, join(repo, 'docs/design/brief.md'));
    assert.match(entries[1].reason, /design\/rationale\/a\.md/);
    assert.equal(entries[2].target, 'diary app reviews');

    const off = spawnSync(process.execPath, [GUARD, 'reviewer'], {
      input: JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'docs/design/brief.md') }, cwd: repo }),
      encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: repo, DM_GUARD_LOG: 'off' },
    });
    assert.equal(off.status, 0);
    assert.equal(readFileSync(log, 'utf8').trim().split('\n').length, 3, 'off 면 기록하지 않음');

    writeFileSync(join(dir, 'afile'), '');
    const unwritable = spawnSync(process.execPath, [GUARD, 'reviewer'], {
      input: JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'design/rationale/a.md') }, cwd: repo }),
      encoding: 'utf8', timeout: 10000,
      env: { ...process.env, CLAUDE_PROJECT_DIR: repo, DM_GUARD_LOG: join(dir, 'afile', 'x.jsonl') },
    });
    assert.equal(unwritable.status, 2, '기록에 실패해도 판정은 그대로');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// 역할 파일에 적힌 훅 명령을 Claude Code처럼 셸로 그대로 실행한다.
function hookCommand(role: string): string {
  const text = readFileSync(join(repo, '.claude/agents', `${role}.md`), 'utf8');
  const m = /^\s+command:\s+(.*)$/m.exec(text);
  assert.ok(m, `${role}: 훅 명령을 찾지 못함`);
  return m[1];
}
const ROLES = ['researcher', 'designer', 'ux-writer', 'reviewer'];
const nodeDir = dirname(process.execPath);

test('훅 명령: 가드가 정상이면 허용과 거부를 그대로 전달', () => {
  for (const role of ROLES) {
    const run = (file: string) => spawnSync('/bin/sh', ['-c', hookCommand(role)], {
      input: JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, file) }, cwd: repo }),
      encoding: 'utf8', env: { PATH: `${nodeDir}:/usr/bin:/bin`, CLAUDE_PROJECT_DIR: repo, DM_GUARD_LOG: 'off' },
    });
    const ok = run('docs/design/brief.md');
    assert.equal(ok.status, 0, `${role}: ${ok.stderr}`);
    const no = run('.claude/agents/reviewer.md');
    assert.equal(no.status, 2, `${role}: 역할 파일은 어떤 역할도 못 읽음`);
  }
});

test('훅 명령: node가 없거나 가드를 실행하지 못하면 종료 코드 2로 막음 (fail closed)', () => {
  const input = JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'docs/design/brief.md') }, cwd: repo });
  const empty = mkdtempSync(join(tmpdir(), 'role-guard-empty-'));
  try {
    for (const role of ROLES) {
      const noNode = spawnSync('/bin/sh', ['-c', hookCommand(role)], { input, encoding: 'utf8', env: { PATH: '/nonexistent', CLAUDE_PROJECT_DIR: repo } });
      assert.equal(noNode.status, 2, `${role}: node가 없을 때 ${noNode.status}`);
      const noScript = spawnSync('/bin/sh', ['-c', hookCommand(role)], { input, encoding: 'utf8', env: { PATH: `${nodeDir}:/usr/bin:/bin`, CLAUDE_PROJECT_DIR: empty } });
      assert.equal(noScript.status, 2, `${role}: 가드 스크립트가 없을 때 ${noScript.status}`);
    }
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test('훅 명령: 가드가 멈추면 셸 timeout 이 끊고 종료 코드 2로 막음 (Claude Code 시간 제한보다 먼저)', async () => {
  // 동기 코드에서 멈춘 가드. 가드 안의 타이머로는 끊을 수 없는 경우.
  const hung = mkdtempSync(join(tmpdir(), 'role-guard-hung-'));
  mkdirSync(join(hung, 'tools/team'), { recursive: true });
  writeFileSync(join(hung, 'tools/team/role-guard.ts'), 'process.on("SIGTERM", () => {});\nwhile (true) {}\n');
  const input = JSON.stringify({ tool_name: 'Read', tool_input: { file_path: join(repo, 'docs/design/brief.md') }, cwd: repo });
  const runAsync = (role: string) => new Promise<{ role: string; code: number | null; ms: number }>((done) => {
    const started = Date.now();
    // 자기 프로세스 그룹으로 띄워, 안전 장치가 셸 아래의 멈춘 node까지 한꺼번에 끊을 수 있게 한다.
    const child = spawn('/bin/sh', ['-c', hookCommand(role)], {
      detached: true, stdio: ['pipe', 'ignore', 'ignore'],
      env: { PATH: `${nodeDir}:/usr/bin:/bin`, CLAUDE_PROJECT_DIR: hung },
    });
    // 셸 timeout 이 없으면 끝나지 않으므로, 테스트가 멈추지 않게 25초에 그룹 전체를 끊고 실패로 기록한다.
    const safety = setTimeout(() => { try { process.kill(-child.pid!, 'SIGKILL'); } catch {} }, 25000);
    child.on('exit', (code) => {
      clearTimeout(safety);
      try { process.kill(-child.pid!, 'SIGKILL'); } catch {} // 남은 자식 정리
      done({ role, code, ms: Date.now() - started });
    });
    child.stdin.end(input);
  });
  try {
    const results = await Promise.all(ROLES.map(runAsync));
    for (const r of results) {
      assert.equal(r.code, 2, `${r.role}: 멈춘 가드의 종료 코드 ${r.code}`);
      assert.ok(r.ms < 20000, `${r.role}: ${r.ms}ms. 훅 timeout: 30초 안에 끝나야 함`);
    }
  } finally {
    rmSync(hung, { recursive: true, force: true });
  }
});
