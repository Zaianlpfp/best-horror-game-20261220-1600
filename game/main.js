// THE LAST LANTERN — Vesper House. Game loop, input, resources, objectives.
// The choice at the heart of it: light holds the Watcher but burns battery;
// darkness recharges the battery but eats sanity. There is no safe state,
// only the one you can currently afford.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const keys = new Set();
const mouse = { x: 900, y: 300 };

function freshGame() {
  return {
    mode: 'title', // title | play | pause | note | dead | escape
    player: { x: PLAYER_START.x, y: PLAYER_START.y, aim: -Math.PI / 2, moving: false },
    watcher: { x: WATCHER_START.x, y: WATCHER_START.y, path: [], repathIn: 0,
               sway: 0, exposure: 0, wasSeen: false, unseenFor: 0 },
    camera: { x: 256, y: 254 },
    battery: 100, sanity: 100, health: 100, stamina: 100,
    lanternOn: true, fusesHeld: 0, breakerOn: false,
    fuses: FUSE_SPOTS.map(f => ({ ...f, taken: false })),
    batteries: BATTERY_SPOTS.map(b => ({ ...b, taken: false })),
    notes: NOTE_SPOTS.map(n => ({ ...n, read: false })),
    objective: 'Find 5 fuses', prompt: '', toast: '', toastFor: 0,
    elapsed: 0, hurtCooldown: 0, hurtFlash: 0, deathCause: '', activeNote: null,
  };
}
let game = freshGame();

function showToast(text) { game.toast = text; game.toastFor = 3.4; }

function updateObjective() {
  if (game.breakerOn) game.objective = 'RUN — the front door is open';
  else if (game.fusesHeld >= 5) game.objective = 'Take the fuses to the cellar breaker';
  else if (game.fusesHeld === 4) game.objective = 'Find the last fuse';
  else game.objective = `Find 5 fuses — ${game.fusesHeld} found`;
}

function collectFuse(fuse) {
  fuse.taken = true;
  game.fusesHeld += 1;
  HouseAudio.playPickupChime();
  showToast(game.fusesHeld >= 5
    ? 'The fifth fuse. Below, something starts walking faster.'
    : `Fuse ${game.fusesHeld} of 5 — from ${fuse.room}. It noticed.`);
  updateObjective();
}

function installFusesAtBreaker() {
  game.breakerOn = true;
  HouseAudio.playBreakerClunk();
  showToast('The house exhales. Every light, all at once — RUN.');
  updateObjective();
}

function escapeHouse() {
  game.mode = 'escape';
  HouseAudio.playEscapeChord();
}
function dieInTheDark(cause) {
  game.mode = 'dead';
  game.deathCause = cause;
}

function findInteractable() {
  const p = game.player;
  const near = (x, y, r) => Math.hypot(x - p.x, y - p.y) < r;
  for (const fuse of game.fuses) {
    if (!fuse.taken && near(fuse.x, fuse.y, 58)) {
      return { label: '[E] Take the fuse', act: () => collectFuse(fuse) };
    }
  }
  for (const bat of game.batteries) {
    if (!bat.taken && near(bat.x, bat.y, 52)) {
      return { label: '[E] Take the battery (+35)', act: () => {
        bat.taken = true; game.battery = Math.min(100, game.battery + 35);
        HouseAudio.playBatteryClick(); showToast('Battery swapped. The flame stands taller.');
      } };
    }
  }
  for (const note of game.notes) {
    if (!note.read && near(note.x, note.y, 54)) {
      return { label: '[E] Read the note', act: () => {
        note.read = true; game.activeNote = note; game.mode = 'note';
        game.sanity = Math.min(100, game.sanity + 4);
      } };
    }
  }
  if (near(BREAKER.x, BREAKER.y, 72)) {
    if (game.breakerOn) return { label: 'The breaker hums. Go.', act: () => {} };
    if (game.fusesHeld >= 5) return { label: '[E] Fit the five fuses', act: installFusesAtBreaker };
    return { label: `Breaker — ${game.fusesHeld} of 5 fuses fitted`, act: () => {
      showToast('Five empty slots. The house is waiting for all of them.');
    } };
  }
  if (near(EXIT_DOOR.x, EXIT_DOOR.y - 26, 66)) {
    if (game.breakerOn) return { label: '[E] Open the door — escape', act: escapeHouse };
    return { label: 'Chained. The lock is electric, and dead.', act: () => {
      showToast('No power, no door. Five fuses, then the breaker below.');
    } };
  }
  return null;
}

function updatePlayerMovement(dt) {
  const p = game.player;
  let dx = 0, dy = 0;
  if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
  if (keys.has('d') || keys.has('arrowright')) dx += 1;
  if (keys.has('w') || keys.has('arrowup')) dy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) dy += 1;
  const length = Math.hypot(dx, dy);
  p.moving = length > 0;
  const sprinting = (keys.has('shift')) && game.stamina > 1 && p.moving;
  const speed = sprinting ? 238 : 156;
  if (sprinting) game.stamina = Math.max(0, game.stamina - 27 * dt);
  else game.stamina = Math.min(100, game.stamina + 17 * dt);
  if (p.moving) {
    const stepX = (dx / length) * speed * dt;
    const stepY = (dy / length) * speed * dt;
    if (!circleBlocked(p.x + stepX, p.y, 13)) p.x += stepX;
    if (!circleBlocked(p.x, p.y + stepY, 13)) p.y += stepY;
    HouseAudio.playFootstep(sprinting, performance.now());
  }
  // Aim from the mouse, in world space through the camera.
  const worldMouseX = game.camera.x + mouse.x / CAM_SCALE;
  const worldMouseY = game.camera.y + mouse.y / CAM_SCALE;
  if (Math.hypot(worldMouseX - p.x, worldMouseY - p.y) > 14) {
    p.aim = Math.atan2(worldMouseY - p.y, worldMouseX - p.x);
  }
}

// Battery against sanity: the two meters are one decision.
function updateResources(dt, watcherDistance) {
  const lit = game.lanternOn && game.battery > 0;
  if (lit) game.battery = Math.max(0, game.battery - 0.52 * dt);
  else if (!game.lanternOn) game.battery = Math.min(100, game.battery + 2.4 * dt);
  if (game.battery <= 0 && game.lanternOn) {
    game.lanternOn = false;
    showToast('The lantern died. It recharges in the dark — so does your fear.');
  }
  if (!lit) game.sanity -= 1.45 * dt;
  else if (watcherDistance > 300) game.sanity += 0.55 * dt;
  if (watcherDistance < 190) game.sanity -= (190 - watcherDistance) / 190 * 2.6 * dt;
  game.sanity = Math.max(0, Math.min(100, game.sanity));
  if (game.sanity <= 0) dieInTheDark('Your mind let go of the room, and the room kept the rest.');
  if (game.health <= 0) dieInTheDark('Cold hands, patient as furniture. The lantern rolled away, still lit.');
}

function updateCamera(dt) {
  const targetX = Math.max(0, Math.min(HOUSE_W - 800, game.player.x - 400));
  const targetY = Math.max(0, Math.min(HOUSE_H - 450, game.player.y - 225));
  const ease = Math.min(1, dt * 5);
  game.camera.x += (targetX - game.camera.x) * ease;
  game.camera.y += (targetY - game.camera.y) * ease;
}

function updateGame(dt) {
  if (game.mode !== 'play') return;
  game.elapsed += dt;
  game.hurtCooldown = Math.max(0, game.hurtCooldown - dt);
  game.hurtFlash = Math.max(0, game.hurtFlash - dt * 1.4);
  game.toastFor = Math.max(0, game.toastFor - dt);
  updatePlayerMovement(dt);
  const watcherDistance = updateWatcherHunt(game, dt);
  HouseAudio.updateHeartbeat(watcherDistance, performance.now());
  updateResources(dt, watcherDistance);
  const interactable = findInteractable();
  game.prompt = interactable ? interactable.label : '';
  game.pendingAction = interactable ? interactable.act : null;
  updateCamera(dt);
}

function renderFrame(time) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04070e'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (game.mode === 'escape') { drawEndScreen(ctx, game, true, time); return; }
  drawHouseScene(ctx, game, game.camera, time);
  drawDarknessAndLanternCone(ctx, game, game.camera, time);
  if (game.mode === 'title') { drawTitleScreen(ctx, game, time); return; }
  drawHud(ctx, game);
  if (game.mode === 'pause') {
    drawOverlayPanel(ctx, 'THE LANTERN RESTS',
      ['WASD move · mouse aim · SHIFT sprint', 'F douse / light the lantern · E interact',
       '', 'Light freezes the Watcher and burns battery.',
       'Darkness recharges battery and eats sanity.'],
      'PRESS P TO KEEP WALKING');
  } else if (game.mode === 'note' && game.activeNote) {
    drawOverlayPanel(ctx, game.activeNote.title,
      wrapNoteText(game.activeNote.text), 'PRESS E TO PUT IT DOWN');
  } else if (game.mode === 'dead') {
    drawEndScreen(ctx, game, false, time);
  }
}

function startRun() {
  const keepMode = 'play';
  game = freshGame();
  game.mode = keepMode;
  updateObjective();
  game.objective = 'Find 5 fuses';
  showToast('Five fuses. One lantern. Do not let it stand behind you.');
  HouseAudio.startHouseDrone();
}

// Deterministic staging for screenshots: the real renderer, posed states.
function stageScreenshot(shot) {
  game = freshGame();
  game.mode = 'play';
  const p = game.player, w = game.watcher;
  if (shot === '1') {          // cover: hall, Watcher half-caught in the cone
    p.x = 560; p.y = 395; p.aim = 0.12;
    w.x = 880; w.y = 340; w.exposure = 0.45;
    game.fusesHeld = 2; game.battery = 78; game.sanity = 86; game.elapsed = 214;
    game.fuses[0].taken = game.fuses[2].taken = true;
    showToast('It freezes in the light. It knows that you know.');
  } else if (shot === '2') {   // library: fuse glow, eyes in the far corner
    p.x = 250; p.y = 190; p.aim = -2.44;
    w.x = 362; w.y = 98; w.exposure = 0;
    game.fusesHeld = 1; game.battery = 64; game.sanity = 92; game.elapsed = 96;
    game.fuses[2].taken = true;
    game.prompt = '[E] Take the fuse';
  } else if (shot === '3') {   // chase: low everything, Watcher at the edge
    p.x = 640; p.y = 384; p.aim = 0.1;
    w.x = 792; w.y = 328; w.exposure = 0.3;
    game.fusesHeld = 4; game.battery = 16; game.sanity = 24; game.health = 58;
    game.elapsed = 587; game.hurtFlash = 0.4;
    game.fuses.forEach((f, i) => { f.taken = i !== 4; });
    showToast('IT IS STANDING WHERE THE LIGHT ENDS');
  } else if (shot === '4') {   // escape at dawn
    game.mode = 'escape';
    game.fusesHeld = 5; game.breakerOn = true;
    game.sanity = 37; game.health = 58; game.elapsed = 754;
  } else if (shot === 'title') {
    game.mode = 'title';
    p.x = 640; p.y = 384; p.aim = -0.4; w.x = 900; w.y = 320;
  }
  game.toastFor = 99;
  updateObjective();
  if (game.fusesHeld === 0 && game.mode === 'play') game.objective = 'Find 5 fuses';
  game.camera.x = Math.max(0, Math.min(HOUSE_W - 800, p.x - 400));
  game.camera.y = Math.max(0, Math.min(HOUSE_H - 450, p.y - 225));
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) {
  stageScreenshot(shotParam);
  const drawStaged = () => renderFrame(12.34);
  drawStaged();
  requestAnimationFrame(drawStaged);
} else {
  let last = performance.now();
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    updateGame(dt);
    renderFrame(now / 1000);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (game.mode === 'title' && (key === 'enter' || key === ' ')) startRun();
  else if ((game.mode === 'dead' || game.mode === 'escape') && key === 'r') startRun();
  else if (game.mode === 'note' && (key === 'e' || key === 'enter')) game.mode = 'play';
  else if (key === 'p' || key === 'escape') {
    if (game.mode === 'play') game.mode = 'pause';
    else if (game.mode === 'pause') game.mode = 'play';
  } else if (game.mode === 'play' && key === 'f') {
    game.lanternOn = !game.lanternOn;
    HouseAudio.playLanternToggle(game.lanternOn);
    showToast(game.lanternOn ? 'Lit. It stops where the light starts.'
                             : 'Doused. Battery recovering — sanity is not.');
  } else if (game.mode === 'play' && key === 'e' && game.pendingAction) {
    game.pendingAction();
  }
});
addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  mouse.y = (event.clientY - rect.top) * (VIEW_H / rect.height);
});
canvas.addEventListener('click', () => {
  HouseAudio.startHouseDrone();
  if (game.mode === 'title') startRun();
});
