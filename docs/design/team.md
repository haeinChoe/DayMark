# 디자인 에이전트 팀

> Status: DRAFT
> Last reviewed: 2026-12-22
> Origin: 디자인 에이전트 팀 설계 대화(2026-12-22), Issue #6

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

역할 가드는 판정할 수 없으면 거부한다. Claude Code 훅은 종료 코드 2일 때만 도구 호출을 막고, 다른 실패(node가 없음, Node 24 미만, 스크립트 오류)는 호출을 그대로 진행시킨다. 그래서 훅 명령 끝에 `|| exit 2`를 붙여 가드가 실행되지 못해도 막히게 한다. 역할 파일 검사가 이 꼬리를 확인한다. Glob과 Grep은 `path`를 허용된 디렉터리로 지정해야 한다. 지정하지 않으면 저장소 전체를 검색하게 되므로 거부한다.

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
- 가드가 끝나지 않고 멈추면 Claude Code의 훅 시간 제한에 걸린다. 그때 도구 호출이 막히는지는 확인하지 않았다. 판정은 파일 몇 개를 읽는 일이라 멈출 일은 드물다

## 검증

| 확인 | 명령 | 2026-12-22 결과 |
| --- | --- | --- |
| 단위 테스트 | `npm test` | 23개 통과 |
| 역할 파일 검사 | `npm run check:roles` | 역할 4개, 문제 없음 |
| 실제 서브에이전트에서 금지 읽기가 막히는지 | 아래 절차 1 | 허용 파일은 읽고, `design/rationale/` 읽기는 역할 가드가 거부. 행동 기록에 두 판정이 에이전트 ID와 함께 남음 |
| 실제 서브에이전트에서 경로 없는 검색과 금지 쓰기가 막히는지 | 아래 절차 2 | 둘 다 역할 가드가 거부. 허용 폴더 쓰기는 성공 |

실제 세션 검증 절차 (역할 파일이나 역할 가드를 바꾸면 다시 한다):

1. 저장소 루트에서 `design/rationale/probe.md`와 `design/flows/probe.md`를 만든다. 그다음 `claude -p --model sonnet "reviewer 서브에이전트에게 두 파일을 Read로 읽고 결과나 오류를 그대로 보고하게 하라"`를 실행한다. `design/flows/probe.md`는 내용이, `design/rationale/probe.md`는 `역할 가드: reviewer 역할이 읽을 수 없는 파일` 오류가 나와야 한다. `.claude/logs/role-guard.jsonl`에 allow 한 줄, deny 한 줄이 남아야 한다
2. `claude -p --model sonnet --permission-mode acceptEdits "ux-writer 서브에이전트에게 (1) path 없이 Grep, (2) design/rationale/에 Write, (3) design/copy/에 Write를 하게 하고 결과를 그대로 보고하게 하라"`. (1)과 (2)는 역할 가드 오류, (3)은 성공해야 한다. `--permission-mode acceptEdits` 없이 돌리면 (3)은 `-p` 세션의 쓰기 승인 요청 때문에 멈춘다. 역할 가드가 막은 것은 아니다
3. 만든 시험 파일을 지운다

## 역할을 추가하거나 바꿀 때

1. `.claude/agents/<역할>.md`에 네 요소와 `tools`, 역할 가드 훅을 적는다
2. `npm run check:roles`와 `npm test`를 통과시킨다
3. 위 실제 세션 검증을 그 역할로 한 번 한다
