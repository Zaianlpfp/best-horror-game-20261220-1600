// The Watcher: it knows the house by heart and hunts through its doorways.
// Held in the full lantern cone it freezes; at the cone's edge it creeps;
// unseen, it moves fast — and every fuse you take makes it bolder.
'use strict';

// Breadth-first path over floor tiles, so the hunt threads real doorways
// instead of pressing against walls. Recomputed a few times a second.
function findWatcherPath(fromX, fromY, toX, toY) {
  const start = [Math.floor(fromX / TILE), Math.floor(fromY / TILE)];
  const goal = [Math.floor(toX / TILE), Math.floor(toY / TILE)];
  const key = (x, y) => y * 64 + x;
  const cameFrom = new Map([[key(start[0], start[1]), null]]);
  const queue = [start];
  while (queue.length) {
    const [cx, cy] = queue.shift();
    if (cx === goal[0] && cy === goal[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (tileIsWall(nx, ny) || cameFrom.has(key(nx, ny))) continue;
      cameFrom.set(key(nx, ny), [cx, cy]);
      queue.push([nx, ny]);
    }
  }
  if (!cameFrom.has(key(goal[0], goal[1]))) return [];
  const path = [];
  let node = goal;
  while (node && !(node[0] === start[0] && node[1] === start[1])) {
    path.push({ x: node[0] * TILE + TILE / 2, y: node[1] * TILE + TILE / 2 });
    node = cameFrom.get(key(node[0], node[1]));
  }
  return path.reverse();
}

function angleDifference(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// How strongly the lantern holds it: 1 = full cone (frozen), 0 = unseen.
function watcherLanternExposure(game) {
  const w = game.watcher, p = game.player;
  if (!game.lanternOn || game.battery <= 0) return 0;
  const dist = Math.hypot(w.x - p.x, w.y - p.y);
  if (dist > 380) return 0;
  const bearing = Math.atan2(w.y - p.y, w.x - p.x);
  const offAxis = Math.abs(angleDifference(bearing, p.aim));
  if (offAxis > 0.46) return dist < 70 ? 0.35 : 0; // lantern glow at your feet
  return Math.max(0.25, 1 - offAxis / 0.46) * (dist < 120 ? 1 : 0.85);
}

// When it slips far out of sight it may already be standing in a doorway
// you are about to use. Never the doorway you are looking at.
function relocateWatcherToDoorway(game) {
  const p = game.player;
  const candidates = DOORWAYS.filter(d => {
    const dist = Math.hypot(d.x - p.x, d.y - p.y);
    return dist > 300 && dist < 720;
  });
  if (!candidates.length) return;
  const spot = candidates[Math.floor(Math.random() * candidates.length)];
  game.watcher.x = spot.x; game.watcher.y = spot.y;
  game.watcher.path = []; game.watcher.repathIn = 0;
}

function updateWatcherHunt(game, dt) {
  const w = game.watcher, p = game.player;
  const dist = Math.hypot(w.x - p.x, w.y - p.y);
  const exposure = watcherLanternExposure(game);
  w.exposure = exposure;
  if (exposure > 0.55 && !w.wasSeen) HouseAudio.playWatcherSting();
  w.wasSeen = exposure > 0.55;

  // Aggression grows with the fuses: the house defends its last light.
  const boldness = 1 + game.fusesHeld * 0.16 + (game.breakerOn ? 0.35 : 0);
  let speed;
  if (exposure > 0.72) speed = 6;                    // frozen in the beam
  else if (exposure > 0.2) speed = 34 * boldness;    // creeping at the edge
  else speed = 92 * boldness;                        // hunting unseen
  if (dist < 46) speed *= 0.55;                      // it savours the last steps

  w.repathIn -= dt;
  if (w.repathIn <= 0) {
    w.path = findWatcherPath(w.x, w.y, p.x, p.y);
    w.repathIn = 0.45;
  }
  const target = w.path[0];
  if (target && speed > 0) {
    const dx = target.x - w.x, dy = target.y - w.y;
    const step = Math.hypot(dx, dy);
    if (step < 6) w.path.shift();
    else { w.x += (dx / step) * speed * dt; w.y += (dy / step) * speed * dt; }
  }
  w.sway += dt * (exposure > 0.2 ? 0.6 : 2.2);

  // Slipped away entirely? It may be waiting somewhere worse.
  w.unseenFor = exposure > 0.05 || dist < 520 ? 0 : w.unseenFor + dt;
  if (w.unseenFor > 7) { relocateWatcherToDoorway(game); w.unseenFor = 0; }

  // Touch: a cold hand, lost health and sanity, knocked back into the dark.
  if (dist < 34 && game.hurtCooldown <= 0 && game.mode === 'play') {
    game.health = Math.max(0, game.health - 26);
    game.sanity = Math.max(0, game.sanity - 18);
    game.hurtCooldown = 1.6;
    game.hurtFlash = 1;
    const push = Math.atan2(p.y - w.y, p.x - w.x);
    const nx = p.x + Math.cos(push) * 56, ny = p.y + Math.sin(push) * 56;
    if (!circleBlocked(nx, ny, 13)) { p.x = nx; p.y = ny; }
    HouseAudio.playHurtThud();
  }
  return dist;
}
