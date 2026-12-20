// Vesper House floor plan: seven lived-in rooms around a grand hall.
// Tiles are 32px; '#' is wall, '.' is floor. Doors are single floor tiles in
// the dividing walls, so every route can be read — and planned — by lantern.
'use strict';

const TILE = 32;
const HOUSE_MAP = [
  '########################################',
  '#............#............#............#',
  '#............#............#............#',
  '#............#............#............#',
  '#............#............#............#',
  '#............#............#............#',
  '#............#............#............#',
  '#............#............#............#',
  '######.#############.############.######',
  '#........#....................#........#',
  '#........#....................#........#',
  '#......................................#',
  '#........#....................#........#',
  '#........#....................#........#',
  '#........#....................#........#',
  '######.#############.############.######',
  '#............#............#............#',
  '#............#............#............#',
  '#......................................#',
  '#............#............#............#',
  '#............#............#............#',
  '####################.###################',
];
const HOUSE_W = HOUSE_MAP[0].length * TILE;   // 1280
const HOUSE_H = HOUSE_MAP.length * TILE;      // 704

// Room tints are deliberately readable in near-darkness: blue slate, oxblood,
// bottle green, cold tile. The lantern supplies the only warm colour.
const ROOMS = [
  { name: 'LIBRARY',  x: 32,  y: 32,  w: 384, h: 224, floor: '#16233a', rug: '#3d1f2e' },
  { name: 'CHAPEL',   x: 448, y: 32,  w: 384, h: 224, floor: '#1a2033', rug: '#40252a' },
  { name: 'BEDROOM',  x: 864, y: 32,  w: 384, h: 224, floor: '#1c2138', rug: '#33244a' },
  { name: 'KITCHEN',  x: 32,  y: 288, w: 256, h: 192, floor: '#14262c', rug: '#274036' },
  { name: 'GRAND HALL', x: 320, y: 288, w: 640, h: 192, floor: '#1d2438', rug: '#4a2430' },
  { name: 'BATHROOM', x: 992, y: 288, w: 256, h: 192, floor: '#12262e', rug: '#1f3d44' },
  { name: 'CELLAR',   x: 32,  y: 512, w: 384, h: 160, floor: '#141a26', rug: '#23202c' },
  { name: 'ENTRANCE', x: 448, y: 512, w: 384, h: 160, floor: '#1a2236', rug: '#3c2a3a' },
  { name: 'STUDY',    x: 864, y: 512, w: 384, h: 160, floor: '#182036', rug: '#2e2a44' },
];

// Furniture silhouettes: a house that was lived in, then left mid-evening.
// solid pieces block the player; the Watcher is not bound by furniture.
function piece(kind, x, y, w, h, solid) { return { kind, x, y, w, h, solid: solid !== false }; }
const FURNITURE = [
  // Library — shelves, a desk abandoned mid-letter, a reading chair.
  piece('shelf', 44, 40, 150, 26), piece('shelf', 210, 40, 150, 26),
  piece('shelf', 44, 96, 26, 120), piece('desk', 120, 104, 118, 52),
  piece('armchair', 292, 150, 54, 54), piece('globe', 330, 92, 40, 40),
  piece('table', 150, 196, 84, 40),
  // Chapel — pews facing an altar, candles long cold.
  piece('altar', 580, 48, 120, 40),
  piece('pew', 500, 122, 104, 26), piece('pew', 676, 122, 104, 26),
  piece('pew', 500, 172, 104, 26), piece('pew', 676, 172, 104, 26),
  piece('candelabra', 540, 52, 22, 34), piece('candelabra', 718, 52, 22, 34),
  // Bedroom — bed unmade, wardrobe ajar, dresser with a mirror.
  piece('bed', 900, 56, 92, 150), piece('wardrobe', 1150, 44, 78, 34),
  piece('dresser', 1086, 96, 110, 40), piece('armchair', 900, 196, 50, 50),
  piece('cradle', 1060, 190, 76, 44),
  // Kitchen — counters, a stove, a table set for people who never sat down.
  piece('counter', 44, 298, 150, 30), piece('stove', 206, 298, 56, 30),
  piece('table', 96, 372, 112, 58), piece('fridge', 44, 414, 44, 52),
  // Grand hall — piano, fireplace, grandfather clock, staircase, sofa.
  piece('piano', 356, 316, 128, 64), piece('fireplace', 896, 330, 52, 96),
  piece('clock', 344, 414, 34, 58), piece('sofa', 560, 420, 150, 44),
  piece('stairs', 780, 300, 150, 52), piece('table', 600, 338, 92, 44),
  // Bathroom — a claw-foot tub, sink, cracked mirror.
  piece('tub', 1030, 312, 150, 62), piece('sink', 1030, 420, 70, 36),
  piece('cabinet', 1150, 420, 66, 36),
  // Cellar — crates, barrels, preserve shelves, the breaker panel.
  piece('crates', 250, 532, 110, 64), piece('barrels', 110, 606, 96, 50),
  piece('shelf', 44, 522, 150, 24), piece('crates', 300, 616, 84, 48),
  // Entrance — coat stand, console table, the front door itself.
  piece('console', 478, 532, 96, 30), piece('coatstand', 760, 528, 36, 36),
  // Study — desk, safe, shelves of ledgers.
  piece('desk', 980, 560, 140, 56), piece('safe', 1160, 532, 52, 52),
  piece('shelf', 890, 522, 170, 24), piece('armchair', 920, 614, 52, 52),
];

// Moonlit windows: cold teal pools that mark safe sightlines across a room.
const WINDOWS = [
  { x: 150, y: 34, w: 64, h: 12 }, { x: 608, y: 34, w: 64, h: 12 },
  { x: 1024, y: 34, w: 64, h: 12 }, { x: 34, y: 352, w: 12, h: 64 },
  { x: 1234, y: 352, w: 12, h: 64 }, { x: 1050, y: 658, w: 64, h: 12 },
];

// Five fuses, one per far room, so the route crosses the whole house.
const FUSE_SPOTS = [
  { x: 179, y: 130, room: 'the library desk' },
  { x: 640, y: 68, room: 'the chapel altar' },
  { x: 1141, y: 116, room: 'the bedroom dresser' },
  { x: 152, y: 401, room: 'the kitchen table' },
  { x: 1105, y: 343, room: 'the bathroom tub' },
];
const BATTERY_SPOTS = [
  { x: 646, y: 360 }, { x: 1050, y: 588 }, { x: 526, y: 547 },
];
const NOTE_SPOTS = [
  { x: 620, y: 352, title: 'A note, in pencil', text: 'It stands where the light ends. Do not run from it. Make it watch the flame, and walk.' },
  { x: 150, y: 216, title: 'Marginalia', text: 'Five fuses. The breaker is below, past the preserves. He counted them every night so the dark could not.' },
  { x: 1098, y: 212, title: 'Unsent letter', text: 'If you are reading this by lantern, the house has already chosen you. Leave before it learns your name.' },
];
const BREAKER = { x: 76, y: 592 };
const EXIT_DOOR = { x: 656, y: 688 };
const PLAYER_START = { x: 656, y: 596 };
const WATCHER_START = { x: 640, y: 150 };
// Doorways the Watcher may reappear in when it slips out of sight.
const DOORWAYS = [
  { x: 208, y: 272 }, { x: 656, y: 272 }, { x: 1072, y: 272 },
  { x: 304, y: 368 }, { x: 976, y: 368 },
  { x: 208, y: 496 }, { x: 656, y: 496 }, { x: 1072, y: 496 },
  { x: 432, y: 592 }, { x: 848, y: 592 },
];

function tileIsWall(tx, ty) {
  if (tx < 0 || ty < 0 || ty >= HOUSE_MAP.length || tx >= HOUSE_MAP[0].length) return true;
  return HOUSE_MAP[ty][tx] === '#';
}
function pointInWall(x, y) { return tileIsWall(Math.floor(x / TILE), Math.floor(y / TILE)); }

// Circle-vs-house collision: walls first, then solid furniture.
function circleBlocked(x, y, r) {
  const corners = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r],
                   [x, y - r], [x, y + r], [x - r, y], [x + r, y]];
  for (const [cx, cy] of corners) if (pointInWall(cx, cy)) return true;
  for (const f of FURNITURE) {
    if (!f.solid) continue;
    const nx = Math.max(f.x, Math.min(x, f.x + f.w));
    const ny = Math.max(f.y, Math.min(y, f.y + f.h));
    if ((x - nx) ** 2 + (y - ny) ** 2 < r * r) return true;
  }
  return false;
}
function roomNameAt(x, y) {
  for (const room of ROOMS) {
    if (x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h) return room.name;
  }
  return 'VESPER HOUSE';
}
