# game-galaga docs

> GitHub Pages 루트 폴더입니다. 오리지널 편대 슈팅 게임 **Formation Strike** 본체(`index.html`), 로직 테스트, 그리고 구현 계획·완료 기록 문서를 담고 있습니다.

## 한눈에 보기

| 항목 | 값 | 근거 |
|---|---|---|
| 파일 | 4개 — 게임 1 · 테스트 1 · 문서 2 (+ 이 허브) | `docs/` 목록 |
| 게임 본체 | `index.html` 단일 파일, 인라인 스크립트 2개(로직, UI) | [plan.md](plan.md) 5.2 |
| 계획 문서 | [plan.md](plan.md) — 규칙·화면·의존성·테스트 범위 | — |
| 완료 기록 | [done.md](done.md) — 점검일 2026-12-03, 체크리스트 3/3 ✅ | done.md |
| 테스트 (done.md 기록) | 36개 통과 · 0개 실패 (2026-12-03) | done.md 1-1 |
| 테스트 (현재 파일) | 40개 통과 · 0개 실패 — 2027-01-02 `node tests/game.test.js` 재실행 | `tests/game.test.js` |
| 외부 의존성 | 없음 (게임: 브라우저 기본 API, 테스트: Node 내장 모듈) | plan.md 5.4 |

## 구조 지도

```mermaid
flowchart LR
    PLAN["plan.md - 계획"] -->|"구현"| HTML["index.html - 게임"]
    HTML --> LOGIC["script id=game-logic - GameLogic"]
    HTML --> UI["UI script - Canvas·입력·Rail·HUD"]
    LOGIC -->|"events"| UI
    TEST["tests/game.test.js"] -->|"로직 블록만 Node vm에서 실행"| LOGIC
    TEST --> DONE["done.md - 완료 체크리스트"]
    PLAN -. "계획 대비 근거" .-> DONE
    HTML -->|"GitHub Pages"| LIVE["leemgs.github.io/game-galaga"]
```

## 타임라인

```mermaid
timeline
    title 문서와 테스트 기록
    plan.md : 구현 계획 작성 (날짜 표기 없음)
    2026-12-03 : done.md 점검 : 테스트 36개 통과
    2027-01-02 : 현재 테스트 파일 재실행 : 40개 통과
```

## 문서 카탈로그

| 문서 | 무엇을 담았나 | 날짜 | 읽을 때 |
|---|---|---|---|
| [plan.md](plan.md) | 게임 규칙(플레이어·적 편대·난이도 표), 화면 구성(Navigation Rail), 디자인·모션 원칙, 로직 API, 의존성, 구현 순서 | — | 규칙이나 구조를 바꾸기 전 |
| [done.md](done.md) | 완료 체크리스트 3항목, 36개 테스트 로그, 계획 ↔ 구현 위치 표, 의존성 비교, 모호한 부분 3건의 기본안 | 2026-12-03 | 무엇이 검증됐는지 볼 때 |
| `index.html` | 게임 본체 (이 작업에서 수정하지 않음) | — | 플레이·코드 확인 |
| `tests/game.test.js` | 게임 로직 테스트 (UI 제외) | — | 로직 변경 후 |

> [!NOTE]
> 루트 [README](../README.md)에는 plan.md 이후 추가된 기능(난이도 모드 🌱/⭐/🔥, 설정 화면, 점수판 JSON 내보내기·가져오기)이 적혀 있습니다. plan.md와 done.md는 처음 계획·점검 시점의 기록이라 이 기능들을 다루지 않습니다.

## 어디서부터 읽을까

1. **게임만 해 보기:** `index.html`을 브라우저로 열거나 라이브 페이지를 엽니다.
2. **규칙을 알고 싶다면:** [plan.md](plan.md)의 "한눈에 보기"와 2절(게임 규칙).
3. **검증 상태를 확인하려면:** [done.md](done.md)의 "한눈에 보기" → 1-2 표.
4. **코드를 고친 뒤:** `cd docs && node tests/game.test.js`로 로직 테스트를 다시 돌립니다.
