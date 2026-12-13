// Headless rules check: AI-vs-AI battles on all maps for seeds 1..40 plus targeted rule assertions.
// Usage: node tools/check-tactics.mjs
import assert from 'node:assert/strict';
import { MAPS, CLASSES, TERRAIN, MAX_ROUNDS } from '../game/src/config.js';
import { createRng } from '../game/src/random.js';
import { reachable, pathTo, terrainAt, isBlocked, key, dist, inBand } from '../game/src/board.js';
import * as G from '../game/src/game.js';

let checks = 0;
const ok = (cond, msg) => { checks++; assert.ok(cond, msg); };

// --- static data sanity ---
for (const m of MAPS) {
  ok(m.grid.length === 10 && m.grid.every((r) => r.length === 14), `${m.id}: grid must be 14x10`);
  for (const r of m.grid) for (const ch of r) ok(TERRAIN[ch], `${m.id}: unknown terrain ${ch}`);
  for (const [x, y] of m.deploy) ok(!TERRAIN[m.grid[y][x]].block, `${m.id}: deploy on blocked ${x},${y}`);
  for (const e of [...m.enemies, ...(m.reinforce || []).flatMap((r) => r.units)]) ok(!TERRAIN[m.grid[e.y][e.x]].block && CLASSES[e.cls], `${m.id}: bad enemy ${e.cls}@${e.x},${e.y}`);
}

// --- rng determinism ---
{ const a = createRng(5), b = createRng(5); for (let i = 0; i < 50; i++) ok(a.next() === b.next(), 'rng deterministic'); }

// Movement validation: each reachable tile's path costs what Dijkstra says, avoids blockers/foes, ends free.
function checkReach(state, u) {
  const b = state.board, reach = reachable(b, u, state.units);
  for (const n of reach.values()) {
    const path = pathTo(b, reach, n.x, n.y);
    let cost = 0;
    for (let i = 1; i < path.length; i++) {
      const p = path[i];
      ok(dist(p.x, p.y, path[i - 1].x, path[i - 1].y) === 1, 'path steps are orthogonal');
      ok(!isBlocked(b, p.x, p.y), 'path crosses blocked terrain');
      const occ = G.unitAt(state, p.x, p.y);
      ok(!occ || occ.side === u.side, 'path passes through a foe');
      cost += terrainAt(b, p.x, p.y).cost;
    }
    ok(cost === n.cost && cost <= u.mov, `path cost ${cost} vs ${n.cost} (mov ${u.mov})`);
    const occ = G.unitAt(state, n.x, n.y);
    ok(!occ || occ === u, 'destination must be free');
  }
}

// Actor that mirrors aiAct but verifies forecast == resolution and range bands.
const stats = { attacks: 0, crits: 0, misses: 0, abilities: 0, counters: 0, bandRefusals: 0 };
function checkedActor(state, u) {
  if (state.rng.next() < 0.15) checkReach(state, u);
  const c = G.aiChoose(state, u);
  const ev = [];
  if (c.x !== u.x || c.y !== u.y) {
    const mv = G.moveUnit(state, u, c.x, c.y);
    ok(mv, 'AI chose an unreachable tile');
    ev.push(...mv);
  }
  if (c.act === 'attack') {
    const d = G.byId(state, c.tid);
    ok(inBand(state.board, u, u.x, u.y, d.x, d.y), 'attack outside range band');
    if (u.rng[0] >= 2) ok(dist(u.x, u.y, d.x, d.y) >= 2, 'archer attacked adjacent');
    const fc = G.forecast(state, u, d);
    const hpD = d.hp, hpA = u.hp, wardD = !!d.status.ward, wardA = !!u.status.ward;
    const r = G.attack(state, u, d);
    ok(r, 'attack refused');
    const hits = r.filter((e) => e.type === 'attack');
    const first = hits[0];
    ok(first.n.dmg === fc.att.dmg && first.n.hit === fc.att.hit && first.n.crit === fc.att.crit, 'forecast numbers differ from resolution');
    const expectD = !first.hit || wardD ? 0 : first.crit ? fc.att.critDmg : fc.att.dmg;
    ok(first.dmg === expectD && d.hp === Math.max(0, hpD - expectD), `defender damage ${first.dmg} != forecast ${expectD}`);
    stats.attacks++; if (first.crit) stats.crits++; if (!first.hit) stats.misses++;
    if (hits[1]) {
      stats.counters++;
      ok(fc.counter, 'counter happened without forecast');
      const cexp = !hits[1].hit || wardA ? 0 : hits[1].crit ? fc.counter.critDmg : fc.counter.dmg;
      ok(hits[1].dmg === cexp && u.hp === Math.max(0, hpA - cexp), 'counter damage mismatch');
    } else ok(!fc.counter || !d.alive, 'forecast counter missing in resolution');
    ev.push(...r);
  } else if (c.act === 'ability') {
    const r = G.useAbility(state, u, c.tx, c.ty);
    ok(r, 'ability refused');
    stats.abilities++;
    ev.push(...r);
  } else {
    if (!u.moved) { u.moved = true; }
    ev.push(...G.wait(state, u));
  }
  return ev;
}

function runBattle(seed, idx) {
  const s = G.newCampaign(seed);
  // Give later maps a fairly levelled squad, as the campaign would.
  for (let i = 0; i < idx; i++) for (const r of s.campaign.roster) { r.lvl++; r.maxHp += 2; r.atk += 1; if (i % 2 === 0) r.def += 1; }
  G.startMap(s, idx);
  G.beginBattle(s);
  let guard = 0;
  while (!s.result) {
    ok(++guard < 2000, 'battle loop runaway');
    if (s.phase === 'player') {
      for (const u of G.turnOrder(s)) {
        if (s.result) break;
        if (u.side === 'player' && u.alive && !u.acted) checkedActor(s, u);
      }
      if (!s.result) G.endPlayerPhase(s);
    } else {
      const ev = G.enemyStep(s, checkedActor);
      if (ev === null) break;
    }
  }
  // No unit acted twice in one (round, phase).
  const seen = new Set();
  for (const a of s.actions) { const k = `${a.round}:${a.phase}:${a.id}`; ok(!seen.has(k), `unit ${a.id} acted twice in round ${a.round}`); seen.add(k); }
  ok(s.result === 'win' || s.result === 'lose', 'battle ended without a result');
  const p = G.living(s, 'player').length, e = G.living(s, 'enemy').length;
  const met = p === 0 || e === 0 || (s.map.objective === 'hold' && (s.progress >= s.map.holdRounds || s.reason.includes('shrine')))
    || (s.map.objective === 'boss' && !s.units.some((u) => u.boss && u.alive));
  ok(met || s.round >= MAX_ROUNDS, `battle ended without rout/objective (${s.reason})`);
  return { result: s.result, rounds: s.round, attrition: !met };
}

// --- targeted rule checks ---
{
  const s = G.newCampaign(3); G.beginBattle(s);
  const archer = s.units.find((u) => u.cls === 'fletcher');
  const raider = s.units.find((u) => u.cls === 'raider');
  // Put a raider adjacent to the archer: archer cannot attack it, and cannot counter it.
  raider.x = archer.x + 1; raider.y = archer.y;
  if (isBlocked(s.board, raider.x, raider.y)) raider.x = archer.x - 1;
  ok(G.attack(s, archer, raider) === null, 'archer attacked adjacent target'); stats.bandRefusals++;
  ok(G.forecast(s, raider, archer).counter === null, 'archer may not counter adjacent');
  // At distance 2 the archer can shoot (band 2-3).
  ok(inBand(s.board, archer, archer.x, archer.y, archer.x + 2, archer.y), 'archer band includes 2');
  ok(!inBand(s.board, archer, archer.x, archer.y, archer.x + 5, archer.y), 'archer band excludes 5');
  // Forest costs 2: a 4-move unit can't go further than its points.
  const w = s.units.find((u) => u.cls === 'warden');
  for (const n of reachable(s.board, w, s.units).values()) ok(n.cost <= w.mov, 'reach beyond move');
  // Rivers block: no reachable tile in map 1 lies on water.
  for (const n of reachable(s.board, s.units.find((u) => u.cls === 'outrider'), s.units).values()) ok(!terrainAt(s.board, n.x, n.y).block, 'stood on river');
  // Undo move restores position.
  const ox = w.x, oy = w.y;
  const r = reachable(s.board, w, s.units); const dest = [...r.values()].find((n) => n.cost > 0);
  G.moveUnit(s, w, dest.x, dest.y); ok(G.undoMove(s, w) && w.x === ox && w.y === oy, 'undo move');
}

const results = { win: 0, lose: 0 };
const perMap = MAPS.map(() => ({ win: 0, lose: 0, rounds: 0, attrition: 0 }));
for (let seed = 1; seed <= 40; seed++) {
  for (let i = 0; i < MAPS.length; i++) {
    const r = runBattle(seed, i);
    results[r.result]++; perMap[i][r.result]++; perMap[i].rounds += r.rounds; if (r.attrition) perMap[i].attrition++;
  }
}
// Campaign flow: finishMap -> camp -> boon -> next map.
{
  const s = G.newCampaign(7); G.beginBattle(s);
  s.result = 'win'; G.finishMap(s);
  ok(s.screen === 'camp' && s.camp.offers.length === 3 && s.camp.levelUps.length === 5, 'camp screen');
  G.chooseBoon(s, 0); ok(s.screen === 'intro' && s.campaign.mapIndex === 1 && s.campaign.boons.length === 1, 'boon -> map 2');
}
const mapTxt = perMap.map((m, i) => `${MAPS[i].id} ${m.win}W/${m.lose}L avg ${(m.rounds / 40).toFixed(1)}r${m.attrition ? ` (${m.attrition} attrition)` : ''}`).join(' | ');
console.log(`check-tactics OK: ${checks} assertions, 120 battles (${results.win} player wins, ${results.lose} losses) — ${mapTxt}; ${stats.attacks} attacks (${stats.crits} crits, ${stats.misses} misses, ${stats.counters} counters), ${stats.abilities} abilities, forecast==resolution, no double actions.`);
