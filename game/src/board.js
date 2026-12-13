// Grid, terrain costs, pathfinding and ranges. Pure: no DOM.
import { TERRAIN } from './config.js';

export function makeBoard(grid) {
  return { w: grid[0].length, h: grid.length, cells: grid.map((r) => r.split('')) };
}
export const inBounds = (b, x, y) => x >= 0 && y >= 0 && x < b.w && y < b.h;
export const terrainAt = (b, x, y) => TERRAIN[b.cells[y][x]];
export const isBlocked = (b, x, y) => !inBounds(b, x, y) || !!terrainAt(b, x, y).block;
export const dist = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const key = (b, x, y) => y * b.w + x;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export { DIRS };

// Dijkstra over terrain costs. Allies can be passed through, foes block; occupied tiles cannot be ended on.
// Returns Map idx -> { x, y, cost, prev, steps }.
export function reachable(b, unit, units, mov = unit.mov) {
  const foe = new Set(), occ = new Set();
  for (const u of units) {
    if (!u.alive || u === unit) continue;
    occ.add(key(b, u.x, u.y));
    if (u.side !== unit.side) foe.add(key(b, u.x, u.y));
  }
  const all = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, prev: -1, steps: 0 };
  all.set(key(b, unit.x, unit.y), start);
  const open = [start];
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost < open[bi].cost) bi = i;
    const cur = open.splice(bi, 1)[0];
    for (const [dx, dy] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (isBlocked(b, nx, ny)) continue;
      const k = key(b, nx, ny);
      if (foe.has(k)) continue;
      const c = cur.cost + terrainAt(b, nx, ny).cost;
      if (c > mov) continue;
      const ex = all.get(k);
      if (ex && ex.cost <= c) continue;
      const node = { x: nx, y: ny, cost: c, prev: key(b, cur.x, cur.y), steps: cur.steps + 1 };
      all.set(k, node);
      open.push(node);
    }
  }
  const out = new Map();
  for (const [k, n] of all) if (!occ.has(k)) out.set(k, n);
  out.all = all; // includes pass-through tiles, needed for path reconstruction
  return out;
}

export function pathTo(b, reach, x, y) {
  const all = reach.all || reach;
  let n = all.get(key(b, x, y));
  if (!n) return null;
  const path = [];
  while (n) { path.unshift({ x: n.x, y: n.y }); n = n.prev >= 0 ? all.get(n.prev) : null; }
  return path;
}

// Attack range band from a tile; bows/spells gain +1 max range on high ground.
export function rangeFrom(b, unit, x, y) {
  const [lo, hi] = unit.rng;
  const bonus = hi >= 2 && terrainAt(b, x, y).high ? 1 : 0;
  return [lo, hi + bonus];
}
export function inBand(b, unit, fx, fy, tx, ty) {
  const [lo, hi] = rangeFrom(b, unit, fx, fy);
  const d = dist(fx, fy, tx, ty);
  return d >= lo && d <= hi;
}
export function tilesInBand(b, x, y, lo, hi) {
  const out = [];
  for (let ty = y - hi; ty <= y + hi; ty++) for (let tx = x - hi; tx <= x + hi; tx++) {
    if (!inBounds(b, tx, ty)) continue;
    const d = dist(x, y, tx, ty);
    if (d >= lo && d <= hi) out.push({ x: tx, y: ty });
  }
  return out;
}
export function attackTiles(b, unit, x, y) {
  const [lo, hi] = rangeFrom(b, unit, x, y);
  return tilesInBand(b, x, y, lo, hi);
}

// Terrain-only distance field (path cost) from a set of source tiles, for AI approach.
export function distanceField(b, sources) {
  const f = new Float64Array(b.w * b.h).fill(Infinity);
  const open = [];
  for (const s of sources) { f[key(b, s.x, s.y)] = 0; open.push(s); }
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (f[key(b, open[i].x, open[i].y)] < f[key(b, open[bi].x, open[bi].y)]) bi = i;
    const c = open.splice(bi, 1)[0];
    const cc = f[key(b, c.x, c.y)];
    for (const [dx, dy] of DIRS) {
      const nx = c.x + dx, ny = c.y + dy;
      if (isBlocked(b, nx, ny)) continue;
      const nc = cc + terrainAt(b, c.x, c.y).cost;
      const k = key(b, nx, ny);
      if (nc < f[k]) { f[k] = nc; open.push({ x: nx, y: ny }); }
    }
  }
  return f;
}

// Volley: target tile plus the following tiles along the straight line away from the shooter.
export function lineTiles(b, fx, fy, tx, ty, len) {
  if (fx !== tx && fy !== ty) return [];
  const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy);
  const out = [];
  for (let i = 0; i < len; i++) {
    const x = tx + dx * i, y = ty + dy * i;
    if (!inBounds(b, x, y)) break;
    out.push({ x, y });
  }
  return out;
}
export function burstTiles(b, x, y, r) {
  return tilesInBand(b, x, y, 0, r);
}
