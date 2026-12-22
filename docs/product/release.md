# 출시

> Status: APPROVED
> Last reviewed: 2026-12-22
> Origin: 컨셉 결정(2026-12-22)

## 목표

- 스토어 제출까지 간다. 서명, 개인정보처리방침, 권한 심사도 범위에 포함한다
- 첫 출시는 Google Play. App Store는 보류 → [ADR 0001](../decisions/0001-platform-direction.md)

## Google Play 조건

- 2023-11-13 이후 만든 개인 개발자 계정은 **테스터 12명 이상이 14일 연속 참여하는 비공개 테스트**를 마쳐야 정식 출시를 신청할 수 있다
- 개발이 끝난 뒤가 아니라 미리 테스터를 모아야 하는 일정이다
- 출처: https://support.google.com/googleplay/android-developer/answer/14151465 (2026-12-22 기재. 출시 일정을 잡을 때 다시 확인)

## 외부 소스 선택 기준: 심사 비용

- Google 캘린더·Gmail 같은 개인 데이터 권한을 쓰면, 앱을 공개할 때 Google OAuth 검증이 필요할 수 있다
- 외부 소스를 고를 때 이 심사 비용을 기준에 넣는다. 정확한 기준은 소스를 고를 때 확인한다
