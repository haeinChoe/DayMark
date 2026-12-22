# 사용자의 불만과 기대 조사

> Status: DRAFT
> Last reviewed: 2026-12-22
> Origin: 리서처 에이전트의 웹 조사(2026-12-22). 입력은 [브리프](../../docs/design/brief.md)와 [제품 개요](../../docs/product/overview.md)

## 읽는 법

| 표시 | 뜻 |
| --- | --- |
| [원문] | 해당 페이지를 열어 확인함. 페이지를 요약해 주는 도구를 거쳤으므로 인용문은 옮겨 쓰기 전에 링크에서 대조해야 함 |
| [검색요약] | 검색 도구의 요약만 봄. 원문은 열지 않았거나 열지 못함 |
| [가정] | 출처로 확인하지 못함 |

## 조사의 한계

- **안드로이드 리뷰 원문을 확보하지 못했다.** Play 스토어 페이지는 본문이 잘려 리뷰를 읽을 수 없었다. 아래 앱 리뷰 인용은 대부분 iOS App Store다. 안드로이드 사용자도 같다는 것은 [가정]
- 한국어 'AI 일기' 앱에서 "내가 안 한 말을 지어냈다"는 리뷰는 찾지 못했다. 문제가 없다는 뜻은 아니다
- '손으로 옮겨 쓰기'의 불편(손 아픔, 분량, 보면서 쓰기)을 직접 말한 사용자 사례는 찾지 못했다
- 사례 수가 적어 '얼마나 흔한가'는 판단할 수 없다

## 1. 밀린 날의 부담

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| 한국어 칼럼: "밀린 일기는 대충 쓰게 됐고, 밀린 일기를 쓰다가 또 밀려버린 오늘의 일기는 다음주에 몰아서 쓰게 되었다." | [원문] | [아트인사이트](https://www.artinsight.co.kr/news/view.php?no=47702) |
| 더쿠 후기: 밀린 날을 채우지 않고 공백을 넘긴 뒤 오늘 날짜부터 쓰니 다시 써졌다는 경험 | [검색요약] (원문 403) | [더쿠](https://theqoo.net/review/385137338) |
| 불렛저널 공식 글: 빠진 날의 죄책감은 "완전한 기록이 있어야 효과를 본다"는 전제를 깔고 있다고 설명 | [원문] | [Bullet Journal](https://bulletjournal.com/blogs/bulletjournalist/the-guilt-of-missing-days) |
| Day One은 연속 기록(streak)을 완전히 끌 수 없고, 빠진 날에 글을 채우면 연속 기록이 복구된다 | [원문] | [Day One 도움말](https://dayoneapp.com/guides/tips-and-tutorials/journal-streaks/) |
| 개발자 글: 40일을 이어 써도 배경처럼 느껴지고 하루 빠진 것은 개인적 실패처럼 느껴졌다. 대안 앱을 만든 사람의 글이라 이해관계가 있음 | [검색요약] | [DEV](https://dev.to/22gstudios/streak-apps-taught-me-one-missed-day-undoes-six-weeks-the-science-says-it-doesnt-so-i-rebuilt-my-53ol) |
| 종이 저널 연구: 참여자들이 "빈 공간이 많으면 압도되고 페이지를 채워야 한다는 압박이 생긴다"는 취지로 말함. 인터뷰 11명과 공개 SNS 콘텐츠 분석 | [원문] | [arXiv 2504.19767](https://arxiv.org/html/2504.19767v1) |

## 2. AI가 써 준 글에 대한 신뢰와 거부감

### 연구

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| LLM 일기 도우미를 10일간 쓴 24명 연구: 다양한 문장으로 경험을 다른 관점에서 돌아봤지만, LLM에 지나치게 의존해 **자기 감정보다 AI의 감정 표현을 앞세우는 일이 잦았다** | [원문] (저자 소개 페이지의 초록. 논문 본문은 못 읽음) | [DiaryMate, CHI 2024](https://lyumanshanye.github.io/lyuye.github.io/publication/chi2024_diarymate_paper) |
| 사용자는 AI가 만든 글의 저자·소유자라고 느끼지 않으면서도 AI가 썼다고 밝히기는 꺼림. 글에 더 많이 관여할수록 소유감이 커짐. 일기에 한정한 연구는 아님 | [원문] (초록) | [AI Ghostwriter Effect](https://arxiv.org/abs/2303.03283) |

### 사용자 반응

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| 음성 메모 정리 앱(AudioPen) 리뷰(2024-06-16): 다시 쓰기가 지나쳤다("excessive"). 원인은 음성 인식 불량일 수 있다고 추측 | [원문] | [Byteful Sunday](https://bytefulsunday.substack.com/p/my-honest-review-of-audiopen-ai-a) |
| 같은 앱 App Store 리뷰(2025-12-30): 이전 버전은 다시 쓰면서 뉘앙스와 정보를 빠뜨리곤 했다 | [원문] | [App Store 리뷰](https://apps.apple.com/us/app/audiopen-ai-voice-to-text/id6502638001?see-all=reviews) |
| AI 저널 앱(Rosebud) 리뷰(2025-11-20): 판단하는 말투, 근거 없는 감정적 답, 대화를 비틀었다는 불만. 일기 생성이 아니라 대화 응답에 대한 것 | [원문] | [App Store 리뷰](https://apps.apple.com/us/app/rosebud-ai-journal-diary/id6451135127?see-all=reviews) |
| 자기 글 10년치를 ChatGPT에 학습시킨 필자: 사실은 맞지만 자기가 쓴 것 같지 않고, 너무 반듯하고 안전하다. 일기 앱 사례는 아님 | [검색요약] | [오마이뉴스](https://www.ohmynews.com/NWS_Web/View/at_pg.aspx?CNTN_CD=A0003216430) |
| Pixel Journal의 AI 프롬프트에 대한 출시 전 칼럼: 일기는 자기 생각만 담는 사적 활동이며 AI가 특정 방향으로 이끌면 안 된다. 개인 의견 | [원문] | [Tech Advisor](https://www.techadvisor.com/article/2881728/the-pixel-10s-new-journal-app-has-ai-prompts-i-hate-it.html) |
| Pixel Journal의 Play 평점은 약 3.2(약 1.2천 건). "AI가 거슬린다", 종단 간 암호화가 없다는 리뷰 | [검색요약] | [Play 스토어](https://play.google.com/store/apps/details?id=com.google.android.apps.pixel.aurelius) |

AI가 해석한 문장에 표시를 붙이면 사용자가 더 잘 받아들이는지에 대한 자료는 찾지 못했다.

## 3. 근거(출처) 표시 방식

일기 앱에서 문장별 근거를 보여 주는 사례는 이번 조사에서 찾지 못했다. 아래는 문서 요약 도구(NotebookLM)의 방식이다.

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| 인용 표시에 마우스를 올리면 근거 구절을 미리 보여 주고, 누르면 원문에서 그 구절을 강조해 연다. 데스크톱 기준 설명 | [검색요약] (제3자 가이드) | [itechguides](https://www.itechguides.com/how-to-use-google-notebooklm-in-2026-a-practical-first-look-at-gemini-notebook/), [AI over Chai](https://aioverchai.com/blog/how-to-use-notebooklm-for-research-and-content) |
| 인용은 어디를 봤는지를 보여 줄 뿐 제대로 읽었다는 보장은 아니라는 주의. 원문과 관련 있어도 무리한 추론을 할 수 있음 | [검색요약] | 위와 같음 |
| 출처가 아주 짧으면 특정 구절 대신 문서 전체를 인용하기도 함 | [검색요약] | 위와 같음 |

- 사용자가 근거 표시를 실제로 얼마나 눌러 보는지에 대한 자료는 찾지 못했다
- 터치 화면에서 어떤 방식이 잘 발견되는지에 대한 자료도 찾지 못했다

## 4. 손으로 옮겨 쓰는 경험

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| 종이 저널 사용자 중에는 휴대폰 메모 앱을 임시 보관소("staging")로 쓰고, 나중에 직접 훑어 종이에 옮길 것을 고르는 사람이 있다 | [원문] | [arXiv 2504.19767](https://arxiv.org/html/2504.19767v1) |
| 손으로 쓰기 전에 디지털 캘린더와 사진을 다시 보는 것은 흔한 습관이었다. 휴대용 사진 프린터로 사진을 뽑아 붙이기도 함 | [원문] | 위와 같음 |
| 건강 기록은 디지털로 모은 뒤 종이에 베껴 쓰는 사람이 있다 | [원문] | 위와 같음 |
| 광고 때문에 앱 대신 손으로 쓰겠다는 리뷰(2019-08-14) | [원문] | [DAILY NOTE 리뷰](https://apps.apple.com/kr/app/daily-note-%ED%95%98%EB%A3%A8-%EB%A9%94%EB%AA%A8-%EC%9D%BC%EA%B8%B0%EC%9E%A5/id1176935129?see-all=reviews&platform=iphone) |

위 연구는 영어권 종이 저널 사용자 대상이다. 한국어 다이어리 사용자에게도 같다는 것은 [가정]

## 5. 그 밖에 확인한 불만과 기대 (메모, 사진, 고치기, 보관)

| 확인한 내용 | 표시 | 출처 |
| --- | --- | --- |
| 작성 중 앱이 꺼져 "오늘 기록한 모든게 사라졌다"(2023-02-16) | [원문] | [하루콩 리뷰](https://apps.apple.com/kr/app/%ED%95%98%EB%A3%A8%EC%BD%A9/id1553223828?see-all=reviews&platform=iphone) |
| 취소를 잘못 누르면 작성 내용이 전부 지워지니 확인 문구를 넣어 달라(2021-09-03) | [원문] | 위와 같음 |
| 일기를 PDF나 이미지로 저장하고 싶다(2023-09-09), 일기 검색이 없다(2021-07-11) | [원문] | 위와 같음 |
| 사진이 한 장뿐이라 아쉽다(2018~2019 리뷰 3건) | [원문] | [DAILY NOTE 리뷰](https://apps.apple.com/kr/app/daily-note-%ED%95%98%EB%A3%A8-%EB%A9%94%EB%AA%A8-%EC%9D%BC%EA%B8%B0%EC%9E%A5/id1176935129?see-all=reviews&platform=iphone) |
| 날짜에 사진이 떠서 어느 날 무슨 사진을 넣었고 일기가 있는지 한눈에 보여 좋다(2024-06-09) | [원문] | [데이다이어리 리뷰](https://apps.apple.com/kr/app/%EB%8D%B0%EC%9D%B4%EB%8B%A4%EC%9D%B4%EC%96%B4%EB%A6%AC-%EC%9D%BC%EA%B8%B0-%EB%8B%A4%EC%9D%B4%EC%96%B4%EB%A6%AC-%EC%82%AC%EC%A7%84%EC%9D%BC%EA%B8%B0/id1627925723?see-all=reviews&platform=ipad) |
| 일기는 수십 년 쓰는 기록이라 "내보내기 기능은 필수"(2024-01-02) | [원문] | [브런치](https://brunch.co.kr/@penmemodukku/140) |
