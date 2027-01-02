/* 게임 로직 테스트 (UI 제외) — 실행: node tests/game.test.js
 * index.html의 <script id="game-logic"> 블록만 꺼내 Node vm에서 실행합니다. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const m = html.match(/<script id="game-logic">([\s\S]*?)<\/script>/);
if (!m) throw new Error('game-logic 블록을 찾을 수 없습니다');
const LOGIC_SRC = m[1];

// DOM이 없는 빈 컨텍스트에서 실행 → 로직이 DOM에 의존하면 여기서 실패
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(LOGIC_SRC, sandbox, { filename: 'game-logic.js' });
const G = sandbox.GameLogic;
const C = G.CONFIG;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✅', name); }
  catch (e) { failed++; console.log('❌', name, '\n   ', e.message); }
}

/* ---------- 도우미 ---------- */
const NONE = {};
function run(state, seconds, input = NONE, dt = 1 / 60) {
  const events = [];
  for (let t = 0; t < seconds - 1e-9; t += dt) { G.step(state, input, dt); events.push(...state.events); }
  return events;
}
// 시작 후 편대 입장과 ready가 끝난 playing 상태
function playing(seed = 1) {
  const s = G.startGame(G.createGame({ seed }));
  run(s, C.timing.ready + 0.05);
  assert.strictEqual(s.phase, 'playing');
  return s;
}
// 급강하·적 탄이 끼어들지 않도록 고정
function calm(s) { s.diveTimer = 1e9; s.enemyBullets = []; return s; }
const count = (s, type) => s.enemies.filter(e => e.type === type).length;

/* ---------- 충돌 판정 ---------- */
test('intersects: 겹침, 떨어짐, 경계만 맞닿음', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  assert.ok(G.intersects(a, { x: 5, y: 5, w: 10, h: 10 }));
  assert.ok(G.intersects(a, { x: 2, y: 2, w: 2, h: 2 }), '포함');
  assert.ok(!G.intersects(a, { x: 20, y: 0, w: 5, h: 5 }));
  assert.ok(!G.intersects(a, { x: 10, y: 0, w: 5, h: 5 }), '오른쪽 경계 맞닿음');
  assert.ok(!G.intersects(a, { x: 0, y: 10, w: 5, h: 5 }), '아래 경계 맞닿음');
});

test('rectOf는 중심 좌표를 사각형으로 바꾼다', () => {
  assert.deepStrictEqual({ ...G.rectOf(100, 50, 20, 10) }, { x: 90, y: 45, w: 20, h: 10 });
});

/* ---------- 편대 배치 ---------- */
test('편대: 지휘기 4 · 호위기 16 · 정찰기 20, ID 고유, 지휘기 체력 2', () => {
  const f = G.createFormation(1);
  assert.strictEqual(f.length, 40);
  const by = t => f.filter(e => e.type === t);
  assert.deepStrictEqual([by('boss').length, by('guard').length, by('drone').length], [4, 16, 20]);
  assert.strictEqual(new Set(f.map(e => e.id)).size, 40);
  assert.ok(by('boss').every(e => e.hp === 2));
  assert.ok(f.every(e => e.state === 'formation'));
});

test('편대: 좌우로 최대 흔들려도 화면 안에 있다', () => {
  for (const e of G.createFormation(1)) {
    assert.ok(e.slotX - C.swayAmp - C.enemy.w / 2 >= 0, `${e.id} 왼쪽 밖`);
    assert.ok(e.slotX + C.swayAmp + C.enemy.w / 2 <= C.W, `${e.id} 오른쪽 밖`);
    assert.ok(e.slotY + C.enemy.h / 2 < C.player.y - 100, `${e.id} 플레이어와 너무 가까움`);
  }
});

/* ---------- 난이도 ---------- */
test('난이도는 스테이지마다 단조롭게 어려워지고 한계에서 멈춘다', () => {
  let prev = G.difficulty(1);
  assert.deepStrictEqual({ ...prev }, { swaySpeed: 30, diveInterval: 2.6, maxDivers: 2, diveSpeed: 150, fireChance: 0.35, enemyBulletSpeed: 220 });
  for (let s = 2; s <= 30; s++) {
    const d = G.difficulty(s);
    assert.ok(d.swaySpeed >= prev.swaySpeed && d.diveSpeed >= prev.diveSpeed && d.maxDivers >= prev.maxDivers, `stage ${s}`);
    assert.ok(d.fireChance >= prev.fireChance && d.enemyBulletSpeed >= prev.enemyBulletSpeed, `stage ${s}`);
    assert.ok(d.diveInterval <= prev.diveInterval, `stage ${s} interval`);
    prev = d;
  }
  assert.deepStrictEqual({ ...G.difficulty(30) }, { swaySpeed: 70, diveInterval: 0.9, maxDivers: 6, diveSpeed: 280, fireChance: 0.8, enemyBulletSpeed: 340 });
  assert.ok(G.difficulty(2).swaySpeed > G.difficulty(1).swaySpeed, '2스테이지는 1보다 어려움');
});

test('난이도 모드: 보통은 기본값과 같고 쉬움 < 보통 < 어려움 순으로 어려워진다', () => {
  assert.deepStrictEqual({ ...G.difficulty(1, 'normal') }, { ...G.difficulty(1) });
  for (let stage = 1; stage <= 12; stage++) {
    const e = G.difficulty(stage, 'easy'), n = G.difficulty(stage, 'normal'), h = G.difficulty(stage, 'hard');
    assert.ok(e.swaySpeed < n.swaySpeed && n.swaySpeed < h.swaySpeed, `stage ${stage} sway`);
    assert.ok(e.diveSpeed < n.diveSpeed && n.diveSpeed < h.diveSpeed, `stage ${stage} diveSpeed`);
    assert.ok(e.fireChance < n.fireChance && n.fireChance < h.fireChance, `stage ${stage} fireChance`);
    assert.ok(e.enemyBulletSpeed < n.enemyBulletSpeed && n.enemyBulletSpeed < h.enemyBulletSpeed, `stage ${stage} bullet`);
    assert.ok(e.diveInterval > n.diveInterval && n.diveInterval > h.diveInterval, `stage ${stage} interval`);
    assert.ok(e.maxDivers <= n.maxDivers && n.maxDivers <= h.maxDivers, `stage ${stage} maxDivers`);
  }
  for (const mode of ['easy', 'normal', 'hard']) {
    assert.ok(G.MODES[mode] && G.MODES[mode].label, `mode ${mode}`);
  }
  assert.strictEqual(G.difficulty(1, 'bogus').swaySpeed, G.difficulty(1).swaySpeed, '알 수 없는 모드는 보통처럼 동작');
});

test('모드는 상태에 저장되고 편대 속도에 반영된다 (모르는 값은 보통)', () => {
  assert.strictEqual(G.createGame({}).mode, 'normal');
  assert.strictEqual(G.createGame({ mode: 'bogus' }).mode, 'normal');
  const easy = G.startGame(G.createGame({ seed: 1, mode: 'easy' }));
  const hard = G.startGame(G.createGame({ seed: 1, mode: 'hard' }));
  assert.strictEqual(easy.mode, 'easy');
  assert.strictEqual(hard.mode, 'hard');
  run(easy, 0.5); run(hard, 0.5);
  assert.ok(Math.abs(easy.formation.offsetX) < Math.abs(hard.formation.offsetX), '쉬움 편대가 더 느리다');
  const s = calm(playing());
  s.mode = 'easy';
  const e = G.launchDive(s);
  assert.strictEqual(e.state, 'diving');
  assert.strictEqual(G.createGame({ seed: 1, mode: 'easy' }).enemies.length, 0);
});

/* ---------- 진행 상태 ---------- */
test('createGame은 title 상태이고 step을 호출해도 변하지 않는다', () => {
  const s = G.createGame({ seed: 3 });
  assert.strictEqual(s.phase, 'title');
  run(s, 1, { fire: true, left: true });
  assert.strictEqual(s.phase, 'title');
  assert.strictEqual(s.score, 0);
});

test('startGame: 점수 0, 목숨 3, 스테이지 1, ready → 1.5초 뒤 playing', () => {
  const s = G.startGame(G.createGame({ seed: 3 }));
  assert.deepStrictEqual([s.score, s.lives, s.stage, s.phase, s.enemies.length], [0, 3, 1, 'ready', 40]);
  run(s, 1.4);
  assert.strictEqual(s.phase, 'ready');
  run(s, 0.15);
  assert.strictEqual(s.phase, 'playing');
});

test('ready 동안은 입력을 받지 않는다', () => {
  const s = G.startGame(G.createGame({ seed: 3 }));
  const x0 = s.player.x;
  run(s, 0.5, { left: true, fire: true });
  assert.strictEqual(s.player.x, x0);
  assert.strictEqual(s.bullets.length, 0);
});

/* ---------- 플레이어 ---------- */
test('좌우 이동 속도와 화면 경계', () => {
  const s = calm(playing());
  const x0 = s.player.x;
  run(s, 0.5, { right: true });
  assert.ok(Math.abs(s.player.x - (x0 + C.player.speed * 0.5)) < 1, `x=${s.player.x}`);
  run(s, 5, { right: true });
  assert.strictEqual(s.player.x, C.W - C.player.w / 2 - C.player.margin);
  run(s, 5, { left: true });
  assert.strictEqual(s.player.x, C.player.w / 2 + C.player.margin);
});

test('발사 간격과 화면 내 최대 2발', () => {
  const s = calm(playing());
  s.enemies = s.enemies.filter(e => e.type === 'boss'); // 탄이 일찍 맞지 않도록 위쪽만 남김
  G.step(s, { fire: true }, 1 / 60);
  assert.strictEqual(s.bullets.length, 1);
  G.step(s, { fire: true }, 1 / 60);
  assert.strictEqual(s.bullets.length, 1, '쿨다운 중에는 발사 안 됨');
  run(s, 0.3, { fire: true });
  assert.strictEqual(s.bullets.length, 2);
  run(s, 0.3, { fire: true });
  assert.ok(s.bullets.length <= 2, '최대 2발');
});

test('dt는 0.05초로 제한된다 (프레임 지연에도 순간이동 없음)', () => {
  const s = calm(playing());
  const x0 = s.player.x;
  G.step(s, { right: true }, 5);
  assert.ok(Math.abs(s.player.x - (x0 + C.player.speed * C.maxDt)) < 1e-6);
  G.step(s, {}, -1);
  G.step(s, {}, NaN);
});

/* ---------- 점수 ---------- */
function shootAt(s, e) {
  s.bullets = [{ x: e.x, y: e.y + 4 }];
  G.step(s, {}, 1 / 60);
  return s.events;
}

test('편대 속 정찰기 격추 = 50점, 폭발 이벤트, 적 제거', () => {
  const s = calm(playing());
  const e = s.enemies.find(x => x.type === 'drone');
  const ev = shootAt(s, e);
  assert.strictEqual(s.score, 50);
  assert.ok(!s.enemies.includes(e));
  assert.ok(ev.some(x => x.type === 'explode' && x.kind === 'drone' && x.points === 50 && !x.dive));
  assert.strictEqual(s.bullets.length, 0, '맞은 탄은 사라짐');
});

test('급강하 중인 적 격추 점수 = 정찰기 100 · 호위기 160', () => {
  const s = calm(playing());
  for (const [type, pts] of [['drone', 100], ['guard', 160]]) {
    const e = s.enemies.find(x => x.type === type);
    e.state = 'diving';
    e.dive = { t: 0, x0: e.x, y0: e.y, targetX: e.x, amp: 0, freq: 0, side: 1, fireAt: 1e9, willFire: false, fired: false };
    const before = s.score;
    const ev = shootAt(s, e);
    assert.strictEqual(s.score - before, pts, type);
    assert.ok(ev.some(x => x.type === 'explode' && x.dive));
  }
});

test('지휘기는 2번 맞아야 격추되고, 첫 타는 점수 없음', () => {
  const s = calm(playing());
  const e = s.enemies.find(x => x.type === 'boss');
  let ev = shootAt(s, e);
  assert.strictEqual(s.score, 0);
  assert.strictEqual(e.hp, 1);
  assert.ok(ev.some(x => x.type === 'hurt' && x.id === e.id));
  ev = shootAt(s, e);
  assert.strictEqual(s.score, 150);
  assert.ok(!s.enemies.includes(e));
});

/* ---------- 목숨 ---------- */
test('적 탄에 맞으면 목숨 -1, respawn → 1.5초 뒤 무적 상태로 복귀', () => {
  const s = calm(playing());
  s.enemyBullets = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.phase, 'respawn');
  assert.strictEqual(s.player.alive, false);
  assert.ok(s.events.some(e => e.type === 'playerHit' && e.lives === 2));
  assert.strictEqual(s.enemyBullets.length, 0, '적 탄 정리');
  calm(s);
  run(s, C.timing.respawn + 0.05);
  assert.strictEqual(s.phase, 'playing');
  assert.ok(s.player.alive && s.player.invuln > 1.5);
});

test('무적 시간에는 맞지 않고, 끝나면 다시 맞는다', () => {
  const s = calm(playing());
  s.player.invuln = 1;
  s.enemyBullets = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.lives, 3);
  s.player.invuln = 0;
  s.enemyBullets = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.lives, 2);
});

test('급강하 적과 부딪히면 둘 다 파괴되고 급강하 점수를 얻는다', () => {
  const s = calm(playing());
  const e = s.enemies.find(x => x.type === 'guard');
  e.state = 'diving';
  e.dive = { t: 0, x0: s.player.x, y0: s.player.y, targetX: s.player.x, amp: 0, freq: 0, side: 1, fireAt: 1e9, willFire: false, fired: false };
  e.x = s.player.x; e.y = s.player.y;
  // updateDivers가 y를 diveSpeed*t만큼 옮기므로 충돌 위치에 고정
  e.dive.y0 = s.player.y - G.difficulty(1).diveSpeed / 60;
  G.step(s, {}, 1 / 60);
  assert.ok(!s.enemies.includes(e));
  assert.strictEqual(s.lives, 2);
  assert.strictEqual(s.score, 160);
});

test('편대에 있는 적과는 충돌하지 않는다 (편대는 플레이어에게 닿지 않음)', () => {
  const s = calm(playing());
  const e = s.enemies[0];
  e.x = s.player.x; e.slotY = s.player.y; e.slotX = s.player.x - s.formation.offsetX;
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.lives, 3);
});

test('마지막 목숨을 잃으면 game over, 하이스코어 갱신, 이후 step 무시', () => {
  const s = calm(playing());
  s.lives = 1;
  s.score = 1234; s.hiScore = 1000;
  s.enemyBullets = [{ x: s.player.x, y: s.player.y, vx: 0, vy: 0 }];
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.lives, 0);
  const go = s.events.find(e => e.type === 'gameOver');
  assert.ok(go && go.score === 1234 && go.stage === 1);
  run(s, 2, { fire: true });
  assert.strictEqual(s.phase, 'over');
});

test('재시작해도 하이스코어는 유지되고, 낮은 점수로 내려가지 않는다', () => {
  const s = calm(playing());
  shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.strictEqual(s.hiScore, 50);
  G.startGame(s);
  assert.deepStrictEqual([s.score, s.hiScore, s.lives, s.stage], [0, 50, 3, 1]);
  const t = G.createGame({ hiScore: 9000 });
  G.startGame(t); run(t, 1.6); calm(t);
  shootAt(t, t.enemies.find(x => x.type === 'drone'));
  assert.strictEqual(t.hiScore, 9000);
  assert.strictEqual(t.newHigh, false);
});

test('하이스코어를 처음 넘을 때 newHigh 이벤트가 한 번만 발생', () => {
  const s = G.createGame({ hiScore: 60, seed: 1 });
  G.startGame(s); run(s, 1.6); calm(s);
  let ev = shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.ok(!ev.some(e => e.type === 'newHigh'), '50 < 60');
  ev = shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.ok(ev.some(e => e.type === 'newHigh'), '100 > 60');
  ev = shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.ok(!ev.some(e => e.type === 'newHigh'), '두 번째부터는 없음');
});

test('10,000점마다 목숨 +1, 최대 5개', () => {
  const s = calm(playing());
  s.score = 9990;
  const ev = shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.strictEqual(s.lives, 4);
  assert.ok(ev.some(e => e.type === 'extraLife' && e.lives === 4));
  s.score = 49990; s.lives = 5;
  shootAt(s, s.enemies.find(x => x.type === 'drone'));
  assert.strictEqual(s.lives, 5, '최대 5개');
  assert.ok(s.nextExtra > s.score, '다음 보너스 기준 갱신');
});

/* ---------- 스테이지 ---------- */
test('적을 모두 처치하면 stageClear → 2초 뒤 stage 2 ready, 새 편대', () => {
  const s = calm(playing());
  const last = s.enemies.find(x => x.type === 'drone');
  s.enemies = [last];
  const ev = shootAt(s, last);
  assert.strictEqual(s.phase, 'stageClear');
  assert.ok(ev.some(e => e.type === 'stageClear' && e.stage === 1));
  run(s, 1.9);
  assert.strictEqual(s.stage, 1);
  const ev2 = run(s, 0.2);
  assert.strictEqual(s.stage, 2);
  assert.strictEqual(s.phase, 'ready');
  assert.strictEqual(s.enemies.length, 40);
  assert.ok(ev2.some(e => e.type === 'stageUp' && e.stage === 2));
  assert.strictEqual(s.lives, 3, '목숨 유지');
});

/* ---------- 편대·급강하 패턴 ---------- */
test('편대는 좌우 한계에서 방향을 바꾼다 (HUD 방향 표시용 dir)', () => {
  const s = calm(playing());
  const dirs = new Set();
  let flips = 0, prev = s.formation.dir;
  for (let i = 0; i < 60 * 8; i++) {
    G.step(s, {}, 1 / 60);
    calm(s);
    assert.ok(Math.abs(s.formation.offsetX) <= C.swayAmp + 1e-9);
    if (s.formation.dir !== prev) { flips++; prev = s.formation.dir; }
    dirs.add(s.formation.dir);
  }
  assert.deepStrictEqual([...dirs].sort(), [-1, 1]);
  assert.ok(flips >= 2, `flips=${flips}`);
});

test('편대 입장: 시작 직후 위에서 내려와 1.2초 뒤 제자리', () => {
  const s = G.startGame(G.createGame({ seed: 1 }));
  G.step(s, {}, 1 / 60);
  const e = s.enemies[0];
  assert.ok(e.y < e.slotY - 100, '위쪽에서 시작');
  run(s, 1.25);
  assert.strictEqual(s.formation.entry, 0);
  assert.strictEqual(e.y, e.slotY);
});

test('급강하는 간격마다 발생하고 동시 급강하 수 한계를 넘지 않는다', () => {
  const s = playing(7);
  const d = G.difficulty(1);
  let dives = 0, maxActive = 0;
  for (let i = 0; i < 60 * 20; i++) {
    s.player.invuln = 99; // 피격 없이 패턴만 관찰
    G.step(s, {}, 1 / 60);
    dives += s.events.filter(e => e.type === 'dive').length;
    maxActive = Math.max(maxActive, s.enemies.filter(e => e.state !== 'formation').length);
  }
  assert.ok(dives >= Math.floor(20 / d.diveInterval) - 2, `dives=${dives}`);
  assert.ok(maxActive >= 1 && maxActive <= d.maxDivers, `maxActive=${maxActive}`);
});

test('급강하한 적은 화면 아래로 빠진 뒤 위에서 돌아와 편대로 복귀한다', () => {
  const s = calm(playing());
  const e = G.launchDive(s);
  assert.strictEqual(e.state, 'diving');
  const states = new Set();
  for (let i = 0; i < 60 * 15 && !(states.has('returning') && e.state === 'formation'); i++) {
    s.player.invuln = 99; s.diveTimer = 1e9;
    G.step(s, {}, 1 / 60);
    states.add(e.state);
    if (e.state === 'diving') assert.ok(e.x >= 10 && e.x <= C.W - 10, '좌우 화면 안');
  }
  assert.ok(states.has('returning'), '복귀 단계 거침');
  assert.strictEqual(e.state, 'formation');
  assert.strictEqual(e.y, e.slotY);
});

test('급강하 적은 발사 조건이 맞으면 플레이어 쪽으로 1발만 쏜다', () => {
  const s = calm(playing());
  const e = G.launchDive(s);
  e.dive.willFire = true; e.dive.fireAt = 0;
  G.step(s, {}, 1 / 60);
  assert.strictEqual(s.enemyBullets.length, 1);
  const b = s.enemyBullets[0];
  assert.ok(b.vy > 0, '아래로');
  assert.ok(Math.abs(b.vx) <= 0.35 * b.vy + 1e-9, '각도 제한');
  run(s, 0.2);
  assert.strictEqual(s.enemyBullets.length <= 1, true, '두 번 쏘지 않음');
});

test('같은 시드면 같은 결과 (재현성), 다른 시드면 다른 결과', () => {
  const sim = seed => {
    const s = playing(seed);
    for (let i = 0; i < 60 * 12; i++) { s.player.invuln = 99; G.step(s, { fire: i % 20 < 10, right: i % 120 < 60, left: i % 120 >= 60 }, 1 / 60); }
    return JSON.stringify([s.score, s.enemies.map(e => [e.id, Math.round(e.x), Math.round(e.y), e.state])]);
  };
  assert.strictEqual(sim(42), sim(42));
  assert.notStrictEqual(sim(42), sim(43));
});

/* ---------- 점수판 ---------- */
test('recordScore: 점수 내림차순, 동점은 먼저 기록 우선, 상위 10개', () => {
  let b = [];
  [300, 100, 300, 500].forEach((sc, i) => { b = G.recordScore(b, { score: sc, stage: 1, at: i }); });
  assert.deepStrictEqual(b.map(x => [x.score, x.at]), [[500, 3], [300, 0], [300, 2], [100, 1]]);
  for (let i = 0; i < 20; i++) b = G.recordScore(b, { score: i * 10, stage: 1, at: 100 + i });
  assert.strictEqual(b.length, 10);
  assert.strictEqual(b[0].score, 500);
  const original = b.slice();
  G.recordScore(b, { score: 9999, stage: 9, at: 0 });
  assert.deepStrictEqual(b, original, '원본 불변');
});

test('mergeScores: 내보낸 하이스코어와 상위 10개 기록을 병합한다', () => {
  const current = G.recordScore([], { score: 20, stage: 1, mode: 'easy', at: new Date(0) });
  const entries = Array.from({ length: 12 }, (_, i) => ({ score: i * 10 + 10, stage: 2, mode: 'hard', at: '2026-01-01' }));
  const merged = G.mergeScores(current, 20, { hiScore: 999, board: entries });
  assert.strictEqual(merged.hiScore, 999);
  assert.strictEqual(merged.added, 12);
  assert.strictEqual(merged.board.length, 10);
  assert.strictEqual(merged.board[0].score, 120);
  assert.strictEqual(current.length, 1, '원본 불변');
  const highOnly = G.mergeScores([], 0, { hiScore: 123, board: [] });
  assert.strictEqual(highOnly.hiScore, 123);
  assert.strictEqual(highOnly.added, 0);
  assert.strictEqual(G.mergeScores(current, 999, { hiScore: 1, board: [] }).hiScore, 999);
});

test('mergeScores: 잘못된 수치·상속 속성·날짜가 기록을 깨뜨리지 않는다', () => {
  const now = new Date('2026-01-01T00:00:00Z');
  const data = [
    null, [], { score: null }, { score: ' ' }, { score: true }, { score: [] },
    { score: -1 }, { score: 1.5 }, { score: 'Infinity' }, { score: Number.MAX_SAFE_INTEGER + 1 },
    { score: '21', stage: 'Infinity', mode: 'constructor', at: { toString: 1, valueOf: 1 } },
    { score: 12, stage: 3, mode: 'hard', at: '2026-02-01' }
  ];
  const merged = G.mergeScores([], 7, data, now);
  assert.strictEqual(merged.added, 2);
  assert.strictEqual(merged.hiScore, 21);
  assert.strictEqual(merged.board[0].mode, 'normal');
  assert.strictEqual(merged.board[0].stage, 1);
  assert.strictEqual(merged.board[0].at, now);
  assert.strictEqual(merged.board[1].mode, 'hard');
  assert.strictEqual(merged.board[1].stage, 3);
  assert.strictEqual(merged.board[1].at.toISOString(), '2026-02-01T00:00:00.000Z');
  assert.strictEqual(G.mergeScores([], 7, null).hiScore, 7);
  assert.strictEqual(G.mergeScores([], 7, { hiScore: 'Infinity', board: [] }).hiScore, 7);
});

/* ---------- 계획 5.4 규약 (정적 검사) ---------- */
test('로직 블록은 DOM·브라우저 API를 쓰지 않는다', () => {
  for (const word of ['document', 'window', 'canvas', 'getContext', 'localStorage', 'requestAnimationFrame', 'Math.random']) {
    assert.ok(!LOGIC_SRC.includes(word), `로직에 ${word} 사용`);
  }
});

test('외부 리소스·이미지·사운드 파일을 불러오지 않는다', () => {
  const urls = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(x => x[1]).filter(u => !u.startsWith('#'));
  assert.deepStrictEqual(urls, [], `외부/파일 참조: ${urls.join(', ')}`);
  assert.ok(!/@import|url\(\s*['"]?(?!data:)/i.test(html), 'CSS 외부 참조');
  assert.ok(!/<(img|audio|video|iframe)\b/i.test(html), '미디어 태그');
  assert.ok(!/\bnew Audio\b|AudioContext/.test(html), '사운드');
});

test('저장소·네트워크를 쓰지 않는다 (메모리만)', () => {
  for (const word of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'XMLHttpRequest', 'WebSocket', 'document.cookie']) {
    assert.ok(!html.includes(word), `${word} 사용`);
  }
});

test('단일 HTML: 스크립트는 인라인 2개(로직, UI)뿐이다', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map(x => x[1].trim());
  assert.deepStrictEqual(scripts, ['id="game-logic"', '']);
  const files = fs.readdirSync(ROOT).filter(f => !f.startsWith('.'));
  assert.deepStrictEqual(files.filter(f => !['index.html', 'plan.md', 'done.md', 'README.md', 'tests'].includes(f)), [], '불필요한 파일');
  assert.ok(!fs.existsSync(path.join(ROOT, 'package.json')));
});

test('도움말 점수 막대는 CONFIG 값과 공통 최대값을 사용한다', () => {
  const helper = html.match(/const FOES = [^\n]+;\nfunction drawFoes\(\) \{[\s\S]*?\n\}\n/);
  assert.ok(helper, '도움말 렌더러');
  const box = { firstChild: null, innerHTML: '', querySelectorAll: () => [] };
  const ctx = { C, $: () => box };
  vm.createContext(ctx); vm.runInContext(helper[0] + '\ndrawFoes();', ctx);
  const values = [...box.innerHTML.matchAll(/width:([\d.]+)%"><\/i><\/span><b>(\d+)점/g)].map(m => [Number(m[1]), Number(m[2])]);
  assert.deepStrictEqual(values, [[37.5,150],[100,400],[20,80],[40,160],[12.5,50],[25,100]]);
});
test('원작 이름을 쓰지 않고, 메인 컬러·다크모드·모션 줄이기가 정의되어 있다', () => {
  assert.ok(!/galaga|갤러그|namco|남코/i.test(html), '원작 명칭');
  assert.ok(html.includes('--primary:#1428A0'));
  assert.ok(/data-theme=dark\][^}]*--primary:#6B7FE8/.test(html));
  assert.ok(html.includes('prefers-reduced-motion'));
  for (const em of ['❤️', '🚀', '✅', '❌', '⬆️', '📈', '⬅️', '➡️']) assert.ok(html.includes(em), `이모지 ${em}`);
});

test('테스트는 Node 내장 모듈만 쓴다', () => {
  const mods = [...fs.readFileSync(__filename, 'utf8').matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(x => x[1]);
  assert.deepStrictEqual([...new Set(mods)].sort(), ['assert', 'fs', 'path', 'vm']);
});

console.log(`\n${passed}개 통과, ${failed}개 실패`);
process.exit(failed ? 1 : 0);
