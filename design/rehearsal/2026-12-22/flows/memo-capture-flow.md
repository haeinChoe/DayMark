# '메모 남기기' 유저 플로우

> Status: DRAFT
> Last reviewed: 2026-12-22
> Origin: MVP 디자인 브리프, 데이터 정직성

범위: '메모 남기기' 화면(S1). 상태 ID는 [상태 매트릭스](memo-capture-states.md), 화면 ID는 [화면 목록](memo-capture-screens.md)에 있다.

## 기본 흐름: 글 메모 남기기

```mermaid
flowchart TD
    Start([앱 열기]) --> Load[L1 오늘 메모 불러오는 중]
    Load -->|메모 0개| Empty[L2 오늘 메모 없음]
    Load -->|메모 1개 이상| List[L3 오늘 메모 목록]
    Load -->|실패| LoadErr[L4 불러오기 실패]
    LoadErr -->|다시 시도| Load
    Empty --> Type[I2 입력 중]
    List --> Type
    LoadErr --> Type
    Type -->|남기기| Saving[V1 저장 중]
    Saving -->|성공| Saved[V2 저장됨: 목록에 시각과 함께 추가, 입력창 비움]
    Saving -->|실패| SaveErr[V3 저장 실패: 입력한 글과 사진 유지]
    SaveErr -->|다시 시도| Saving
    SaveErr -->|고쳐 쓰기| Type
    Saved -->|이어서 남기기| Type
```

## 갈래 흐름: 사진 첨부

```mermaid
flowchart TD
    Type[I1 / I2 입력창] -->|사진 첨부| Source[O1 사진 가져오기 선택]
    Source -->|닫기| Type
    Source -->|앨범| Picker[O2 OS 사진 선택기]
    Source -->|카메라| Perm{카메라 사용 가능}
    Perm -->|예| Camera[O3 OS 카메라]
    Perm -->|아니오| Denied[P4 카메라 권한 없음]
    Denied -->|설정 열기| Settings[OS 설정]
    Denied -->|닫기| Type
    Settings -->|돌아오기| Type
    Picker -->|취소| Type
    Camera -->|취소| Type
    Picker -->|선택| Processing[P2 사진 준비 중]
    Camera -->|촬영| Processing
    Processing -->|성공| Attached[P3 사진 첨부됨]
    Processing -->|실패| PhotoErr[P5 사진 첨부 실패]
    PhotoErr -->|다시 선택| Source
    PhotoErr -->|닫기| Type
    Attached -->|사진 빼기| Type
    Attached -->|남기기| Saving[V1 저장 중]
```

## 중단과 복귀

| 상황 | 동작 |
| --- | --- |
| 남기기 전에 화면을 벗어나거나 앱이 종료됨 | 다시 열면 입력하던 글과 첨부한 사진이 입력창에 그대로 있다 (I3) |
| 저장 중에 앱이 종료됨 | 다시 열었을 때 저장된 메모는 목록에, 저장되지 않은 내용은 입력창에 있다. 같은 메모가 두 번 생기지 않는다 |
| 화면이 열린 채 날짜가 바뀜 | 목록이 새 날짜의 것으로 바뀐다. 입력하던 내용은 유지한다. 경계 시각은 미정 (M4) |

## 나가는 곳

| 출발 | 도착 | 조건 |
| --- | --- | --- |
| S1 | 일기 만들기 | 오늘 글이 있는 메모가 1개 이상 (L3) |
| S1 | 지난 날 목록 | 항상 |

도착 화면은 이 문서의 범위 밖이다.

## 미결정

| ID | 내용 |
| --- | --- |
| M1 | 남긴 메모를 고치거나 지울 수 있는가 |
| M2 | 글 없이 사진만 있는 메모를 남길 수 있는가 |
| M3 | 지난 날짜에 메모를 뒤늦게 남길 수 있는가 |
| M4 | 하루의 경계 시각 |
| M5 | 메모 한 개의 글 길이 제한 |
| M6 | 메모 하나에 첨부하는 사진 수 |

미결정 항목에 해당하는 조작과 상태는 흐름에 넣지 않았다. M2는 결정 전까지 글이 있어야 남길 수 있고, M6은 결정 전까지 1장으로 둔다.
