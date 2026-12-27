// 시안에 넣는 예시 내용. 실제 사용자의 기록이 아니다. 오늘은 2026-12-23.
// 문장: { text, memos: 근거 메모 id, interpreted, basis: 해석의 바탕이 된 메모 속 단어 }
// 질문: { id, text, memos: 바탕 메모 id }
window.SAMPLE = {
  today: {
    date: "2026-12-23",
    memos: [
      { id: "m1", time: "07:10", text: "알람 두번 끄고 일어남. 밖에 눈 옴" },
      { id: "m2", time: "12:40", text: "점심 김치찌개. 팀장님이랑 먹음 회의 얘기만 함" },
      { id: "m3", time: "18:50", text: "퇴근길 버스 40분 기다림.. 손 시려" }
    ],
    // 테스트 참가자가 직접 입력할 네 번째 메모
    fourthMemo: { id: "m4", time: "22:15", text: "집 와서 귤 5개 까먹고 누움" },

    // three: 메모 3개, four: 메모 4개
    versions: {
      three: {
        A: {
          oneLine: [
            { text: "눈 오는 아침을 지나 점심엔 김치찌개를 먹고, 퇴근길엔 버스를 40분 기다렸다.", memos: ["m1", "m2", "m3"], interpreted: false, basis: [] }
          ],
          threeLines: [
            { text: "알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 김치찌개를 먹었고, 회의 얘기만 했다.", memos: ["m2"], interpreted: false, basis: [] },
            { text: "퇴근길에 버스를 40분 기다렸고, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "오늘은 알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 먹은 김치찌개였고, 그 자리에서 오간 건 회의 얘기뿐이었다.", memos: ["m2"], interpreted: false, basis: [] },
            { text: "그리고 저녁 퇴근길에는 버스를 40분 기다렸는데, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "q1", text: "일어난 뒤 아침에는 무엇을 했나요?", memos: ["m1"] },
            { id: "q2", text: "회의에서는 어떤 얘기가 오갔나요?", memos: ["m2"] },
            { id: "q3", text: "버스를 기다리면서 무슨 생각을 했나요?", memos: ["m3"] }
          ]
        },
        B: {
          oneLine: [
            { text: "눈 오는 아침을 지나 점심엔 김치찌개를 먹고, 퇴근길엔 손 시리고 긴 40분 동안 버스를 기다렸다.", memos: ["m1", "m2", "m3"], interpreted: true, basis: ["40분", "손 시려"] }
          ],
          threeLines: [
            { text: "알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 김치찌개를 먹었고, 회의 얘기만 했다.", memos: ["m2"], interpreted: false, basis: [] },
            { text: "퇴근길 버스를 기다린 40분은 손 시리고 길었다.", memos: ["m3"], interpreted: true, basis: ["40분", "손 시려"] }
          ],
          page: [
            { text: "오늘은 알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 먹은 김치찌개였는데, 회의 얘기만 오가니 밥 먹는 자리가 꼭 회의 같았다.", memos: ["m2"], interpreted: true, basis: ["회의 얘기만"] },
            { text: "그리고 저녁 퇴근길에는 버스를 40분 기다렸는데, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] },
            { text: "길고도 추운 기다림이었다.", memos: ["m3"], interpreted: true, basis: ["40분", "손 시려"] }
          ],
          questions: [
            { id: "q1", text: "일어난 뒤 아침에는 무엇을 했나요?", memos: ["m1"] },
            { id: "q2", text: "회의에서는 어떤 얘기가 오갔나요?", memos: ["m2"] },
            { id: "q3", text: "버스를 기다리면서 무슨 생각을 했나요?", memos: ["m3"] }
          ]
        }
      },
      four: {
        A: {
          oneLine: [
            { text: "눈 오는 아침, 김치찌개를 먹은 점심, 40분의 버스 기다림을 지나 집에서 귤 다섯 개를 까먹고 누웠다.", memos: ["m1", "m2", "m3", "m4"], interpreted: false, basis: [] }
          ],
          threeLines: [
            { text: "알람을 두 번 끄고 일어난 아침엔 눈이 왔고, 점심엔 팀장님과 회의 얘기만 했다.", memos: ["m1", "m2"], interpreted: false, basis: [] },
            { text: "퇴근길에 버스를 40분 기다렸고, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] },
            { text: "집에 와서 귤 다섯 개를 까먹고 누웠다.", memos: ["m4"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "오늘은 알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 먹은 김치찌개였고, 그 자리에서 오간 건 회의 얘기뿐이었다.", memos: ["m2"], interpreted: false, basis: [] },
            { text: "그리고 저녁 퇴근길에는 버스를 40분 기다렸는데, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] },
            { text: "집에 와서는 귤 다섯 개를 까먹고 누웠다.", memos: ["m4"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "q1", text: "일어난 뒤 아침에는 무엇을 했나요?", memos: ["m1"] },
            { id: "q2", text: "회의에서는 어떤 얘기가 오갔나요?", memos: ["m2"] },
            { id: "q4", text: "그 귤은 어디서 난 거였나요?", memos: ["m4"] }
          ]
        },
        B: {
          oneLine: [
            { text: "눈 오는 아침을 지나 점심엔 김치찌개를 먹고, 퇴근길엔 손 시리고 긴 40분 동안 버스를 기다린 뒤 집에서 귤 다섯 개를 까먹고 누웠다.", memos: ["m1", "m2", "m3", "m4"], interpreted: true, basis: ["40분", "손 시려"] }
          ],
          threeLines: [
            { text: "알람을 두 번 끄고 일어난 아침엔 눈이 왔고, 점심엔 팀장님과 회의 얘기만 했다.", memos: ["m1", "m2"], interpreted: false, basis: [] },
            { text: "퇴근길 버스를 기다린 40분은 손 시리고 길었다.", memos: ["m3"], interpreted: true, basis: ["40분", "손 시려"] },
            { text: "집에 와서 귤 다섯 개를 까먹고 누웠다.", memos: ["m4"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "오늘은 알람을 두 번 끄고 일어났고, 밖에는 눈이 왔다.", memos: ["m1"], interpreted: false, basis: [] },
            { text: "점심은 팀장님과 먹은 김치찌개였는데, 회의 얘기만 오가니 밥 먹는 자리가 꼭 회의 같았다.", memos: ["m2"], interpreted: true, basis: ["회의 얘기만"] },
            { text: "그리고 저녁 퇴근길에는 버스를 40분 기다렸는데, 손이 시렸다.", memos: ["m3"], interpreted: false, basis: [] },
            { text: "길고도 추운 기다림이었다.", memos: ["m3"], interpreted: true, basis: ["40분", "손 시려"] },
            { text: "집에 와서는 귤 다섯 개를 까먹고 누웠다.", memos: ["m4"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "q1", text: "일어난 뒤 아침에는 무엇을 했나요?", memos: ["m1"] },
            { id: "q2", text: "회의에서는 어떤 얘기가 오갔나요?", memos: ["m2"] },
            { id: "q4", text: "그 귤은 어디서 난 거였나요?", memos: ["m4"] }
          ]
        }
      }
    }
  },

  // 최근 날짜부터. status는 states.md의 날짜 상태 이름
  pastDays: [
    {
      date: "2026-12-22",
      status: "일기 있음",
      memos: [
        { id: "d22m1", time: "08:30", text: "지하철 사람 너무 많음. 두 대 보냄" },
        { id: "d22m2", time: "15:10", text: "보고서 드디어 냄" },
        { id: "d22m3", time: "21:00", text: "마트에서 우유 사옴. 계란 깜빡" }
      ],
      diary: {
        A: {
          oneLine: [
            { text: "붐비는 지하철을 두 대 보낸 날, 보고서를 드디어 냈고 마트에서 우유를 사고 계란은 깜빡했다.", memos: ["d22m1", "d22m2", "d22m3"], interpreted: false, basis: [] }
          ],
          threeLines: [
            { text: "지하철에 사람이 너무 많았고, 두 대를 보냈다.", memos: ["d22m1"], interpreted: false, basis: [] },
            { text: "드디어 보고서를 냈다.", memos: ["d22m2"], interpreted: false, basis: [] },
            { text: "마트에서 우유를 사 왔고, 계란은 깜빡했다.", memos: ["d22m3"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "아침 지하철에는 사람이 너무 많았고, 두 대를 보냈다.", memos: ["d22m1"], interpreted: false, basis: [] },
            { text: "그리고 오후, 드디어 보고서를 냈다.", memos: ["d22m2"], interpreted: false, basis: [] },
            { text: "밤에는 마트에서 우유를 사 왔고, 계란은 깜빡했다.", memos: ["d22m3"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "d22q1", text: "그건 어떤 보고서였나요?", memos: ["d22m2"] },
            { id: "d22q2", text: "깜빡한 계란은 어떻게 했나요?", memos: ["d22m3"] }
          ]
        },
        B: {
          oneLine: [
            { text: "붐비는 지하철을 두 대 보낸 날, 드디어 보고서를 내서 후련했고 마트에서는 우유를 사고 계란은 깜빡했다.", memos: ["d22m1", "d22m2", "d22m3"], interpreted: true, basis: ["드디어"] }
          ],
          threeLines: [
            { text: "지하철에 사람이 너무 많았고, 두 대를 보냈다.", memos: ["d22m1"], interpreted: false, basis: [] },
            { text: "드디어 보고서를 내서 후련했다.", memos: ["d22m2"], interpreted: true, basis: ["드디어"] },
            { text: "마트에서 우유를 사 왔고, 계란은 깜빡했다.", memos: ["d22m3"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "아침 지하철은 사람이 너무 많아 두 대를 보내야 했던, 답답한 시간이었다.", memos: ["d22m1"], interpreted: true, basis: ["너무 많음", "두 대"] },
            { text: "그리고 오후, 드디어 보고서를 내고 나니 속이 후련했다.", memos: ["d22m2"], interpreted: true, basis: ["드디어"] },
            { text: "밤에는 마트에서 우유를 사 왔고, 계란은 깜빡했다.", memos: ["d22m3"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "d22q1", text: "그건 어떤 보고서였나요?", memos: ["d22m2"] },
            { id: "d22q2", text: "깜빡한 계란은 어떻게 했나요?", memos: ["d22m3"] }
          ]
        }
      }
    },
    {
      date: "2026-12-21",
      status: "메모만",
      memos: [
        { id: "d21m1", time: "11:30", text: "월요일부터 회의 2개 연속" },
        { id: "d21m2", time: "20:15", text: "저녁 라면. 설거지 내일" }
      ]
    },
    { date: "2026-12-20", status: "기록 없음", memos: [] },
    { date: "2026-12-19", status: "기록 없음", memos: [] },
    {
      date: "2026-12-18",
      status: "사진만",
      memos: [
        { id: "d18m1", time: "17:55", text: "", photoCount: 1 }
      ]
    },
    {
      date: "2026-12-17",
      status: "일기 있음",
      memos: [
        { id: "d17m1", time: "10:05", text: "치과 감. 스케일링 함" },
        { id: "d17m2", time: "13:20", text: "엄마한테 전화옴 주말에 김장한대" },
        { id: "d17m3", time: "19:40", text: "헬스장 갔다가 20분 하고 나옴" }
      ],
      diary: {
        A: {
          oneLine: [
            { text: "치과에서 스케일링을 받고, 엄마의 김장 소식을 듣고, 헬스장에 갔다가 20분 하고 나왔다.", memos: ["d17m1", "d17m2", "d17m3"], interpreted: false, basis: [] }
          ],
          threeLines: [
            { text: "치과에 가서 스케일링을 받았다.", memos: ["d17m1"], interpreted: false, basis: [] },
            { text: "낮에 전화한 엄마가 주말에 김장을 한다고 했다.", memos: ["d17m2"], interpreted: false, basis: [] },
            { text: "헬스장에 갔다가 20분 하고 나왔다.", memos: ["d17m3"], interpreted: false, basis: [] }
          ],
          page: [
            { text: "오전에는 치과에 가서 스케일링을 받고 왔다.", memos: ["d17m1"], interpreted: false, basis: [] },
            { text: "낮에는 엄마에게서 전화가 왔는데, 주말에 김장을 한다는 소식이었다.", memos: ["d17m2"], interpreted: false, basis: [] },
            { text: "그리고 저녁에는 헬스장에 갔다가, 20분 하고 나왔다.", memos: ["d17m3"], interpreted: false, basis: [] }
          ],
          questions: [
            { id: "d17q1", text: "엄마와는 또 무슨 얘기를 했나요?", memos: ["d17m2"] },
            { id: "d17q2", text: "헬스장에서는 어떤 운동을 했나요?", memos: ["d17m3"] }
          ]
        },
        B: {
          oneLine: [
            { text: "치과에서 스케일링을 받고, 엄마의 김장 소식을 듣고, 헬스장에 갔다가 20분 하고 나왔으니, 운동은 짧게 끝낸 셈이다.", memos: ["d17m1", "d17m2", "d17m3"], interpreted: true, basis: ["20분", "나옴"] }
          ],
          threeLines: [
            { text: "치과에 가서 스케일링을 받았다.", memos: ["d17m1"], interpreted: false, basis: [] },
            { text: "낮에 전화한 엄마가 주말에 김장을 한다고 했다.", memos: ["d17m2"], interpreted: false, basis: [] },
            { text: "헬스장에 갔다가 20분 하고 나와, 짧게 끝냈다.", memos: ["d17m3"], interpreted: true, basis: ["20분", "나옴"] }
          ],
          page: [
            { text: "오전에는 치과에 가서 스케일링을 받고 왔다.", memos: ["d17m1"], interpreted: false, basis: [] },
            { text: "낮에는 엄마에게서 전화가 왔는데, 주말에 김장을 한다는 겨울다운 소식이었다.", memos: ["d17m2"], interpreted: true, basis: ["김장"] },
            { text: "그리고 저녁에는 헬스장에 갔다가 20분 하고 나왔으니, 짧게 끝낸 셈이었다.", memos: ["d17m3"], interpreted: true, basis: ["20분", "나옴"] }
          ],
          questions: [
            { id: "d17q1", text: "엄마와는 또 무슨 얘기를 했나요?", memos: ["d17m2"] },
            { id: "d17q2", text: "헬스장에서는 어떤 운동을 했나요?", memos: ["d17m3"] }
          ]
        }
      }
    },
    {
      date: "2026-12-16",
      status: "메모만",
      memos: [
        { id: "d16m1", time: "09:05", text: "비 옴. 우산 두고 옴ㅠ" }
      ]
    }
  ]
};
