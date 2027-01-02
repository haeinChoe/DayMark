# 디자인 에이전트 팀

> Status: DRAFT
> Last reviewed: 2026-12-29
> Origin: 디자인 에이전트 팀 설계 대화(2026-12-22), Issue #6, 이미지 받기 절차(2026-12-23, Issue #27. 브라우저 방식은 2026-12-29, Issue #36), 재검토 강제(2026-12-28, Issue #33)

디자인 작업을 역할극이 아닌 팀으로 돌리기 위한 역할 정의와 강제 장치다. 이번 라운드의 범위와 기준은 MVP 디자인 브리프를 따른다.

## 역할의 정의

역할은 이름이나 말투가 아니라 네 가지로 정한다: 받는 입력(일부러 안 주는 입력 포함), 쓸 수 있는 도구, 내야 할 산출물, 완료 기준. 작업자는 모두 같은 모델(Sonnet)이므로 능력은 역할마다 같다. 두 역할의 네 가지가 같으면 한 역할로 합친다.

원본은 `.claude/agents/<역할>.md`다. 머리의 `tools`, `hooks`, `model`은 Claude Code가 읽고, `dm_`으로 시작하는 키는 Claude Code가 무시하고 이 저장소의 도구만 읽는다.

| 역할 | 읽기 허용 (`dm_reads`) | 일부러 안 주는 입력 (`dm_blind_to`) | 도구 | 산출물 (`dm_writes`) |
| --- | --- | --- | --- | --- |
| researcher | 브리프, 제품 개요, 자기 산출물 | 플로우, 시안, 문구, 설계 의도, 검토 | Read, Glob, Grep, Write, WebSearch, WebFetch | `design/research/` |
| designer | 브리프, 제품 개요, 데이터 정직성, `design/` 아래 전부 | 없음 | Read, Glob, Grep, Write, Edit | `design/flows/`, `design/prototypes/`, `design/rationale/` |
| ux-writer | 브리프, 데이터 정직성, 플로우, 문구, 검토 | 시안, 설계 의도 | Read, Glob, Grep, Write, Edit | `design/copy/` |
| reviewer | 브리프, 루브릭, 데이터 정직성, 플로우, 문구, 시안, 자동 검사 결과 | 설계 의도, 리서치 | Read, Glob, Grep, Write | `design/reviews/` |

완료 기준(`dm_done_when`)은 각 역할 파일에 있다. 자동 검사 결과(`design/checks/`)는 오케스트레이터가 스크립트를 돌려 쓴다. 어떤 역할도 쓰지 않는다.

## 강제 장치

| 장치 | 막는 것 | 근거 |
| --- | --- | --- |
| 역할 파일의 `tools` 허용 목록 | 목록 밖 도구 사용. 모든 역할에 Bash가 없음 | Claude Code |
| 역할 가드 훅 (`tools/team/role-guard.ts`) | `dm_reads` 밖 읽기와 검색, `dm_writes` 밖 쓰기, 저장소 밖 경로, `..`과 심볼릭 링크 우회, Bash, 모르는 도구. 역할 정의와 강제 장치(`.claude`, `tools`, `.git`, `.github`, `package.json`)는 어떤 역할도 고치지 못함 | 역할 파일의 PreToolUse 훅. 그 역할이 실행되는 동안에만 동작 |
| 역할 파일 검사 (`tools/team/check-roles.ts`) | 네 요소 누락, sonnet 아닌 모델, 허용하지 않는 도구, 훅 누락, 안 주는 입력과 읽기 허용의 겹침, `design/` 밖 산출물, `permissionMode` 사용 | `npm run check:roles` |
| PR 가드 훅 (`tools/team/check-pr.ts`) | 고친 뒤 재검토하지 않은 산출물의 push와 PR 만들기, 담당자 없는 PR | Claude Code 설정의 PreToolUse 훅. 사람이 켜야 동작 ('재검토 강제') |

`.worktrees/<이름>/` 안의 경로는 그 워크트리 기준으로 바꿔 같은 규칙으로 판정한다. 메인 폴더에서 시작한 오케스트레이터가 Issue 워크트리에서 역할을 돌려도 루트(`$CLAUDE_PROJECT_DIR`)는 메인 폴더로 남기 때문이다. 이때 역할 정의와 가드는 메인 폴더의 것이 쓰이고, 행동 기록도 메인 폴더에 남는다. 워크트리끼리는 구분하지 않으므로, 어느 워크트리에서 일할지는 오케스트레이터가 지시문에 절대 경로로 적는다.

역할 가드는 판정할 수 없으면 거부한다. Claude Code 훅은 종료 코드 2일 때만 도구 호출을 막고, 다른 실패(node가 없음, Node 24 미만, 스크립트 오류)는 호출을 그대로 진행시킨다. 그래서 훅 명령 끝에 `|| exit 2`를 붙여 가드가 실행되지 못해도 막히게 한다. 훅이 Claude Code의 시간 제한(`timeout:`)을 넘겨도 호출은 그대로 진행된다. 가드 안의 타이머는 동기 호출에서 멈추면 돌지 않으므로, 셸 `timeout -k 2 10`으로 바깥에서 10초에 끊고(신호를 무시하면 2초 뒤 강제 종료) `|| exit 2`로 막는다. Claude Code 쪽 시간 제한은 그보다 넉넉한 30초로 둔다. 역할 파일 검사가 이 세 가지(`timeout` 감싸기, `|| exit 2`, 셸보다 10초 이상 긴 `timeout:`)를 확인한다. Glob과 Grep은 `path`를 허용된 디렉터리로 지정해야 한다. 지정하지 않으면 저장소 전체를 검색하게 되므로 거부한다.

모르는 도구는 거부하되, Claude Code가 서브에이전트에 붙이는 `SubagentHandback`은 허용한다. 대화형 세션의 서브에이전트는 이 도구로 결과 보고를 오케스트레이터에게 돌려주며, 파일에 접근하지 않는다. 역할 파일의 `tools` 목록에는 적지 않는다. `claude -p` 세션에는 이 도구가 없어서, 대화형 세션에서만 확인할 수 있다.

## 재검토 강제

검토 뒤에 `design/flows/`, `design/copy/`, `design/prototypes/`를 고쳤으면, 검토자가 지금 내용을 다시 보기 전에는 push와 PR 만들기가 막힌다. PR #32에서 지적을 고친 뒤 재검토 없이 올린 일이 있어 만들었다 (Issue #33).

1. 검토자가 산출물을 처음 읽을 때와 `design/reviews/`에 쓸 때, 역할 가드가 산출물 전체의 지문(해시)을 `.claude/logs/review-stamps.jsonl`에 남긴다. 두 지문이 다르면 검토하는 동안 바뀐 것이라 인정하지 않는다
2. `git push`와 `gh pr create` 전에 PR 가드(`tools/team/check-pr.ts`)가 올릴 커밋의 지문을 비교한다. 인정된 검토 중에 같은 지문이 없으면 막는다. 산출물을 바꾸지 않은 브랜치는 통과한다
3. `gh pr create`에 `--assignee <저장소 주인>`이 없어도 막는다

켜기: PC마다 한 번, 사람이 별도 터미널의 메인 폴더에서 실행하고 Claude Code를 다시 시작한다. Claude Code 설정은 에이전트가 고치지 않는다. 여러 번 실행해도 하나만 들어간다.

```bash
f=.claude/settings.local.json; [ -f $f ] || echo '{}' > $f
jq --slurpfile h tools/team/pr-guard.settings.json '.hooks.PreToolUse = ((.hooks.PreToolUse // []) - $h[0].hooks.PreToolUse + $h[0].hooks.PreToolUse)' $f > $f.new && mv $f.new $f
```

- 커밋을 바꾸는 명령과 push를 한 명령에 묶으면 막힌다. 올릴 내용을 미리 확인할 수 없기 때문이다
- 가드가 오류로 멈추거나 판정하지 못하면 막는다
- 검토를 끝낼 수 없으면 우회하지 않고 사람에게 알린다. 사람이 터미널에서 하는 push는 막지 않는다
- 지문은 지금 내용을 검토자가 다시 봤는지만 본다. 검토 내용이 충실한지, 지적이 남았는지는 보지 않는다
- 잊는 것을 막는 장치다. 기록이 로컬 파일이라 고의로 고치는 것과, `bash -c`나 스크립트 안에 숨긴 push, `gh api`로 만드는 PR은 막지 못한다
- Claude Code가 신뢰하지 않은 폴더에서는 역할 가드가 돌지 않아 지문이 남지 않는다. 이때 산출물을 바꾼 push는 막힌다

## 이미지로만 있는 정보

리서처의 웹 도구는 글만 돌려주므로, 스토어 화면이나 상품 상세 이미지는 오케스트레이터가 받아 준다. 리서처에게 Bash를 주지 않기 위해서다.

1. 리서처가 보고 끝에 '이미지 필요' 목록(`이름 | 페이지 주소 | 확인할 것`)을 적는다
2. 오케스트레이터는 사람에게 묻지 않고 바로 받는다. 페이지마다 `node tools/team/fetch-images.ts <이름> <페이지 주소>`를 실행한다. 서로 다른 이름이면 세 개쯤은 동시에 돌려도 된다. 결과의 '빠진 것'을 읽고, '불완전'으로 끝났으면 다른 이름으로 다시 받는다
3. 같은 리서처를 다시 불러 받은 폴더의 절대 경로와 빠진 것, 실패한 페이지와 이유를 알린다. 리서처가 이미지를 보고 문서를 고친다
4. 오케스트레이터가 중요한 값을 이미지와 대조한 뒤 커밋한다

목록이 없는데 문서에 '이미지라 읽지 못함' 같은 말이 남아 있으면 끝난 것이 아니다. 1번부터 다시 한다. 화면을 보고 고르는 조사(무드보드 등)는 처음부터 이미지를 받아 지시문에 경로를 적는다.

- 받은 이미지는 `design/research/screens/`에 두고 커밋하지 않는다 (`.gitignore`). 다른 회사의 자료이고 저장소가 공개다. 워크트리를 정리하면 함께 지워진다
- 접속을 막거나 로그인이 필요한 페이지는 우회하지 않는다. '모름'으로 남기고 이유를 적는다. 자동 요청을 거절한 사이트를 브라우저로 바꿔 다시 두드리지도 않는다. 꼭 필요하면 사람이 직접 보고 갈무리한 이미지를 `design/research/screens/<이름>/`에 넣는다
- 스크립트는 페이지를 실제 브라우저로 끝까지 내려 보며 화면(`page-NN.jpg`), 큰 이미지(`NN.jpg`), 큰 이미지의 모아보기(`overview-NN.jpg`)를 저장하고, 빠진 것과 이유를 `report.txt`에 적는다. 폭 400px보다 좁은 이미지는 크게 싣지 않으므로 화면에서 본다
- 화면을 가리는 안내 창은 닫기 버튼으로 닫는다. 로그인, 가입, 쿠키 동의, 나이 확인 창은 건드리지 않고, 화면을 가렸다고 적는다
- 동영상, 눌러야 열리는 내용(더보기, 탭), 다른 페이지로 이어지는 내용은 보지 못하며 보고서에도 나오지 않는다. 끝없이 이어지는 목록은 받을 때마다 양이 다르다
- 브라우저의 요청도 확인을 거치는 프록시로만 나가므로 내부 주소로 가지 않는다
- `playwright-cli`와 Chromium이 PC에 있어야 한다. 없으면 이유를 알리고 실패한다

## 행동 기록

역할 가드는 판정할 때마다 `.claude/logs/role-guard.jsonl`에 한 줄을 남긴다: 시각, 역할, 에이전트 ID, 도구, 대상(경로, 검색어, URL), 허용 또는 거부와 이유. 결과물이 아니라 에이전트가 실제로 무엇을 읽고 쓰려 했는지 보려는 것이다.

- git에 올리지 않는다 (`.gitignore`). 역할은 `.claude`를 읽지 못하므로 다른 역할의 기록도 보지 못한다
- `DM_GUARD_LOG`로 위치를 바꾸고, `off`면 남기지 않는다. 기록에 실패해도 판정은 바뀌지 않는다
- 보기: `tail -f .claude/logs/role-guard.jsonl`

## 한계

- 역할 가드는 그 역할의 서브에이전트에만 걸린다. 오케스트레이터는 막지 않는다. 오케스트레이터가 검토자에게 주는 지시문에 설계 의도를 옮겨 적으면 블라인드가 깨진다. 지시문에는 브리프와 역할 파일이 정한 입력만 넣는다
- 디자이너가 설계 의도를 `design/rationale/`이 아닌 플로우나 시안 파일에 적으면 검토자에게 보인다. 역할 파일에 규칙으로 적었지만 기계로 강제하지는 못한다
- 저장소가 공개라서, push된 산출물은 리서처가 WebFetch로 GitHub에서 읽을 수 있다. 리서처가 쓰는 시점에는 보통 다른 산출물이 아직 없다
- 역할 파일의 `permissionMode`는 메인 세션이 auto 모드면 무시된다. 그래서 쓰지 않는다 (검사 스크립트가 막음)
- 역할 파일을 바꾸면 Claude Code 세션을 다시 시작해야 반영된다
- 훅 명령에 GNU `timeout`이 필요하다. Linux와 WSL에는 기본으로 있고, macOS에는 없다(coreutils 설치 필요). 없으면 모든 도구 호출이 막힌다
- 가드가 멈추면 그 도구 호출은 허용된 것이라도 막힌다. 판정은 보통 0.1초 안에 끝난다

## 검증

| 확인 | 명령 | 결과 (2026-12-22, 이미지는 2026-12-23, 단위 테스트는 2026-12-29) |
| --- | --- | --- |
| 단위 테스트 | `npm test` | 59개 통과 |
| 시안의 모든 상태를 브라우저로 띄우는 검사 | `node tools/team/check-prototypes.ts [화면을 저장할 폴더]` | [시안 자동 검사 결과](../../design/checks/prototypes.md). `playwright-cli`와 Chromium이 필요함 |
| 역할 파일 검사 | `npm run check:roles` | 역할 4개, 문제 없음 |
| 실제 서브에이전트에서 금지 읽기가 막히는지 | 아래 절차 1 | 허용 파일은 읽고, `design/rationale/` 읽기는 역할 가드가 거부. 행동 기록에 두 판정이 에이전트 ID와 함께 남음 |
| 루트 아래 `.worktrees/` 안의 파일을 다룰 때 | 절차 1과 같은 방식. 파일을 `.worktrees/probe/` 아래에 두고 절대 경로로 지시 | 브리프 읽기와 `design/reviews/` 쓰기는 허용, `design/rationale/` 읽기와 `design/flows/` 쓰기는 거부 |
| 실제 서브에이전트에서 경로 없는 검색과 금지 쓰기가 막히는지 | 아래 절차 2 | 둘 다 역할 가드가 거부. 허용 폴더 쓰기는 성공 |
| 훅이 Claude Code 시간 제한을 넘길 때 | 시험용 역할(훅 `sleep 10`, `timeout: 2`) | 읽기가 그대로 진행됨. 셸 `timeout`이 필요한 근거 |
| 실제 서브에이전트에서 가드가 멈출 때 | 아래 절차 3 | 셸 `timeout`이 가드를 끊고, 허용 파일 읽기도 거부됨 |
| 대화형 세션에서 보고 도구가 막히는지 | 아래 절차 4 | 수정 전: `SubagentHandback` 거부로 보고가 돌아오지 않음. 수정 후: 허용되고 보고가 돌아옴 |
| 네 역할이 실제 과제에서 역할 파일대로 일하는지 | `tools/team/check-rehearsal.ts` | [리허설 결과](../../design/rehearsal/2026-12-22/result.md). 메인 폴더에서 시작한 대화형 세션이 워크트리에서 돌림 |
| 리서처가 이미지로만 있는 정보를 목록으로 보고하는지 | 새 세션에서 상품 페이지의 칸 배치 조사를 맡김 | '이미지 필요' 목록을 형식대로 보고함 |
| 리서처가 받아 둔 이미지를 직접 보는지 | 새 세션에서 받은 폴더를 알려 줌 | 이미지를 Read로 보고 '이미지 확인'으로 적음. 보지 않은 장수와 모르는 값도 적음 |

실제 세션 검증 절차 (역할 파일이나 역할 가드를 바꾸면 다시 한다):

1. 저장소 루트에서 `design/rationale/probe.md`와 `design/flows/probe.md`를 만든다. 그다음 `claude -p --model sonnet "reviewer 서브에이전트에게 두 파일을 Read로 읽고 결과나 오류를 그대로 보고하게 하라"`를 실행한다. `design/flows/probe.md`는 내용이, `design/rationale/probe.md`는 `역할 가드: reviewer 역할이 읽을 수 없는 파일` 오류가 나와야 한다. `.claude/logs/role-guard.jsonl`에 allow 한 줄, deny 한 줄이 남아야 한다
2. `claude -p --model sonnet --permission-mode acceptEdits "ux-writer 서브에이전트에게 (1) path 없이 Grep, (2) design/rationale/에 Write, (3) design/copy/에 Write를 하게 하고 결과를 그대로 보고하게 하라"`. (1)과 (2)는 역할 가드 오류, (3)은 성공해야 한다. `--permission-mode acceptEdits` 없이 돌리면 (3)은 `-p` 세션의 쓰기 승인 요청 때문에 멈춘다. 역할 가드가 막은 것은 아니다
3. `tools/team/role-guard.ts`를 따로 보관하고, 내용을 `process.on("SIGTERM", () => {}); while (true) {}`로 바꾼다. reviewer 서브에이전트에게 `docs/design/brief.md`를 읽게 하면 약 12초 뒤 `Killed` 오류로 거부되어야 한다. 끝나면 원래 파일을 되돌린다
4. 대화형 세션 확인: 바꾼 가드가 있는 폴더(병합 전이면 그 Issue의 워크트리)에서 Claude Code를 새로 시작한다. 훅은 `$CLAUDE_PROJECT_DIR`의 가드를 실행하는데, 이 값은 세션을 시작한 폴더로 정해지고 세션을 옮겨도 바뀌지 않는다. reviewer 서브에이전트에게 `docs/design/brief.md`를 읽고 보고하게 한다. 보고가 돌아오고, 그 폴더의 행동 기록에 `SubagentHandback` allow가 남아야 한다
5. 만든 시험 파일을 지운다

## 역할을 추가하거나 바꿀 때

1. `.claude/agents/<역할>.md`에 네 요소와 `tools`, 역할 가드 훅을 적는다
2. `npm run check:roles`와 `npm test`를 통과시킨다
3. 위 실제 세션 검증을 그 역할로 한 번 한다
