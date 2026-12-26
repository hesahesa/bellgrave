// Dungeon floors as plain data: a tile grid, rooms, props, lights and spawns. No drawing here.
import { makeRng, dist } from './util.js';
import { CHAPTERS, FLOORS, LAST, BOSSES, pathOf } from './data.js';

export const T = 2;                       // world units per tile
export const VOID = 0, FLOOR = 1, WALL = 2, PILLAR = 3, LOW = 4;   // LOW blocks feet, not arrows
const CELL = 11;
export const wx = i => (i + .5) * T;

export function genFloor(seed, index, pathKey = 'quiet', def = FLOORS[index]) {
  // Retry with a shifted seed in the rare case a layout fails its own check.
  for (let n = 0; n < 60; n++) { const f = build(seed + n * 7919, Math.min(index, LAST), pathKey, def); if (f) { f.index = index; return f; } }
  throw new Error('floor generation failed');
}

function build(seed, index, pathKey, def) {
  const rng = makeRng(seed), path = pathOf(pathKey), ch = CHAPTERS[def.ch], deep = def.deep || 0, isFinal = index === LAST && !deep;
  const cols = 4, rows = 4, W = cols * CELL + 10, H = rows * CELL + 10, g = new Uint8Array(W * H);
  const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? VOID : g[y * W + x];
  const set = (x, y, v) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) g[y * W + x] = v; };
  const rooms = [], byCell = {};
  const addRoom = (cx, cy, w, h) => {
    const jx = rng.int(-1, 1), jy = rng.int(-1, 1);
    const r = { id: rooms.length, cx, cy, w, h, x: 3 + cx * CELL + Math.floor((CELL - w) / 2) + jx, y: 3 + cy * CELL + Math.floor((CELL - h) / 2) + jy, links: [], type: 'fight' };
    rooms.push(r); byCell[cx + ',' + cy] = r; return r;
  };

  // 1. Grow a connected cluster of rooms on a coarse lattice.
  const want = def.rooms + (path.vault ? 1 : 0);
  addRoom(rng.int(0, 1), rng.int(2, 3), 5, 5);
  let guard = 0;
  while (rooms.length < want && guard++ < 400) {
    const from = rng.chance(.62) ? rooms[rooms.length - 1] : rng.pick(rooms);
    const [dx, dy] = rng.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), nx = from.cx + dx, ny = from.cy + dy;
    if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || byCell[nx + ',' + ny]) continue;
    const r = addRoom(nx, ny, rng.int(6, 8), rng.int(6, 8)); r.links.push(from.id); from.links.push(r.id);
  }
  if (rooms.length < want) return null;
  // One extra link makes a loop so the floor is not a plain tree.
  for (const a of rng.shuffle(rooms)) {
    const b = rng.shuffle(rooms).find(b => Math.abs(a.cx - b.cx) + Math.abs(a.cy - b.cy) === 1 && !a.links.includes(b.id) && a.id && b.id);
    if (b) { a.links.push(b.id); b.links.push(a.id); break; }
  }
  // 2. Room roles by walking distance.
  const depth = r0 => { const d = { [r0.id]: 0 }, q = [r0]; while (q.length) { const r = q.shift(); for (const l of r.links) if (d[l] === undefined) { d[l] = d[r.id] + 1; q.push(rooms[l]); } } return d; };
  const start = rooms[0]; start.type = 'start';
  const d = depth(start); rooms.forEach(r => r.depth = d[r.id]);
  let exit = rooms.slice(1).sort((a, b) => b.depth - a.depth || a.links.length - b.links.length)[0];
  if (def.boss) {
    // The boss hall hangs off the far room; the last floor is only a gate room and the belfry.
    const size = isFinal || (deep && BOSSES[def.boss].last) ? 13 : 11, from = exit || start;
    const hall = { id: rooms.length, w: size, h: size, links: [from.id], type: 'boss', depth: from.depth + 1, big: true };
    // Find a free spot beside the anchor room; extend the grid search over the four sides.
    let ok = false;
    for (const [dx, dy] of rng.shuffle([[1, 0], [0, -1], [-1, 0], [0, 1]])) {
      const cx = from.x + (from.w >> 1), cy = from.y + (from.h >> 1);
      const x = dx ? (dx > 0 ? from.x + from.w + 4 : from.x - 4 - size) : cx - (size >> 1), y = dy ? (dy > 0 ? from.y + from.h + 4 : from.y - 4 - size) : cy - (size >> 1);
      if (x < 2 || y < 2 || x + size > W - 2 || y + size > H - 2) continue;
      if (rooms.some(r => r !== from && r.x < x + size + 2 && r.x + r.w + 2 > x && r.y < y + size + 2 && r.y + r.h + 2 > y)) continue;
      Object.assign(hall, { x, y }); ok = true; break;
    }
    if (!ok) return null;
    rooms.push(hall); from.links.push(hall.id); exit = hall;
  } else exit.type = 'exit';
  const leaves = rooms.filter(r => r.type === 'fight' && r.links.length === 1).concat(rooms.filter(r => r.type === 'fight' && r.links.length > 1));
  if (path.vault && leaves.length) leaves.shift().type = 'vault';

  // 3. Carve rooms and two-wide corridors.
  const carve = r => {
    const shape = r.big ? 'oct' : r.type === 'start' ? 'oct' : rng.pick(['rect', 'oct', 'cross', 'rect']); r.shape = shape;
    for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) {
      const ex = Math.min(x, r.w - 1 - x), ey = Math.min(y, r.h - 1 - y), cut = r.big ? 4 : shape === 'cross' ? 2 : shape === 'oct' ? 1 : 0;
      if (shape === 'cross' ? (ex < 1 && ey < 2) || (ex < 2 && ey < 1) : ex + ey < cut) continue;
      set(r.x + x, r.y + y, FLOOR);
    }
  };
  rooms.forEach(carve);
  const mid = r => [r.x + (r.w >> 1), r.y + (r.h >> 1)];
  const lane = new Set();
  const dig = (x, y) => { for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { if (at(x + a, y + b) !== FLOOR) set(x + a, y + b, FLOOR); lane.add((y + b) * W + x + a); } };
  const doors = [];
  for (const a of rooms) for (const l of a.links) {
    if (l < a.id) continue; const b = rooms[l], [ax, ay] = mid(a), [bx, by] = mid(b);
    const horiz = b.big ? (b.x >= a.x + a.w || b.x + b.w <= a.x) : a.cx !== b.cx;
    let x = ax, y = ay; const m = horiz ? Math.round((ax + bx) / 2) : Math.round((ay + by) / 2);
    const go = (tx, ty) => { while (x !== tx || y !== ty) { dig(x, y); x += Math.sign(tx - x); if (x === tx) y += Math.sign(ty - y); } dig(x, y); };
    if (horiz) { go(m, ay); go(m, by); go(bx, by); } else { go(ax, m); go(bx, m); go(bx, by); }
    doors.push([a.id, b.id]);
  }

  // 4. Pillars and low blocks, kept off the lanes between doors.
  const props = [], lights = [];
  const inRoom = (r, x, y) => at(x, y) === FLOOR && !lane.has(y * W + x);
  const pillar = (x, y) => { set(x, y, PILLAR); props.push({ t: 'pillar', x: wx(x), z: wx(y) }); };
  for (const r of rooms) {
    if (r.type === 'start' || r.type === 'vault') continue;
    if (r.big) { for (const [a, b] of [[3, 3], [r.w - 4, 3], [3, r.h - 4], [r.w - 4, r.h - 4]]) if (inRoom(r, r.x + a, r.y + b)) pillar(r.x + a, r.y + b); continue; }
    const k = rng.int(0, 3);
    if (k < 2) { const i = 1 + rng.int(0, 1); for (const [a, b] of [[i, i], [r.w - 1 - i, i], [i, r.h - 1 - i], [r.w - 1 - i, r.h - 1 - i]]) if (inRoom(r, r.x + a, r.y + b)) pillar(r.x + a, r.y + b); }
    if (k > 0) for (let n = rng.int(1, 3); n--;) { const x = r.x + rng.int(1, r.w - 2), y = r.y + rng.int(1, r.h - 2); if (inRoom(r, x, y)) { set(x, y, LOW); props.push({ t: 'tomb', x: wx(x), z: wx(y), rot: rng.pick([0, Math.PI / 2]), v: rng.int(0, 2) }); } }
  }
  // Remove blockers until every walkable tile can be reached from the start.
  const [sx, sy] = mid(start);
  const reach = () => { const seen = new Uint8Array(W * H), q = [sy * W + sx]; seen[q[0]] = 1; while (q.length) { const c = q.pop(); for (const o of [1, -1, W, -W]) if (!seen[c + o] && g[c + o] === FLOOR) { seen[c + o] = 1; q.push(c + o); } } return seen; };
  let seen = reach();
  if (g.some((v, i) => v === FLOOR && !seen[i])) {
    for (const p of props.slice()) { const x = Math.floor(p.x / T), y = Math.floor(p.z / T); set(x, y, FLOOR); }
    props.length = 0; seen = reach(); if (g.some((v, i) => v === FLOOR && !seen[i])) return null;
  }

  // 5. Walls wrap the floor.
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y * W + x] === VOID) {
    let near = false; for (let a = -1; a < 2 && !near; a++) for (let b = -1; b < 2; b++) { const v = at(x + a, y + b); if (v !== VOID && v !== WALL) { near = true; break; } }
    if (near) g[y * W + x] = WALL;
  }
  // 6. Lights: torches on the two wall sides that face the camera, candles on the floor.
  const roomAt = (x, y) => rooms.find(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h);
  for (const r of rooms) {
    const spots = [];
    for (let i = 0; i < r.w; i++) if (at(r.x + i, r.y - 1) === WALL && at(r.x + i, r.y) === FLOOR) spots.push({ x: wx(r.x + i), z: (r.y) * T + .12, face: 'z' });
    for (let i = 0; i < r.h; i++) if (at(r.x - 1, r.y + i) === WALL && at(r.x, r.y + i) === FLOOR) spots.push({ x: (r.x) * T + .12, z: wx(r.y + i), face: 'x' });
    const chosen = []; for (const s of rng.shuffle(spots)) { if (chosen.length >= (r.big ? 6 : 3)) break; if (chosen.every(c => dist(c.x, c.z, s.x, s.z) > 5)) chosen.push(s); }
    chosen.forEach(s => lights.push({ ...s, y: 2, kind: 'torch' }));
    // Candle clusters near walls
    for (let n = r.big ? 5 : rng.int(1, 2), tries = 0; n > 0 && tries < 30; tries++) {
      const x = r.x + rng.int(0, r.w - 1), y = r.y + rng.int(0, r.h - 1); if (!inRoom(r, x, y)) continue;
      const wall = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([a, b]) => at(x + a, y + b) === WALL); if (!wall.length) continue;
      const [a, b] = wall[0], px = wx(x) + a * .62, pz = wx(y) + b * .62; if (lights.some(l => dist(l.x, l.z, px, pz) < 3)) continue;
      lights.push({ x: px, z: pz, y: .7, kind: 'candle' }); props.push({ t: 'candles', x: px, z: pz, rot: rng() * 6, v: rng.int(0, 2) }); n--;
    }
  }
  // 7. Dressing that never blocks a step.
  for (const r of rooms) for (let n = Math.round(r.w * r.h / 9); n--;) {
    const x = r.x + rng.int(0, r.w - 1), y = r.y + rng.int(0, r.h - 1); if (at(x, y) !== FLOOR) continue;
    const edge = [[-1, 0], [1, 0], [0, -1], [0, 1]].find(([a, b]) => at(x + a, y + b) === WALL);
    const t = edge ? rng.pick(['bones', 'rubble', 'statue', 'grave', 'dress', 'dress']) : rng.pick(['bones', 'rubble', 'crack']);
    const px = wx(x) + (edge ? edge[0] * .55 : rng.range(-.5, .5)), pz = wx(y) + (edge ? edge[1] * .55 : rng.range(-.5, .5));
    if (props.some(p => dist(p.x, p.z, px, pz) < 1.3)) continue;
    if ((t === 'statue' || t === 'dress' || t === 'grave') && lane.has(y * W + x)) continue;
    props.push({ t, x: px, z: pz, rot: edge ? Math.atan2(-edge[0], -edge[1]) : rng() * 6, v: rng.int(0, 3) });
  }

  // 8. Spawns.
  const spawns = [], urns = [], chests = [], shrines = [];
  const free = (r, pad = 1) => { for (let i = 0; i < 60; i++) { const x = r.x + rng.int(pad, r.w - 1 - pad), y = r.y + rng.int(pad, r.h - 1 - pad); if (at(x, y) === FLOOR) return { x: wx(x) + rng.range(-.5, .5), z: wx(y) + rng.range(-.5, .5), tx: x, ty: y }; } return { x: wx(r.x + (r.w >> 1)), z: wx(r.y + (r.h >> 1)) }; };
  const fights = rooms.filter(r => r.type === 'fight' || r.type === 'exit');
  const types = def.foes || ch.foes.filter((f, i) => index > 0 || i < 3), extra = index === 5 ? [...CHAPTERS[1].foes.slice(1, 2)] : [];
  for (const r of fights) {
    let n = Math.round((r.w * r.h / 9 + 1.6 + index * .25) * (path.count || 1) * rng.range(.85, 1.15));
    const packs = rng.int(1, 2), centers = Array.from({ length: packs }, () => free(r));
    for (let i = 0; i < n; i++) { const c = rng.pick(centers), t = rng.weighted(types.concat(extra), a => a[1])[0]; const p = free(r, 0); spawns.push({ type: t, x: (p.x + c.x) / 2, z: (p.z + c.z) / 2, room: r.id }); }
  }
  for (const s of spawns) { const x = Math.floor(s.x / T), y = Math.floor(s.z / T); if (at(x, y) !== FLOOR) { const p = free(rooms[s.room], 0); s.x = p.x; s.z = p.z; } }
  // Elites: one per floor from the second on, plus the guardian of the way down.
  const eliteType = () => rng.weighted(types, a => a[0] === 'bloat' ? 0 : a[1])[0];
  const mods = ['swift', 'molten', 'frost', 'vampire', 'warded', 'split'];
  const elite = (r, more = {}) => { const p = free(r); spawns.push({ type: eliteType(), x: p.x, z: p.z, room: r.id, elite: rng.shuffle(mods).slice(0, deep > 8 ? 4 : deep > 3 ? 3 : index > 3 ? 2 : 1), ...more }); };
  const plain = rooms.filter(r => r.type === 'fight');
  if (!isFinal && plain.length) for (let i = (index ? 1 : 0) + (path.elites || 0) + (index > 3 ? 1 : 0) + Math.min(2, Math.floor(deep / 4)); i--;) elite(rng.pick(plain));
  if (exit.type === 'exit') elite(exit, { guardian: true });
  for (const r of rooms) if (r.type === 'vault') { elite(r); elite(r); const [x, y] = mid(r); chests.push({ x: wx(x) - 1.4, z: wx(y), big: true }, { x: wx(x) + 1.4, z: wx(y), big: true }); }
  // Chests, urns, shrines.
  for (const r of rng.shuffle(plain).slice(0, isFinal ? 0 : 2)) { const p = free(r); chests.push({ x: p.x, z: p.z, rot: rng.range(-.4, .4) }); }
  for (const r of rooms) if (!r.big) for (let n = rng.int(1, 3); n--;) { const p = free(r, 0); if (chests.every(c => dist(c.x, c.z, p.x, p.z) > 1.5)) urns.push({ x: p.x, z: p.z }); }
  if (!isFinal) for (const r of rng.shuffle(plain).slice(0, 1 + (path.shrines || 0))) { let p; for (let i = 0; i < 20; i++) { p = free(r); if (chests.every(c => dist(c.x, c.z, p.x, p.z) > 2.5)) break; } shrines.push({ x: p.x, z: p.z, kind: rng.pick(['fury', 'stone', 'haste', 'font', 'cursed']) }); }

  const [ex, ey] = mid(exit), sp = { x: wx(sx), z: wx(sy) };
  let exitPos = { x: wx(ex), z: wx(ey) };
  // Keep the exit gate away from other things.
  for (const l of [chests, shrines, urns]) for (let i = l.length; i--;) if (dist(l[i].x, l[i].z, exitPos.x, exitPos.z) < 2.6 || dist(l[i].x, l[i].z, sp.x, sp.z) < 2) l.splice(i, 1);
  return { seed, index, path: pathKey, deep, foes: types, ch: def.ch, chapter: ch, W, H, g, rooms, start: sp, exit: exitPos, exitRoom: exit.id, boss: def.boss || null, props, lights, spawns, urns, chests, shrines, lane };
}
