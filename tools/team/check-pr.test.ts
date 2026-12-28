import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findActions } from './check-pr.ts';
import { commitFingerprint, worktreeFingerprint } from './review-stamp.ts';

const repo = resolve(fileURLToPath(import.meta.url), '../../..');
const settings = JSON.parse(readFileSync(join(repo, 'tools/team/pr-guard.settings.json'), 'utf8'));
const HOOK: string = settings.hooks.PreToolUse[0].hooks[0].command;
const made: string[] = [];
after(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));

// 메인 폴더와 Issue 워크트리가 있는 저장소. 훅과 역할 가드를 실제 명령으로 부른다.
function setup() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'pr-guard-')));
  made.push(base);
  const main = join(base, 'main');
  const wt = join(main, '.worktrees/agent-1-x');
  const g = (dir: string, ...a: string[]) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8', stdio: 'pipe' });
  const put = (rel: string, text: string, dir = wt) => {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), text);
  };
  mkdirSync(main);
  g(main, 'init', '-q', '-b', 'dev');
  put('design/copy/strings.js', '처음', main);
  put('README.md', 'x', main);
  put('.gitignore', '.claude/logs/\n.worktrees/\n', main);
  for (const d of ['tools/team', '.claude/agents']) cpSync(join(repo, d), join(main, d), { recursive: true });
  g(main, 'add', '.');
  g(main, 'commit', '-qm', 'init');
  g(main, 'remote', 'add', 'origin', 'https://github.com/owner-x/repo.git');
  g(main, 'update-ref', 'refs/remotes/origin/dev', 'HEAD');
  g(main, 'worktree', 'add', '-q', '-b', 'agent/1-x', wt);
  const env = { ...process.env, CLAUDE_PROJECT_DIR: main, DM_GUARD_LOG: '' };
  const commit = () => { g(wt, 'add', '.'); g(wt, 'commit', '-qm', 'c'); };
  const bash = (command: string, cwd = wt, extraEnv = {}) => {
    const r = spawnSync('sh', ['-c', HOOK], { input: JSON.stringify({ tool_name: 'Bash', cwd, tool_input: { command } }), encoding: 'utf8', env: { ...env, ...extraEnv } });
    return { code: r.status, err: r.stderr };
  };
  const reviewer = (tool_name: string, tool_input = {}, agent_id = 'r1') =>
    assert.equal(spawnSync('node', [join(main, 'tools/team/role-guard.ts'), 'reviewer'], { input: JSON.stringify({ tool_name, tool_input, agent_id, cwd: wt }), encoding: 'utf8', env }).status, 0);
  const look = (id?: string) => reviewer('Read', { file_path: join(wt, 'design/copy/strings.js') }, id);
  const write = (id?: string) => reviewer('Write', { file_path: join(wt, 'design/reviews/r.md'), content: 'x' }, id);
  const done = (id?: string) => reviewer('SubagentHandback', {}, id);
  return { main, wt, g, put, commit, bash, look, write, done };
}

const PUSH = 'git push -u origin agent/1-x';
const PR = 'gh pr create --base dev --title "t" --body-file b.md';

test('검토 뒤에 고치면 push와 PR이 막히고, 재검토하면 통과', () => {
  const s = setup();
  s.put('design/copy/strings.js', '둘째');
  s.commit();
  assert.match(s.bash(PUSH).err, /재검토 필요/, '검토한 적이 없음');
  s.look(); s.write(); s.done();
  assert.equal(s.bash(PUSH).code, 0);

  s.put('design/copy/strings.js', '둘째.');
  s.commit();
  assert.equal(s.bash(PUSH).code, 2, '한 글자만 고쳐도 막힘');
  assert.equal(s.bash(`${PR} --assignee owner-x`).code, 2);

  s.look(); s.write(); s.done();
  assert.equal(s.bash(PUSH).code, 0);
  assert.equal(s.bash(`${PR} --assignee owner-x`).code, 0);
});

test('검토한 뒤 커밋해도 내용이 같으면 통과. 새 파일과 지운 파일도 내용으로 봄', () => {
  const s = setup();
  s.put('design/flows/새 문서.md', '새');
  s.look(); s.write();
  s.commit();
  assert.equal(worktreeFingerprint(s.wt), commitFingerprint(s.wt, 'HEAD'));
  assert.equal(s.bash(PUSH).code, 0);
  s.g(s.wt, 'rm', '-q', 'design/flows/새 문서.md');
  s.put('design/prototypes/a.html', 'a');
  s.commit();
  assert.equal(s.bash(PUSH).code, 2);
});

test('검토하는 동안 바뀌었거나 산출물을 보지 않은 검토는 인정하지 않음', () => {
  const s = setup();
  s.put('design/copy/strings.js', 'a');
  s.commit();
  s.write('안 봄');
  assert.equal(s.bash(PUSH).code, 2);
  s.look();
  s.put('design/copy/strings.js', 'b');
  s.commit();
  s.write();
  assert.match(s.bash(PUSH).err, /검토하는 동안/);
  s.done();
  s.look(); s.write();
  assert.equal(s.bash(PUSH).code, 0, '같은 검토자를 다시 부르면 새 회차로 봄');
});

test('산출물을 바꾸지 않은 브랜치와 검토 기록만 더한 커밋은 통과', () => {
  const s = setup();
  s.put('README.md', 'y');
  s.commit();
  assert.equal(s.bash(PUSH).code, 0);
  s.put('design/reviews/r.md', '지적 없음');
  s.commit();
  assert.equal(s.bash(PUSH).code, 0);
});

test('담당자에 저장소 주인이 없으면 PR을 막음', () => {
  const s = setup();
  s.put('README.md', 'y');
  s.commit();
  assert.match(s.bash(PR).err, /--assignee owner-x/);
  assert.equal(s.bash(`${PR} --assignee other`).code, 2);
  assert.equal(s.bash(`${PR} -a "other,owner-x"`).code, 0);
  assert.equal(s.bash(`${PR} --assignee=owner-x`).code, 0);
  assert.equal(s.bash('gh pr create --title "--assignee owner-x"').code, 2, '제목에 적은 것은 담당자가 아님');
});

test('다른 폴더에서 부르거나 다른 브랜치를 올려도 그 내용을 봄', () => {
  const s = setup();
  s.put('design/copy/strings.js', '둘째');
  s.commit();
  assert.equal(s.bash(`cd ${s.wt} && ${PUSH}`, s.main).code, 2);
  assert.equal(s.bash(`git -C "${s.wt}" push`, s.main).code, 2);
  assert.equal(s.bash('git push origin agent/1-x', s.main).code, 2);
  assert.equal(s.bash('gh pr create -a owner-x --head agent/1-x', s.main).code, 2);
});

test('커밋과 push를 한 번에 하면 막고, 관계없는 명령은 통과', () => {
  const s = setup();
  assert.match(s.bash(`git commit -qm x && ${PUSH}`).err, /한 번에/);
  assert.equal(s.bash('git status && gh pr view 1').code, 0);
  assert.equal(s.bash('git commit -m "git push 막기"').code, 0);
  assert.equal(s.bash("cat > a <<'EOF'\ngit push\nEOF\necho ok").code, 0);
});

test('판정하지 못하면 막음', () => {
  const s = setup();
  s.put('README.md', 'y');
  s.commit();
  s.g(s.main, 'update-ref', '-d', 'refs/remotes/origin/dev');
  assert.match(s.bash(PUSH).err, /확인하지 못해 막음/);
  assert.equal(s.bash(PUSH, s.wt, { CLAUDE_PROJECT_DIR: '/없는/폴더' }).code, 2, '스크립트가 없음');
  assert.equal(s.bash('ls', s.wt, { CLAUDE_PROJECT_DIR: '/없는/폴더' }).code, 0, '다른 명령은 막지 않음');
});

test('명령 해석: 묶음, 줄바꿈, 앞에 붙은 명령', () => {
  const kinds = (c: string) => findActions(c, '/r').actions.map((a) => a.kind).join();
  assert.equal(kinds('timeout 60 git push -q origin x; echo'), 'push');
  assert.equal(kinds('(cd a; git push) && gh pr create -a o'), 'push,pr');
  assert.equal(kinds('U=$(gh pr create \\\n --base dev)'), 'pr');
  assert.equal(kinds('git log --grep push; git stash list'), '');
  assert.equal(findActions('cd "a b" && git push', '/r').actions[0].dir, '/r/a b');
});
