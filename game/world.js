// world.js — the house: one floor of corridors, tiled washrooms, a brick cellar.
// Wall chars: # wallpaper, T tile, B brick, D panelled door, W moonlit window.
// Floor chars: . empty, S start, F fuse, b battery, E exit door, K breaker.
'use strict';
const MAP = [
  '####W#####W####W####',
  '#....#.......#.....#',
  '#.S..#....F..#..F..#',
  '#....#.......#.....#',
  '##.#####.#####.###.#',
  '#......#.....#.....#',
  '#.F....#..#..#..#..#',
  '#......#..#.....#..#',
  '####.######.####.###',
  '#......#.......#...#',
  '#..#...#...F...#.#.#',
  '#..#.......#.......#',
  '#.####.#####.###.#.#',
  '#......#.....#.....#',
  '#.KE...#..b..#..b..#',
  '####################',
];
const MW = MAP[0].length, MH = MAP.length;
const SOLID = '#TBDW';
function cellAt(x, y) {
  if (x < 0 || y < 0 || x >= MW || y >= MH) return '#';
  return MAP[y][x];
}
function isSolid(x, y) { return SOLID.includes(cellAt(Math.floor(x), Math.floor(y))); }
// Zone tinting: the washrooms (east, upstairs) are tiled, the cellar (south) is brick.
function wallType(x, y) {
  const c = cellAt(x, y);
  if (c === 'D' || c === 'W') return c;
  if (y >= 12) return 'B';
  if (x >= 13 && y <= 7) return 'T';
  return '#';
}
function findCells(ch) {
  const out = [];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++)
    if (MAP[y][x] === ch) out.push({ x: x + 0.5, y: y + 0.5 });
  return out;
}
// Furniture and dressing, placed by hand so every sightline has something in it.
const PROPS = [
  { kind: 'chair', x: 6.6, y: 1.5 }, { kind: 'portrait', x: 11.5, y: 1.45 },
  { kind: 'lamp', x: 1.5, y: 3.5 }, { kind: 'chair', x: 17.5, y: 3.5 },
  { kind: 'sink', x: 18.5, y: 1.5 }, { kind: 'sink', x: 18.5, y: 5.5 },
  { kind: 'portrait', x: 8.5, y: 5.45 }, { kind: 'plant', x: 5.5, y: 7.5 },
  { kind: 'chair', x: 12.5, y: 9.5 }, { kind: 'lamp', x: 1.5, y: 9.5 },
  { kind: 'portrait', x: 15.5, y: 9.45 }, { kind: 'barrel', x: 18.5, y: 13.5 },
  { kind: 'barrel', x: 1.5, y: 13.5 }, { kind: 'chair', x: 12.5, y: 13.5 },
  { kind: 'plant', x: 6.5, y: 10.5 }, { kind: 'lamp', x: 17.5, y: 7.5 },
];
// Breadth-first path over floor cells; returns the next waypoint toward (tx,ty).
function nextStep(sx, sy, tx, ty) {
  const s = [Math.floor(sx), Math.floor(sy)], t = [Math.floor(tx), Math.floor(ty)];
  if (s[0] === t[0] && s[1] === t[1]) return { x: tx, y: ty };
  const prev = new Map([[s.join(','), null]]), queue = [s];
  while (queue.length) {
    const [x, y] = queue.shift();
    if (x === t[0] && y === t[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (!prev.has(k) && !SOLID.includes(cellAt(nx, ny))) { prev.set(k, [x, y]); queue.push([nx, ny]); }
    }
  }
  if (!prev.has(t.join(','))) return null;
  let cur = t;
  while (prev.get(cur.join(',')) && prev.get(cur.join(',')).join(',') !== s.join(',')) cur = prev.get(cur.join(','));
  return { x: cur[0] + 0.5, y: cur[1] + 0.5 };
}
function lineOfSight(x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), steps = Math.ceil(d * 8);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isSolid(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}
