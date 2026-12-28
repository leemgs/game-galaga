<p align="center">
  <img src="assets/repo-logo.svg" alt="game-galaga logo" width="100%">
</p>

# game-galaga

👾 단일 HTML + Canvas로 만든 오리지널 편대 슈팅 게임 'Formation Strike' — 난이도 모드와 하이스코어 지원

## 개요

**Formation Strike (편대 슈팅)** — 단일 HTML + Canvas(순수 JavaScript)로 만든 오리지널 편대 슈팅 게임입니다.
원작의 이름·캐릭터·이미지·음원은 쓰지 않고, 기체와 적은 Canvas 도형으로 직접 그립니다.
외부 리소스, 패키지, 네트워크, 브라우저 저장소를 쓰지 않습니다.

- **주요 언어**: HTML / JavaScript (Canvas)
- **주제**: `game`, `github-pages`, `html5-canvas`, `javascript`, `shoot-em-up`
- **라이브**: <https://leemgs.github.io/game-galaga/>

## 게임 방법

| 입력 | 동작 |
| --- | --- |
| ← → | 좌우 이동 |
| Space | 발사 (화면에 내 탄 최대 2발) / 시작·재시작 |
| P, Esc | 일시정지 / 계속 |
| 캔버스 드래그 | 마우스·터치로 기체 이동 및 발사 |
| Enter | 시작 / 재시작 / 계속 |
| 터치 ◀ · 발사 · ▶ | 모바일 조작 (누르고 있는 동안 동작) |

- 목숨 3개로 시작하고 10,000점마다 목숨 +1 (최대 5개). 피격 후 1.5초 뒤 다시 나타나 2초간 무적입니다.
- 적 편대는 지휘기 4(체력 2) · 호위기 16 · 정찰기 20. 급강하 중인 적을 맞히면 점수가 더 높습니다.
- 편대를 모두 격추하면 다음 스테이지로 넘어가며 난이도가 올라갑니다.
- 난이도 모드: 🌱 쉬움 · ⭐ 보통 · 🔥 어려움 (보통은 기본값, 쉬움·어려움은 배율 적용).

## 화면 구성

- **게임** — 캔버스(480×640 논리 좌표)와 HUD(점수, 하이스코어, 목숨, 스테이지, 남은 적, 편대 방향)
- **점수판** — 상위 10개 기록 (메모리에만 보관, 새로고침하면 초기화)
- **도움말** — 조작법, 규칙, 적 모양과 점수
- **설정** — 기본 난이도, 자동 발사, 모션 줄이기, 터치 버튼 항상 표시, 점수판 기록 JSON
  내보내기(`formation-strike-scores.json`)·가져오기. 가져오면 유효한 기록을 상위 10개로 병합하고 하이스코어를 복원합니다. 설정도 이번 접속 동안만 유지됩니다.

다크모드와 `prefers-reduced-motion`을 지원합니다.

## 디렉터리 구조

```
docs/
├── index.html          게임 전체 (GitHub Pages 루트)
│                         <script id="game-logic"> — DOM을 쓰지 않는 게임 로직 (GameLogic)
│                         두 번째 인라인 스크립트   — Canvas 렌더링·입력·화면 전환 UI
├── tests/game.test.js  게임 로직 테스트 (Node 내장 모듈만 사용)
├── plan.md             구현 계획 (규칙, 화면, 의존성, 테스트 범위)
└── done.md             완료 체크리스트와 테스트 실행 기록
```

## 실행

빌드 과정이 없습니다. `docs/index.html`을 브라우저로 직접 열거나 정적 서버로 띄웁니다.

```bash
cd docs
python3 -m http.server 8000   # http://localhost:8000/
```

## 테스트

Node.js만 있으면 됩니다(설치할 패키지 없음). 테스트는 `index.html`에서 `<script id="game-logic">`
블록만 꺼내 DOM이 없는 Node `vm` 컨텍스트에서 실행하고, 충돌 판정·편대·점수·목숨·스테이지·급강하·
시드 재현성·점수판 정렬·JSON 기록 병합/검증과 "외부 리소스·저장소·네트워크 미사용" 같은 규약을 확인합니다.
UI 동작은 자동 테스트 대상이 아닙니다.

```bash
cd docs
node tests/game.test.js
```

## 설정 값

게임 규칙 수치(목숨, 보너스 목숨 간격, 타이밍, 적 종류별 점수, 난이도 등)는
`docs/index.html`의 `CONFIG`·`MODES`·`difficulty()`에 모여 있으며, 페이지 안에서 수치를 바꾸는 UI는 없습니다.
