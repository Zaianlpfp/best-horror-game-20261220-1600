// main.js — game state, input, the loop, and deterministic screenshot staging.
// MOTHER'S COAT: find 4 fuses, restore the breaker, get out. She freezes in
// your torch beam and walks everywhere you are not looking.
'use strict';
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = {};
let mouseDX = 0;

const g = {
  state: 'title', t: 0, time: 0, clock: '0:00',
  player: { x: 2.5, y: 2.5, a: 0 },
  lit: true, battery: 100, fuses: 0, powered: false,
  objective: 'FIND 4 FUSES', message: '', msgT: 0,
  danger: 0, bobY: 0, tilt: 0, shake: 0, stamina: 1,
  items: [], breaker: findCells('K')[0], exit: findCells('E')[0],
  say(text) { this.message = text; this.msgT = 3.2; },
};
function resetGame() {
  const s = findCells('S')[0];
  g.player = { x: s.x, y: s.y, a: 0 };
  g.lit = true; g.battery = 100; g.fuses = 0; g.powered = false;
  g.objective = 'FIND 4 FUSES'; g.message = ''; g.msgT = 0;
  g.time = 0; g.danger = 0; g.stamina = 1; g.tilt = 0; g.shake = 0;
  g.items = findCells('F').map(p => ({ kind: 'fuse', x: p.x, y: p.y, taken: false }))
    .concat(findCells('b').map(p => ({ kind: 'battery', x: p.x, y: p.y, taken: false })));
  Her.reset();
}
resetGame();
// Title backdrop: the corridor, and her at the far end of it.
g.player = { x: 6.35, y: 2.5, a: 0.07 };
Her.x = 11.25; Her.y = 2.92; Her.pose = 'stand';

function startPlay() {
  Audio2.start();
  if (g.state !== 'play') resetGame();
  g.state = 'play';
  g.say('She only moves where you do not look.');
}
addEventListener('keydown', e => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Enter' && g.state !== 'play') startPlay();
  if (e.code === 'KeyF' && g.state === 'play') {
    if (g.battery > 0) { g.lit = !g.lit; Audio2.click(); }
  }
  if (e.code === 'KeyE' && g.state === 'play') interact();
});
addEventListener('keyup', e => { keys[e.code] = false; });
canvas.addEventListener('click', () => {
  if (g.state !== 'play') { startPlay(); return; }
  if (document.pointerLockElement !== canvas && canvas.requestPointerLock) canvas.requestPointerLock();
});
addEventListener('mousemove', e => {
  if (document.pointerLockElement === canvas) mouseDX += e.movementX;
  else if (e.buttons) mouseDX += e.movementX; // drag-look fallback
});

function interact() {
  const p = g.player;
  if (!g.powered && g.fuses >= 4 && Math.hypot(p.x - g.breaker.x, p.y - g.breaker.y) < 1.3) {
    g.powered = true;
    g.objective = 'RUN';
    g.say('The door is open. So is she.');
    Audio2.breaker(); Audio2.sting();
    Her.vanish(g);
  } else if (g.powered && Math.hypot(p.x - g.exit.x, p.y - g.exit.y) < 1.3) {
    g.state = 'escape';
    if (document.exitPointerLock) document.exitPointerLock();
  } else if (!g.powered && Math.hypot(p.x - g.breaker.x, p.y - g.breaker.y) < 1.3) {
    g.say('The breaker needs ' + (4 - g.fuses) + ' more fuse' + (4 - g.fuses === 1 ? '' : 's') + '.');
  } else if (!g.powered && Math.hypot(p.x - g.exit.x, p.y - g.exit.y) < 1.3) {
    g.say('Locked. No power, no door.');
  }
}

function movePlayer(dt) {
  const p = g.player;
  p.a += mouseDX * 0.0022; mouseDX = 0;
  if (keys.ArrowLeft || keys.KeyQ) p.a -= 1.9 * dt;
  if (keys.ArrowRight) p.a += 1.9 * dt;
  let fwd = 0, strafe = 0;
  if (keys.KeyW || keys.ArrowUp) fwd += 1;
  if (keys.KeyS || keys.ArrowDown) fwd -= 1;
  if (keys.KeyA) strafe -= 1;
  if (keys.KeyD) strafe += 1;
  const running = (keys.ShiftLeft || keys.ShiftRight) && g.stamina > 0.02 && fwd > 0;
  g.stamina = Math.max(0, Math.min(1, g.stamina + (running ? -dt / 3.2 : dt / 5)));
  const speed = running ? 3.9 : 2.55;
  const m = Math.hypot(fwd, strafe) || 1;
  const vx = (Math.cos(p.a) * fwd - Math.sin(p.a) * strafe) / m * speed;
  const vy = (Math.sin(p.a) * fwd + Math.cos(p.a) * strafe) / m * speed;
  const r = 0.22;
  if (fwd || strafe) {
    if (!isSolid(p.x + vx * dt + Math.sign(vx) * r, p.y)) p.x += vx * dt;
    if (!isSolid(p.x, p.y + vy * dt + Math.sign(vy) * r)) p.y += vy * dt;
    g.bobY = Math.sin(g.t * (running ? 11 : 8)) * (running ? 7 : 4);
    g.stepT = (g.stepT || 0) - dt;
    if (g.stepT <= 0) { g.stepT = running ? 0.32 : 0.46; Audio2.step(running); }
  } else g.bobY *= 0.85;
  g.tilt = strafe * -0.012 + (running ? Math.sin(g.t * 11) * 0.006 : 0);
}

let heartT = 0;
function update(dt) {
  g.t += dt;
  if (g.msgT > 0) g.msgT -= dt;
  if (g.state !== 'play') return;
  g.time += dt;
  const mm = Math.floor(g.time / 60), ss = Math.floor(g.time % 60);
  g.clock = mm + ':' + String(ss).padStart(2, '0');
  movePlayer(dt);
  if (g.lit) {
    g.battery -= dt * (100 / 170);
    if (g.battery <= 0) { g.battery = 0; g.lit = false; g.say('The torch dies. She does not.'); Audio2.click(); }
  }
  Her.update(g, dt);
  const d = Her.distTo(g.player);
  g.danger = Math.max(0, Math.min(1, (5.5 - d) / 4.5)) * (Her.seen ? 1 : 0.55);
  g.shake = d < 2.2 && Her.seen ? (2.2 - d) * 5 : 0;
  heartT -= dt;
  if (d < 7 && heartT <= 0) {
    heartT = 0.45 + d * 0.13;
    Audio2.heartbeat(Math.max(0, 1 - d / 7));
  }
  for (const it of g.items) {
    if (it.taken || Math.hypot(it.x - g.player.x, it.y - g.player.y) > 0.55) continue;
    it.taken = true; Audio2.pickup();
    if (it.kind === 'fuse') {
      g.fuses++;
      if (g.fuses >= 4) { g.objective = 'RESTORE THE BREAKER'; g.say('All four. Now the cellar breaker.'); }
      else { g.objective = 'FIND 4 FUSES — ' + g.fuses + ' FOUND'; g.say('She felt that.'); }
      Audio2.whisper();
    } else {
      g.battery = Math.min(100, g.battery + 45);
      g.say('Fresh batteries. Keep her lit.');
    }
  }
  if (d < 0.58) {
    g.state = 'dead'; g.danger = 1;
    Audio2.death();
    if (document.exitPointerLock) document.exitPointerLock();
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  if (!g.frozen) update(dt);
  if (g.state === 'dead') drawDead(ctx, g);
  else if (g.state === 'escape') drawEscape(ctx, g);
  else {
    drawScene(ctx, g);
    if (g.state === 'title') drawTitle(ctx, g);
  }
  requestAnimationFrame(frame);
}

// Deterministic staging for screenshots: the real renderer, posed states.
function stageScreenshot(shot) {
  g.frozen = true; g.state = 'play'; g.t = 7.3; g.clock = '3:41';
  if (shot === '1') {          // cover: she fills the corridor, caught reaching
    g.player = { x: 7.55, y: 2.55, a: -0.05 };
    Her.x = 10.05; Her.y = 2.82; Her.pose = 'reach';
    g.fuses = 2; g.battery = 78; g.objective = 'FIND 4 FUSES — 2 FOUND';
    g.danger = 0.55; g.say('She only moves where you do not look.'); g.msgT = 3;
    g.items.forEach(it => { if (it.x < 8) it.taken = true; });
  } else if (shot === '2') {   // washroom tile: a fuse, and her by the sinks
    g.player = { x: 14.15, y: 3.15, a: -0.20 };
    Her.x = 17.7; Her.y = 2.15; Her.pose = 'stand';
    g.fuses = 1; g.battery = 92; g.objective = 'FIND 4 FUSES — 1 FOUND';
    g.danger = 0.22; g.message = ''; g.msgT = 0;
  } else if (shot === '3') {   // cellar, power on: red light, low torch, she lunges
    g.player = { x: 8.25, y: 13.55, a: 0.04 };
    Her.x = 10.95; Her.y = 13.35; Her.pose = 'lunge';
    g.fuses = 4; g.battery = 17; g.powered = true; g.objective = 'RUN';
    g.danger = 0.92; g.tilt = 0.018; g.message = ''; g.msgT = 0;
    g.items.forEach(it => { if (it.kind === 'fuse') it.taken = true; });
  } else if (shot === '4') {   // escape at dawn; she stays in the doorway
    g.state = 'escape'; g.fuses = 4; g.clock = '4:07';
  } else if (shot === 'title') {
    g.state = 'title';
    g.player = { x: 6.35, y: 2.5, a: 0.07 };
    Her.x = 11.25; Her.y = 2.92; Her.pose = 'stand';
    g.objective = 'FIND 4 FUSES';
  } else if (shot === 'dead') {
    g.state = 'dead'; g.fuses = 3;
  }
}
const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageScreenshot(shotParam);
requestAnimationFrame(frame);
