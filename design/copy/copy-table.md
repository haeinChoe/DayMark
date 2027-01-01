# 문구표

> Status: DRAFT
> Last reviewed: 2027-01-01
> Origin: UX 라이터 에이전트, Issue #29, Issue #31, Issue #35, Issue #38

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
- `{count}` 같은 중괄호는 시안이 값으로 바꾼다. 날짜는 `common.any.date`, 분량과 템플릿 이름은 해당 키의 글을 넣는다
- 같은 버튼(저장, 취소, 닫기, 다시 시도, 다시 저장, 맞아요, 다시 찍기, 다시 보내기, 기본 템플릿으로, 옮겨 쓰기, 다 옮겼어요 등)은 `common.any.*`를 쓴다. 템플릿, 쪽, 칸의 쓰임, 줄 수, 요일은 `common.template.*`, `common.page.*`, `common.use.*`, `common.lines.*`, `common.weekday.*`를 쓴다. 데일리, 위클리, 프리노트는 `S3.template.*`를 쓴다
- `.a11y`로 끝나는 키는 화면 읽기 프로그램용이다
- 수가 0인 줄(`S3.changed.*`, `D2.common.lost*`)은 보이지 않는다
- 조건에 따라 고르는 것: D1의 `diaryKept`, `sourceKept`, `inGeneration`, D3의 `noTextMemo`, `stopsRegeneration`, 그리고 키 끝이 `NoMemo`, `NoTextMemo`, `NoQuestion`, `NoRemoved`, `NoSentence`, `Past`인 것

- 분량 안내는 하나만 보인다. 문장이 다른 분량과 글자까지 같으면 `S3.sameLength.note`, 그렇지 않고 긴 글의 문장 수가 세 문장 분량과 같거나 적으면 `S3.shortPage.note`(긴 글을 볼 때), 그 밖에 메모가 적으면 `S3.fewMemos.*`
- `D1.common.photoGone`은 삭제할 메모에 사진이 있을 때 보인다
- S4에서 메모가 있는 하루 화면으로 가는 버튼은 수정한 메모면 `S4.changed.viewNow`, 그 밖에는 `S4.common.viewMemo`다. 삭제한 메모에는 두지 않는다
- `S7.common.newDiary`는 옮겨 쓰는 중에 다시 만들기가 끝났을 때 보인다
- `S7.common.formatValue`는 템플릿 버튼의 글이다. `{format}`에는 템플릿 이름을 넣는다. 처음 상태는 `S7.noFormat.name`(프리노트)이다. 키 이름의 `length`, `format`은 분량과 템플릿을 가리킨다
- `S3.read.*`, `S3.edit.*`, `S3.week.*`, `S3.template.*`, `S3.amount.*`는 일기 화면 시안(`prototypes/diary/`)의 문구다
- `S3.template.*`는 템플릿(데일리, 위클리, 프리노트) 이름이다. 템플릿마다 꾸밈이 하나다
- `S3.amount.*`는 분량(한 문장, 세 문장, 긴 글)의 문구다. 분량은 템플릿과 따로이며 모든 템플릿에서 바꾼다. 화면의 줄 수와 어긋나지 않게 줄이 아니라 문장으로 부른다
- 일기 화면 시안에서 분량에 따라 달라지는 상황은 `S3.sameLength.note`, `S3.afterRemove.toast`, `S6.common.scope`, `S3.emptyBody.*`, `S3.nothingToCopy.button.a11y` 대신 각각 `S3.amount.same`, `removedToast`, `editScope`, `empty.*`, `nothingToCopy.a11y`를 쓴다
- `S3.edit.removedToast`, `S3.read.empty.*`는 분량을 말하지 않는 문구다. 분량을 바꾸는 화면에서는 `S3.amount.removedToast`, `S3.amount.empty.*`를 쓴다
- `S4.interpreted.note`는 해석 문장의 설명이다. 직접 고친 문장의 S4에서는 '고치기 전 문장' 쪽에 둔다

### S1, S3, S10~S24, N1

- S3에 S19에서 들어왔으면 뒤로 버튼의 글은 `S3.common.backToCopy`다
- `S1.permission.*`는 첫 메모를 저장한 화면(S1, S13, S19)에서 한 번 보인다
- `common.template.laterNote`는 `common.any.useBasic` 가까이에 둔다(처음 시작할 때만)
- S12, S13, S14의 `common.any.useBasic`은 템플릿이 없을 때만 보인다. 있으면 대신 `common.any.toMyDiary`다
- `S12.shoot.title*`은 찍는 쪽이 이번 주 쪽(`Week`), 나머지 쪽(`Left`), 더할 쪽(`More`)인지에 따라 고른다
- 사진 확인에서 흐림이나 손글씨가 있으면 `S12.blurry.*`, `S12.handwriting.title`, `body`를 함께 보인다. 고른 사진이면 다시 하는 버튼은 `S12.picked.again`이다
- `S14.confirm.summary*`는 하나만 보인다. 요일과 줄 수를 아는지, 칸마다 줄 수가 같은지, 날짜 칸이 있는지로 고른다
- `S14.linesRange.blocked`는 '맞아요'를 눌렀을 때 값이 범위 밖이면 `S14.linesRange.body` 뒤에 보인다
- `S14.uncertain.covered`, `faintLine`은 칸마다 이유에 맞는 것 하나를 보인다
- `common.any.calculatedDate`는 앱이 계산한 날짜 옆의 표시(S17, S19, S21, S22)이고 `common.any.dateCalculated`는 그 설명이다
- `S17.noRecord.*`는 채울 일기가 하나도 없을 때 칸마다 줄과 함께 보인다. 칸 안에 지어낸 글을 넣지 않는다
- `S17.basic.note`와 기본 템플릿의 S19에는 `S7.formatted.disclaimer`를 함께 보인다. 기본 템플릿이면 `common.any.paperDiffers`를 두지 않는다
- S18의 `S18.pending.*`는 미룬 항목이 있는 것만 보인다
- `S16.later.body`와 `S18.pending.note`('정하지 않아도 옮겨 쓸 수 있어요')는 찍어 만든 템플릿에 하루 일기 칸(쓰임이 하루 일기이고 요일이 있는 칸)이 있을 때만 쓴다. 하나도 없으면 대신 `common.diaryBox.need`를 보인다. S17은 `S17.noDiaryBox.body`다
- S18의 `S18.ready.addPage`(월간 쪽 더하기) 곁에는 나머지 쪽이 남아 있으면 `S18.ready.leftAndMonth`, 아니면 `S18.ready.monthOnly`를 둔다. 남아 있을 때 `S18.pending.leftPage`의 버튼은 `common.any.shootLeft`와 `common.any.onePageOnly`다. S14 '한쪽만 찍힘'에도 `common.any.onePageOnly`를 둔다
- `S21.notMonth.body`는 나머지 쪽이 남아 있으면 `S21.notMonth.bodyLeft`로 바꾼다
- '나머지 쪽이 남음'은 찍어 만든 템플릿에서 펼친 면의 한쪽만 읽었을 때만이다. 어느 쪽을 먼저 찍었는지, 다른 쪽이 사진에 일부 보였는지 따지지 않는다. 기본 템플릿, 두 쪽을 다 읽은 템플릿, `common.any.onePageOnly`로 답한 템플릿에는 해당하지 않는다. 나머지 쪽이 있다고 단정하지 않고 '있으면'이라고 쓴다. 위의 나머지 쪽 문구와 버튼은 이 조건에서만 쓴다
- S19에서 그날 요일의 칸이 없거나 못 찾으면 제목은 `common.any.date`이고 본문은 아래 넷 가운데 하나다
  - '그날의 칸 없음: 일기 있음': `S19.noDayBoxDiary.body`, 버튼 `S1.hasDiary.view`
  - '그날의 칸 없음: 메모만': `S19.memoOnly.title`과 `S19.noDayBoxMemo.body`. `S19.memoOnly.body`는 칸이 없다는 말과 어긋나므로 쓰지 않는다. 버튼 `S1.hasMemo.make`
  - '그날의 칸 없음: 그 밖의 날': 그날의 상태 말(`S1.noRecord.title`, `S19.photoOnly.title`, `S1.todayEmpty.title`, `common.any.futureDay` 등)과 `S19.noDayBoxOther.body`. 남아 있다는 말과 '일기 보기'를 두지 않는다. 오늘이고 메모가 없으면 버튼 `S1.common.newMemo`를 둔다
  - '그날의 칸 못 찾음: 요일 모르는 칸 있음': 그날의 상태 말과 `S19.noWeekdayMatch.body`, 버튼 `S19.noWeekdayMatch.set`. 일기가 있으면 `S1.hasDiary.view`, 메모만 있으면 `S1.hasMemo.make`, 오늘이고 메모가 없으면 `S1.common.newMemo`도 둔다
- '칸 없는 날: 만드는 중, 실패, 문장 없음'은 칸이 있는 날의 같은 상태 문구에 `S19.noDayBoxOther.body`(칸을 못 찾았으면 `S19.noWeekdayMatch.body`와 `S19.noWeekdayMatch.set`)를 덧붙인다
- 위 다섯 상태 모두 `common.any.fixBoxes`와, 나머지 쪽이 남아 있으면 `common.any.shootLeft`를 함께 둔다
- 위 다섯 상태 모두 `S19.common.stopHere`를 두고, 마지막 날이면 대신 `common.any.finishCopy`를 둔다
- S19 '시작하는 날'은 건너뛴 앞 날을 `S19.start.skipped`로, 칸이 없어 건너뛴 날을 `S19.start.skippedNoBox`로 알린다
- '만들던 템플릿이 있음'은 S10, S18, S19에서 템플릿 사진을 찍으러 가기 전에 묻는다. `common.draft.exists`와 버튼 `common.any.resume`, `common.any.shootNew`, `common.any.prev`를 쓴다. 만들던 것은 새 사진을 보낸 때에 지워진다
- `S3.hasDiary.unansweredCount`는 저장한 템플릿이 있고 답하지 않은 질문이 있을 때 옮겨 쓰기 버튼 옆에 둔다
- `S17.replacedBasic.body`는 찍어 만든 템플릿을 저장했을 때만 보인다. 기본 템플릿끼리 바꾸면 `S17.basicChanged.body`다
- 찍어 만든 템플릿에 하루 일기 칸이 없으면 S17 저장 직후의 버튼은 `common.any.fixBoxes`와 `S17.saved.viewMyDiary`이고 `common.diaryBox.need`를 함께 보인다. 하루 일기 칸 조건은 기본 템플릿(데일리, 위클리, 프리노트)에 걸지 않는다
- `S11.declinedKept.notice`는 템플릿이 있는 사람이 동의를 거절하고 S18로 돌아왔을 때 한 번 보인다
- `S12.picked.*`는 카메라로 찍은 사진과 갤러리에서 고른 사진이 함께 쓴다. 다시 하는 버튼은 찍은 사진이면 `common.any.retake`, 고른 사진이면 `S12.picked.again`이다
- `S17.noRecord.body`는 메모도 일기도 없을 때, `S17.noDiary.body`는 메모는 있고 일기가 없을 때다. 두 경우 모두 `S17.noRecord.size*`를 함께 쓴다
- `S19.start.skipped`의 `{status}`에는 건너뛴 날의 상태 이름을 넣는다
- S18의 옮겨 쓰기 버튼은 이번 주면 `common.any.copyWeek`, 이전 주면 `S18.prevWeek.copy`다
- 첫 주에서 `common.any.prevWeek`는 비활성이고 `common.any.prevWeekDisabled.a11y`를 읽는다
- `common.any.finishCopy`는 S19에서 그 주의 마지막 날에만, 그 전에는 `S19.common.stopHere`다. S22에서는 늘 `common.any.finishCopy`다
- `S19.end.toWeek`는 S23에서 들어온 경우, `common.any.toMyDiary`는 그 밖의 경우다
- `S21.month.yearMonth`는 사진에서 읽었을 때, `pickedYearMonth`는 사용자가 고르거나 고쳤을 때다
- `common.saveFailed.template`는 S14 합치기, S15, S16, S18 줄 수, S19 고침, S20의 저장 실패에 함께 쓴다. 버튼은 `common.any.retry`와 그 화면에서 돌아가는 버튼이다
- `N1.sentNoMemo.*`와 `N1.sentAboutMemo.*`는 그날 메모 유무와 물을 이유에 따라 하나만 보낸다. `{memo}`는 사용자가 직접 쓴 메모 그대로이며, 비서가 전한 메모는 넣지 않는다. 내용을 숨기면 `N1.hidden.title`만 보인다
- 주기가 주말이면 저녁 질문 대신, 그 주에 만든 일기가 있으면 `N1.weekend.*`, 글 메모만 있으면 `N1.weekendNoDiary.*`를 보낸다. 둘 다 없으면 보내지 않는다
- 시각을 고르는 곳(S1, S24)은 `common.notification.*`, `common.any.pickTime`, `common.any.skip`을 쓴다

### 비서 연결 (S25~S29, D4와 기존 화면의 새 상태)

- 플로우 문서의 '받은 기록', '확인할 기록'은 화면에서 '받은 내용', '확인할 내용'이다. 상태 이름(`state` 값)은 플로우 문서 그대로다. '기록'은 '기록 없음'에만 남긴다
- `common.assistant.markFrom`은 알게 된 곳이 있을 때만 쓴다. 없으면 `common.assistant.mark`다. 시각은 비서가 적은 것만 `{time}`에 넣는다
- `common.assistant.wrote`, `wroteNote`는 비서가 적은 글이 있을 때만 S2, S4, S29에 보인다
- S1 '확인할 기록 있음': `common.assistant.toCheckCount`, `S1.toCheck.note`, `common.any.review`. '아직 오지 않음'(오늘에만): `common.assistant.notYet`, `common.assistant.manage`, `S1.common.newMemo`. '받아 오지 못함': `common.assistant.fetchFailed`, `fetchFailedNote`, `fetchAgain`
- S3 '확인할 기록 있음': `common.assistant.toCheckCount`, `S1.uncheckedMake.note`, `common.any.review`
- S22 '안 한 일 메모뿐': `S22.notDoneOnly.body`, `S22.manyMemos.pick`, 메모 곁에 `common.assistant.notDone`
- 받아 오지 못한 채 끊은 날에는 `common.assistant.fetchAgain`을 두지 않는다
- S8, S19, S23의 날짜 상태는 `common.assistant.toCheck`다. 다른 상태가 있으면 함께 보인다
- 연결한 뒤의 날에 메모, 사진, 일기가 없고 받아 오지 못했으면 '기록 없음' 문구를 쓰지 않는다. 목록(S8, S23)과 `S19.start.skipped`의 `{status}`는 `common.assistant.fetchFailedStatus`, 그날의 화면(S1, S19)은 `common.assistant.fetchFailed`, `fetchFailedNote`, `fetchAgain`, S22에서 건너뛰면 `S22.skipFetchFailed.body`다
- 주소나 번호의 복사 실패는 `S25.copyFailed.body`와 `common.any.copyAgain`이다. S27 '복사함', '복사 실패'의 버튼도 `common.any.copyAgain`이다
- `S26.enter.appNameLabel` 아래에 앱이 알려 준 이름을 그대로 보이고, 바로 곁에 `appNameNote`를 둔다
- `S1.permission.assistant`와 `S24.default.checkNote`는 연결했을 때만 보인다. `S1.permission.assistant`는 `S1.permission.body` 뒤에 둔다
- N1 '보냄: 기록 확인'에서 내용을 숨기면 `N1.sentCheck.title`만 보인다
- `D1.common.assistantReturn`은 확인한 비서의 내용에서 생긴 메모를 삭제할 때만 보인다
- S25의 맡아 두는 곳과 보관 기간의 값은 `S11.beforeConsent.undecided`, 기간의 이름은 `S11.beforeConsent.retentionLabel`을 함께 쓴다
- S25 '끊은 직후'는 `S25.disconnected.*` 아래에 `S25.intro.*`를 보인다. 확인하지 않은 내용이 남아 있으면 `common.assistant.toCheckCount`와 `common.any.review`(S29)를 함께 보인다
- `S27.guide.prompt`의 `\n`은 줄바꿈이다. 복사하면 전체가 그대로 들어간다
- S28 '아직 오지 않음'은 `S28.notYet.body`, '온 적 있음'은 `S28.received.last`다. '받아 오지 못함'에서 전에 알던 때가 있을 때만 `S28.received.last`와 `S28.fetchFailed.lastNote`를 보인다
- S29의 날짜 묶음 제목은 `common.any.date`다. 버튼은 `common.any.correct`, `edit`, `remove`, `undo`, `save`, `cancel`, `exit`, 일기는 `S1.hasMemo.make`, `S1.hasDiary.view`를 쓴다
- 복사 버튼은 `common.any.copyText`다. `common.any.copy`는 '옮겨 쓰기'다

| 화면 | 키 | 그렇게 쓴 규칙 |
| --- | --- | --- |
| S1, S28 | `common.assistant.notYet`, `S28.notYet.body`, `common.assistant.fetchFailed` | 온 것이 없는 것과 확인하지 못한 것을 다른 말로 쓰고, 모르는 이유는 말하지 않는다 (정직성 5) |
| S25, S29 | `S25.intro.check`, `S29.pending.note` | 비서가 잘못 보낼 수 있음을 숨기지 않고, 고른 것만 메모가 된다고 말한다 (정직성 1) |
| S26 | `S26.enter.*` | 허락하는 것과 하지 않는 것을 나누고, 내가 시작하지 않은 연결은 거절하라고 평범하게 말한다 |
| S27 | `S27.guide.unknown` | 예약이 걸렸다고 말하지 않는다 |
| S29 | `S29.planned.question` | 했다고 암시하지 않고 묻는다 |

## 문구를 따로 두지 않은 상태

상태 매트릭스에서 아래 상태는 새 글이 없다. 다른 상태의 문구를 그대로 쓰거나 아무것도 보이지 않는다.

- S3 '사진 없음', 질문 '건너뜀', '답 지움', '바탕 메모 수정, 삭제', '다시 만든 뒤', '질문 없음'
- S5 '작성 중', S6 '변경 있음' (`common.any.save`)
- S7 '다시 돌아옴', '다시 들어옴', '템플릿을 바꿨고 분량은 같음', '프리노트로 바꿈'
- '연결하지 않음'(미연결)은 S25 '시작 안내'와 들어가는 곳 `common.assistant.entry`로만 보인다. 다른 화면에 상태 문구를 두지 않는다. '받아 오지 못함'(동기화 실패)은 `common.assistant.fetchFailed`다
- S25 '준비 중', S28 '로딩', S29 '로딩'의 버튼과 글 (`common.any.cancel`, `common.any.loading`), S25 '실패'와 S26 '실패'의 버튼 (`common.any.retry`), S26 '막힘', '번호 만료'의 본문 (`common.assistant.getNewCode`, `common.any.close`)
- S1 '알림 권한 허용' (`common.notification.pickTitle`, `common.any.pickTime`, `common.any.skip`), '알림 시각 안 고름' (`common.notification.needTime`), '알림 권한 거절' (있던 화면으로 돌아감). S1의 템플릿 상태 버튼은 `common.any.viewReading`, `common.any.review`, `common.any.resume`
- S10, S18의 '이어서 하기' 버튼 (`common.any.resume`)
- S16 '하루 일기 칸 없음'의 안내 (`common.diaryBox.need`)
- S17 '템플릿 바꾸기'의 선택지와 설명, '기본 템플릿'의 선택지 (`S3.template.*`, `S7.picker.fullPageDesc`, `weeklyDesc`, `noneDesc`)
- S18 '하루 일기 칸 없음' (`common.diaryBox.need`, `common.any.setDiaryBox`), '글씨 크기 고르기' (`common.font.*`, `S17.fontPicked.small`, `medium`, `large`), 템플릿 바꾸기 버튼 (`common.any.changeTemplate`)
- S19 '데일리 템플릿', '프리노트 템플릿' (`S3.template.*`, `S7.formatted.disclaimer`), '글씨 크기 고르기' (`common.font.*`, `S17.fontPicked.small`, `medium`, `large`, `common.any.edit`)
- S24 '시각 정하기 전' (`common.notification.needTime`, `common.any.pickTime`), '알림을 켬' (`common.notification.pickTitle`, `common.any.pickTime`, `common.any.skip`)
- N1 '시각 안 고름' (보내지 않음)
- S10 'S18, S23에서 옴' (`common.any.back.a11y`)
- S11 '동의함' (S12로 이동)
- S12 '권한 없음', '인터넷 없음'의 버튼 (`common.any.useBasic`, `toMyDiary`, `resend`)
- S13 '메모 저장 실패' (`S2.saveFailed.body`, `common.any.saveAgain`), '나가서 기다리기', '다 읽음' (다음 화면으로 이동). 읽는 중의 메모 입력과 버튼은 `S2.empty.placeholder`, `S1.common.newMemo`
- S14 '줄 수를 적고 맞아요' (다음 화면), '합치기 저장 실패' (`common.saveFailed.template`)
- S15 '저장 실패' (`common.saveFailed.template`, `common.any.goBack`)
- S16 '저장 실패' (`common.saveFailed.template`), '이름 없는 칸 없음' (S16을 건너뜀)
- S17 '칸 크게 보기' (`common.any.date`, `common.use.*`, `common.lines.*`, `common.any.editBox`, `common.any.close`), '넘침' (`common.lines.overflow`), '나중에 정한 칸' (`common.use.undecided`)
- S18 '정할 것 없음' (영역을 두지 않음), '줄 수 넣기' (`S14.noLines.question`, `S14.linesRange.body`, `common.any.useLineCount`), '줄 수 저장 실패' (`common.saveFailed.template`)
- S19 '일기 있음' (`S7.common.title`, `common.length.*`, `common.*` 표시), '마지막 날' (`common.any.finishCopy`), '일기 만드는 중' (`S1.generating.status`, 단추 `S1.generating.open`), '일기 만들기 실패' (`S3.generateFailed.*`, `common.any.retry`), '만들 문장 없음'의 버튼 (`S1.noSentence.make`), '기록 없음' (`S1.noRecord.title`), '아직 메모 없음' (`S1.todayEmpty.title`, `S1.common.newMemo`), '아직 오지 않은 날' (`common.any.futureDay`), '멈춤' (`S23.paused.mark`, `common.any.continueCopy`)
- S19 '종이와 달라요'의 '줄 수' 선택지 (`common.lines.label`), '줄 수 입력' (`S15.lineInput.a11y`, `S14.linesRange.body`, `common.any.edit`), '날짜 고르기' (`common.weekday.*`, `common.any.edit`), '고침 저장 실패' (`common.saveFailed.template`)
- S20 '있어요', '비어 있어요', '나중에' (결과는 S19, S18의 문구), '저장 실패' (`common.saveFailed.template`)
- S21 '확실하지 않은 칸' (`S14.uncertain.*`), '줄 수 모름'의 질문 (`S14.noLines.title`, `S14.noLines.question`), '저장 실패' (`S3.saveFailed.body`, `common.any.saveAgain`)
- S22 '줄 수 모름' (`S17.noLines.body`), '날짜' (`common.any.calculatedDate`), '넘침' (`common.lines.overflow`), '종이와 달라요' (S21 '줄 수 고치기'), '로딩' (`S1.loading.status`), '불러오기 실패'의 제목 (`S1.loadFailed.title`)
- S23 '이전 주' (`common.any.prevWeek`, `nextWeek`), '일기 없는 날', '만드는 중, 실패' (`S8.*.status`, `S1.noRecord.title`), '아직 메모 없음, 오지 않은 날' (`S1.todayEmpty.title`, `common.any.futureDay`), '로딩' (`common.any.loading`), '불러오기 실패'의 본문 (`S8.loadFailed.body`)
- S24 '로딩' (`common.any.loading`), 불러오기 실패의 버튼 (`common.any.retry`)
- N1 '답 안 함', '날짜가 바뀜', '보내지 않는 날', '알림 꺼짐' (아무것도 보이지 않음), '메모 질문을 끔' (`S24.default.memoQuestion*`)

## 화면마다 중요한 문구

| 화면 | 키 | 그렇게 쓴 규칙 |
| --- | --- | --- |
| S1 | `S1.noRecord.title`, `S1.todayEmpty.title`, `S1.loadFailed.body` | 없는 것, 아직 없는 것, 확인하지 못한 것을 서로 다른 말로 쓴다 (정직성 4, 5) |
| S1 | `S1.permission.body` | 권한을 묻기 전에 무엇이 언제 오는지 말한다 |
| S2 | `S2.saveFailed.body` | 오류는 입력이 남아 있다는 것까지 말한다 |
| S3 | `S3.questionEmpty.sectionTitle`, `S3.fewMemos.note` | 비운 이유가 '메모에 없어서'임을 보인다 (정직성 2) |
| S3 | `common.interpreted.mark`, `common.sourceDeleted.mark` | 짧은 표시는 누르면 S4에서 풀어 말한다 |
| S4 | `S4.interpreted.note` | '해석' 표시와 같은 낱말을 쓰고, 메모에 없는 것을 더했으며 고칠 수 있다고 말한다 (정직성 1) |
| S4 | `S4.hasPhoto.note`, `S4.failed.body` | 근거가 아닌 것을 근거처럼 보이지 않는다 (정직성 3, 6) |
| S5 | `S5.empty.note` | 답은 입력한 그대로 들어간다 (Q8) |
| S6 | `S6.common.scope` | 지금 분량에만 적용된다 (Q7) |
| S7 | `S7.formatted.disclaimer`, `S7.overflow.notice` | 앱이 정한 칸이며 글을 줄이지 않는다 (Q18, Q20) |
| S8 | `S8.noRecord.status`, `S8.photoOnly.status` | 상태를 글자로 구분한다 |
| S9 | `S9.failed.body` | 다른 그림으로 바꾸지 않고 실패를 말한다 |
| S10 | `S10.first.makeMine`, `common.template.laterNote` | 화면으로 가는 '내 다이어리로'와 다른 말로 쓰고, 기본 템플릿이 막다른 선택이 아님을 말한다 |
| S11 | `S11.beforeConsent.*` | 보내는 것과 보내지 않는 것을 나눠 적고, 정하지 않은 것은 지어내지 않는다 |
| S12 | `S12.picked.body`, `S12.handwriting.body`, `S12.offline.body` | 무엇이 보내지는지, 아직 보내지 않았는지를 말한다 |
| S13 | `S13.reading.stopNote` | 그만둬도 되돌릴 수 없는 것을 미리 말한다 |
| S14 | `S14.confirm.summary*`, `S14.confirm.aiNote` | 종이와 맞춰 볼 수 있는 말로, 모르는 것은 모른다고 한다 |
| S16 | `S16.beforePick.title`, `S16.beforePick.body` | 답을 암시하지 않고 묻는다. 이름이 없다고 단정하지 않고 찾지 못했다고 말한다 |
| S17 | `S17.noRecord.body`, `S17.basic.note` | 넣을 것이 없으면 지어내지 않고, 내 다이어리에서 읽지 않은 것을 밝힌다 (정직성 6) |
| S18 | `S18.pending.note` | 완성률 없이 무엇이 비는지만 말한다 |
| S19 | `S19.end.body`, `common.lines.overflow`, `common.any.calculatedDate` | 종이의 내용은 모르고, 글은 줄이지 않고, 계산한 날짜는 계산했다고 말한다 |
| S20 | `S20.ask.question` | 사진으로 알 수 없는 것은 묻는다 |
| S21 | `S21.kind.guess`, `S21.notMonth.body`, `S21.noMonth.body` | 짐작은 짐작이라 쓰고, 할 수 없는 것은 할 수 없다고 말하고, 달을 지어내지 않는다 |
| S22 | `S22.oneMemo.note`, `S22.skip*` | 일기가 아니라 메모 원문임을 말하고, 건너뛴 날의 상태를 구분한다 |
| S23 | `S23.lastDay.body` | 옮겨 썼다고 표시하지 않는다 |
| S24 | `S24.noPermission.body` | 앱 설정과 휴대폰 설정 가운데 어디서 꺼졌는지 구분한다 |
| N1 | `N1.sentNoMemo.question`, `N1.sentAboutMemo.question`, `N1.weekend.title` | 재촉, 짐작, 빠진 날의 수가 없다 |

## 확인할 것

- '해석' 표시가 설명 없이 읽히는지 본다. 표시 글은 브리프의 표기라 바꾸지 않았다
- 외부 AI의 업체 이름, 보관 기간, AI 학습 사용, 동의를 거두는 방법(Q57)은 정해지지 않았다. 화면에는 `S11.beforeConsent.undecided`를 보이며, 정해지면 항목마다 키를 나눠 값을 넣는다
- 사진을 읽는 데 걸리는 시간은 값이 없어 S13에 문구를 두지 않았다. 값이 생기면 더한다
- 알림 시각의 처음 값(Q50)과 내용 숨기기의 처음 값(Q52)은 정해지지 않아 문구가 특정 값을 말하지 않는다
- 아래 문구는 임시 처리를 따른 것이며 결정이 바뀌면 고친다: `S21.notMonth.*`(Q58), `S21.month.*YearMonth`(Q61), `S22.*`(Q60), `S17.noRecord.*`와 `S17.noDiary.body`(Q49), `S18.ready.monthOnly`와 `S21.notRead.body`(Q58), `S17.basic.pick`(Q47), `S17.fontPicked.*`(Q63), `S19.common.stopHere`(Q64), `S24.*`(Q52), `S1.permission.*`(Q51), `N1.weekend.*`(Q53), 알림의 답에 질문을 남기지 않는 `S4.alarmReply.note`(Q55)
- `N1.sentAboutMemo.question`은 메모가 길면 알림에서 잘릴 수 있다. 앱이 메모를 고쳐 쓰지 않고 어떻게 옮길지 시안에서 확인한다
