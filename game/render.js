// Rendering Vesper House: a readable blue-dark interior, one amber lantern
// cone with soft falloff, moonlight pools, drifting dust, and a Watcher who
// is only ever half-seen. The HUD is drawn large enough to read at a glance.
'use strict';

const VIEW_W = 1280, VIEW_H = 720, CAM_SCALE = 1.6;
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;

// Small deterministic hash so book spines and floor wear never shimmer.
function seededUnit(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function drawRoomFloors(ctx) {
  for (const room of ROOMS) {
    ctx.fillStyle = room.floor; ctx.fillRect(room.x, room.y, room.w, room.h);
    // Floorboards, worn paler where feet used to pass.
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1;
    for (let y = room.y + 16; y < room.y + room.h; y += 16) {
      ctx.beginPath(); ctx.moveTo(room.x, y); ctx.lineTo(room.x + room.w, y); ctx.stroke();
    }
    for (let i = 0; i < 26; i++) {
      const wx = room.x + seededUnit(room.x + i * 3) * room.w;
      const wy = room.y + seededUnit(room.y + i * 7) * room.h;
      ctx.fillStyle = 'rgba(190,205,230,.045)';
      ctx.fillRect(wx, wy, 22 + seededUnit(i) * 30, 3);
    }
    // Rug with a worn border, centred like the room still expects guests.
    const rx = room.x + room.w * 0.24, ry = room.y + room.h * 0.26;
    const rw = room.w * 0.52, rh = room.h * 0.48;
    ctx.fillStyle = room.rug; ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(216,190,140,.35)'; ctx.lineWidth = 2;
    ctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12);
    ctx.strokeStyle = 'rgba(216,190,140,.16)';
    ctx.strokeRect(rx + 16, ry + 16, rw - 32, rh - 32);
    ctx.fillStyle = 'rgba(220,228,245,.20)';
    ctx.font = '700 15px Georgia, serif'; ctx.textAlign = 'left';
    ctx.fillText(room.name.split('').join(' '), room.x + 14, room.y + room.h - 14);
  }
}

function drawMoonlightPools(ctx, time) {
  for (const win of WINDOWS) {
    const cx = win.x + win.w / 2, cy = win.y + win.h / 2;
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 150);
    grad.addColorStop(0, 'rgba(120,200,205,.30)');
    grad.addColorStop(1, 'rgba(120,200,205,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.ellipse(cx, cy + 40, 105, 74, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBookshelf(ctx, f) {
  ctx.fillStyle = '#241a20'; ctx.fillRect(f.x, f.y, f.w, f.h);
  const horizontal = f.w >= f.h;
  const spines = ['#5a3040', '#2e4a5a', '#5c4a26', '#33473a', '#4a2e52', '#6b4034'];
  const count = Math.floor((horizontal ? f.w : f.h) / 9);
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = spines[Math.floor(seededUnit(f.x + f.y + i) * spines.length)];
    if (horizontal) ctx.fillRect(f.x + 4 + i * 9, f.y + 4, 6, f.h - 9);
    else ctx.fillRect(f.x + 4, f.y + 4 + i * 9, f.w - 9, 6);
  }
  ctx.strokeStyle = 'rgba(216,190,140,.28)'; ctx.strokeRect(f.x + .5, f.y + .5, f.w - 1, f.h - 1);
}

function drawFurniturePiece(ctx, f, time) {
  const { x, y, w, h } = f;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(x + 4, y + 5, w, h); // contact shadow
  switch (f.kind) {
    case 'shelf': drawBookshelf(ctx, f); break;
    case 'desk': case 'table': case 'console': {
      ctx.fillStyle = '#3a2a26'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(230,200,150,.35)'; ctx.strokeRect(x + 3.5, y + 3.5, w - 7, h - 7);
      ctx.fillStyle = '#cfc4a6'; // papers left mid-sentence
      ctx.fillRect(x + w * .18, y + h * .3, 26, 18); ctx.fillRect(x + w * .55, y + h * .45, 22, 15);
      ctx.fillStyle = '#7a2e36'; ctx.beginPath(); ctx.arc(x + w * .8, y + h * .35, 7, 0, 7); ctx.fill();
      break;
    }
    case 'armchair': {
      ctx.fillStyle = '#402a3a'; roundedRect(ctx, x, y, w, h, 12); ctx.fill();
      ctx.fillStyle = '#54364a'; roundedRect(ctx, x + 9, y + 9, w - 18, h - 18, 9); ctx.fill();
      break;
    }
    case 'globe': {
      ctx.fillStyle = '#2c4a5e'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 17, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(216,190,140,.6)'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 17, 0, 7); ctx.stroke();
      ctx.fillStyle = '#4a6b4f'; ctx.beginPath(); ctx.ellipse(x + 15, y + 16, 8, 5, .6, 0, 7); ctx.fill();
      break;
    }
    case 'altar': {
      ctx.fillStyle = '#2e2a3e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d8cdb2'; ctx.fillRect(x + 8, y + 6, w - 16, 12);
      ctx.fillStyle = '#8a6a34'; ctx.fillRect(x + w / 2 - 3, y + 20, 6, 16);
      ctx.fillRect(x + w / 2 - 9, y + 25, 18, 4);
      break;
    }
    case 'pew': {
      ctx.fillStyle = '#33241f'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#463128'; ctx.fillRect(x, y, w, 8);
      ctx.strokeStyle = 'rgba(0,0,0,.5)';
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * w / 4, y + 4); ctx.lineTo(x + i * w / 4, y + h - 3); ctx.stroke(); }
      break;
    }
    case 'candelabra': {
      ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + h); ctx.lineTo(x + w / 2, y + 10); ctx.stroke();
      ctx.fillStyle = '#e8e0c8';
      for (const dx of [-7, 0, 7]) ctx.fillRect(x + w / 2 + dx - 2, y + 2, 4, 10);
      break;
    }
    case 'bed': {
      ctx.fillStyle = '#2c2438'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#b9b4c4'; ctx.fillRect(x + 8, y + 8, w - 16, 30);
      ctx.fillStyle = '#4a3560'; ctx.fillRect(x + 6, y + 44, w - 12, h - 52);
      ctx.fillStyle = '#5d4474'; ctx.fillRect(x + 6, y + 44, w - 12, 20);
      ctx.strokeStyle = 'rgba(0,0,0,.4)';
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + 50); ctx.lineTo(x + w / 2, y + h - 10); ctx.stroke();
      break;
    }
    case 'wardrobe': {
      ctx.fillStyle = '#2e2126'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(216,190,140,.4)'; ctx.strokeRect(x + 4.5, y + 4.5, w / 2 - 7, h - 9);
      ctx.strokeRect(x + w / 2 + 2.5, y + 4.5, w / 2 - 7, h - 9);
      ctx.fillStyle = '#05070c'; ctx.fillRect(x + w / 2 - 3, y + 5, 6, h - 10); // the gap, ajar
      break;
    }
    case 'dresser': {
      ctx.fillStyle = '#37282c'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#9fc4c9'; ctx.fillRect(x + w * .32, y + 5, w * .36, h - 12); // mirror
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      ctx.beginPath(); ctx.moveTo(x + w * .38, y + h - 8); ctx.lineTo(x + w * .55, y + 6);
      ctx.lineTo(x + w * .62, y + 6); ctx.lineTo(x + w * .45, y + h - 8); ctx.fill();
      break;
    }
    case 'cradle': {
      ctx.strokeStyle = '#4a3644'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 4, h / 2 - 4, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = '#6b5a72'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2 - 12, h / 2 - 10, 0, 0, 7); ctx.fill();
      break;
    }
    case 'counter': {
      ctx.fillStyle = '#24343a'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#39525a'; ctx.fillRect(x, y, w, 9);
      ctx.fillStyle = '#c9c2ae';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + 24 + i * 36, y + 19, 7, 0, 7); ctx.fill(); }
      break;
    }
    case 'stove': {
      ctx.fillStyle = '#1c1e26'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#3c404e';
      for (const [dx, dy] of [[14, 9], [40, 9], [14, 22], [40, 22]]) {
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 6, 0, 7); ctx.fill();
      }
      break;
    }
    case 'fridge': {
      ctx.fillStyle = '#5a6b70'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.moveTo(x, y + 16); ctx.lineTo(x + w, y + 16); ctx.stroke();
      ctx.fillStyle = '#d8cdb2'; ctx.fillRect(x + 10, y + 24, 14, 18); // a child's drawing
      break;
    }
    case 'piano': {
      ctx.fillStyle = '#14121e'; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.quadraticCurveTo(x + w + 6, y + h, x + w * .45, y + h);
      ctx.lineTo(x, y + h); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(216,190,140,.45)'; ctx.stroke();
      ctx.fillStyle = '#e6dfca'; ctx.fillRect(x + 8, y + h - 16, w * .62, 10);
      ctx.fillStyle = '#111';
      for (let i = 0; i < 14; i++) ctx.fillRect(x + 12 + i * 5.4, y + h - 16, 2.6, 6);
      break;
    }
    case 'fireplace': {
      ctx.fillStyle = '#3a2c2c'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#120c0e'; ctx.fillRect(x + 6, y + 18, w - 18, h - 36);
      for (let i = 0; i < 5; i++) { // embers that never quite died
        const fx = x + 14 + i * 6, fh = 16 + Math.sin(time * 6 + i * 1.7) * 6;
        ctx.fillStyle = i % 2 ? '#e07a2e' : '#f4b04a';
        ctx.beginPath(); ctx.moveTo(fx - 4, y + h - 20); ctx.lineTo(fx, y + h - 20 - fh);
        ctx.lineTo(fx + 4, y + h - 20); ctx.fill();
      }
      break;
    }
    case 'clock': {
      ctx.fillStyle = '#2c1f1c'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#d8cdb2'; ctx.beginPath(); ctx.arc(x + w / 2, y + 15, 11, 0, 7); ctx.fill();
      ctx.strokeStyle = '#222'; ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 15); ctx.lineTo(x + w / 2, y + 7);
      ctx.moveTo(x + w / 2, y + 15); ctx.lineTo(x + w / 2 + 7, y + 18); ctx.stroke();
      const swing = Math.sin(time * 2.2) * 7; // pendulum, still keeping house time
      ctx.strokeStyle = '#8a6a34'; ctx.beginPath();
      ctx.moveTo(x + w / 2, y + 30); ctx.lineTo(x + w / 2 + swing, y + h - 10); ctx.stroke();
      ctx.fillStyle = '#c9a44e'; ctx.beginPath(); ctx.arc(x + w / 2 + swing, y + h - 8, 5, 0, 7); ctx.fill();
      break;
    }
    case 'sofa': {
      ctx.fillStyle = '#33263e'; roundedRect(ctx, x, y, w, h, 10); ctx.fill();
      ctx.fillStyle = '#42324f';
      for (let i = 0; i < 3; i++) { roundedRect(ctx, x + 10 + i * (w - 20) / 3, y + 8, (w - 28) / 3, h - 16, 7); ctx.fill(); }
      break;
    }
    case 'stairs': {
      for (let i = 0; i < 7; i++) {
        ctx.fillStyle = i % 2 ? '#232c44' : '#2a3552';
        ctx.fillRect(x + i * (w / 7), y, w / 7, h);
      }
      ctx.strokeStyle = 'rgba(216,190,140,.4)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + h - 4); ctx.lineTo(x + w, y + 6); ctx.stroke();
      break;
    }
    case 'tub': {
      ctx.fillStyle = '#aebfc2'; roundedRect(ctx, x, y, w, h, 26); ctx.fill();
      ctx.fillStyle = '#1d4149'; roundedRect(ctx, x + 10, y + 9, w - 20, h - 18, 20); ctx.fill();
      ctx.strokeStyle = 'rgba(160,220,225,.5)';
      ctx.beginPath(); ctx.ellipse(x + w * .4, y + h / 2, 26, 8, 0, 0, 7); ctx.stroke();
      break;
    }
    case 'sink': case 'cabinet': {
      ctx.fillStyle = '#7e9296'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#c7d4d2'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w * .3, h * .3, 0, 0, 7); ctx.fill();
      break;
    }
    case 'crates': {
      ctx.fillStyle = '#3d2f24'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(216,190,140,.35)';
      ctx.strokeRect(x + 3.5, y + 3.5, w / 2 - 6, h - 7); ctx.strokeRect(x + w / 2 + 2.5, y + 3.5, w / 2 - 6, h - 7);
      ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + w / 2 - 3, y + h - 4);
      ctx.moveTo(x + w / 2 - 3, y + 4); ctx.lineTo(x + 4, y + h - 4); ctx.stroke();
      break;
    }
    case 'barrels': {
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = '#40301f'; ctx.beginPath();
        ctx.arc(x + 18 + i * 30, y + h / 2, 16, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(216,190,140,.4)'; ctx.beginPath();
        ctx.arc(x + 18 + i * 30, y + h / 2, 11, 0, 7); ctx.stroke();
      }
      break;
    }
    case 'coatstand': {
      ctx.strokeStyle = '#4a3826'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + h); ctx.lineTo(x + w / 2, y + 6); ctx.stroke();
      ctx.fillStyle = '#26324a'; // a coat, still holding a person's shape
      ctx.beginPath(); ctx.moveTo(x + w / 2, y + 8); ctx.lineTo(x + w - 4, y + h - 6);
      ctx.lineTo(x + 4, y + h - 6); ctx.closePath(); ctx.fill();
      break;
    }
    case 'safe': {
      ctx.fillStyle = '#232a33'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#8a6a34'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 13, 0, 7); ctx.stroke();
      ctx.fillStyle = '#c9a44e'; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, 7); ctx.fill();
      break;
    }
    default: ctx.fillStyle = '#2a3049'; ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawHouseWalls(ctx, time) {
  for (let ty = 0; ty < HOUSE_MAP.length; ty++) {
    for (let tx = 0; tx < HOUSE_MAP[0].length; tx++) {
      if (!tileIsWall(tx, ty)) continue;
      const x = tx * TILE, y = ty * TILE;
      ctx.fillStyle = '#0e1728'; ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = '#16233c'; ctx.fillRect(x, y, TILE, 7);
      ctx.strokeStyle = 'rgba(120,150,200,.14)'; ctx.strokeRect(x + .5, y + .5, TILE - 1, TILE - 1);
      if (!tileIsWall(tx, ty + 1)) { // lit inner edge where wall meets floor
        ctx.fillStyle = 'rgba(150,180,225,.20)'; ctx.fillRect(x, y + TILE - 3, TILE, 3);
      }
    }
  }
  // Windows with rain crawling down the glass.
  for (const win of WINDOWS) {
    ctx.fillStyle = '#a8d4d8'; ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = 'rgba(30,60,80,.55)';
    const vertical = win.h > win.w;
    for (let i = 0; i < 7; i++) {
      const slide = (time * 26 + i * 23) % (vertical ? win.h : win.w);
      if (vertical) ctx.fillRect(win.x + 2 + (i % 3) * 3, win.y + slide, 2, 9);
      else ctx.fillRect(win.x + slide, win.y + 2 + (i % 3) * 3, 9, 2);
    }
    ctx.strokeStyle = '#2a3c5c'; ctx.lineWidth = 2; ctx.strokeRect(win.x, win.y, win.w, win.h);
  }
  // Paintings: ancestors who disapprove of the lantern.
  for (const [px, py] of [[470, 296], [700, 296], [880, 520], [180, 520]]) {
    ctx.fillStyle = '#6b5326'; ctx.fillRect(px, py, 44, 30);
    ctx.fillStyle = '#1c2739'; ctx.fillRect(px + 4, py + 4, 36, 22);
    ctx.fillStyle = '#8d97a8'; ctx.beginPath(); ctx.ellipse(px + 22, py + 14, 7, 9, 0, 0, 7); ctx.fill();
  }
}

function drawFusePickup(ctx, fuse, time) {
  const bob = Math.sin(time * 3 + fuse.x) * 2.5;
  const glow = ctx.createRadialGradient(fuse.x, fuse.y + bob, 2, fuse.x, fuse.y + bob, 42);
  glow.addColorStop(0, 'rgba(255,196,84,.85)'); glow.addColorStop(1, 'rgba(255,196,84,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(fuse.x, fuse.y + bob, 42, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(fuse.x, fuse.y + bob); ctx.rotate(-0.5);
  ctx.fillStyle = '#f4b04a'; roundedRect(ctx, -6, -14, 12, 28, 4); ctx.fill();
  ctx.fillStyle = '#8a6a34'; ctx.fillRect(-6, -14, 12, 6); ctx.fillRect(-6, 8, 12, 6);
  ctx.fillStyle = '#fff3cf'; ctx.fillRect(-2, -8, 4, 16);
  ctx.restore();
}

function drawBreakerAndExit(ctx, game, time) {
  // Breaker panel in the cellar: five empty slots, then a row of green.
  ctx.fillStyle = '#1e2a30'; ctx.fillRect(BREAKER.x - 26, BREAKER.y - 34, 52, 68);
  ctx.strokeStyle = game.breakerOn ? '#7dd87d' : 'rgba(216,190,140,.6)';
  ctx.lineWidth = 2; ctx.strokeRect(BREAKER.x - 26, BREAKER.y - 34, 52, 68);
  for (let i = 0; i < 5; i++) {
    const lit = game.breakerOn || i < game.fusesHeld;
    ctx.fillStyle = lit ? '#ffd166' : '#10161f';
    ctx.fillRect(BREAKER.x - 18 + i * 8, BREAKER.y - 24, 5, 20);
  }
  ctx.fillStyle = '#d8cdb2'; ctx.font = '700 10px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('BREAKER', BREAKER.x, BREAKER.y + 14);
  ctx.fillStyle = game.breakerOn ? '#7dd87d' : '#5a6b70';
  ctx.beginPath(); ctx.arc(BREAKER.x, BREAKER.y + 25, 4, 0, 7); ctx.fill();
  // The front door: chained dark, or dawn spilling through the gap.
  const ex = EXIT_DOOR.x, ey = EXIT_DOOR.y;
  if (game.breakerOn) {
    const dawn = ctx.createRadialGradient(ex, ey, 6, ex, ey, 190);
    dawn.addColorStop(0, 'rgba(255,214,140,.95)'); dawn.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = dawn; ctx.beginPath(); ctx.arc(ex, ey - 30, 190, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b8'; ctx.fillRect(ex - 22, ey - 44, 44, 60);
  } else {
    ctx.fillStyle = '#241a20'; ctx.fillRect(ex - 22, ey - 44, 44, 60);
    ctx.strokeStyle = '#8a94a4'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(ex - 22, ey - 30); ctx.lineTo(ex + 22, ey - 6); ctx.stroke();
    ctx.fillStyle = '#c9a44e'; ctx.beginPath(); ctx.arc(ex, ey - 18, 6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(230,238,250,.75)'; ctx.font = '700 11px Georgia, serif';
  ctx.fillText(game.breakerOn ? 'EXIT — OPEN' : 'EXIT', ex, ey - 54);
}

function drawPlayerFigure(ctx, game, time) {
  const p = game.player;
  ctx.fillStyle = 'rgba(0,0,0,.5)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 15, 15, 6, 0, 0, 7); ctx.fill();
  const stepBob = p.moving ? Math.sin(time * 11) * 1.8 : 0;
  // Hooded coat, seen from above-behind; the lantern rides the aim side.
  ctx.fillStyle = '#31456b';
  ctx.beginPath(); ctx.moveTo(p.x, p.y - 16 + stepBob);
  ctx.quadraticCurveTo(p.x + 15, p.y - 4, p.x + 12, p.y + 15);
  ctx.quadraticCurveTo(p.x, p.y + 20, p.x - 12, p.y + 15);
  ctx.quadraticCurveTo(p.x - 15, p.y - 4, p.x, p.y - 16 + stepBob); ctx.fill();
  ctx.strokeStyle = 'rgba(190,210,240,.45)'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = '#e3c39a'; ctx.beginPath(); ctx.arc(p.x, p.y - 9 + stepBob, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#24365a'; ctx.beginPath(); ctx.arc(p.x, p.y - 12 + stepBob, 8.5, Math.PI, 0); ctx.fill();
  const lx = p.x + Math.cos(p.aim) * 19, ly = p.y + Math.sin(p.aim) * 19 + 4;
  ctx.strokeStyle = '#8a6a34'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(p.x + Math.cos(p.aim) * 9, p.y + Math.sin(p.aim) * 9);
  ctx.lineTo(lx, ly - 6); ctx.stroke();
  ctx.fillStyle = game.lanternOn && game.battery > 0 ? '#ffd166' : '#4a4238';
  roundedRect(ctx, lx - 5, ly - 7, 10, 13, 3); ctx.fill();
  ctx.strokeStyle = '#8a6a34'; ctx.strokeRect(lx - 5, ly - 7, 10, 13);
}

// Tall, thin, patient. The pale rim keeps the silhouette readable exactly
// where the cone gives up — half in the light is the whole point of it.
function drawWatcherFigure(ctx, game, time) {
  const w = game.watcher;
  const sway = Math.sin(w.sway) * 3;
  ctx.fillStyle = 'rgba(0,0,0,.65)';
  ctx.beginPath(); ctx.ellipse(w.x, w.y + 30, 20, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.moveTo(w.x + sway, w.y - 46);
  ctx.quadraticCurveTo(w.x + 17, w.y - 30, w.x + 13, w.y + 30);
  ctx.lineTo(w.x + 5, w.y + 22); ctx.lineTo(w.x - 2, w.y + 32);
  ctx.lineTo(w.x - 9, w.y + 21); ctx.lineTo(w.x - 14, w.y + 30);
  ctx.quadraticCurveTo(w.x - 17, w.y - 30, w.x + sway, w.y - 46);
  ctx.fill();
  ctx.strokeStyle = 'rgba(175,198,228,.55)'; ctx.lineWidth = 2; ctx.stroke();
  // Arms too long, hanging past where hands should end.
  ctx.strokeStyle = '#070b14'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(w.x - 12, w.y - 26);
  ctx.quadraticCurveTo(w.x - 24, w.y + 4, w.x - 20 + sway, w.y + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w.x + 12, w.y - 26);
  ctx.quadraticCurveTo(w.x + 24, w.y + 4, w.x + 20 + sway, w.y + 30); ctx.stroke();
  ctx.strokeStyle = 'rgba(175,198,228,.35)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(w.x - 24, w.y + 4); ctx.lineTo(w.x - 20 + sway, w.y + 30); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w.x + 24, w.y + 4); ctx.lineTo(w.x + 20 + sway, w.y + 30); ctx.stroke();
  // The head: pale, tilted, listening.
  ctx.save(); ctx.translate(w.x + sway, w.y - 52); ctx.rotate(Math.sin(w.sway * 0.7) * 0.16);
  ctx.fillStyle = '#cdd3c8'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 14, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(90,100,110,.5)'; ctx.beginPath(); ctx.ellipse(3, 4, 6, 9, 0, 0, 7); ctx.fill();
  ctx.restore();
}

function drawWatcherEyes(ctx, game) {
  const w = game.watcher, sway = Math.sin(w.sway) * 3;
  const alpha = 0.55 + (w.exposure || 0) * 0.45;
  ctx.fillStyle = `rgba(235,242,230,${alpha})`;
  ctx.beginPath(); ctx.arc(w.x + sway - 4, w.y - 54, 2.1, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(w.x + sway + 4, w.y - 54, 2.1, 0, 7); ctx.fill();
}

function drawDriftingDust(ctx, cam, time) {
  ctx.fillStyle = 'rgba(235,220,190,.5)';
  for (let i = 0; i < 70; i++) {
    const dx = cam.x + seededUnit(i * 3.1) * 820 + Math.sin(time * 0.24 + i) * 14;
    const dy = cam.y + seededUnit(i * 7.7) * 470 + Math.cos(time * 0.18 + i * 1.3) * 10;
    ctx.globalAlpha = 0.12 + seededUnit(i) * 0.3;
    ctx.beginPath(); ctx.arc(dx, dy, 1.3, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHouseScene(ctx, game, cam, time) {
  ctx.save();
  ctx.setTransform(CAM_SCALE, 0, 0, CAM_SCALE, -cam.x * CAM_SCALE, -cam.y * CAM_SCALE);
  ctx.fillStyle = '#060b16'; ctx.fillRect(cam.x - 10, cam.y - 10, 830, 480);
  drawRoomFloors(ctx);
  drawMoonlightPools(ctx, time);
  for (const f of FURNITURE) drawFurniturePiece(ctx, f, time);
  drawHouseWalls(ctx, time);
  drawBreakerAndExit(ctx, game, time);
  for (const fuse of game.fuses) if (!fuse.taken) drawFusePickup(ctx, fuse, time);
  for (const bat of game.batteries) {
    if (bat.taken) continue;
    ctx.fillStyle = '#2e7d6b'; roundedRect(ctx, bat.x - 7, bat.y - 11, 14, 22, 3); ctx.fill();
    ctx.fillStyle = '#bfe8d8'; ctx.fillRect(bat.x - 3, bat.y - 15, 6, 5);
    ctx.fillStyle = '#eafff4'; ctx.font = '700 11px Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText('+', bat.x, bat.y + 4);
  }
  for (const note of game.notes) {
    if (note.read) continue;
    ctx.fillStyle = '#d8cdb2'; ctx.fillRect(note.x - 9, note.y - 7, 18, 14);
    ctx.strokeStyle = 'rgba(90,70,40,.7)';
    ctx.beginPath(); ctx.moveTo(note.x - 6, note.y - 2); ctx.lineTo(note.x + 6, note.y - 2);
    ctx.moveTo(note.x - 6, note.y + 2); ctx.lineTo(note.x + 4, note.y + 2); ctx.stroke();
  }
  drawWatcherFigure(ctx, game, time);
  drawPlayerFigure(ctx, game, time);
  drawDriftingDust(ctx, cam, time);
  ctx.restore();
}

// Darkness with the lantern punched through it: a wide soft cone plus a
// small honest glow at your feet. Ambient stays readable, never pitch black.
function drawDarknessAndLanternCone(ctx, game, cam, time) {
  const p = game.player;
  const sx = (p.x - cam.x) * CAM_SCALE, sy = (p.y - cam.y) * CAM_SCALE;
  const lit = game.lanternOn && game.battery > 0;
  const sputter = game.battery < 18 && lit ? (Math.sin(time * 31) > 0.55 ? 0.55 : 1) : 1;
  const flicker = (0.97 + Math.sin(time * 13) * 0.015 + Math.sin(time * 47) * 0.015) * sputter;
  const coneLength = 660 * flicker;

  const lctx = lightCanvas.getContext('2d');
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = lit ? 'rgba(3,7,16,.58)' : 'rgba(2,5,12,.76)';
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  if (lit) {
    const coneGrad = lctx.createRadialGradient(sx, sy, 30, sx, sy, coneLength);
    coneGrad.addColorStop(0, 'rgba(0,0,0,.98)');
    coneGrad.addColorStop(0.55, 'rgba(0,0,0,.88)');
    coneGrad.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = coneGrad;
    lctx.beginPath(); lctx.moveTo(sx, sy);
    lctx.arc(sx, sy, coneLength, p.aim - 0.46, p.aim + 0.46);
    lctx.closePath(); lctx.fill();
  }
  const glowR = lit ? 190 * flicker : 96;
  const glowGrad = lctx.createRadialGradient(sx, sy, 8, sx, sy, glowR);
  glowGrad.addColorStop(0, 'rgba(0,0,0,.95)');
  glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = glowGrad;
  lctx.beginPath(); lctx.arc(sx, sy, glowR, 0, 7); lctx.fill();
  ctx.drawImage(lightCanvas, 0, 0);

  if (lit) { // amber wash inside the cone, warm against the blue dark
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const wash = ctx.createRadialGradient(sx, sy, 20, sx, sy, coneLength);
    wash.addColorStop(0, 'rgba(255,178,72,.30)');
    wash.addColorStop(0.6, 'rgba(255,160,60,.13)');
    wash.addColorStop(1, 'rgba(255,150,50,0)');
    ctx.fillStyle = wash;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.arc(sx, sy, coneLength, p.aim - 0.46, p.aim + 0.46);
    ctx.closePath(); ctx.fill();
    const core = ctx.createRadialGradient(sx, sy, 2, sx, sy, 120);
    core.addColorStop(0, 'rgba(255,214,140,.5)'); core.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(sx, sy, 120, 0, 7); ctx.fill();
    ctx.restore();
  }
  // The eyes survive the dark. They are supposed to.
  ctx.save();
  ctx.setTransform(CAM_SCALE, 0, 0, CAM_SCALE, -cam.x * CAM_SCALE, -cam.y * CAM_SCALE);
  drawWatcherEyes(ctx, game);
  ctx.restore();

  // Vignette, breathing harder as sanity thins.
  const sanityPulse = game.sanity < 42 ? (42 - game.sanity) / 42 : 0;
  const vig = ctx.createRadialGradient(640, 360, 300, 640, 360, 780);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, `rgba(2,4,10,${0.42 + sanityPulse * (0.22 + Math.sin(time * 3.4) * 0.08)})`);
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (game.hurtFlash > 0) {
    ctx.fillStyle = `rgba(150,24,32,${game.hurtFlash * 0.17})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawResourceBar(ctx, x, y, label, value, colour) {
  ctx.fillStyle = 'rgba(230,238,250,.92)';
  ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 6);
  ctx.fillStyle = 'rgba(10,16,28,.85)'; roundedRect(ctx, x, y, 168, 15, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(200,214,238,.45)'; ctx.strokeRect(x + .5, y + .5, 167, 14);
  const shown = Math.max(0, Math.min(100, value));
  ctx.fillStyle = shown < 24 ? '#d8544e' : colour;
  if (shown > 0) { roundedRect(ctx, x + 2, y + 2, (164 * shown) / 100, 11, 3); ctx.fill(); }
  ctx.fillStyle = '#0a101c'; ctx.font = '700 11px Georgia, serif';
  ctx.fillText(Math.round(shown) + '', x + 6, y + 12);
}

function drawHud(ctx, game) {
  const barGrad = ctx.createLinearGradient(0, 0, 0, 92);
  barGrad.addColorStop(0, 'rgba(4,8,16,.92)'); barGrad.addColorStop(1, 'rgba(4,8,16,0)');
  ctx.fillStyle = barGrad; ctx.fillRect(0, 0, VIEW_W, 92);
  drawResourceBar(ctx, 26, 34, '🔦 BATTERY', game.battery, '#f4b04a');
  drawResourceBar(ctx, 214, 34, '🧠 SANITY', game.sanity, '#7fc4c9');
  drawResourceBar(ctx, 402, 34, '♥ HEALTH', game.health, '#c95d63');
  // Objective, centre stage: the one sentence that matters.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8'; ctx.font = '700 27px Georgia, serif';
  ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 8;
  ctx.fillText(game.objective, 760, 42);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(220,228,245,.75)'; ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText(roomNameAt(game.player.x, game.player.y) + '  ·  ' + formatClock(game.elapsed), 760, 66);
  // Fuse rack, top right.
  ctx.fillStyle = 'rgba(230,238,250,.92)'; ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'right'; ctx.fillText('FUSES', 1254, 28);
  for (let i = 0; i < 5; i++) {
    const fx = 1130 + i * 26, filled = i < game.fusesHeld || game.breakerOn;
    ctx.fillStyle = filled ? '#ffd166' : 'rgba(40,52,74,.9)';
    roundedRect(ctx, fx, 36, 13, 26, 4); ctx.fill();
    ctx.strokeStyle = filled ? '#8a6a34' : 'rgba(200,214,238,.4)';
    ctx.strokeRect(fx + .5, 36.5, 12, 25);
    if (filled) { ctx.fillStyle = '#fff3cf'; ctx.fillRect(fx + 4, 42, 5, 14); }
  }
  ctx.fillStyle = '#ffe9b8'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText(game.fusesHeld + ' / 5', 1254, 82);
  // Bottom strip: controls, stamina, lantern state.
  ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(220,228,245,.72)';
  ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD move · mouse aim · SHIFT sprint · F lantern · E interact · P pause', 26, 700);
  ctx.fillStyle = 'rgba(10,16,28,.8)'; roundedRect(ctx, 1010, 686, 150, 11, 4); ctx.fill();
  ctx.fillStyle = '#a8c69a';
  if (game.stamina > 0) { roundedRect(ctx, 1012, 688, 146 * game.stamina / 100, 7, 3); ctx.fill(); }
  ctx.fillStyle = 'rgba(220,228,245,.8)'; ctx.font = '700 12px Georgia, serif';
  ctx.fillText('STAMINA', 1010, 682);
  ctx.textAlign = 'right';
  ctx.fillStyle = game.lanternOn && game.battery > 0 ? '#ffd166' : '#8d97a8';
  ctx.fillText(game.lanternOn ? (game.battery > 0 ? 'LANTERN LIT' : 'LANTERN DEAD') : 'LANTERN DOUSED — battery charging, sanity falling', 1254, 700);
  if (game.prompt) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,10,20,.88)';
    const w = ctx.measureText(game.prompt).width + 90;
    roundedRect(ctx, 640 - w / 2, 622, w, 42, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.65)'; ctx.stroke();
    ctx.fillStyle = '#ffe9b8'; ctx.font = '700 21px Georgia, serif';
    ctx.fillText(game.prompt, 640, 650);
  }
  if (game.toast && game.toastFor > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'italic 700 22px Georgia, serif';
    const toastW = ctx.measureText(game.toast).width + 56;
    ctx.fillStyle = 'rgba(5,8,16,.82)';
    roundedRect(ctx, 640 - toastW / 2, 98, toastW, 40, 20); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.35)'; ctx.stroke();
    ctx.fillStyle = 'rgba(255,233,184,.97)';
    ctx.fillText(game.toast, 640, 126);
  }
}

function formatClock(seconds) {
  const m = Math.floor(seconds / 60), s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function drawTitleScreen(ctx, game, time) {
  ctx.fillStyle = 'rgba(3,6,13,.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(6,10,20,.88)'; roundedRect(ctx, 70, 96, 620, 528, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.5)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f4b04a'; ctx.font = '700 17px Georgia, serif';
  ctx.fillText('V E S P E R   H O U S E', 116, 158);
  ctx.fillStyle = '#ffe9b8'; ctx.font = '700 64px Georgia, serif';
  ctx.fillText('THE LAST', 112, 228);
  ctx.fillText('LANTERN', 112, 296);
  ctx.fillStyle = 'rgba(226,232,246,.92)'; ctx.font = '19px Georgia, serif';
  const lines = [
    'The house went dark with everyone still inside it.',
    'Find the five fuses. Wake the breaker. Reach the door.',
    '',
    'Your lantern holds the Watcher still — while it burns.',
    'Douse it and the battery recovers, but the dark',
    'starts taking your sanity instead. Choose, corridor',
    'by corridor, which one you can afford to lose.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 116, 348 + i * 29));
  const pulse = 0.72 + Math.sin(time * 2.6) * 0.28;
  ctx.fillStyle = `rgba(255,209,102,${pulse})`; ctx.font = '700 24px Georgia, serif';
  ctx.fillText('PRESS ENTER OR CLICK TO LIGHT THE LANTERN', 116, 584);
}

function drawEndScreen(ctx, game, escaped, time) {
  if (escaped) {
    const dawn = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    dawn.addColorStop(0, '#2c4a5e'); dawn.addColorStop(0.55, '#c98a4a');
    dawn.addColorStop(1, '#ffe0a0');
    ctx.fillStyle = dawn; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Vesper House behind you, smaller already; the open door still lit.
    const sun = ctx.createRadialGradient(640, 560, 40, 640, 560, 560);
    sun.addColorStop(0, 'rgba(255,240,200,.75)'); sun.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sun; ctx.fillRect(0, 0, VIEW_W, 580);
    ctx.fillStyle = '#101a2a';
    ctx.beginPath(); ctx.moveTo(320, 560); ctx.lineTo(320, 350); ctx.lineTo(470, 262);
    ctx.lineTo(810, 262); ctx.lineTo(960, 350); ctx.lineTo(960, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a1220'; // roof ridge and chimneys
    ctx.beginPath(); ctx.moveTo(300, 356); ctx.lineTo(470, 252); ctx.lineTo(810, 252);
    ctx.lineTo(980, 356); ctx.lineTo(950, 356); ctx.lineTo(800, 276); ctx.lineTo(480, 276);
    ctx.lineTo(330, 356); ctx.closePath(); ctx.fill();
    ctx.fillRect(452, 196, 34, 78); ctx.fillRect(794, 196, 34, 78);
    ctx.fillRect(444, 188, 50, 12); ctx.fillRect(786, 188, 50, 12);
    // Bare trees keeping their distance from the path.
    ctx.strokeStyle = '#101a2a'; ctx.lineCap = 'round';
    for (const [tx, flip] of [[196, 1], [1084, -1]]) {
      ctx.lineWidth = 13;
      ctx.beginPath(); ctx.moveTo(tx, 560); ctx.quadraticCurveTo(tx + 8 * flip, 440, tx - 6 * flip, 356); ctx.stroke();
      ctx.lineWidth = 7;
      for (const [bx, by] of [[64, 300], [-52, 316], [40, 262]]) {
        ctx.beginPath(); ctx.moveTo(tx - 4 * flip, 392);
        ctx.quadraticCurveTo(tx + bx * flip * .5, 348, tx + bx * flip, by); ctx.stroke();
      }
    }
    for (const [wx, wy] of [[392, 372], [512, 340], [734, 340], [854, 372], [430, 462], [816, 462]]) {
      ctx.fillStyle = 'rgba(255,209,102,.9)'; ctx.fillRect(wx, wy, 34, 48);
      ctx.strokeStyle = '#0a1220'; ctx.lineWidth = 3; ctx.strokeRect(wx, wy, 34, 48);
      ctx.beginPath(); ctx.moveTo(wx + 17, wy); ctx.lineTo(wx + 17, wy + 48);
      ctx.moveTo(wx, wy + 24); ctx.lineTo(wx + 34, wy + 24); ctx.stroke();
    }
    // The open door, dawn pouring down the path toward you.
    ctx.fillStyle = 'rgba(255,238,190,.5)';
    ctx.beginPath(); ctx.moveTo(612, 560); ctx.lineTo(668, 560);
    ctx.lineTo(760, 720); ctx.lineTo(520, 720); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a1220'; ctx.fillRect(596, 408, 88, 152);
    ctx.fillStyle = '#fff3cf'; ctx.fillRect(608, 420, 64, 140);
    ctx.fillStyle = '#101a2a';
    ctx.beginPath(); ctx.moveTo(672, 420); ctx.lineTo(700, 438); ctx.lineTo(700, 560);
    ctx.lineTo(672, 560); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c9a44e'; ctx.beginPath(); ctx.arc(688, 492, 4, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(16,26,42,.62)'; ctx.fillRect(0, 560, VIEW_W, 160);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#101a2a'; ctx.font = '700 62px Georgia, serif';
    ctx.fillText('YOU ESCAPED VESPER HOUSE', 640, 132);
    ctx.font = 'italic 22px Georgia, serif';
    ctx.fillText('Dawn, and the lantern finally allowed to go out.', 640, 172);
  } else {
    ctx.fillStyle = 'rgba(8,4,8,.9)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    const vig = ctx.createRadialGradient(640, 340, 120, 640, 340, 720);
    vig.addColorStop(0, 'rgba(120,20,28,.24)'); vig.addColorStop(1, 'rgba(0,0,0,.85)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e8d8d0'; ctx.font = '700 64px Georgia, serif';
    ctx.fillText('THE HOUSE KEEPS YOU', 640, 210);
    ctx.font = 'italic 22px Georgia, serif'; ctx.fillStyle = 'rgba(232,216,208,.8)';
    ctx.fillText(game.deathCause || 'The lantern went out, and something was already standing there.', 640, 256);
  }
  // Statistics panel, same honest ledger either way.
  ctx.fillStyle = 'rgba(6,10,20,.9)'; roundedRect(ctx, 420, 596, 440, 104, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.stroke();
  ctx.fillStyle = '#ffe9b8'; ctx.font = '700 20px Georgia, serif'; ctx.textAlign = 'center';
  const stats = `TIME ${formatClock(game.elapsed)}   ·   FUSES ${game.fusesHeld}/5   ·   SANITY ${Math.round(game.sanity)}%`;
  ctx.fillText(stats, 640, 640);
  ctx.fillStyle = 'rgba(226,232,246,.9)'; ctx.font = '17px Georgia, serif';
  ctx.fillText(escaped ? 'Press R to go back in. Someone has to.' : 'Press R to light the lantern again.', 640, 674);
}

function drawOverlayPanel(ctx, title, body, footer) {
  ctx.fillStyle = 'rgba(3,6,13,.68)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = 'rgba(8,12,24,.96)'; roundedRect(ctx, 340, 190, 600, 340, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b8'; ctx.font = '700 34px Georgia, serif';
  ctx.fillText(title, 640, 262);
  ctx.fillStyle = 'rgba(226,232,246,.94)'; ctx.font = '20px Georgia, serif';
  body.forEach((line, i) => ctx.fillText(line, 640, 322 + i * 32));
  ctx.fillStyle = '#f4b04a'; ctx.font = '700 18px Georgia, serif';
  ctx.fillText(footer, 640, 492);
}

function wrapNoteText(text) {
  const words = text.split(' '), lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > 44) { lines.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}
