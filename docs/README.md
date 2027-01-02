# DayMark 문서 지도

> Status: APPROVED
> Last reviewed: 2027-01-01
> Origin: [ADR 0003](decisions/0003-docs-structure.md)

문서의 진입점이다. 모든 문서를 읽지 말고, 아래 표에서 현재 작업에 필요한 문서만 읽는다. 판단 우선순위는 [`CLAUDE.md`](../CLAUDE.md)를 따른다.

## 작업별 읽기 순서

| 작업 | 먼저 읽을 문서 | 필요할 때 추가로 |
| --- | --- | --- |
| 모든 작업 | `CLAUDE.md`, 현재 Issue, 이 문서 | |
| 제품 기능 (일기 생성, 화면, 사용자 메모) | [제품 개요](product/overview.md), [데이터 정직성](product/data-honesty.md) | [MVP 요구사항 명세서](product/requirements.md) (초안, 참고만), 탐색 메모는 참고만 ([exploration/](product/exploration/)) |
| 디자인 (화면, 흐름, 디자인 에이전트 팀) | [MVP 디자인 브리프](design/brief.md), [데이터 정직성](product/data-honesty.md) | [제품 개요](product/overview.md) |
| 외부 소스, AI 비서 연결 | [ADR 0009](decisions/0009-assistant-mcp.md), [비서 연결 규격](product/assistant-sources.md), [데이터 정직성](product/data-honesty.md), [출시](product/release.md)의 심사 비용 | |
| 플랫폼·프레임워크·기술 선택 | [ADR 0001](decisions/0001-platform-direction.md), [ADR 0007](decisions/0007-react-native.md), [ADR 0008](decisions/0008-expo.md) | [ADR 목록](decisions/README.md) |
| 출시 준비 (스토어, 테스터, 권한 심사) | [출시](product/release.md) | [ADR 0001](decisions/0001-platform-direction.md) |
| Issue·브랜치·커밋·PR | dev-flow 스킬, [ADR 0002](decisions/0002-git-workflow.md), [ADR 0004](decisions/0004-no-squash-merge.md) | |
| 문서 추가·수정, 결정 기록 | 이 문서, [ADR 0003](decisions/0003-docs-structure.md), [ADR 0005](decisions/0005-adr-scope-and-partial-supersede.md) | [ADR 목록](decisions/README.md), [ADR 템플릿](decisions/template.md) |
| 디자인 에이전트 팀 운영, 저장소 도구 스크립트 (`tools/`) | [디자인 에이전트 팀](design/team.md), [ADR 0006](decisions/0006-tooling-typescript.md) | |

## 상태 정의

| 상태 | 의미 |
| --- | --- |
| `DRAFT` | 탐색 중이거나 검토 전인 제안. 단독으로 구현의 근거로 쓰지 않는다 |
| `APPROVED` | 사람이 결정했거나 승인한 현재 기준. 구현과 리뷰의 근거로 쓴다 |
| `DEPRECATED` | 더 이상 쓰지 않는다. 대체 문서가 있으면 함께 적는다 |
| `SUPERSEDED` | 다른 문서나 ADR이 대체했다. 대체한 쪽을 기준으로 쓴다 |

상태가 없는 문서는 근거로 쓰지 않는다.

머리에 `Partially superseded by` 줄이 있는 ADR은 일부 항목만 대체된 것이다. 문서는 유효하지만 그 줄에 적힌 항목은 대체한 ADR을 기준으로 쓴다 ([ADR 0005](decisions/0005-adr-scope-and-partial-supersede.md)).

## 문서 목록

| 영역 | 문서 | 상태 | 최종 검토일 |
| --- | --- | --- | --- |
| 제품 | [제품 개요](product/overview.md) | DRAFT | 2027-01-01 |
| 제품 | [데이터 정직성](product/data-honesty.md) | APPROVED | 2026-12-22 |
| 제품 | [MVP 요구사항 명세서](product/requirements.md) | DRAFT | 2027-01-01 |
| 제품 | [비서 연결 규격](product/assistant-sources.md) | DRAFT | 2027-01-01 |
| 제품 | [출시](product/release.md) | APPROVED | 2027-01-01 |
| 디자인 | [MVP 디자인 브리프](design/brief.md) | APPROVED | 2027-01-01 |
| 탐색 | [아침 브리핑과 넘김 경험 (2026-11-16)](product/exploration/2026-11-16-morning-briefing.md) | DRAFT | 2026-12-22 |
| 탐색 | [조각에서 일기로 (2026-11-20)](product/exploration/2026-11-20-fragments-to-diary.md) | DRAFT | 2026-12-22 |
| 탐색 | [안드로이드 알림으로 할 수 있는 것 (2026-12-29)](product/exploration/2026-12-29-android-notifications.md) | DRAFT | 2026-12-29 |
| 디자인 | [디자인 에이전트 팀](design/team.md) | DRAFT | 2026-12-29 |
| 디자인 산출물 | [사용자 불만과 기대 조사](../design/research/insights.md) | DRAFT | 2026-12-22 |
| 디자인 산출물 | [무드보드 후보](../design/research/moodboard.md) | DRAFT | 2026-12-22 |
| 디자인 산출물 | [종이 다이어리 형식 조사](../design/research/diary-formats.md) | DRAFT | 2027-01-02 |
| 디자인 산출물 | [다이어리 한 쪽 조사](../design/research/diary-trends.md) | DRAFT | 2026-12-29 |
| 디자인 산출물 | [유저 플로우](../design/flows/flow.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [화면 목록](../design/flows/screens.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [상태 매트릭스](../design/flows/states.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [열린 질문](../design/flows/open-questions.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [화면 문구 안내](../design/copy/copy-table.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [용어집](../design/copy/glossary.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [보이스와 톤](../design/copy/voice-and-tone.md) | DRAFT | 2027-01-01 |
| 디자인 산출물 | [시안 자동 검사 결과](../design/checks/prototypes.md) | DRAFT | 2027-01-02 |
| 디자인 산출물 | [시안 테스트 과제](../design/checks/blind-test.md) | DRAFT | 2026-12-23 |
| 결정 | [ADR 목록](decisions/README.md) | APPROVED | 2027-01-01 |
| 결정 | [ADR 0001: 플랫폼 방향](decisions/0001-platform-direction.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0002: git 작업 방식](decisions/0002-git-workflow.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0003: 에이전트 참조 문서 체계](decisions/0003-docs-structure.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0004: squash 머지 금지](decisions/0004-no-squash-merge.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0005: ADR 단위와 부분 대체](decisions/0005-adr-scope-and-partial-supersede.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0006: 저장소 도구 스크립트 TypeScript](decisions/0006-tooling-typescript.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0007: 앱 프레임워크 React Native](decisions/0007-react-native.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0008: React Native 개발 방식 Expo](decisions/0008-expo.md) | APPROVED | 2026-12-22 |
| 결정 | [ADR 0009: AI 비서 연결 방식 MCP](decisions/0009-assistant-mcp.md) | APPROVED | 2027-01-01 |
