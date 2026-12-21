// monster.js — Her. She freezes in your light and walks where you are not looking.
// Held in the beam too long, she is simply elsewhere when you blink.
'use strict';
const Her = {
  x: 17.5, y: 13.5, pose: 'stand', frozenFor: 0, pathT: 0, waypoint: null, seen: false,
  reset() { this.x = 17.5; this.y = 13.5; this.pose = 'stand'; this.frozenFor = 0; this.waypoint = null; },
  distTo(p) { return Math.hypot(this.x - p.x, this.y - p.y); },
  // Is she caught in the player's lit cone right now?
  inBeam(g) {
    const d = this.distTo(g.player);
    if (!g.lit || d > 9.5) return false;
    let a = Math.atan2(this.y - g.player.y, this.x - g.player.x) - g.player.a;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return Math.abs(a) < 0.62 && lineOfSight(g.player.x, g.player.y, this.x, this.y);
  },
  vanish(g) {
    // Reappear at a floor cell 6-9 away, never in sight.
    const spots = [];
    for (let y = 1; y < MH - 1; y++) for (let x = 1; x < MW - 1; x++) {
      if (SOLID.includes(cellAt(x, y))) continue;
      const d = Math.hypot(x + 0.5 - g.player.x, y + 0.5 - g.player.y);
      if (d > 6 && d < 9.5 && !lineOfSight(g.player.x, g.player.y, x + 0.5, y + 0.5)) spots.push([x + 0.5, y + 0.5]);
    }
    if (spots.length) { const s = spots[Math.floor(Math.random() * spots.length)]; this.x = s[0]; this.y = s[1]; }
    this.frozenFor = 0; this.waypoint = null;
    Audio2.whisper();
  },
  update(g, dt) {
    const d = this.distTo(g.player);
    this.seen = d < 9.5 && lineOfSight(g.player.x, g.player.y, this.x, this.y);
    if (this.inBeam(g)) {
      this.pose = d < 3 ? 'reach' : 'stand';
      this.frozenFor += dt;
      if (this.frozenFor > 4.5) { g.say('She is not there anymore.'); this.vanish(g); }
      return;
    }
    this.frozenFor = 0;
    this.pose = d < 3.2 ? 'lunge' : 'stand';
    if (d > 11 && Math.random() < dt * 0.05) this.vanish(g); // she keeps up, off-screen
    this.pathT -= dt;
    if (this.pathT <= 0 || !this.waypoint) {
      this.pathT = 0.35;
      this.waypoint = nextStep(this.x, this.y, g.player.x, g.player.y);
    }
    if (!this.waypoint) return;
    const speed = (g.lit ? 1.05 : 1.5) + g.fuses * 0.16 + (g.powered ? 0.55 : 0);
    const dx = this.waypoint.x - this.x, dy = this.waypoint.y - this.y, m = Math.hypot(dx, dy);
    if (m > 0.02) { this.x += dx / m * speed * dt; this.y += dy / m * speed * dt; }
  },
};

// The figure herself, drawn as a billboard: too tall, arms to the floor, mother's coat.
// h = full height in px, groundY = where her hem meets the floor. rim = rim-light colour.
function drawHer(ctx, cx, groundY, h, pose, rim, t) {
  const w = h * 0.34, top = groundY - h;
  const sway = Math.sin(t * 0.7) * h * 0.006;
  ctx.save();
  ctx.translate(cx + sway, 0);
  // Long shadow pooling toward the viewer.
  ctx.fillStyle = 'rgba(0,0,0,.55)';
  ctx.beginPath(); ctx.ellipse(0, groundY + h * 0.015, w * 0.85, h * 0.035, 0, 0, 7); ctx.fill();
  // Coat: a black bell with a torn hem, wider than shoulders, no feet under it.
  const coat = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  coat.addColorStop(0, '#050505'); coat.addColorStop(0.42, '#17130f');
  coat.addColorStop(0.58, '#0a0908'); coat.addColorStop(1, '#000');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-w * 0.30, top + h * 0.20);
  ctx.quadraticCurveTo(-w * 0.52, top + h * 0.55, -w * 0.50, groundY);
  for (let i = 0; i <= 6; i++) ctx.lineTo(-w * 0.50 + (i / 6) * w, groundY - (i % 2 ? h * 0.022 : 0));
  ctx.quadraticCurveTo(w * 0.52, top + h * 0.55, w * 0.30, top + h * 0.20);
  ctx.quadraticCurveTo(0, top + h * 0.13, -w * 0.30, top + h * 0.20);
  ctx.fill();
  // Coat opening + dull brass buttons catching the light.
  ctx.strokeStyle = 'rgba(190,160,110,.28)'; ctx.lineWidth = Math.max(1, h * 0.003);
  ctx.beginPath(); ctx.moveTo(0, top + h * 0.24); ctx.lineTo(w * 0.02, groundY - h * 0.04); ctx.stroke();
  ctx.fillStyle = 'rgba(210,175,105,.75)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(w * 0.045, top + h * (0.32 + i * 0.13), h * 0.008, 0, 7); ctx.fill(); }
  // Arms: sleeves far too long, hands below the hem line of any coat.
  const arm = (side, raise) => {
    const sx = side * w * 0.30, sy = top + h * 0.22;
    const hx = side * w * (raise ? 0.62 : 0.46), hy = top + h * (raise ? 0.34 : 0.86);
    ctx.strokeStyle = '#0b0a09'; ctx.lineCap = 'round';
    ctx.lineWidth = h * 0.045;
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(side * w * 0.52, (sy + hy) / 2, hx, hy); ctx.stroke();
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, h * 0.004);
    ctx.beginPath(); ctx.moveTo(sx + side * h * 0.012, sy);
    ctx.quadraticCurveTo(side * w * 0.52 + side * h * 0.012, (sy + hy) / 2, hx + side * h * 0.012, hy); ctx.stroke();
    // Pale hand, fingers longer than they should be.
    ctx.strokeStyle = '#cfc4ae'; ctx.lineWidth = Math.max(1.2, h * 0.009);
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath(); ctx.moveTo(hx, hy);
      ctx.quadraticCurveTo(hx + f * h * 0.012, hy + h * 0.05, hx + f * h * 0.02, hy + h * (0.085 - Math.abs(f) * 0.012));
      ctx.stroke();
    }
  };
  if (pose !== 'reach' && pose !== 'lunge') arm(-1, false);
  arm(1, false);
  // Head: pale, elongated, tilted a few degrees too far. Hair in wet strands.
  ctx.save();
  ctx.translate(w * 0.03, top + h * 0.105);
  ctx.rotate(pose === 'lunge' ? 0.24 : 0.13);
  const hw = h * 0.085, hh = h * 0.125;
  const skin = ctx.createLinearGradient(-hw, 0, hw, 0);
  skin.addColorStop(0, '#8d8271'); skin.addColorStop(0.45, '#ddd2ba'); skin.addColorStop(1, '#6f6455');
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(0, 0, hw, hh, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(8,6,5,.92)'; ctx.lineCap = 'round';
  // Hair hangs at the sides of the face, never across it; two strands stray.
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    ctx.lineWidth = Math.max(1.2, h * 0.009);
    const sx = side * hw * (0.62 + i * 0.15);
    ctx.beginPath(); ctx.moveTo(sx * 0.55, -hh * 0.88);
    ctx.quadraticCurveTo(sx, -hh * 0.1, sx * 1.08, hh * (0.9 + (i % 3) * 0.45));
    ctx.stroke();
  }
  ctx.lineWidth = Math.max(1, h * 0.004);
  ctx.beginPath(); ctx.moveTo(hw * 0.34, -hh * 0.92);
  ctx.quadraticCurveTo(hw * 0.55, -hh * 0.2, hw * 0.52, hh * 0.5); ctx.stroke();
  // Hollow cheeks: two soft shadows under the sockets.
  ctx.fillStyle = 'rgba(90,76,58,.35)';
  ctx.beginPath(); ctx.ellipse(-hw * 0.42, hh * 0.34, hw * 0.26, hh * 0.30, 0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hw * 0.42, hh * 0.34, hw * 0.26, hh * 0.30, -0.2, 0, 7); ctx.fill();
  // Sockets, not eyes. A mouth that is only a slit.
  ctx.fillStyle = '#030202';
  ctx.beginPath(); ctx.ellipse(-hw * 0.37, -hh * 0.10, hw * 0.23, hh * 0.30, 0.15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(hw * 0.37, -hh * 0.10, hw * 0.23, hh * 0.30, -0.15, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, hh * 0.52, hw * 0.10, hh * (pose === 'lunge' ? 0.30 : 0.16), 0, 0, 7); ctx.fill();
  ctx.restore();
  // Rim light down one side of the coat.
  ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1.2, h * 0.005);
  ctx.beginPath();
  ctx.moveTo(w * 0.30, top + h * 0.20);
  ctx.quadraticCurveTo(w * 0.52, top + h * 0.55, w * 0.50, groundY - h * 0.01);
  ctx.stroke();
  if (pose === 'reach' || pose === 'lunge') {
    // One hand comes toward the camera, fingers spread and jointed.
    const hx = -w * 0.80, hy = top + h * 0.42, hs = h * 0.060;
    ctx.strokeStyle = '#0b0a09'; ctx.lineCap = 'round'; ctx.lineWidth = h * 0.042;
    ctx.beginPath(); ctx.moveTo(-w * 0.30, top + h * 0.24);
    ctx.quadraticCurveTo(-w * 0.64, top + h * 0.30, hx + hs * 0.5, hy - hs * 0.3); ctx.stroke();
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1, h * 0.004);
    ctx.beginPath(); ctx.moveTo(-w * 0.30, top + h * 0.22);
    ctx.quadraticCurveTo(-w * 0.64, top + h * 0.28, hx + hs * 0.5, hy - hs * 0.7); ctx.stroke();
    const palm = ctx.createRadialGradient(hx - hs * 0.2, hy - hs * 0.3, hs * 0.1, hx, hy, hs * 1.1);
    palm.addColorStop(0, '#e2d5ba'); palm.addColorStop(1, '#9a8a6e');
    ctx.fillStyle = palm;
    ctx.beginPath(); ctx.ellipse(hx, hy, hs * 0.44, hs * 0.98, 0.18, 0, 7); ctx.fill();
    ctx.strokeStyle = '#cdbb9c'; ctx.lineCap = 'round';
    // Four fingers fanning down-left, each with a knuckle bend; thumb to the side.
    const fingers = [[-0.62, 1.25], [-0.22, 1.55], [0.18, 1.62], [0.55, 1.38]];
    for (const [fx, len] of fingers) {
      ctx.lineWidth = Math.max(2, h * 0.016);
      const bx = hx + fx * hs * 0.5, by = hy + hs * 0.8;
      const kx = bx + fx * hs * 0.75, ky = by + hs * len * 0.55;
      const tx = kx + fx * hs * 0.55, ty = ky + hs * len * 0.52;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke();
    }
    ctx.lineWidth = Math.max(2, h * 0.016);
    ctx.beginPath(); ctx.moveTo(hx + hs * 0.42, hy + hs * 0.25);
    ctx.quadraticCurveTo(hx + hs * 1.0, hy + hs * 0.6, hx + hs * 1.12, hy + hs * 1.15); ctx.stroke();
  }
  ctx.restore();
}
