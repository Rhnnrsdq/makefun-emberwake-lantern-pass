// Rules: phases, turn order, combat math, abilities, enemy AI, campaign state, win/lose. Pure: no DOM.
import { CLASSES, ABILITIES, MAPS, BOONS, ROSTER, PLAYER_NAMES, ENEMY_NAMES, MAX_ROUNDS } from './config.js';
import { createRng, mixSeed } from './random.js';
import { makeBoard, terrainAt, reachable, pathTo, inBand, dist, key, rangeFrom, tilesInBand, distanceField, lineTiles, burstTiles, isBlocked, DIRS } from './board.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const other = (side) => (side === 'player' ? 'enemy' : 'player');

// ---------- campaign ----------
function rosterEntry(cls) {
  const c = CLASSES[cls];
  return { cls, name: PLAYER_NAMES[cls], lvl: 1, maxHp: c.hp, atk: c.atk, def: c.def, skl: c.skl, spd: c.spd, mov: c.mov, kills: 0 };
}

export function newCampaign(seed) {
  const state = {
    seed, screen: 'title', nextId: 1, units: [], log: [], actions: [], round: 1, phase: 'player', result: null, reason: '',
    campaign: { mapIndex: 0, roster: ROSTER.map(rosterEntry), boons: [], totalRounds: 0, retries: 0, fallen: 0, results: [] },
    camp: null, final: null,
  };
  startMap(state, 0);
  state.screen = 'title';
  return state;
}

export const hasBoon = (state, id) => state.campaign.boons.includes(id);

export function startMap(state, idx) {
  const camp = state.campaign;
  camp.mapIndex = idx;
  const map = MAPS[idx];
  Object.assign(state, {
    map, board: makeBoard(map.grid), rng: createRng(mixSeed(state.seed, idx + 1, camp.retries)),
    units: [], nextId: 1, round: 1, phase: 'player', result: null, reason: '', progress: 0,
    log: [], actions: [], enemyQueue: [], activeId: null, screen: 'intro', camp: null,
  });
  camp.roster.forEach((r, i) => {
    const [x, y] = map.deploy[i];
    const u = spawn(state, r.cls, 'player', x, y, r.lvl, r);
    if (hasBoon(state, 'ward')) u.status.ward = 1;
  });
  for (const e of map.enemies) spawn(state, e.cls, 'enemy', e.x, e.y, e.lvl, null, e.seek);
  log(state, `Chapter ${map.chapter} — ${map.name}. Objective: ${map.objText}.`, 'sys');
}

function spawn(state, cls, side, x, y, lvl, r, seek = false) {
  const c = CLASSES[cls];
  const u = {
    id: state.nextId++, cls, side, x, y, lvl, alive: true, acted: false, moved: false, movedDist: 0, undo: null,
    rng: c.rng.slice(), magic: !!c.magic, ability: c.ability || null, boss: !!c.boss, seek: !!seek, cds: {}, status: {}, kills: 0,
  };
  if (r) {
    Object.assign(u, { name: r.name, maxHp: r.maxHp, atk: r.atk, def: r.def, skl: r.skl, spd: r.spd, mov: r.mov });
    if (hasBoon(state, 'whet')) u.atk += 1;
    if (hasBoon(state, 'tea')) u.maxHp += 4;
    if (hasBoon(state, 'stirrups') && cls === 'outrider') u.mov += 1;
  } else {
    const L = lvl - 1;
    u.name = c.boss ? c.name : ENEMY_NAMES[(u.id * 5 + state.campaign.mapIndex * 3) % ENEMY_NAMES.length];
    Object.assign(u, { maxHp: c.hp + 2 * L, atk: c.atk + Math.ceil(L * 0.7), def: c.def + Math.floor(L / 2), skl: c.skl + L, spd: c.spd + Math.floor(L / 2), mov: c.mov });
  }
  u.hp = u.maxHp;
  if (u.ability) u.cds[u.ability] = 0;
  state.units.push(u);
  return u;
}

export function log(state, text, side = 'sys') {
  state.log.push({ text, side, round: state.round });
  if (state.log.length > 80) state.log.shift();
}

export const byId = (state, id) => state.units.find((u) => u.id === id);
export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y);
export const living = (state, side) => state.units.filter((u) => u.alive && (!side || u.side === side));
export const reachFor = (state, u) => reachable(state.board, u, state.units);
export const labelOf = (u) => (u.side === 'player' ? u.name : `${u.name} the ${CLASSES[u.cls].boss ? 'Kilnlord' : CLASSES[u.cls].name}`);

// Initiative order for the round: player phase first, each side by SPD (ties by id).
export function turnOrder(state) {
  const by = (s) => living(state, s).sort((a, b) => b.spd - a.spd || a.id - b.id);
  return [...by('player'), ...by('enemy')];
}

export function beginBattle(state) {
  state.screen = 'battle';
  const ev = [];
  startPhase(state, 'player', ev);
  return ev;
}

function startPhase(state, side, ev) {
  state.phase = side;
  for (const u of living(state, other(side))) u.acted = false; // pips show "acted this phase"
  for (const u of living(state, side)) {
    u.acted = false; u.moved = false; u.movedDist = 0; u.undo = null;
    for (const k in u.cds) if (u.cds[k] > 0) u.cds[k]--;
    delete u.status.wall; delete u.status.rally;
  }
  ev.unshift({ type: 'phase', side, round: state.round });
  log(state, `Round ${state.round} — ${side === 'player' ? 'Warden' : 'Cinder Host'} phase.`, 'sys');
  if (side === 'player' && state.map.shrine) {
    const u = unitAt(state, state.map.shrine[0], state.map.shrine[1]);
    if (u && u.side === 'player' && u.hp < u.maxHp) {
      const h = Math.min(3, u.maxHp - u.hp); u.hp += h;
      ev.push({ type: 'heal', id: u.id, amount: h, hpAfter: u.hp });
      log(state, `The shrine's light restores ${h} HP to ${u.name}.`, 'player');
    }
  }
  if (side === 'enemy') state.enemyQueue = turnOrder(state).filter((u) => u.side === 'enemy').map((u) => u.id);
}

function recordAction(state, u) {
  if (u.acted) throw new Error(`unit ${u.id} acted twice`);
  u.acted = true;
  state.actions.push({ round: state.round, phase: state.phase, id: u.id });
}

// ---------- movement ----------
export function moveUnit(state, u, x, y) {
  if (!u.alive || u.acted || u.moved || u.side !== state.phase) return null;
  const reach = reachFor(state, u);
  if (!reach.has(key(state.board, x, y))) return null;
  const path = pathTo(state.board, reach, x, y);
  u.undo = { x: u.x, y: u.y };
  u.x = x; u.y = y; u.moved = true; u.movedDist = path.length - 1;
  return path.length > 1 ? [{ type: 'move', id: u.id, path }] : [];
}

export function undoMove(state, u) {
  if (!u || !u.moved || u.acted || !u.undo) return false;
  u.x = u.undo.x; u.y = u.undo.y; u.moved = false; u.movedDist = 0; u.undo = null;
  return true;
}

export function wait(state, u) {
  if (!u.alive || u.acted) return null;
  recordAction(state, u);
  return [{ type: 'wait', id: u.id }];
}

// ---------- combat math ----------
export function strikeNumbers(state, a, ax, ay, d, dx, dy, opts = {}) {
  const b = state.board, ta = terrainAt(b, ax, ay), td = terrainAt(b, dx, dy);
  const power = opts.power || 1, magic = opts.magic ?? a.magic;
  const high = !!ta.high && !td.high;
  const atk = a.atk + (high ? 1 : 0) + (a.status.rally ? 2 : 0);
  let def = Math.max(0, d.def + td.def + (d.status.wall ? 3 : 0) - (d.status.hex ? 2 : 0));
  if (magic) def = Math.floor(def / 2);
  const brace = opts.counter && CLASSES[a.cls].brace ? CLASSES[a.cls].brace : 0;
  const dmg = Math.max(1, Math.floor(atk * power) - def) + brace;
  const eyes = a.side === 'player' && hasBoon(state, 'eyes') ? 10 : 0;
  const hit = clamp(80 + a.skl * 2 - d.spd * 2 - td.avoid + (high ? 10 : 0) + eyes, 5, 100);
  const crit = clamp(Math.floor(a.skl / 2) + (a.cls === 'outrider' ? 4 : 0) - Math.floor(d.skl / 4), 0, 40);
  return { dmg, critDmg: dmg * 2, hit, crit, high, def, atk };
}

// Full forecast for `a` attacking `d` while standing at (ax, ay).
export function forecast(state, a, d, ax = a.x, ay = a.y) {
  const att = strikeNumbers(state, a, ax, ay, d, d.x, d.y);
  const counter = inBand(state.board, d, d.x, d.y, ax, ay) ? strikeNumbers(state, d, d.x, d.y, a, ax, ay, { counter: true }) : null;
  return { att, counter, ax, ay, range: dist(ax, ay, d.x, d.y) };
}

export function targetsFrom(state, u, x = u.x, y = u.y) {
  return living(state, other(u.side)).filter((f) => inBand(state.board, u, x, y, f.x, f.y));
}

function applyDamage(state, d, dmg, ev, src, e) {
  if (dmg > 0 && d.status.ward) {
    delete d.status.ward; e.warded = true; dmg = 0;
    log(state, `${d.name}'s ward flares and absorbs the blow.`, d.side);
  }
  e.dmg = dmg;
  d.hp = Math.max(0, d.hp - dmg);
  e.hpAfter = d.hp;
  if (d.hp === 0 && d.alive) {
    d.alive = false; src.kills++;
    ev.push({ type: 'death', id: d.id });
    log(state, `${labelOf(d)} falls${src ? ` to ${src.name}` : ''}.`, src.side);
  }
}

function strike(state, a, d, n, ev, counter) {
  const hit = state.rng.pct() < n.hit;
  const crit = hit && state.rng.pct() < n.crit;
  const ranged = dist(a.x, a.y, d.x, d.y) > 1;
  const e = { type: 'attack', id: a.id, tid: d.id, ranged, magic: a.magic, hit, crit, dmg: 0, counter, hpAfter: d.hp, n };
  ev.push(e);
  const verb = counter ? 'counters' : ranged ? (a.magic ? 'hurls embers at' : 'looses at') : 'strikes';
  if (!hit) { log(state, `${a.name} ${verb} ${d.name} — miss.`, a.side); return; }
  applyDamage(state, d, crit ? n.critDmg : n.dmg, ev, a, e);
  if (!e.warded) log(state, `${a.name} ${verb} ${d.name} for ${e.dmg}${crit ? ' — CRITICAL!' : '.'}`, a.side);
}

export function attack(state, a, d) {
  if (!a.alive || !d.alive || a.acted || a.side === d.side || a.side !== state.phase) return null;
  if (!inBand(state.board, a, a.x, a.y, d.x, d.y)) return null;
  const fc = forecast(state, a, d);
  const ev = [];
  recordAction(state, a);
  strike(state, a, d, fc.att, ev, false);
  if (d.alive && fc.counter) strike(state, d, a, fc.counter, ev, true);
  checkEnd(state, ev);
  return ev;
}

// ---------- abilities ----------
export function abilityOf(u) { return u.ability ? ABILITIES[u.ability] : null; }

export function abilityReady(state, u) {
  const ab = abilityOf(u);
  if (!ab || u.acted || u.cds[u.ability] > 0) return false;
  if (ab.needMove && u.movedDist < ab.needMove) return false;
  return abilityTargets(state, u).length > 0;
}

function abRange(state, u, ab) {
  const bonus = ab.rng[1] >= 2 && terrainAt(state.board, u.x, u.y).high ? 1 : 0;
  return [ab.rng[0], ab.rng[1] + bonus];
}

export function abilityTargets(state, u) {
  const ab = abilityOf(u);
  if (!ab) return [];
  const b = state.board;
  if (ab.kind === 'self') return [{ x: u.x, y: u.y }];
  const [lo, hi] = abRange(state, u, ab);
  const band = tilesInBand(b, u.x, u.y, lo, hi);
  if (ab.kind === 'line') return band.filter((t) => t.x === u.x || t.y === u.y);
  if (ab.kind === 'burst') return band;
  if (ab.kind === 'ally') return band.filter((t) => { const v = unitAt(state, t.x, t.y); return v && v.side === u.side; });
  if (ab.kind === 'strike') return band.filter((t) => { const v = unitAt(state, t.x, t.y); return v && v.side !== u.side; });
  return [];
}

// Deterministic effect preview (abilities never miss) — used by HUD, AI and resolution.
export function abilityPreview(state, u, tx, ty) {
  const ab = abilityOf(u), b = state.board;
  let tiles = [];
  if (ab.kind === 'self') tiles = burstTiles(b, u.x, u.y, ab.radius);
  else if (ab.kind === 'line') tiles = lineTiles(b, u.x, u.y, tx, ty, ab.len);
  else if (ab.kind === 'burst') tiles = burstTiles(b, tx, ty, ab.radius);
  else tiles = [{ x: tx, y: ty }];
  const effects = [];
  for (const t of tiles) {
    const v = unitAt(state, t.x, t.y);
    if (!v) continue;
    if (ab.kind === 'self' && v.side === u.side) effects.push({ id: v.id, status: u.ability === 'warcry' ? 'rally' : 'wall' });
    else if (ab.kind === 'ally' && v.side === u.side) effects.push({ id: v.id, heal: Math.min(ab.heal, v.maxHp - v.hp), cleanse: !!v.status.hex });
    else if ((ab.kind === 'line' || ab.kind === 'burst' || ab.kind === 'strike') && v.side !== u.side) {
      const n = strikeNumbers(state, u, u.x, u.y, v, v.x, v.y, { power: ab.power, magic: ab.magic ?? u.magic });
      effects.push({ id: v.id, dmg: n.dmg, status: ab.status || null });
    }
  }
  return { ability: u.ability, kind: ab.kind, tiles, effects };
}

export function useAbility(state, u, tx, ty) {
  const ab = abilityOf(u);
  if (!ab || !u.alive || u.acted || u.side !== state.phase || !abilityReady(state, u)) return null;
  if (!abilityTargets(state, u).some((t) => t.x === tx && t.y === ty)) return null;
  const pv = abilityPreview(state, u, tx, ty);
  const ev = [];
  recordAction(state, u);
  u.cds[u.ability] = Math.max(1, ab.cd - (u.side === 'player' && hasBoon(state, 'oil') ? 1 : 0));
  const main = { type: 'ability', id: u.id, ability: u.ability, kind: ab.kind, tx, ty, tiles: pv.tiles, effects: [] };
  ev.push(main);
  log(state, `${u.name} uses ${ab.name}!`, u.side);
  for (const ef of pv.effects) {
    const v = byId(state, ef.id);
    const out = { id: v.id };
    if (ef.dmg != null) {
      applyDamage(state, v, ef.dmg, ev, u, out);
      if (!out.warded) log(state, `  ${ab.name} hits ${v.name} for ${out.dmg}.`, u.side);
      if (ef.status === 'hex' && v.alive) { v.status.hex = 2; out.status = 'hex'; log(state, `  ${v.name} is hexed (-2 DEF).`, u.side); }
    } else if (ef.heal != null) {
      v.hp += ef.heal; out.heal = ef.heal; out.hpAfter = v.hp;
      if (v.status.hex) { delete v.status.hex; out.cleanse = true; }
      log(state, `  ${v.name} recovers ${ef.heal} HP${out.cleanse ? ' and is cleansed' : ''}.`, u.side);
    } else if (ef.status) {
      v.status[ef.status] = 1; out.status = ef.status;
    }
    main.effects.push(out);
  }
  if (ab.kind === 'self') log(state, `  ${pv.effects.length} ${u.ability === 'warcry' ? 'soldiers roar (+2 ATK)' : 'allies brace (+3 DEF)'}.`, u.side);
  checkEnd(state, ev);
  return ev;
}

// ---------- phases & objectives ----------
function setResult(state, result, reason, ev) {
  if (state.result) return;
  state.result = result; state.reason = reason;
  log(state, reason, 'sys');
  ev.push({ type: 'result', result });
}

export function checkEnd(state, ev) {
  if (state.result) return;
  const p = living(state, 'player').length, e = living(state, 'enemy').length;
  const obj = state.map.objective;
  if (p === 0) return setResult(state, 'lose', 'The squad has fallen. The pass goes dark.', ev);
  if (e === 0) return setResult(state, 'win', 'The Cinder Host is routed!', ev);
  if (obj === 'boss' && !state.units.some((u) => u.boss && u.alive)) return setResult(state, 'win', 'Vorrak falls — the siege breaks!', ev);
}

export function endPlayerPhase(state) {
  if (state.phase !== 'player' || state.result || state.screen !== 'battle') return [];
  for (const u of living(state, 'player')) if (u.moved && !u.acted) recordAction(state, u);
  const ev = [];
  startPhase(state, 'enemy', ev);
  return ev;
}

// One enemy acts per call (so the renderer can animate each). Returns null when nothing is left to do.
export function enemyStep(state, actor = aiAct) {
  if (state.phase !== 'enemy' || state.result) return null;
  while (state.enemyQueue.length) {
    const u = byId(state, state.enemyQueue.shift());
    if (!u || !u.alive || u.acted) continue;
    state.activeId = u.id;
    return actor(state, u) || [];
  }
  state.activeId = null;
  return endRound(state);
}

function endRound(state) {
  const ev = [];
  const map = state.map;
  if (map.objective === 'hold') {
    const occ = unitAt(state, map.shrine[0], map.shrine[1]);
    if (occ && occ.side === 'enemy') setResult(state, 'lose', `${occ.name} snuffs the shrine flame. The terrace is lost.`, ev);
    else {
      state.progress++;
      log(state, `The shrine burns on — ${state.progress}/${map.holdRounds} rounds held.`, 'player');
      if (state.progress >= map.holdRounds) setResult(state, 'win', 'Dawn breaks over the shrine. The terrace holds!', ev);
    }
  }
  for (const u of living(state)) if (u.status.hex && --u.status.hex <= 0) delete u.status.hex;
  if (!state.result && state.round >= MAX_ROUNDS) setResult(state, 'lose', 'The pass is lost to attrition.', ev);
  if (state.result) return ev;
  state.round++;
  for (const r of map.reinforce || []) {
    if (r.round !== state.round) continue;
    for (const s of r.units) {
      const spot = freeNear(state, s.x, s.y);
      if (!spot) continue;
      const u = spawn(state, s.cls, 'enemy', spot.x, spot.y, s.lvl, null, s.seek);
      ev.push({ type: 'spawn', id: u.id });
      log(state, `Reinforcements: ${labelOf(u)} arrives!`, 'enemy');
    }
  }
  startPhase(state, 'player', ev);
  return ev;
}

function freeNear(state, x, y) {
  for (let r = 0; r < 4; r++) for (const t of tilesInBand(state.board, x, y, r, r)) {
    if (!isBlocked(state.board, t.x, t.y) && !unitAt(state, t.x, t.y)) return t;
  }
  return null;
}

// Called once the result animation is over: write back to the campaign, open camp / victory / defeat.
export function finishMap(state) {
  const camp = state.campaign, idx = camp.mapIndex;
  if (state.result === 'lose') { state.screen = 'defeat'; return; }
  const players = state.units.filter((u) => u.side === 'player');
  const fallen = players.filter((u) => !u.alive).length;
  camp.totalRounds += state.round; camp.fallen += fallen;
  camp.results.push({ map: state.map.name, rounds: state.round, fallen });
  for (const u of players) { const r = camp.roster.find((q) => q.cls === u.cls); r.kills += u.kills; }
  if (idx === MAPS.length - 1) {
    const standing = players.filter((u) => u.alive).length;
    const score = 100 - Math.max(0, camp.totalRounds - 21) * 3 - camp.fallen * 6 - camp.retries * 12;
    const grade = score >= 92 ? 'S' : score >= 78 ? 'A' : score >= 62 ? 'B' : score >= 45 ? 'C' : 'D';
    state.final = { rounds: camp.totalRounds, standing, fallen: camp.fallen, retries: camp.retries, grade, score, kills: camp.roster.reduce((s, r) => s + r.kills, 0) };
    state.screen = 'victory';
    return;
  }
  const rng = state.rng;
  const levelUps = camp.roster.map((r) => {
    const u = players.find((p) => p.cls === r.cls);
    if (!u.alive) return { cls: r.cls, name: r.name, lvl: r.lvl, fell: true, gains: {} };
    return { cls: r.cls, name: r.name, lvl: r.lvl + 1, fell: false, gains: levelUp(rng, r) };
  });
  const offers = rng.shuffle(BOONS.filter((b) => !camp.boons.includes(b.id))).slice(0, 3);
  state.camp = { levelUps, offers, pick: 0 };
  state.screen = 'camp';
}

function levelUp(rng, r) {
  const g = CLASSES[r.cls].growth, gains = {};
  for (const s of ['hp', 'atk', 'def', 'skl', 'spd']) if (rng.pct() < g[s]) gains[s] = s === 'hp' ? 2 : 1;
  const order = Object.keys(g).sort((a, b) => g[b] - g[a]);
  for (const s of order) { if (Object.keys(gains).length >= 2) break; if (!gains[s]) gains[s] = s === 'hp' ? 2 : 1; }
  r.lvl++;
  r.maxHp += gains.hp || 0; r.atk += gains.atk || 0; r.def += gains.def || 0; r.skl += gains.skl || 0; r.spd += gains.spd || 0;
  return gains;
}

export function chooseBoon(state, i) {
  if (state.screen !== 'camp') return;
  const b = state.camp.offers[i];
  if (b) state.campaign.boons.push(b.id);
  startMap(state, state.campaign.mapIndex + 1);
}

export function retryMap(state) {
  state.campaign.retries++;
  startMap(state, state.campaign.mapIndex);
}

// ---------- AI (shared by enemies, the test harness and screenshot staging) ----------
function roleOf(u) {
  if (u.cls === 'brute') return 'brute';
  if (u.cls === 'mender') return 'healer';
  if (u.rng[1] >= 2) return 'ranged';
  return 'melee';
}

function posValue(state, u, x, y, foes, role) {
  const t = terrainAt(state.board, x, y);
  let v = t.def * 2.5 + t.avoid / 8 + (t.high ? 2 : 0);
  if (role === 'brute') v *= 0.3;
  if (role === 'ranged' || role === 'healer') {
    for (const f of foes) { const d = dist(x, y, f.x, f.y); if (d <= 1) v -= 7; else if (role === 'healer' && d <= 2) v -= 2; }
  }
  const sh = state.map.shrine;
  if (sh && sh[0] === x && sh[1] === y) v += u.side === 'player' ? (u.cls === 'warden' ? 14 : 4) : u.seek ? 45 : 8;
  return v;
}

function scoreAbility(state, u, foes) {
  const ab = abilityOf(u);
  let best = null;
  for (const t of abilityTargets(state, u)) {
    const pv = abilityPreview(state, u, t.x, t.y);
    let s = 0;
    for (const ef of pv.effects) {
      const v = byId(state, ef.id);
      if (ef.dmg != null) s += Math.min(ef.dmg, v.hp) * 3 + (ef.dmg >= v.hp ? 30 : 0) + (ef.status && !v.status.hex ? 6 : 0) + (v.boss ? 4 : 0);
      else if (ef.heal != null) s += (ef.heal >= 4 ? ef.heal * 2.5 : 0) + (ef.cleanse ? 6 : 0);
      else if (ef.status) {
        const threatened = foes.some((f) => dist(f.x, f.y, v.x, v.y) <= f.mov + f.rng[1]);
        s += threatened && !(u.side === state.phase && v.acted && v !== u && ef.status === 'rally') ? 5 : 0;
      }
    }
    if (ab.kind !== 'self' && pv.effects.length === 0) continue;
    if (!best || s > best.s) best = { s: s - 2, tx: t.x, ty: t.y };
  }
  return best;
}

export function aiChoose(state, u) {
  const b = state.board, role = roleOf(u);
  const foes = living(state, other(u.side));
  const reach = reachFor(state, u);
  const ox = u.x, oy = u.y, om = u.movedDist;
  let best = null;
  const consider = (o) => { if (!best || o.score > best.score) best = o; };
  for (const n of reach.values()) {
    const pos = posValue(state, u, n.x, n.y, foes, role);
    if (u.seek && pos >= 40) consider({ score: pos, x: n.x, y: n.y, act: 'wait' });
    for (const f of foes) {
      if (!inBand(b, u, n.x, n.y, f.x, f.y)) continue;
      const fc = forecast(state, u, f, n.x, n.y), A = fc.att;
      const ev = (A.hit / 100) * Math.min(f.hp, A.dmg) * (1 + A.crit / 100);
      const killP = A.dmg >= f.hp ? A.hit / 100 : A.critDmg >= f.hp ? (A.hit * A.crit) / 10000 : 0;
      const cev = fc.counter ? (fc.counter.hit / 100) * fc.counter.dmg * (1 - killP) : 0;
      const score = 6 + ev * 3 + killP * 30 + (1 - f.hp / f.maxHp) * 8 + (f.boss ? 5 : 0) + (f.cls === 'mender' || f.cls === 'hexer' ? 3 : 0)
        - cev * (role === 'brute' ? 0.7 : 2) + pos + (role === 'ranged' && fc.range >= 2 ? 3 : 0);
      consider({ score, x: n.x, y: n.y, act: 'attack', tid: f.id });
    }
    if (u.ability && !(u.cds[u.ability] > 0)) {
      u.x = n.x; u.y = n.y; u.movedDist = n.steps;
      if (abilityReady(state, u)) {
        const a = scoreAbility(state, u, foes);
        if (a && a.s > 4) consider({ score: 8 + a.s + pos, x: n.x, y: n.y, act: 'ability', tx: a.tx, ty: a.ty });
      }
      u.x = ox; u.y = oy; u.movedDist = om;
    }
  }
  if (best) return best;
  // No action available: advance using a terrain distance field.
  const sh = state.map.shrine;
  if (u.boss && state.round < 3 && !foes.some((f) => dist(f.x, f.y, u.x, u.y) <= 7)) return { x: u.x, y: u.y, act: 'wait', score: 0 };
  let goals = foes;
  if (role === 'healer') {
    const allies = living(state, u.side).filter((v) => v !== u);
    if (allies.length) goals = allies;
  } else if (u.seek && sh) goals = [{ x: sh[0], y: sh[1] }];
  const field = distanceField(b, goals);
  let mv = null;
  for (const n of reach.values()) {
    let d = field[key(b, n.x, n.y)];
    if (!isFinite(d)) d = 999;
    if (role === 'healer') d = Math.abs(d - 1);
    const s = -d * 10 + posValue(state, u, n.x, n.y, foes, role);
    if (!mv || s > mv.score) mv = { score: s, x: n.x, y: n.y, act: 'wait' };
  }
  return mv || { x: u.x, y: u.y, act: 'wait', score: 0 };
}

export function aiAct(state, u) {
  const c = aiChoose(state, u);
  const ev = [];
  if (c.x !== u.x || c.y !== u.y) ev.push(...(moveUnit(state, u, c.x, c.y) || []));
  else { u.moved = true; u.undo = { x: u.x, y: u.y }; }
  let r = null;
  if (c.act === 'attack') r = attack(state, u, byId(state, c.tid));
  else if (c.act === 'ability') r = useAbility(state, u, c.tx, c.ty);
  if (!r) r = wait(state, u);
  ev.push(...r);
  return ev;
}

// Lets the AI play the whole player phase (tests, staging, demo).
export function autoPlayerPhase(state, skip = () => false) {
  const ev = [];
  for (const u of turnOrder(state)) {
    if (state.result) break;
    if (u.side !== 'player' || !u.alive || u.acted || skip(u)) continue;
    ev.push(...aiAct(state, u));
  }
  return ev;
}

// Threat ranges are useful for overlays: every tile a unit could attack after moving.
export function threatTiles(state, u) {
  const b = state.board, out = new Set();
  for (const n of reachFor(state, u).values()) {
    const [lo, hi] = rangeFrom(b, u, n.x, n.y);
    for (const t of tilesInBand(b, n.x, n.y, lo, hi)) out.add(key(b, t.x, t.y));
  }
  return out;
}

export { DIRS };
