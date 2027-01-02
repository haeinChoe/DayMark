# 탐색 메모: 안드로이드 알림으로 할 수 있는 것 — 2026-12-29

> Status: DRAFT
> Last reviewed: 2026-12-29
> Origin: Android와 Expo 공식 문서 확인 (2026-12-29, Issue #35)

[제품 개요](../overview.md)의 "알림에서 바로 답한다"가 가능한지 공식 문서로 확인한 기록이다. 기기에서 시험하지는 않았다.

## 확인한 것

| 하려는 것 | 결과 | 출처 |
| --- | --- | --- |
| 앱을 열지 않고 답하기 | 된다. Android 7.0부터 알림의 답장 버튼을 누르면 입력 칸이 열리고, 쓴 글이 화면을 열지 않고 앱에 전달된다 | [알림 만들기][build] |
| Expo로 답장 버튼 만들기 | 된다. 알림 버튼에 글 입력을 붙일 수 있고, 답은 `userText`로 받는다 | [expo-notifications][expo] |
| 답한 뒤 알림 바꾸기 | 된다. 같은 알림을 고쳐서 답을 받았다고 보여 주어야 한다 | [알림 만들기][build] |
| 잠금 화면에서 내용 숨기기 | 된다. 다만 기본 숨김 방식에서는 **제목이 그대로 보인다**. 메모 내용은 본문에 두어야 한다 | [알림 만들기][build] |
| 정한 시각에 알리기 | 대략 된다. 일반 예약은 Android 12부터 정한 시각 뒤 한 시간 안에 오고, 절전 중이면 더 늦을 수 있다 | [알람 예약][alarm] |
| 정확한 시각에 알리기 | 사용자의 별도 허락이 필요하고, Android 14부터 새로 설치한 앱은 기본으로 꺼져 있다 | [expo-notifications][expo] |
| 알림 보내기 | 사용자가 허락해야 한다. Android 13부터 새로 설치한 앱은 알림이 기본으로 꺼져 있다 | [알림 권한][perm] |

## 컨셉에 주는 영향

- 저녁의 가벼운 질문에는 정확한 시각이 필요하지 않다. 일반 예약으로 충분해 보인다
- 알림을 허락하지 않은 사용자에게는 컨셉의 중심이 빠진다. 언제, 어떤 말로 허락을 구할지 정해야 한다
- '메모가 없는 날'의 알림은 메모를 남길 때 그날의 예약을 취소하는 방식으로, 서버 없이 만들 수 있어 보인다

## 기기에서 시험해야 하는 것

- 앱이 완전히 꺼진 상태에서 한 답이 빠짐없이 저장되는가. Expo 문서의 설명만으로는 분명하지 않다
- 잠금을 풀지 않고 답할 수 있는가. 제조사와 사용자 설정에 따라 다를 수 있다
- 절전 상태에서 알림이 실제로 얼마나 늦는가

[build]: https://developer.android.com/develop/ui/views/notifications/build-notification
[perm]: https://developer.android.com/develop/ui/views/notifications/notification-permission
[alarm]: https://developer.android.com/develop/background-work/services/alarms
[expo]: https://docs.expo.dev/versions/latest/sdk/notifications/
