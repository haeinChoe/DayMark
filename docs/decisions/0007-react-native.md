# 0007. 앱 프레임워크: React Native

> Status: APPROVED
> Last reviewed: 2026-12-22
> Origin: 개발 환경 결정 대화(2026-12-22), Issue #9

- 결정일: 2026-12-22
- 관련 Issue: #9
- 대체 범위: [ADR 0001](0001-platform-direction.md)의 '결정' 중 프레임워크 항목 ("React Native가 유력하다. 최종 확정은 앱 공통 개념을 익힌 뒤에 한다")

## 배경

- [ADR 0001](0001-platform-direction.md)은 크로스플랫폼으로 만들고 안드로이드에서 먼저 출시하기로 했지만, 프레임워크는 열어 두었다
- 개발 환경(에디터, Android SDK, 실행 기기, 패키지 관리)은 프레임워크에 따라 달라지므로 먼저 정해야 한다
- 만드는 사람은 Node를 써 봤고, Next.js로 React를 배우는 중이다
- 개발 PC의 WSL에는 Node 24와 npm이 이미 있다. Android SDK는 아직 없다

## 결정

- 앱은 **React Native**로 만든다
- 적용 범위는 앱 코드의 프레임워크다. 아래는 이 결정에 넣지 않고 따로 정한다
  - Expo를 쓸지 React Native CLI로 갈지
  - 실행 기기(실기기 또는 에뮬레이터)
  - 패키지 매니저, 에디터

## 검토한 대안

| 대안 | 선택하지 않은 이유 |
| --- | --- |
| Flutter | 화면을 직접 그리는 방식이라 다이어리 느낌의 직접 만든 디자인에 자유도가 높다. 하지만 Dart 언어와 위젯 방식을 처음부터 배워야 하고, 지금 배우는 React 지식을 살릴 수 없다 |

- Kotlin Multiplatform은 이번 비교에서 제외했다 (사용자가 React Native와 Flutter만 비교하기로 함). 따로 평가하지 않았다
- 네이티브(Kotlin)는 ADR 0001에서 이미 검토하고 제외했다

## 결과

- 얻는 것
  - React의 컴포넌트, props, state, 훅, JSX, TypeScript를 그대로 쓴다
  - Expo Router의 파일 기반 라우팅(`app/` 폴더, `_layout`, 동적 경로)이 Next.js App Router와 비슷하다
  - 이미 있는 Node와 npm으로 바로 시작할 수 있다
- 포기하는 것
  - Flutter만큼의 화면 그리기 자유도. 직접 만든 디자인에는 그림 라이브러리를 더 붙여야 할 수 있다
  - HTML 태그와 CSS 대신 `View`, `Text`, `StyleSheet` 같은 React Native 방식을 새로 익혀야 한다
- 위험
  - New Architecture(JSI, Fabric, TurboModules)는 0.76부터 기본값이 됐고, 0.82부터는 끌 수 없다 ([0.82 릴리스 노트](https://reactnative.dev/blog/2025/10/08/react-native-0.82)). 그래서 New Architecture를 지원하지 않는 오래된 라이브러리는 쓸 수 없다. 라이브러리를 고를 때 지원 여부를 확인한다
  - 2024년 이전 자료는 예전 브리지 구조를 기준으로 쓴 경우가 많아, 지금과 다를 수 있다
  - Next.js의 서버 기능(서버 컴포넌트, Server Actions, API Routes)은 앱에 없다. 두 가지를 같이 배우면서 헷갈릴 수 있다
- 되돌리기: 새 ADR로 대체한다. 앱 코드가 쌓일수록 되돌리는 비용이 커진다

## 검증

- 앱 프로젝트를 만들 때 React Native로 만든다
- 지금은 앱 코드가 없어 확인할 것이 없다
