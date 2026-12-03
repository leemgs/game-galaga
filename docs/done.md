# 완료 체크리스트

> 대상: Formation Strike (편대 슈팅) — [plan.md](plan.md) 기준
> 점검일: 2026-12-03 · 테스트 실행 환경: Node v26.14.0

| # | 항목 | 결과 |
|---|---|---|
| 1 | 모든 기능 구현이 완료되었고 테스트를 통과했는가? 테스트 코드는 남아 있는가? | ✅ 완료 |
| 2 | Plan 문서의 의존성과 규약 이외의 의존성이 추가되지 않았는가? | ✅ 완료 |
| 3 | 모호한 부분이 남아 있지 않고 충분히 해소되었는가? | ✅ 기본안으로 해소 (아래 3건, 변경 원하면 알려 주세요) |

---

## 1. 기능 구현과 테스트

- [x] 모든 기능 구현이 완료되었고 테스트를 통과했으며, 테스트 코드가 남아 있다.

### 1-1. 테스트 실행 로그

```
$ cd my_galaga && node tests/game.test.js
✅ intersects: 겹침, 떨어짐, 경계만 맞닿음
✅ rectOf는 중심 좌표를 사각형으로 바꾼다
✅ 편대: 지휘기 4 · 호위기 16 · 정찰기 20, ID 고유, 지휘기 체력 2
✅ 편대: 좌우로 최대 흔들려도 화면 안에 있다
✅ 난이도는 스테이지마다 단조롭게 어려워지고 한계에서 멈춘다
✅ createGame은 title 상태이고 step을 호출해도 변하지 않는다
✅ startGame: 점수 0, 목숨 3, 스테이지 1, ready → 1.5초 뒤 playing
✅ ready 동안은 입력을 받지 않는다
✅ 좌우 이동 속도와 화면 경계
✅ 발사 간격과 화면 내 최대 2발
✅ dt는 0.05초로 제한된다 (프레임 지연에도 순간이동 없음)
✅ 편대 속 정찰기 격추 = 50점, 폭발 이벤트, 적 제거
✅ 급강하 중인 적 격추 점수 = 정찰기 100 · 호위기 160
✅ 지휘기는 2번 맞아야 격추되고, 첫 타는 점수 없음
✅ 적 탄에 맞으면 목숨 -1, respawn → 1.5초 뒤 무적 상태로 복귀
✅ 무적 시간에는 맞지 않고, 끝나면 다시 맞는다
✅ 급강하 적과 부딪히면 둘 다 파괴되고 급강하 점수를 얻는다
✅ 편대에 있는 적과는 충돌하지 않는다 (편대는 플레이어에게 닿지 않음)
✅ 마지막 목숨을 잃으면 game over, 하이스코어 갱신, 이후 step 무시
✅ 재시작해도 하이스코어는 유지되고, 낮은 점수로 내려가지 않는다
✅ 하이스코어를 처음 넘을 때 newHigh 이벤트가 한 번만 발생
✅ 10,000점마다 목숨 +1, 최대 5개
✅ 적을 모두 처치하면 stageClear → 2초 뒤 stage 2 ready, 새 편대
✅ 편대는 좌우 한계에서 방향을 바꾼다 (HUD 방향 표시용 dir)
✅ 편대 입장: 시작 직후 위에서 내려와 1.2초 뒤 제자리
✅ 급강하는 간격마다 발생하고 동시 급강하 수 한계를 넘지 않는다
✅ 급강하한 적은 화면 아래로 빠진 뒤 위에서 돌아와 편대로 복귀한다
✅ 급강하 적은 발사 조건이 맞으면 플레이어 쪽으로 1발만 쏜다
✅ 같은 시드면 같은 결과 (재현성), 다른 시드면 다른 결과
✅ recordScore: 점수 내림차순, 동점은 먼저 기록 우선, 상위 10개
✅ 로직 블록은 DOM·브라우저 API를 쓰지 않는다
✅ 외부 리소스·이미지·사운드 파일을 불러오지 않는다
✅ 저장소·네트워크를 쓰지 않는다 (메모리만)
✅ 단일 HTML: 스크립트는 인라인 2개(로직, UI)뿐이다
✅ 원작 이름을 쓰지 않고, 메인 컬러·다크모드·모션 줄이기가 정의되어 있다
✅ 테스트는 Node 내장 모듈만 쓴다

36개 통과, 0개 실패        (exit code 0)
```

- **테스트 파일:** [tests/game.test.js](tests/game.test.js). 위 명령으로 다시 실행할 수 있습니다.
- **로직과 UI 분리 검증:** 테스트는 [index.html](index.html)에서 `<script id="game-logic">` 블록만 꺼내, `document`와 `window`가 없는 빈 Node `vm` 컨텍스트에서 실행합니다. 로직이 DOM을 하나라도 쓰면 이 단계에서 실패합니다.
- **UI 스크립트:** `node --check`로 문법 검사를 통과했습니다. 계획 6절에 따라 UI 동작은 자동 테스트 대상이 아니므로 사용자가 직접 확인합니다.

### 1-2. 계획 대비 기능 구현 근거

| 계획 | 기능 | 구현 위치 | 관련 테스트 |
|---|---|---|---|
| 2.1 | ← → 이동, Space 발사, 최대 2발, 0.28초 간격 | [index.html:346](index.html#L346) `updatePlayer` | 이동·경계, 발사 간격 |
| 2.1 | 모바일 터치 버튼(누르고 있기) | `#touch` 버튼의 `pointerdown`/`pointerup`, [index.html:83](index.html#L83) | UI (사용자 확인) |
| 2.1 | 목숨 3, 피격 → 1.5초 리스폰 → 2초 무적 | [index.html:330](index.html#L330) `killPlayer`, `step`의 respawn | 적 탄 피격, 무적 |
| 2.1 | 10,000점마다 ❤️ +1, 최대 5 | [index.html:318](index.html#L318) `addScore` | 보너스 목숨 |
| 2.2 | 편대 배치 4 / 16 / 20, 지휘기 체력 2 | [index.html:266](index.html#L266) `createFormation` | 편대 구성, 화면 안 |
| 2.2 | 편대 입장, 좌우 흔들림과 반전 | [index.html:368](index.html#L368) `updateFormation` | 입장, 방향 반전 |
| 2.2 | 급강하(사인 곡선 + 플레이어 추적), 1발 발사, 복귀 | [index.html:381](index.html#L381) `launchDive`, [index.html:397](index.html#L397) `updateDivers` | 급강하 발생·한계·복귀·발사 |
| 2.2 | 충돌: 탄↔적, 적 탄↔플레이어, 급강하 적↔플레이어 | [index.html:430](index.html#L430) `handleCollisions`, [index.html:262](index.html#L262) `intersects` | 충돌 판정, 점수, 충돌 파괴 |
| 2.2 | 점수 50/80/150, 급강하 100/160/400 | `CONFIG.types`, `scoreFor` | 점수 3종 |
| 2.3 | 스테이지 클리어 → 다음 스테이지, 난이도 표 | [index.html:247](index.html#L247) `difficulty`, [index.html:462](index.html#L462) `step` | 난이도, 스테이지 클리어 |
| 2.3 | 게임오버, 재시작, 하이스코어, 📈 갱신 | `killPlayer`, `startGame`, `addScore` | 게임오버, 재시작, newHigh |
| 3.1 | Rail(게임/점수판/도움말), 인디케이터, 768px 하단 바 | [index.html:830](index.html#L830) `route`, [index.html:102](index.html#L102) | UI |
| 3.1 | 다른 화면으로 가거나 탭이 가려지면 자동 일시정지 | `route`, [index.html:730](index.html#L730) | UI |
| 3.1 | 480×640 논리 좌표, DPR 대응 | [index.html:583](index.html#L583) `resize` | UI |
| 3.2 | 점수판 상위 10개(메모리) | [index.html:503](index.html#L503) `recordScore`, [index.html:805](index.html#L805) `renderBoard` | 점수판 정렬 |
| 3.2 | 도움말: 조작법, 규칙, 적 모양과 점수 | `#v-help`, [index.html:813](index.html#L813) `drawFoes` | UI |
| 3.3 | 오리지널 도형 스프라이트 | [index.html:552](index.html#L552) `drawPlayer`, [index.html:559](index.html#L559) `drawEnemy` | 원작 명칭 없음 |
| 3.3 | 메인 컬러, 다크모드(메모리) | `:root`, [index.html:538](index.html#L538) `setTheme` | 컬러·다크모드 정의 |
| 3.3 | 이모지 ❤️ 🚀 ✅ ❌ ⬆️ 📈 ⬅️ ➡️ | HUD, 오버레이, 배너 | 이모지 포함 |
| 3.4 | 점수 카운트업 300ms | [index.html:624](index.html#L624) `countScore` | UI |
| 3.4 | 적 폭발 파편 0.45초, 급강하 격추 점수 팝업 | [index.html:599](index.html#L599) `explode`, [index.html:606](index.html#L606) `handleEvents` | UI |
| 3.4 | HUD 편대 방향 ⬅️/➡️ | [index.html:640](index.html#L640) `updateHud` | 방향 반전 (`dir`) |
| 3.4 | 화면 흔들림·번쩍임·점멸 없음, 무적은 반투명 | `render` (흔들림 코드 없음, `globalAlpha 0.45`) | UI |
| 3.4 | reduced-motion: 카운트업·별 흐름 끔, 파편 감소 | [index.html:112](index.html#L112), JS `reduce` 분기 | 모션 줄이기 정의 |
| 4 | 설정은 `CONFIG`(게시자만 수정), 페이지 안 설정 UI 없음 | [index.html:215](index.html#L215) 이하 `CONFIG` | — |

---

## 2. 의존성과 규약

- [x] Plan 문서의 의존성과 규약 이외의 다른 의존성이 추가되지 않았다.

**의존성 목록 비교 (계획 5.4 ↔ 실제)**

| 구분 | 계획 | 실제 | 근거 |
|---|---|---|---|
| 게임 런타임 | 없음 (브라우저 기본 API) | 없음 | `src`/`href` 참조 0건, `<img>`·`<audio>`·`<iframe>` 0건. 테스트 "외부 리소스·이미지·사운드 파일을 불러오지 않는다" |
| 파일 구성 | 단일 `index.html` | `index.html` 1개 + 문서·테스트 | 테스트 "단일 HTML: 스크립트는 인라인 2개(로직, UI)뿐" (폴더에 불필요한 파일 없음까지 확인) |
| 테스트 | Node 내장 `assert`, `fs`, `path`, `vm` | 같음 | 테스트 "테스트는 Node 내장 모듈만 쓴다" (`require` 목록 비교) |
| 패키지 | `package.json` 없음 | 없음 | 같은 테스트에서 확인 |
| 저장 | 메모리만 | 메모리만 | 테스트 "저장소·네트워크를 쓰지 않는다" (`localStorage`, `sessionStorage`, `indexedDB`, `fetch`, `XMLHttpRequest`, `WebSocket`, `cookie` 0건) |
| 로직·UI 분리 | 로직은 DOM 없음 | 없음 | 빈 `vm` 컨텍스트 실행 성공 + 테스트 "로직 블록은 DOM·브라우저 API를 쓰지 않는다" (`Math.random`도 금지 → 시드 난수만 사용) |
| 원작 자료 | 사용 안 함 | 사용 안 함 | 테스트에서 `galaga`·`갤러그`·`namco`·`남코` 문자열 0건 확인. 스프라이트는 Canvas 도형 |

**계획과 다르게 구현한 부분:** 없습니다.

---

## 3. 모호한 부분

- [x] 모호한 부분을 기본안으로 해소했다. 계획 7절의 3건을 아래 기본안으로 진행했습니다. 다르게 원하시면 알려 주세요.

| # | 질문 | 적용한 답(기본안) | 근거 |
|---|---|---|---|
| 1 | 하이스코어를 어디에 보존할까? | **메모리만 사용.** 새로고침하면 초기화됩니다. 점수판 화면에 이 사실을 안내합니다. | 과제 유의사항 "저장소·플러그인 연결 없이 로컬 상태(메모리)로만" |
| 2 | `my_galaga` 폴더가 없는데 어디에 만들까? | **`module_0/my_galaga`** (당시 작업 폴더 아래) | 작업 폴더 밖에 만들지 않기 위해 |
| 3 | 게임 이름에 "갤러그"를 써도 될까? | **쓰지 않음.** 제목은 "Formation Strike (편대 슈팅)" | 과제 유의사항 "원작의 캐릭터·이미지·음원은 복제하지 않음" |

**참고 (사용자 확인 대상이지만 모호한 부분은 아님)**
- **UI 동작:** 터치 버튼, 카운트업, 폭발 효과, 다크모드 같은 화면 동작은 자동 테스트에서 제외했습니다. 사용자가 직접 확인합니다.
- **GitHub 반영:** 이 폴더는 git 저장소가 아니고 연결된 원격 저장소도 없어서, 4단계의 `git push origin main`은 해당되지 않습니다.
