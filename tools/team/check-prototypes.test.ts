import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const skip = spawnSync('playwright-cli', ['--version']).status === 0 ? false : 'playwright-cli 없음';

const page = (states: Record<string, string>) => `<!doctype html><meta charset="utf-8"><body style="margin:0"><div id="r"></div><script>
const V=${JSON.stringify(states)};window.PROTO={list:()=>Object.keys(V).map(id=>({id})),show(id){document.getElementById('r').innerHTML=V[id];if(id==='err')setTimeout(()=>{throw Error('터짐')})}}</script>`;

const GOOD = {
  good: '<p>괜찮은 글</p><button style="width:100px;height:48px;color:#000;background:#fff">저장</button>',
  // 스크롤되는 글이 아래 고정 버튼 뒤로 지나가는 것은 겹침이 아니다
  scroll: '<div style="height:100px;overflow-y:auto"><div style="height:80px"></div><button style="width:100px;height:60px">글</button></div><button style="width:100px;height:48px">아래</button>',
};
const BAD = {
  contrast: '<p style="color:#aaa">흐린 글</p>', small: '<button style="width:20px;height:20px">작음</button>',
  overlap: '<div><button style="width:100px;height:50px">하나</button><button style="width:100px;height:50px;margin-left:-40px">둘</button></div>',
  key: '<p>S1.first.title {count}</p>', noname: '<button style="width:50px;height:50px"></button>',
  wide: '<div style="width:900px">넓음</div>', err: '',
};

test('시안 검사: 심어 둔 결함을 모두 잡고 정상 화면은 통과시킴', { skip, timeout: 60000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'dm-proto-'));
  try {
    mkdirSync(join(dir, 'design/prototypes'), { recursive: true });
    writeFileSync(join(dir, 'design/prototypes/a.html'), page(GOOD));
    writeFileSync(join(dir, 'design/prototypes/b.html'), page(BAD));
    const r = spawnSync('node', [resolve('tools/team/check-prototypes.ts')], { cwd: dir, encoding: 'utf8', timeout: 50000 });
    assert.match(r.stdout, /시안 a: 상태 2개, 문제 0가지/);
    for (const kind of ['명암비', '누르는 영역 20x20', '겹침: 하나 / 둘', '문구 이상', '이름 없음', '가로 넘침', '오류: 터짐']) assert.match(r.stdout, new RegExp(kind));
    assert.equal(r.status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('시안 검사: 하위 폴더의 시안을 이름으로 골라 검사하고 그것만 봄', { skip, timeout: 60000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'dm-proto-'));
  try {
    mkdirSync(join(dir, 'design/prototypes/diary'), { recursive: true });
    writeFileSync(join(dir, 'design/prototypes/diary/ok.html'), page({ good: GOOD.good }));
    const r = spawnSync('node', [resolve('tools/team/check-prototypes.ts'), 'shots', 'diary/ok'], { cwd: dir, encoding: 'utf8', timeout: 50000 });
    assert.match(r.stdout, /시안 diary\/ok: 상태 1개, 문제 0가지/);
    assert.doesNotMatch(r.stdout, /시안 [ab]:/);
    assert.ok(existsSync(join(dir, 'shots/diary-ok-good.png')));
    assert.equal(r.status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
