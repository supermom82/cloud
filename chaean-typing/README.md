# 채안이의 신문 타자 연습

주소: https://supermom82.github.io/cloud/chaean-typing/

채안이 신문독해(채안's 문해력 쑥쑥 뉴스)의 **핵심 낱말**과 **본문 문장**을 컴퓨터 키보드로 따라 치며
두벌식 한글 자리와 타수·정확도를 익히는 타자 연습 앱입니다. (데스크톱 1280×800 / 1440×900 가로 화면 기준)

## 파일

| 파일 | 설명 |
| --- | --- |
| `index.html` | 앱 전체 (HTML + CSS + JS 한 파일) |
| `data.js` | 신문독해 주제별 낱말·문장 데이터 (**자동 생성 파일 — 직접 고치지 마세요**) |
| `build_data.py` | `work/chaean-news/index.html` 의 `DATA` 에서 `data.js` 를 다시 만드는 스크립트 |
| `icon.svg`, `make_icon.py`, `icons/` | 앱 아이콘 (512·192·180 PNG) |
| `manifest.webmanifest` | PWA 매니페스트 |

## 신문독해에 새 주제가 생기면

```bash
cd work/cloud/chaean-typing
python3 build_data.py          # ../chaean-news/index.html 을 읽어 data.js 갱신
git add data.js && git commit -m "..." && git push
```

- `data.js` 구조: `window.CHAEAN_TYPING_DATA = { source, updated, topics: [ { id, label, badge, menu, title, summary, words: [{word, hanja, meaning}], sentences: [{sub, text}] } ] }`
- 새 주제는 앱의 「신문 낱말」 주제 필터와 「신문 문장」 주제 선택에 자동으로 추가됩니다.
- 문장은 본문 문단(`body`)을 마침표·물음표·느낌표 뒤 공백에서 잘라 만듭니다.
- 아이콘을 바꿀 때: `make` 또는 `python3 make_icon.py`

## 기능 메모

- **3개 탭**: 🎹 자리 연습(왼손/오른손 줄별 낱자 + 종합 낱말) · 📝 신문 낱말(주제 필터, 한자·뜻 표시) · 📰 신문 문장(주제별 본문 문장, 다음 문장 미리보기)
- **측정**: 실시간 타수(CPM = 1분에 정확히 친 글자 수) · 정확도(%) · 진행률(n / 전체) · 세트별 최고 기록(`localStorage` 키 `chaean_typing_best_v1`)
  - 최고 기록은 그 세트를 끝까지 쳤을 때, 정확도 90% 이상인 경우에만 갱신됩니다.
- **내가 친 글자 (보이는 입력칸)**: 따라 치는 카드의 목표 글자 바로 아래에 있는 `#type-field` 상자에 내가 친 글자가 실시간으로 그대로 보입니다.
  실제 입력은 그 안을 덮은 `#type-input` (`<textarea>`, 글자만 투명)이 받고, 화면에는 거울 `#type-mirror` 가 글자마다 색을 입혀 그립니다 — 맞은 글자는 초록(`.tch.ok`, #17804F), 틀린 글자는 빨강(`.tch.bad` + 물결 밑줄), 조합 중인 글자는 노랑(`.tch.comp` + 점선 밑줄), 빈칸은 점(`·`)으로 보입니다.
  글자 끝에는 주황색 깜박이는 커서(`.type-caret`)가 따라오고, 상자 머리에는 지금 상태(`아직 안 쳤어요` / `글자를 만드는 중…` / `잘 치고 있어요!` / `빨간 글자 N개 — 지우고 다시!` / `다 쳤어요!`)가 초록·빨강·노랑 알약으로 붙습니다.
  카드의 목표 글자 쪽도 맞음=초록 `ok`, 틀림=빨강 `bad`, 조합 중=노랑 `pending`, 지금 칠 자리=주황 막대 `cur` 로 함께 표시됩니다.
- **한글 IME**: `compositionstart/update/end` + `input` 를 받아 처리합니다.
  조합 중(예: ㄱ → 가)에는 빨간 오타 표시가 뜨지 않고(노란 `pending`/`comp`), 조합이 확정되면 초록(`ok`)·빨강(`bad`)으로 표시합니다.
  엔터(IME 조합 중이 아닐 때)로 다음 문제로 넘어갈 수 있고, 목표 글자 수까지 치면 약 0.4초 뒤 자동으로 넘어갑니다.
  곧은따옴표 `'`/`"` 로 겹따옴표 `‘ ’ “ ”` 를 쳐도 되고, 한글 입력 상태 그대로 영문 키(예: LED → ㅣㄷㅇ …)를 쳐도 같은 자판 토큰이면 맞게 처리합니다.
  카드(목표 글자·입력칸·가상 키보드)를 아무 데나 누르면 입력칸으로 포커스가 돌아오고 커서는 맨 끝에 놓입니다.
- **가상 키보드**: 두벌식 3줄 + 문장부호 + Shift + 스페이스. 다음에 칠 자리에 해당하는 글쇠가 주황색으로 깜빡이고, Shift 가 필요하면 반대쪽 Shift 도 켜집니다. 손가락 담당 구역은 파스텔 색 8종.
- **효과음**: Web Audio API 타자 소리·완료 팡파레(우측 상단 버튼으로 켜기/끄기, `localStorage` 키 `chaean_typing_sound_v1`).
- **세트 완료**: 「팡!」 + 캔버스 색종이 + 결과 카드(평균 타수·정확도·걸린 시간·최고 기록 갱신 배지).
- 검증용 훅: `window.__chaeanTyping = { app, tokenize, keysOfChar }` (화면에는 보이지 않음).
