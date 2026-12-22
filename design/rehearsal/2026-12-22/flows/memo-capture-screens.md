# '메모 남기기' 화면 목록

> Status: DRAFT
> Last reviewed: 2026-12-22
> Origin: MVP 디자인 브리프, 데이터 정직성

## 화면

| ID | 이름 | 종류 | 담는 것 |
| --- | --- | --- | --- |
| S1 | 메모 남기기 | 앱 화면, 앱을 열면 처음 보임 | 아래 '화면 구성' |
| O1 | 사진 가져오기 선택 | S1 위의 하단 시트 | 앨범, 카메라, 닫기 |
| O2 | 사진 선택기 | OS 제공 | 직접 디자인하지 않음 |
| O3 | 카메라 | OS 제공 | 직접 디자인하지 않음 |

## S1 화면 구성 (위에서 아래)

| 영역 | 내용 |
| --- | --- |
| 상단 | 오늘 날짜, 지난 날 목록으로 가기, 일기 만들기 |
| 메모 목록 | 오늘 남긴 메모를 시간순(최신이 아래)으로 보인다. 메모마다 남긴 시각, 글, 첨부 사진 |
| 입력 | 글 입력창, 사진 첨부, 첨부한 사진 미리보기와 빼기, 남기기 |

입력 영역은 화면 아래에 고정하고 키보드가 열리면 키보드 바로 위에 붙는다.

## 글자 자리

문구표(`design/copy/`)가 아직 없다. 아래는 필요한 자리와 뜻이며 문구가 아니다.

| 키 | 뜻 |
| --- | --- |
| nav.past | 지난 날 목록으로 가기 |
| nav.diary | 오늘 일기 만들기 |
| input.hint | 입력창 안내 |
| input.photo | 사진 첨부 |
| input.submit | 남기기 |
| photo.album / photo.camera / photo.close | 앨범, 카메라, 닫기 |
| photo.remove | 첨부한 사진 빼기 |
| list.loading | 오늘 메모를 불러오는 중 |
| list.empty | 오늘 아직 남긴 메모가 없음 |
| list.loadError / list.retry | 메모를 불러오지 못함, 다시 시도 |
| list.photoMissing | 첨부한 사진을 표시할 수 없음 |
| save.progress / save.done | 저장 중, 저장됨 |
| save.error / save.retry | 저장하지 못함(입력 내용은 남아 있음), 다시 시도 |
| photo.progress | 사진 준비 중 |
| photo.error / photo.reselect | 사진을 첨부하지 못함, 다시 선택 |
| photo.permission / photo.settings | 카메라 권한이 없음, 설정 열기 |
| draft.restored | 쓰던 내용을 다시 불러옴 |
