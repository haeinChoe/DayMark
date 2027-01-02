# 결정 기록 (ADR)

> Status: APPROVED
> Last reviewed: 2027-01-01
> Origin: [ADR 0003](0003-docs-structure.md)

되돌리기 어렵거나 여러 작업에 영향을 주는 선택(플랫폼, 기술 스택, 데이터 구조, 외부 서비스, 작업 방식)은 ADR로 남긴다. 형식은 [template](template.md)을 따른다.
ADR 하나에는 결정 하나만 담는다. 결정이 바뀌면 기존 ADR의 본문을 고치지 않고 새 ADR을 쓴다 ([ADR 0005](0005-adr-scope-and-partial-supersede.md)).

| 대체 | 기존 ADR에 하는 일 |
| --- | --- |
| 전체 대체 | `Status`를 `SUPERSEDED`로 바꾸고 머리에 `> Superseded by: [ADR NNNN](...)` |
| 부분 대체 (묶음 ADR의 일부만) | `Status`는 그대로. 머리에 `> Partially superseded by: [ADR NNNN](...) — 대체된 항목`. 대체된 항목은 근거로 쓰지 않는다 |

## 작업별로 읽을 ADR

| 작업 | 읽을 ADR |
| --- | --- |
| 플랫폼·프레임워크·기술 스택 선택, iOS 관련 판단 | [0001](0001-platform-direction.md), [0007](0007-react-native.md), [0008](0008-expo.md) |
| 외부 소스, AI 비서 연결 | [0009](0009-assistant-mcp.md) |
| Issue·브랜치·커밋·PR, 저장소 설정 | [0002](0002-git-workflow.md), [0004](0004-no-squash-merge.md) (세부 규칙은 dev-flow 스킬) |
| 문서 추가·수정, 결정 기록 | [0003](0003-docs-structure.md), [0005](0005-adr-scope-and-partial-supersede.md) |
| 저장소 도구 스크립트 (`tools/`) | [0006](0006-tooling-typescript.md) |

## 목록

| 번호 | 제목 | 상태 | 결정일 |
| --- | --- | --- | --- |
| [0001](0001-platform-direction.md) | 플랫폼 방향: 크로스플랫폼, 안드로이드 먼저 | APPROVED | 2026-12-22 |
| [0002](0002-git-workflow.md) | git 작업 방식 | APPROVED | 2026-12-22 |
| [0003](0003-docs-structure.md) | 에이전트 참조 문서 체계 | APPROVED | 2026-12-22 |
| [0004](0004-no-squash-merge.md) | squash 머지 금지 | APPROVED | 2026-12-22 |
| [0005](0005-adr-scope-and-partial-supersede.md) | ADR 단위와 부분 대체 | APPROVED | 2026-12-22 |
| [0006](0006-tooling-typescript.md) | 저장소 도구 스크립트: TypeScript | APPROVED | 2026-12-22 |
| [0007](0007-react-native.md) | 앱 프레임워크: React Native | APPROVED | 2026-12-22 |
| [0008](0008-expo.md) | React Native 개발 방식: Expo | APPROVED | 2026-12-22 |
| [0009](0009-assistant-mcp.md) | AI 비서 연결 방식: MCP | APPROVED | 2027-01-01 |
