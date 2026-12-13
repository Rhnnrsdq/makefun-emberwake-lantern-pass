// Screenshot staging (?shot=cover|title|shrine|camp). Every state is reached by actually playing the
// game through the normal rules API (AI-driven turns, real moves, real combat rolls) — nothing is faked.
import * as G from './game.js';
import { reachable } from './board.js';
import { attackSpot } from './input.js';

export const SHOTS = ['cover', 'title', 'shrine', 'camp'];

function enemyPhase(s) {
  while (G.enemyStep(s) !== null) if (s.phase === 'player' || s.result) break;
}
function playRound(s, skip) {
  G.autoPlayerPhase(s, skip);
  if (!s.result) { G.endPlayerPhase(s); enemyPhase(s); }
}
// Let the AI command the wardens until the current map is won (retrying the map on a loss, as a player would).
function winMap(s) {
  for (let tries = 0; tries < 8; tries++) {
    G.beginBattle(s);
    for (let n = 0; n < 40 && !s.result; n++) playRound(s);
    if (s.result === 'win') { G.finishMap(s); return true; }
    G.retryMap(s);
  }
  return false;
}
const hitsUnit = (s, u, c, id) => (c.act === 'attack' && c.tid === id) ||
  (c.act === 'ability' && (() => { const ox = u.x, oy = u.y; u.x = c.x; u.y = c.y; const pv = G.abilityPreview(s, u, c.tx, c.ty); u.x = ox; u.y = oy; return pv.effects.some((e) => e.id === id); })());

function stageCover(seed) {
  const s = G.newCampaign(seed);
  G.beginBattle(s);
  const rider = s.units.find((u) => u.cls === 'outrider');
  let target = null;
  for (let r = 0; r < 6 && !s.result; r++) {
    const brute = G.living(s, 'enemy').find((u) => u.cls === 'brute');
    if (r >= 1 && brute && attackSpot(s, rider, reachable(s.board, rider, s.units), brute)) {
      // Some wardens act first this round (leaving the brute for the rider), so the strip shows acted units.
      for (const u of G.turnOrder(s)) {
        if (u.side !== 'player' || u === rider || u.acted || s.result) continue;
        const c = G.aiChoose(s, u);
        if (!hitsUnit(s, u, c, brute.id) && (u.cls === 'fletcher' || u.cls === 'mender' || u.cls === 'warden')) G.aiAct(s, u);
      }
      if (brute.alive && attackSpot(s, rider, reachable(s.board, rider, s.units), brute)) { target = brute; break; }
    }
    playRound(s, (u) => u === rider);
  }
  if (!target) target = G.living(s, 'enemy').find((e) => attackSpot(s, rider, reachable(s.board, rider, s.units), e)) || G.living(s, 'enemy')[0];
  return { state: s, ui: { mode: 'select', selectedId: rider.id, cursor: { x: target.x, y: target.y } }, time: 3.3 };
}

function novaPlan(s, mage) {
  let best = null;
  const ox = mage.x, oy = mage.y;
  for (const n of reachable(s.board, mage, s.units).values()) {
    mage.x = n.x; mage.y = n.y;
    for (const t of G.abilityTargets(s, mage)) {
      const pv = G.abilityPreview(s, mage, t.x, t.y);
      const dmg = pv.effects.reduce((a, e) => a + (e.dmg || 0), 0);
      if (pv.effects.length && (!best || pv.effects.length * 100 + dmg > best.score)) best = { x: n.x, y: n.y, tx: t.x, ty: t.y, count: pv.effects.length, score: pv.effects.length * 100 + dmg };
    }
  }
  mage.x = ox; mage.y = oy;
  return best;
}

function stageShrine(seed) {
  const s = G.newCampaign(seed);
  winMap(s);
  G.chooseBoon(s, 0);
  G.beginBattle(s);
  for (let r = 0; r < 12; r++) {
    if (s.result) { G.retryMap(s); G.beginBattle(s); }
    const mage = s.units.find((u) => u.cls === 'lampwright');
    G.autoPlayerPhase(s, (u) => u === mage);
    if (!s.result && mage.alive && s.progress >= 2 && !(mage.cds.embernova > 0)) {
      const plan = novaPlan(s, mage);
      if (plan && (plan.count >= 2 || s.progress >= 3)) {
        G.moveUnit(s, mage, plan.x, plan.y);
        const pre = G.living(s).map((u) => ({ id: u.id, x: u.x, y: u.y, hp: u.hp }));
        const play = G.useAbility(s, mage, plan.tx, plan.ty);
        return { state: s, ui: { mode: 'idle', selectedId: null, cursor: { x: plan.tx, y: plan.ty } }, play, pre, advance: 640, time: 5.1 };
      }
    }
    if (!s.result) { G.endPlayerPhase(s); enemyPhase(s); }
  }
  return { state: s, ui: { mode: 'idle', cursor: { x: 3, y: 3 } }, time: 5.1 };
}

function stageCamp(seed) {
  const s = G.newCampaign(seed);
  winMap(s);
  if (s.camp) s.camp.pick = 1;
  return { state: s, ui: { mode: 'idle', cursor: { x: 0, y: 0 } }, time: 2.2 };
}

export function stageShot(name, seed) {
  if (name === 'cover') return stageCover(seed);
  if (name === 'shrine') return stageShrine(seed);
  if (name === 'camp') return stageCamp(seed);
  const s = G.newCampaign(seed); // title: map 1 deployed behind the title panel
  return { state: s, ui: { mode: 'idle', cursor: { x: 3, y: 4 } }, time: 2.4 };
}
