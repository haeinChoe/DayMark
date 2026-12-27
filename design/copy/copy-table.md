# 문구표

> Status: DRAFT
> Last reviewed: 2026-12-28
> Origin: UX 라이터 에이전트, Issue #29, Issue #31

## 파일

| 파일 | 뜻 |
| --- | --- |
| [strings.js](strings.js) | 화면 문구의 유일한 원본. `window.STRINGS`. 뒤에 앱의 문자열 리소스가 된다 |
| [sample-diary.js](sample-diary.js) | 시안에 넣는 예시 내용. `window.SAMPLE`. 앱의 문구가 아니다 |
| [glossary.md](glossary.md) | 용어집 |
| [voice-and-tone.md](voice-and-tone.md) | 말투 규칙과 금지 표현 |

## 쓰는 법

- 일반 스크립트다. 시안은 `<script src>`로 불러 `STRINGS["키"].text`를 쓰고 문구를 옮겨 적지 않는다
- 키는 `화면.상태.요소`다. `common.*`는 여러 화면이 함께 쓴다. 상태 자리가 `common`, `any`인 것은 특정 상태에 묶이지 않는다. `state` 값은 [상태 매트릭스](../flows/states.md)의 이름이다
- `{count}` 같은 중괄호는 시안이 값으로 바꾼다. 날짜는 `common.any.date`, 길이와 형식 이름은 해당 키의 글을 넣는다
- 같은 버튼(저장, 취소, 닫기, 다시 시도, 다시 저장)은 `common.any.*`를 쓴다
- `.a11y`로 끝나는 키는 화면 읽기 프로그램용이다
- 수가 0인 줄(`S3.changed.*`, `D2.common.lost*`)은 보이지 않는다
- 조건에 따라 고르는 것: D1의 `diaryKept`, `sourceKept`, `inGeneration`, D3의 `noTextMemo`, `stopsRegeneration`, 그리고 키 끝이 `NoMemo`, `NoTextMemo`, `NoQuestion`, `NoRemoved`, `NoSentence`, `Past`인 것

- 길이 안내는 하나만 보인다. 문장이 다른 길이와 글자까지 같으면 `S3.sameLength.note`, 그렇지 않고 한 페이지의 문장 수가 세 줄과 같거나 적으면 `S3.shortPage.note`(한 페이지를 볼 때), 그 밖에 메모가 적으면 `S3.fewMemos.*`
- `D1.common.photoGone`은 삭제할 메모에 사진이 있을 때 보인다
- S4에서 메모가 있는 하루 화면으로 가는 버튼은 수정한 메모면 `S4.changed.viewNow`, 그 밖에는 `S4.common.viewMemo`다. 삭제한 메모에는 두지 않는다
- `S7.common.newDiary`는 옮겨 쓰는 중에 다시 만들기가 끝났을 때 보인다
- `S7.common.formatValue`는 형식 버튼의 글이다. `{format}`에는 형식 이름 또는 `S7.noFormat.name`을 넣는다
- `S3.read.*`, `S3.edit.*`, `S3.week.*`, `S3.template.*`, `S3.amount.*`는 일기 화면 시안(`prototypes/diary/`)의 문구다
- `S3.template.*`는 템플릿(종이 다이어리의 형식: 데일리, 위클리, 프리노트) 이름이다. 템플릿마다 꾸밈이 하나다
- `S3.amount.*`는 분량(한 문장, 세 문장, 긴 글)의 문구다. 분량은 템플릿과 따로이며 모든 템플릿에서 바꾼다. 화면의 줄 수와 어긋나지 않게 줄이 아니라 문장으로 부른다
- 일기 화면 시안에서 분량에 따라 달라지는 상황은 '이 길이'를 말하는 문구(`S3.sameLength.note`, `S3.afterRemove.toast`, `S6.common.scope`, `S3.emptyBody.*`, `S3.nothingToCopy.button.a11y`) 대신 각각 `S3.amount.same`, `removedToast`, `editScope`, `empty.*`, `nothingToCopy.a11y`를 쓴다
- `S3.edit.removedToast`, `S3.read.empty.*`는 분량을 말하지 않는 문구다. 분량을 바꾸는 화면에서는 `S3.amount.removedToast`, `S3.amount.empty.*`를 쓴다
- `S4.interpreted.note`는 해석 문장의 설명이다. 직접 고친 문장의 S4에서는 '고치기 전 문장' 쪽에 둔다

## 문구를 따로 두지 않은 상태

상태 매트릭스에서 아래 상태는 새 글이 없다. 다른 상태의 문구를 그대로 쓰거나 아무것도 보이지 않는다.

- S3 '사진 없음', 질문 '건너뜀', '답 지움', '바탕 메모 수정, 삭제', '다시 만든 뒤', '질문 없음'
- S5 '작성 중', S6 '변경 있음' (`common.any.save`)
- S7 '다시 돌아옴', '다시 들어옴', '형식을 바꿨고 길이는 같음', ''형식 없음'으로 돌아감'
- '미연결', '동기화 실패' (MVP에서 발생하지 않음)

## 화면마다 중요한 문구

| 화면 | 키 | 그렇게 쓴 규칙 |
| --- | --- | --- |
| S1 | `S1.noRecord.title`, `S1.todayEmpty.title`, `S1.loadFailed.body` | 없는 것, 아직 없는 것, 확인하지 못한 것을 서로 다른 말로 쓴다 (정직성 4, 5) |
| S2 | `S2.saveFailed.body` | 오류는 입력이 남아 있다는 것까지 말한다 |
| S3 | `S3.questionEmpty.sectionTitle`, `S3.fewMemos.note` | 비운 이유가 '메모에 없어서'임을 보인다 (정직성 2) |
| S3 | `common.interpreted.mark`, `common.sourceDeleted.mark` | 짧은 표시는 누르면 S4에서 풀어 말한다 |
| S4 | `S4.interpreted.note` | '해석' 표시와 같은 낱말을 쓰고, 메모에 없는 것을 더했으며 고칠 수 있다고 말한다 (정직성 1) |
| S4 | `S4.hasPhoto.note`, `S4.failed.body` | 근거가 아닌 것을 근거처럼 보이지 않는다 (정직성 3, 6) |
| S5 | `S5.empty.note` | 답은 입력한 그대로 들어간다 (Q8) |
| S6 | `S6.common.scope` | 이 길이에만 적용된다 (Q7) |
| S7 | `S7.formatted.disclaimer`, `S7.overflow.notice` | 앱이 정한 칸이며 글을 줄이지 않는다 (Q18, Q20) |
| S8 | `S8.noRecord.status`, `S8.photoOnly.status` | 상태를 글자로 구분한다 |
| S9 | `S9.failed.body` | 다른 그림으로 바꾸지 않고 실패를 말한다 |
| D1 | `D1.common.sourceKept` | 지워도 남는 것을 먼저 알린다 (Q5) |
| D2, D3 | `D2.common.body`, `D3.common.body`, `D3.common.irreversible` | 사라지는 것과 남는 것을 모두 적는다 |

## 확인할 것

- 형식 이름 '세 줄'과 길이 이름 '세 줄'이 같다. 형식 이름은 Q17 결정이라 바꾸지 않고, 화면에서 '형식'과 '길이' 제목으로 구분한다. 테스트에서 헷갈리는지 본다
- '해석' 표시가 설명 없이 읽히는지 본다. 표시 글은 브리프의 표기라 바꾸지 않았다
