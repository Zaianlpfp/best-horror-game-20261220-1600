// render.js — first-person raycaster: wallpaper, tile and brick by column,
// billboard furniture, the flashlight beam, film grain, and a near-empty HUD.
'use strict';
const W = 1280, H = 720, FOV = 1.15; // ~66 degrees
const WALL_RGB = {
  '#': [116, 84, 54],   // nicotine wallpaper
  'T': [66, 104, 94],  // washroom tile
  'B': [96, 44, 36],   // cellar brick
  'D': [84, 58, 40],    // panelled door
  'W': [52, 74, 104],   // moonlit window
};
function shade(rgb, s) {
  return 'rgb(' + Math.min(255, rgb[0] * s | 0) + ',' + Math.min(255, rgb[1] * s | 0) + ',' + Math.min(255, rgb[2] * s | 0) + ')';
}
let grainPattern = null;
function makeGrain(ctx) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), img = g.createImageData(256, 256);
  let seed = 1234567;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const v = seed % 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  grainPattern = ctx.createPattern(c, 'repeat');
}

// Cast one ray; returns perpendicular distance, wall type, and texture u.
function castRay(px, py, angle) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let mapX = Math.floor(px), mapY = Math.floor(py);
  const ddx = Math.abs(1 / (dx || 1e-9)), ddy = Math.abs(1 / (dy || 1e-9));
  let stepX, stepY, sideX, sideY;
  if (dx < 0) { stepX = -1; sideX = (px - mapX) * ddx; } else { stepX = 1; sideX = (mapX + 1 - px) * ddx; }
  if (dy < 0) { stepY = -1; sideY = (py - mapY) * ddy; } else { stepY = 1; sideY = (mapY + 1 - py) * ddy; }
  let side = 0;
  for (let i = 0; i < 64; i++) {
    if (sideX < sideY) { sideX += ddx; mapX += stepX; side = 0; }
    else { sideY += ddy; mapY += stepY; side = 1; }
    if (SOLID.includes(cellAt(mapX, mapY))) break;
  }
  const dist = side === 0 ? sideX - ddx : sideY - ddy;
  let u = side === 0 ? py + dist * dy : px + dist * dx;
  u -= Math.floor(u);
  return { dist: Math.max(dist, 0.05), type: wallType(mapX, mapY), u, side, cx: mapX, cy: mapY };
}

function drawWallColumn(ctx, x, colW, hit, bright) {
  const h = H * 1.14 / hit.dist, top = (H - h) / 2, u = hit.u;
  const base = WALL_RGB[hit.type];
  const hash = ((hit.cx * 73 + hit.cy * 149) % 17) / 17;
  const s = bright * (hit.side ? 0.66 : 1) * (0.82 + hash * 0.34);
  ctx.fillStyle = shade(base, s);
  ctx.fillRect(x, top, colW + 1, h);
  const dark = shade(base, s * 0.55), darker = shade(base, s * 0.34);
  if (hit.type === '#') { // damask stripes over dark wainscot
    if ((u * 6) % 1 < 0.45) { ctx.fillStyle = shade(base, s * 0.68); ctx.fillRect(x, top, colW + 1, h * 0.66); }
    ctx.fillStyle = darker; ctx.fillRect(x, top + h * 0.68, colW + 1, h * 0.32);
    ctx.fillStyle = shade([160, 124, 78], s); ctx.fillRect(x, top + h * 0.665, colW + 1, Math.max(1, h * 0.012));
    if (Math.abs(((u * 3) % 1) - 0.5) < 0.05) { ctx.fillStyle = shade(base, s * 1.25); ctx.fillRect(x, top + h * 0.30, colW + 1, h * 0.05); }
  } else if (hit.type === 'T') { // grout grid, grime at the skirting
    if ((u * 4) % 1 < 0.06) { ctx.fillStyle = dark; ctx.fillRect(x, top, colW + 1, h); }
    ctx.fillStyle = dark;
    for (let i = 1; i < 8; i++) ctx.fillRect(x, top + h * i / 8, colW + 1, Math.max(1, h * 0.007));
    const th = ((hit.cx * 31 + hit.cy * 57 + Math.floor(u * 4) * 13) % 11) / 11;
    ctx.fillStyle = 'rgba(0,0,0,' + (th * 0.22) + ')'; ctx.fillRect(x, top, colW + 1, h);
    ctx.fillStyle = 'rgba(10,16,12,' + (0.45 * Math.min(1, s)) + ')';
    ctx.fillRect(x, top + h * 0.82, colW + 1, h * 0.18);
  } else if (hit.type === 'B') { // brick courses with offset joints
    for (let i = 0; i < 12; i++) {
      const bh = ((hit.cx * 41 + hit.cy * 67 + i * 19 + Math.floor(u * 4 + (i % 2) * 0.5) * 7) % 13) / 13;
      ctx.fillStyle = 'rgba(0,0,0,' + (bh * 0.34) + ')';
      ctx.fillRect(x, top + h * i / 12, colW + 1, h / 12);
    }
    ctx.fillStyle = darker;
    for (let i = 1; i < 12; i++) ctx.fillRect(x, top + h * i / 12, colW + 1, Math.max(1, h * 0.008));
    if ((u * 4) % 1 < 0.05 || ((u * 4 + 0.5) % 1) < 0.05) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.fillRect(x, top, colW + 1, h); }
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x, top + h * 0.88, colW + 1, h * 0.12);
  } else if (hit.type === 'D') { // door panels and a brass knob glint
    if (u < 0.07 || u > 0.93) { ctx.fillStyle = darker; ctx.fillRect(x, top, colW + 1, h); }
    ctx.fillStyle = dark;
    [0.10, 0.46, 0.54, 0.90].forEach(f => ctx.fillRect(x, top + h * f, colW + 1, Math.max(1, h * 0.016)));
    if (Math.abs(u - 0.82) < 0.03) { ctx.fillStyle = shade([216, 178, 104], s * 1.3); ctx.fillRect(x, top + h * 0.50, colW + 1, h * 0.035); }
  } else if (hit.type === 'W') { // window: cold pane, muntins, moon smear
    const pane = ctx.createLinearGradient(0, top, 0, top + h);
    pane.addColorStop(0, shade([150, 180, 216], s * 0.9));
    pane.addColorStop(0.5, shade([84, 112, 150], s));
    pane.addColorStop(1, shade([36, 50, 76], s));
    ctx.fillStyle = pane; ctx.fillRect(x, top + h * 0.06, colW + 1, h * 0.72);
    ctx.fillStyle = darker;
    if (Math.abs(u - 0.5) < 0.035 || u < 0.05 || u > 0.95) ctx.fillRect(x, top, colW + 1, h * 0.82);
    ctx.fillRect(x, top + h * 0.40, colW + 1, Math.max(1, h * 0.02));
    ctx.fillRect(x, top + h * 0.78, colW + 1, h * 0.22);
  }
}

function drawFloorCeiling(ctx, g) {
  const cellar = g.player.y >= 12, tile = g.player.x >= 13 && g.player.y <= 7;
  const ceil = ctx.createLinearGradient(0, 0, 0, H / 2);
  ceil.addColorStop(0, '#020202');
  ceil.addColorStop(1, g.powered ? '#2a0d0a' : cellar ? '#160b08' : tile ? '#0a1412' : '#171008');
  ctx.fillStyle = ceil; ctx.fillRect(0, 0, W, H / 2);
  const floor = ctx.createLinearGradient(0, H / 2, 0, H);
  floor.addColorStop(0, g.powered ? '#33100c' : cellar ? '#1d100b' : tile ? '#10201c' : '#241708');
  floor.addColorStop(1, '#050302');
  ctx.fillStyle = floor; ctx.fillRect(0, H / 2, W, H / 2);
  // Floorboards rushing past: perspective lines below, beams above.
  ctx.strokeStyle = 'rgba(0,0,0,.34)'; ctx.lineWidth = 2;
  for (let i = 1; i < 15; i++) {
    const y = H / 2 + (H / 2) * Math.pow(i / 15, 2.1);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.24)'; ctx.lineWidth = 2;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath(); ctx.moveTo(W / 2 + i * 26, H / 2); ctx.lineTo(W / 2 + i * 210, H); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.65)'; ctx.lineWidth = 5;
  for (let i = 1; i < 7; i++) {
    const y = H / 2 - (H / 2) * Math.pow(i / 7, 2.1);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  if (g.lit) { // the pool of light at your feet
    const pool = ctx.createRadialGradient(W / 2, H * 0.86, 40, W / 2, H * 0.86, 560);
    pool.addColorStop(0, 'rgba(255,196,110,.30)'); pool.addColorStop(1, 'rgba(255,196,110,0)');
    ctx.fillStyle = pool; ctx.fillRect(0, H / 2, W, H / 2);
  }
}

// --- billboard props -------------------------------------------------------
function drawProp(ctx, kind, cx, groundY, size, s, g) {
  const u = size; // one cell tall
  ctx.save(); ctx.translate(cx, groundY);
  const sil = shade([26, 20, 16], s * 2.2), mid = shade([74, 56, 40], s * 2.0);
  if (kind === 'chair') {
    ctx.fillStyle = sil;
    ctx.fillRect(-u * 0.16, -u * 0.62, u * 0.05, u * 0.62); ctx.fillRect(u * 0.11, -u * 0.62, u * 0.05, u * 0.62);
    ctx.fillRect(-u * 0.16, -u * 0.62, u * 0.32, u * 0.07); ctx.fillRect(-u * 0.16, -u * 0.44, u * 0.32, u * 0.05);
    ctx.fillStyle = mid; ctx.fillRect(-u * 0.19, -u * 0.30, u * 0.38, u * 0.05);
    ctx.fillStyle = sil;
    ctx.fillRect(-u * 0.17, -u * 0.25, u * 0.04, u * 0.25); ctx.fillRect(u * 0.13, -u * 0.25, u * 0.04, u * 0.25);
  } else if (kind === 'lamp') {
    ctx.fillStyle = sil; ctx.fillRect(-u * 0.02, -u * 0.62, u * 0.04, u * 0.62);
    const glow = ctx.createRadialGradient(0, -u * 0.72, 2, 0, -u * 0.72, u * 0.34);
    glow.addColorStop(0, 'rgba(255,190,100,' + (0.5 * s + 0.08) + ')'); glow.addColorStop(1, 'rgba(255,190,100,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -u * 0.72, u * 0.34, 0, 7); ctx.fill();
    ctx.fillStyle = shade([196, 140, 84], s * 1.6);
    ctx.beginPath(); ctx.moveTo(-u * 0.13, -u * 0.60); ctx.lineTo(-u * 0.08, -u * 0.82);
    ctx.lineTo(u * 0.08, -u * 0.82); ctx.lineTo(u * 0.13, -u * 0.60); ctx.closePath(); ctx.fill();
  } else if (kind === 'portrait') {
    ctx.save(); ctx.rotate(-0.045);
    ctx.fillStyle = shade([84, 62, 34], s * 1.6); ctx.fillRect(-u * 0.19, -u * 0.82, u * 0.38, u * 0.80);
    ctx.fillStyle = shade([28, 26, 32], s * 1.5); ctx.fillRect(-u * 0.15, -u * 0.78, u * 0.30, u * 0.72);
    ctx.fillStyle = shade([120, 130, 140], s * 1.15); // a pale moon over black hills
    ctx.beginPath(); ctx.arc(u * 0.07, -u * 0.66, u * 0.035, 0, 7); ctx.fill();
    ctx.fillStyle = shade([16, 18, 20], s * 1.6);
    ctx.beginPath(); ctx.moveTo(-u * 0.17, -u * 0.06); ctx.lineTo(-u * 0.04, -u * 0.42);
    ctx.lineTo(u * 0.05, -u * 0.30); ctx.lineTo(u * 0.17, -u * 0.06); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (kind === 'sink') {
    ctx.fillStyle = shade([132, 150, 144], s * 1.25);
    ctx.beginPath(); ctx.ellipse(0, -u * 0.42, u * 0.24, u * 0.07, 0, 0, 7); ctx.fill();
    ctx.fillRect(-u * 0.05, -u * 0.42, u * 0.10, u * 0.42);
    ctx.strokeStyle = shade([150, 160, 165], s * 1.8); ctx.lineWidth = Math.max(1, u * 0.02);
    ctx.beginPath(); ctx.moveTo(0, -u * 0.46); ctx.quadraticCurveTo(0, -u * 0.62, u * 0.08, -u * 0.58); ctx.stroke();
    ctx.fillStyle = shade([40, 58, 56], s * 1.4); ctx.fillRect(-u * 0.17, -u * 0.98, u * 0.34, u * 0.40); // mirror
    ctx.fillStyle = 'rgba(200,225,220,' + (0.20 * s + 0.04) + ')';
    ctx.beginPath(); ctx.moveTo(-u * 0.17, -u * 0.58); ctx.lineTo(u * 0.02, -u * 0.98); ctx.lineTo(u * 0.17, -u * 0.98); ctx.lineTo(-u * 0.02, -u * 0.58); ctx.fill();
  } else if (kind === 'plant') {
    ctx.fillStyle = shade([92, 54, 38], s * 1.8);
    ctx.beginPath(); ctx.moveTo(-u * 0.13, -u * 0.26); ctx.lineTo(u * 0.13, -u * 0.26); ctx.lineTo(u * 0.09, 0); ctx.lineTo(-u * 0.09, 0); ctx.fill();
    ctx.strokeStyle = shade([30, 40, 28], s * 2.0); ctx.lineWidth = Math.max(1, u * 0.014); ctx.lineCap = 'round';
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(0, -u * 0.26);
      ctx.quadraticCurveTo(i * u * 0.05, -u * 0.55, i * u * 0.085, -u * (0.62 + (4 - Math.abs(i)) * 0.05)); ctx.stroke();
    }
  } else if (kind === 'barrel') {
    ctx.fillStyle = mid;
    ctx.beginPath(); ctx.ellipse(0, -u * 0.30, u * 0.20, u * 0.30, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = sil; ctx.lineWidth = Math.max(1, u * 0.02);
    [-0.48, -0.30, -0.12].forEach(f => { ctx.beginPath(); ctx.ellipse(0, u * f, u * 0.20, u * 0.045, 0, 0, Math.PI); ctx.stroke(); });
  } else if (kind === 'fuse') {
    const bob = Math.sin(g.t * 2.4 + cx) * u * 0.02, cy = -u * 0.40 + bob;
    const glow = ctx.createRadialGradient(0, cy, 2, 0, cy, u * 0.20);
    glow.addColorStop(0, 'rgba(255,196,84,.8)'); glow.addColorStop(1, 'rgba(255,196,84,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, cy, u * 0.20, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.save(); ctx.translate(0, cy); ctx.rotate(0.6);
    ctx.fillRect(-u * 0.024, -u * 0.075, u * 0.048, u * 0.15);
    ctx.fillStyle = '#8a6a30'; ctx.fillRect(-u * 0.034, -u * 0.09, u * 0.068, u * 0.028); ctx.fillRect(-u * 0.034, u * 0.062, u * 0.068, u * 0.028);
    ctx.restore();
  } else if (kind === 'battery') {
    const cy = -u * 0.30;
    const glow = ctx.createRadialGradient(0, cy, 2, 0, cy, u * 0.20);
    glow.addColorStop(0, 'rgba(120,255,170,.55)'); glow.addColorStop(1, 'rgba(120,255,170,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, cy, u * 0.20, 0, 7); ctx.fill();
    ctx.fillStyle = '#2e7d4f'; ctx.fillRect(-u * 0.034, cy - u * 0.062, u * 0.068, u * 0.124);
    ctx.fillStyle = '#cfe8d8'; ctx.fillRect(-u * 0.014, cy - u * 0.082, u * 0.028, u * 0.02);
  } else if (kind === 'breaker') {
    ctx.fillStyle = shade([58, 62, 68], s * 1.9); ctx.fillRect(-u * 0.20, -u * 0.85, u * 0.40, u * 0.55);
    ctx.fillStyle = shade([30, 32, 36], s * 1.9); ctx.fillRect(-u * 0.16, -u * 0.81, u * 0.32, u * 0.47);
    ctx.fillStyle = g.powered ? '#7dff9a' : (Math.sin(g.t * 4) > 0 ? '#ff4444' : '#7a1616');
    ctx.beginPath(); ctx.arc(0, -u * 0.72, u * 0.035, 0, 7); ctx.fill();
    ctx.strokeStyle = shade([190, 196, 204], s * 1.9); ctx.lineWidth = Math.max(2, u * 0.03); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, -u * 0.55); ctx.lineTo(u * 0.07, g.powered ? -u * 0.40 : -u * 0.68); ctx.stroke();
    ctx.fillStyle = sil; ctx.fillRect(-u * 0.03, -u * 0.30, u * 0.06, u * 0.30);
  } else if (kind === 'exit') {
    const dw = u * 0.52, dh = u * 1.02;
    if (g.powered) { // dawn leaking around the frame
      const glow = ctx.createRadialGradient(0, -dh / 2, 4, 0, -dh / 2, u * 0.75);
      glow.addColorStop(0, 'rgba(255,214,140,.75)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = glow; ctx.fillRect(-u * 0.75, -dh - u * 0.2, u * 1.5, dh + u * 0.4);
    }
    ctx.fillStyle = shade([66, 44, 30], s * 2.0); ctx.fillRect(-dw / 2, -dh, dw, dh);
    ctx.strokeStyle = shade([36, 24, 16], s * 2.0); ctx.lineWidth = Math.max(1, u * 0.015);
    ctx.strokeRect(-dw * 0.36, -dh * 0.92, dw * 0.72, dh * 0.36);
    ctx.strokeRect(-dw * 0.36, -dh * 0.48, dw * 0.72, dh * 0.36);
    ctx.fillStyle = g.powered ? '#ffe9b0' : shade([150, 120, 70], s * 1.8);
    ctx.beginPath(); ctx.arc(dw * 0.36, -dh * 0.5, u * 0.028, 0, 7); ctx.fill();
    ctx.fillStyle = g.powered ? 'rgba(255,224,150,.95)' : 'rgba(255,224,150,.14)';
    ctx.fillRect(-dw / 2, -u * 0.018, dw, u * 0.018); // light under the door
  }
  ctx.restore();
}

function drawScene(ctx, g) {
  ctx.save();
  if (g.tilt) { ctx.translate(W / 2, H / 2); ctx.rotate(g.tilt); ctx.translate(-W / 2, -H / 2); }
  if (g.shake) ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  drawFloorCeiling(ctx, g);
  const p = g.player, colW = 2, cols = W / colW, zbuf = new Float32Array(cols);
  const flicker = g.lit && g.battery < 22 ? (Math.sin(g.t * 31) > 0.55 ? 0.45 : 1) : 1;
  for (let i = 0; i < cols; i++) {
    const off = (i / cols - 0.5) * FOV;
    const hit = castRay(p.x, p.y, p.a + off);
    const perp = hit.dist * Math.cos(off);
    zbuf[i] = perp;
    const beam = g.lit ? Math.max(0, 1 - perp / 11) * (1 - Math.pow(Math.abs(off) / (FOV / 2), 2) * 0.55) * flicker : 0;
    const ambient = g.powered ? 0.22 + Math.sin(g.t * 2.2) * 0.05 : 0.14;
    const bright = ambient + beam * 1.05;
    drawWallColumn(ctx, i * colW, colW, { dist: perp, type: hit.type, u: hit.u, side: hit.side, cx: hit.cx, cy: hit.cy }, bright);
  }
  // Sprites, far to near, clipped column-by-column against the walls.
  const sprites = [];
  PROPS.forEach(pr => sprites.push({ kind: pr.kind, x: pr.x, y: pr.y }));
  g.items.forEach(it => { if (!it.taken) sprites.push({ kind: it.kind, x: it.x, y: it.y }); });
  sprites.push({ kind: 'breaker', x: g.breaker.x, y: g.breaker.y });
  sprites.push({ kind: 'exit', x: g.exit.x, y: g.exit.y });
  sprites.push({ kind: 'her', x: Her.x, y: Her.y });
  sprites.forEach(sp => { sp.d = Math.hypot(sp.x - p.x, sp.y - p.y); });
  sprites.sort((a, b) => b.d - a.d);
  const tanHalf = Math.tan(FOV / 2);
  for (const sp of sprites) {
    let rel = Math.atan2(sp.y - p.y, sp.x - p.x) - p.a;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > FOV * 0.85 || sp.d < 0.12) continue;
    const perp = sp.d * Math.cos(rel);
    const size = H * 1.14 / perp;
    const cx = W / 2 + (Math.tan(rel) / tanHalf) * (W / 2);
    const groundY = H / 2 + size / 2 + (g.bobY || 0);
    const halfW = size * (sp.kind === 'her' ? 0.48 : 0.34);
    ctx.save();
    ctx.beginPath();
    let any = false;
    for (let x = Math.max(0, cx - halfW); x < Math.min(W, cx + halfW); x += colW) {
      if (perp < zbuf[Math.floor(x / colW)]) { ctx.rect(x, 0, colW, H); any = true; }
    }
    if (!any) { ctx.restore(); continue; }
    ctx.clip();
    const beam = g.lit ? Math.max(0, 1 - perp / 11) * flicker : 0;
    const s = Math.min(1, 0.16 + beam * 0.95 + (g.powered ? 0.14 : 0));
    if (sp.kind === 'her') {
      const rim = g.powered ? 'rgba(255,90,70,.85)' : 'rgba(255,196,120,.8)';
      ctx.globalAlpha = Math.min(1, 0.35 + s);
      drawHer(ctx, cx, groundY, size * 1.55, Her.pose, rim, g.t);
      ctx.globalAlpha = 1;
      if (!g.lit && sp.d < 8) { // in darkness, only her eyes give her away
        ctx.fillStyle = 'rgba(240,235,220,.9)';
        const ey = groundY - size * 1.55 * 0.90, ex = size * 0.045;
        ctx.beginPath(); ctx.arc(cx - ex, ey, Math.max(1.5, size * 0.008), 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(cx + ex, ey, Math.max(1.5, size * 0.008), 0, 7); ctx.fill();
      }
    } else {
      drawProp(ctx, sp.kind, cx, groundY, size, s, g);
    }
    ctx.restore();
  }
  // Beam falloff, vignette, grain: the frame is quiet, then it is not.
  if (g.lit) {
    const beam = ctx.createRadialGradient(W / 2, H * 0.52, 60, W / 2, H * 0.52, 640);
    beam.addColorStop(0, 'rgba(255,214,150,' + (0.13 * flicker) + ')');
    beam.addColorStop(0.55, 'rgba(255,190,110,.04)');
    beam.addColorStop(1, 'rgba(0,0,0,.62)');
    ctx.fillStyle = beam; ctx.fillRect(0, 0, W, H);
  } else {
    const dark = ctx.createRadialGradient(W / 2, H / 2, 80, W / 2, H / 2, 620);
    dark.addColorStop(0, 'rgba(0,0,0,.35)'); dark.addColorStop(1, 'rgba(0,0,0,.92)');
    ctx.fillStyle = dark; ctx.fillRect(0, 0, W, H);
  }
  if (g.powered) { ctx.fillStyle = 'rgba(255,40,30,' + (0.05 + Math.sin(g.t * 2.2) * 0.025) + ')'; ctx.fillRect(0, 0, W, H); }
  if (g.danger > 0) {
    const pulse = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.78);
    pulse.addColorStop(0, 'rgba(160,0,0,0)');
    pulse.addColorStop(1, 'rgba(160,0,0,' + (0.27 * g.danger * (0.75 + Math.sin(g.t * 7) * 0.25)) + ')');
    ctx.fillStyle = pulse; ctx.fillRect(0, 0, W, H);
  }
  if (!grainPattern) makeGrain(ctx);
  ctx.save();
  ctx.globalAlpha = 0.055;
  ctx.translate(-((g.t * 137) % 256), -((g.t * 89) % 256));
  ctx.fillStyle = grainPattern; ctx.fillRect(0, 0, W + 256, H + 256);
  ctx.restore();
  ctx.restore();
  drawHand(ctx, g);
  drawHUD(ctx, g);
}

// Your hand and the torch, bottom right. It shakes when she is near.
function drawHand(ctx, g) {
  if (g.state === 'escape' || g.state === 'dead') return;
  const tremor = g.danger * 5;
  const x = W * 0.815 + Math.sin(g.t * 1.7) * 3 + (Math.random() - 0.5) * tremor;
  const y = H * 0.995 + (g.bobY || 0) * 1.6 + (Math.random() - 0.5) * tremor;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.42); ctx.scale(1.22, 1.22);
  ctx.fillStyle = '#101418'; // sleeve
  ctx.beginPath(); ctx.moveTo(-46, 130); ctx.lineTo(-30, -6); ctx.lineTo(34, -6); ctx.lineTo(52, 130); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c9a582'; // hand gripping the barrel
  ctx.beginPath(); ctx.ellipse(2, -16, 30, 24, 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#b08c66';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(-14 + i * 11, -34, 6, 13, 0.25, 0, 7); ctx.fill(); }
  const barrel = ctx.createLinearGradient(-16, 0, 16, 0);
  barrel.addColorStop(0, '#22262c'); barrel.addColorStop(0.5, '#4a515c'); barrel.addColorStop(1, '#16191e');
  ctx.fillStyle = barrel; ctx.fillRect(-15, -118, 30, 96);
  ctx.fillStyle = '#2c313a'; ctx.beginPath(); ctx.ellipse(0, -118, 23, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = g.lit ? '#ffe6ae' : '#3a414c';
  ctx.beginPath(); ctx.ellipse(0, -120, 17, 8.5, 0, 0, 7); ctx.fill();
  if (g.lit) {
    const glow = ctx.createRadialGradient(0, -122, 2, 0, -122, 90);
    glow.addColorStop(0, 'rgba(255,220,150,.55)'); glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -122, 90, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// HUD: one objective line, fuse pips, one battery bar. Nothing else.
function drawHUD(ctx, g) {
  if (g.state !== 'play') return;
  ctx.save();
  ctx.textAlign = 'left';
  try { ctx.letterSpacing = '4px'; } catch (e) { /* older canvas */ }
  ctx.font = '600 20px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(g.objective, 36, 46);
  ctx.fillStyle = '#e8dcc0'; ctx.fillText(g.objective, 34, 44);
  try { ctx.letterSpacing = '0px'; } catch (e) { /* ignore */ }
  // Fuse pips, top right.
  for (let i = 0; i < 4; i++) {
    const x = W - 168 + i * 36, y = 30;
    ctx.save(); ctx.translate(x, y); ctx.rotate(0.6);
    if (i < g.fuses) {
      ctx.shadowColor = 'rgba(255,196,84,.9)'; ctx.shadowBlur = 12;
      ctx.fillStyle = '#ffd98a'; ctx.fillRect(-5, -14, 10, 28);
    } else {
      ctx.strokeStyle = 'rgba(232,220,192,.45)'; ctx.lineWidth = 2; ctx.strokeRect(-5, -14, 10, 28);
    }
    ctx.restore();
  }
  // Battery, bottom left.
  const bw = 190, bx = 34, by = H - 44;
  ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(bx - 4, by - 20, bw + 22, 34);
  ctx.strokeStyle = 'rgba(232,220,192,.7)'; ctx.lineWidth = 2;
  ctx.strokeRect(bx, by - 12, bw, 14);
  ctx.fillStyle = 'rgba(232,220,192,.7)'; ctx.fillRect(bx + bw + 3, by - 8, 5, 6);
  const pct = Math.max(0, g.battery) / 100;
  ctx.fillStyle = g.battery < 22 ? (Math.sin(g.t * 6) > 0 ? '#ff5545' : '#a02318') : '#ffc45e';
  ctx.fillRect(bx + 2, by - 10, (bw - 4) * pct, 10);
  ctx.textAlign = 'left'; ctx.font = '600 13px Georgia, serif'; ctx.fillStyle = '#e8dcc0';
  ctx.fillText('TORCH', bx, by - 24);
  if (g.message && g.msgT > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'italic 27px Georgia, "Times New Roman", serif';
    ctx.globalAlpha = Math.min(1, g.msgT);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillText(g.message, W / 2 + 2, H - 92);
    ctx.fillStyle = '#f2e7cb'; ctx.fillText(g.message, W / 2, H - 94);
    ctx.globalAlpha = 1;
  }
  // Centre dot: where the beam is pointed.
  ctx.fillStyle = 'rgba(242,231,203,.75)';
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 2.2, 0, 7); ctx.fill();
  ctx.restore();
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(2,2,4,.45)'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.textAlign = 'center';
  try { ctx.letterSpacing = '10px'; } catch (e) { /* ignore */ }
  ctx.font = '700 92px Georgia, "Times New Roman", serif';
  ctx.fillStyle = 'rgba(0,0,0,.8)'; ctx.fillText("MOTHER'S COAT", W / 2 + 4, 252);
  ctx.fillStyle = '#efe3c4'; ctx.fillText("MOTHER'S COAT", W / 2, 248);
  try { ctx.letterSpacing = '3px'; } catch (e) { /* ignore */ }
  ctx.font = 'italic 27px Georgia, serif'; ctx.fillStyle = '#cbbd9c';
  ctx.fillText('Find 4 fuses. Restore the breaker. Keep her in the light.', W / 2, 306);
  ctx.font = '600 24px Georgia, serif'; ctx.fillStyle = '#ffd98a';
  ctx.globalAlpha = 0.72 + Math.sin(g.t * 2.4) * 0.28;
  ctx.fillText('CLICK OR PRESS ENTER', W / 2, 560);
  ctx.globalAlpha = 1;
  ctx.font = '19px Georgia, serif'; ctx.fillStyle = 'rgba(232,220,192,.85)';
  ctx.fillText('WASD move · mouse look · SHIFT run · F torch · E use', W / 2, 606);
  ctx.restore();
}

function drawDead(ctx, g) {
  ctx.fillStyle = '#0a0203'; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, H * 0.44, 40, W / 2, H * 0.44, 560);
  glow.addColorStop(0, 'rgba(150,24,18,.5)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  drawHer(ctx, W / 2, H * 1.04, H * 1.02, 'lunge', 'rgba(255,80,60,.9)', g.t);
  ctx.save(); ctx.textAlign = 'center';
  try { ctx.letterSpacing = '12px'; } catch (e) { /* ignore */ }
  ctx.font = '700 84px Georgia, serif';
  ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.fillText('SHE FOUND YOU', W / 2 + 4, 600);
  ctx.fillStyle = '#f4e9d2'; ctx.fillText('SHE FOUND YOU', W / 2, 596);
  try { ctx.letterSpacing = '3px'; } catch (e) { /* ignore */ }
  ctx.font = 'italic 25px Georgia, serif'; ctx.fillStyle = '#d8c8a6';
  ctx.fillText(g.fuses + ' of 4 fuses · ' + g.clock + ' in the house', W / 2, 644);
  ctx.font = '600 22px Georgia, serif'; ctx.fillStyle = '#ffd98a';
  ctx.fillText('PRESS ENTER', W / 2, 686);
  ctx.restore();
}

function drawEscape(ctx, g) {
  // Dawn through the open door; her silhouette stands in it, not following.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#f7d9a0'); sky.addColorStop(0.55, '#f2b879'); sky.addColorStop(1, '#8a5a3a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const sun = ctx.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.42, 620);
  sun.addColorStop(0, 'rgba(255,248,224,.98)'); sun.addColorStop(0.35, 'rgba(255,226,170,.75)'); sun.addColorStop(1, 'rgba(255,226,170,0)');
  ctx.fillStyle = sun; ctx.fillRect(0, 0, W, H);
  // The dark hall framing the doorway, left and right.
  ctx.fillStyle = '#0b0705';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.26, 0); ctx.lineTo(W * 0.33, H); ctx.lineTo(0, H); ctx.fill();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.74, 0); ctx.lineTo(W * 0.67, H); ctx.lineTo(W, H); ctx.fill();
  ctx.fillRect(0, 0, W, H * 0.07);
  // The open door itself, swung toward us.
  ctx.fillStyle = '#1c110a';
  ctx.beginPath();
  ctx.moveTo(W * 0.67, H * 0.07); ctx.lineTo(W * 0.83, H * 0.15); ctx.lineTo(W * 0.83, H); ctx.lineTo(W * 0.67, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,150,.5)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(W * 0.67, H * 0.07); ctx.lineTo(W * 0.67, H); ctx.stroke();
  // Her, small in the light, head tilted. Her shadow reaches further than she does.
  ctx.fillStyle = 'rgba(20,10,6,.55)';
  ctx.beginPath(); ctx.ellipse(W * 0.46, H * 0.98, 170, 24, 0.08, 0, 7); ctx.fill();
  drawHer(ctx, W * 0.50, H - 56, H * 0.58, 'stand', 'rgba(255,240,210,.95)', g.t);
  ctx.fillStyle = '#050303'; ctx.fillRect(0, H - 54, W, 54);
  ctx.save(); ctx.textAlign = 'center';
  try { ctx.letterSpacing = '12px'; } catch (e) { /* ignore */ }
  ctx.font = '700 80px Georgia, serif';
  ctx.fillStyle = 'rgba(60,30,10,.55)'; ctx.fillText('YOU GOT OUT', W / 2 + 3, 118);
  ctx.fillStyle = '#fff6e0'; ctx.fillText('YOU GOT OUT', W / 2, 115);
  try { ctx.letterSpacing = '3px'; } catch (e) { /* ignore */ }
  ctx.font = 'italic 27px Georgia, serif'; ctx.fillStyle = '#4a2c14';
  ctx.fillText('She is still wearing the coat.', W / 2, 166);
  ctx.font = '600 22px Georgia, serif'; ctx.fillStyle = '#fff0d0';
  ctx.fillText(g.clock + ' in the house · PRESS ENTER TO PLAY AGAIN', W / 2, H - 19);
  ctx.restore();
}
