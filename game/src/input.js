// Keyboard + mouse, and the selection / move / action-menu / targeting state machine.
// DOM is only touched inside attach(), so refresh() can also be used by screenshot staging.
import * as G from './game.js';
import { reachable, pathTo, attackTiles, terrainAt, key, inBand } from './board.js';
import { BX, BY, T } from './render.js';
import { COLS, ROWS, ABILITIES } from './config.js';

export function createUi() {
  return { mode: 'idle', selectedId: null, cursor: { x: 3, y: 4 }, hover: { x: 3, y: 4 }, mouse: null, buttons: [], menu: null, paused: false, muted: false };
}

function clearOverlays(ui) {
  ui.reach = ui.attack = ui.path = ui.targets = ui.areaTiles = ui.threat = ui.forecast = ui.abilityPreview = ui.pending = null;
}

// Best tile from which `u` can hit `target`: prefer cover/high ground, then shortest move.
export function attackSpot(state, u, reach, target) {
  let best = null;
  for (const n of reach.values()) {
    if (!inBand(state.board, u, n.x, n.y, target.x, target.y)) continue;
    const tr = terrainAt(state.board, n.x, n.y);
    const s = tr.def * 3 + tr.avoid / 10 + (tr.high ? 2 : 0) - n.cost * 0.1 + (u.cls === 'outrider' && n.steps >= 4 ? 5 : 0);
    if (!best || s > best.s) best = { s, x: n.x, y: n.y };
  }
  return best;
}

export function menuItems(state, u) {
  const ab = G.abilityOf(u);
  const items = [{ id: 'attack', label: 'Attack', enabled: G.targetsFrom(state, u).length > 0 }];
  if (ab) {
    const cd = u.cds[u.ability];
    const why = cd > 0 ? `${cd} rd` : ab.needMove && u.movedDist < ab.needMove ? `move ${ab.needMove}+` : G.abilityReady(state, u) ? 'ready' : 'no target';
    items.push({ id: 'ability', label: ab.name, sub: why, enabled: G.abilityReady(state, u) });
  }
  items.push({ id: 'wait', label: 'Wait', enabled: true }, { id: 'undo', label: 'Undo move', sub: 'Esc', enabled: true });
  return items;
}

// Recompute overlays/forecast for the current mode and cursor tile.
export function refresh(state, ui) {
  clearOverlays(ui);
  ui.hover = ui.cursor;
  if (state.screen !== 'battle') return;
  const u = G.byId(state, ui.selectedId), c = ui.cursor;
  const at = G.unitAt(state, c.x, c.y);
  if (ui.mode === 'idle' || !u || !u.alive) {
    ui.mode = 'idle'; ui.menu = null; ui.selectedId = null;
    if (at && at.side === 'enemy') ui.threat = G.threatTiles(state, at);
    else if (at && at.side === 'player' && !at.acted && state.phase === 'player') ui.reach = reachable(state.board, at, state.units);
    return;
  }
  if (ui.mode === 'select') {
    const reach = reachable(state.board, u, state.units);
    ui.reach = reach;
    let dest = reach.get(key(state.board, c.x, c.y)) || null, target = null;
    if (!dest && at && at.side !== u.side) {
      const spot = attackSpot(state, u, reach, at);
      if (spot) { dest = spot; target = at; }
    }
    const from = dest || u;
    ui.path = dest ? pathTo(state.board, reach, dest.x, dest.y) : null;
    ui.attack = attackTiles(state.board, u, from.x, from.y).filter((t) => !reach.has(key(state.board, t.x, t.y)) || (t.x === c.x && t.y === c.y));
    if (target) ui.forecast = { a: u, d: target, fc: G.forecast(state, u, target, dest.x, dest.y), label: `FORECAST · ${u.name} → ${target.name}` };
    ui.pending = { dest, target };
  } else if (ui.mode === 'menu') {
    ui.attack = attackTiles(state.board, u, u.x, u.y);
    ui.menu = ui.menu || { index: 0 };
    ui.menu.items = menuItems(state, u);
  } else if (ui.mode === 'target') {
    ui.targets = G.targetsFrom(state, u).map((f) => ({ x: f.x, y: f.y }));
    if (at && at.side !== u.side && ui.targets.some((t) => t.x === at.x && t.y === at.y)) ui.forecast = { a: u, d: at, fc: G.forecast(state, u, at) };
  } else if (ui.mode === 'ability') {
    ui.targets = G.abilityTargets(state, u);
    if (ui.targets.some((t) => t.x === c.x && t.y === c.y)) {
      const pv = G.abilityPreview(state, u, c.x, c.y);
      ui.areaTiles = pv.tiles;
      const ab = ABILITIES[u.ability];
      if (ab.kind === 'strike' && at) {
        const fc = G.forecast(state, u, at); fc.att = { ...fc.att, dmg: pv.effects[0].dmg, crit: 0, critDmg: pv.effects[0].dmg, hit: 100 }; fc.counter = null;
        ui.forecast = { a: u, d: at, fc, label: `${ab.name.toUpperCase()} FORECAST`, noCounter: true, sure: true };
      } else ui.abilityPreview = { u, pv };
    }
  }
}

export function createInput(app) {
  const ui = app.ui;
  const S = () => app.state;
  const sfx = (n) => app.audio && app.audio.play(n);
  const busy = () => app.R.busy() || app.frozen;
  const R = () => refresh(S(), ui);

  function deselect() { ui.mode = 'idle'; ui.selectedId = null; ui.menu = null; R(); }
  function select(u) { ui.mode = 'select'; ui.selectedId = u.id; ui.menu = null; sfx('select'); R(); }
  function afterAction(ev) { if (ev) app.play(ev); deselect(); }

  function clickTile(x, y) {
    const s = S();
    if (s.screen !== 'battle' || s.phase !== 'player' || s.result || busy() || ui.paused) return;
    ui.cursor = { x, y };
    const u = G.byId(s, ui.selectedId), at = G.unitAt(s, x, y);
    if (ui.mode === 'idle') {
      if (at && at.side === 'player' && !at.acted) select(at); else R();
      return;
    }
    if (ui.mode === 'select') {
      R();
      const p = ui.pending;
      if (at && at.side === 'player' && at !== u && !at.acted) return select(at);
      if (p && p.dest) {
        const ev = G.moveUnit(s, u, p.dest.x, p.dest.y);
        if (!ev) return;
        app.play(ev);
        if (p.target) { ui.mode = 'target'; ui.cursor = { x: p.target.x, y: p.target.y }; }
        else { ui.mode = 'menu'; ui.menu = { index: 0 }; ui.cursor = { x: u.x, y: u.y }; }
        sfx('blip'); R();
        return;
      }
      return deselect();
    }
    if (ui.mode === 'target') {
      if (at && ui.targets && ui.targets.some((t) => t.x === x && t.y === y)) return afterAction(G.attack(s, u, at));
      R(); return;
    }
    if (ui.mode === 'ability') {
      if (ui.targets && ui.targets.some((t) => t.x === x && t.y === y)) return afterAction(G.useAbility(s, u, x, y));
      R();
    }
  }

  function chooseMenu(i) {
    const s = S(), u = G.byId(s, ui.selectedId);
    if (!ui.menu || !u) return;
    const it = ui.menu.items[i];
    if (!it || !it.enabled) return;
    ui.menu.index = i; sfx('blip');
    if (it.id === 'attack') { ui.mode = 'target'; const f = G.targetsFrom(s, u)[0]; if (f) ui.cursor = { x: f.x, y: f.y }; ui.menu = null; R(); }
    else if (it.id === 'ability') { ui.mode = 'ability'; const t = G.abilityTargets(s, u); const best = t.find((q) => G.abilityPreview(s, u, q.x, q.y).effects.length) || t[0]; if (best) ui.cursor = { x: best.x, y: best.y }; ui.menu = null; R(); }
    else if (it.id === 'wait') afterAction(G.wait(s, u));
    else if (it.id === 'undo') cancel();
  }

  function cancel() {
    const s = S(), u = G.byId(s, ui.selectedId);
    if (ui.mode === 'select') deselect();
    else if (ui.mode === 'menu') { G.undoMove(s, u); app.R.sync(s); ui.mode = 'select'; ui.menu = null; ui.cursor = { x: u.x, y: u.y }; sfx('blip'); R(); }
    else if (ui.mode === 'target' || ui.mode === 'ability') { ui.mode = 'menu'; ui.menu = { index: 0 }; ui.cursor = { x: u.x, y: u.y }; R(); }
  }

  function cycle() {
    const s = S();
    if (s.screen !== 'battle' || s.phase !== 'player' || busy()) return;
    if (ui.mode !== 'idle' && ui.mode !== 'select') return;
    const ready = G.turnOrder(s).filter((u) => u.side === 'player' && !u.acted);
    if (!ready.length) return;
    const i = ready.findIndex((u) => u.id === ui.selectedId);
    const n = ready[(i + 1) % ready.length];
    ui.cursor = { x: n.x, y: n.y }; select(n);
  }

  function endPhase() {
    const s = S();
    if (s.screen !== 'battle' || s.phase !== 'player' || busy() || s.result) return;
    if (ui.mode === 'menu') { const u = G.byId(s, ui.selectedId); if (u && !u.acted) G.wait(s, u); }
    else if (ui.mode === 'target' || ui.mode === 'ability') cancel();
    deselect();
    app.play(G.endPlayerPhase(s));
  }

  function action(name, arg) {
    const s = S();
    sfx('select');
    switch (name) {
      case 'start': app.startGame(); break;
      case 'begin': if (s.screen === 'intro') { app.play(G.beginBattle(s)); deselect(); const f = G.living(s, 'player')[0]; ui.cursor = { x: f.x, y: f.y }; R(); } break;
      case 'end': endPhase(); break;
      case 'pause': if (s.screen === 'battle') ui.paused = !ui.paused; break;
      case 'mute': ui.muted = app.audio.toggleMute(); break;
      case 'restart': if (s.screen === 'battle' || s.screen === 'intro' || s.screen === 'defeat') { app.R.finish(s); G.retryMap(s); app.R.reset(s); deselect(); } break;
      case 'menu': chooseMenu(arg); break;
      case 'boon': if (s.screen === 'camp') { G.chooseBoon(s, arg); app.R.reset(s); deselect(); } break;
      case 'retry': G.retryMap(s); app.R.reset(s); deselect(); break;
      case 'title': app.newGame(s.seed); break;
      case 'again': app.newGame(s.seed + 1); break;
    }
  }

  function onKey(e) {
    app.audio.unlock();
    const s = S(), k = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(k)) e.preventDefault();
    if (k === 'm' || k === 'M') return action('mute');
    if (s.screen === 'title') { if (k === 'Enter' || k === ' ') action('start'); return; }
    if (s.screen === 'intro') { if (k === 'Enter' || k === ' ') action('begin'); return; }
    if (s.screen === 'camp') {
      if (k >= '1' && k <= '3') return action('boon', +k - 1);
      if (k === 'ArrowLeft') s.camp.pick = (s.camp.pick + 2) % 3;
      if (k === 'ArrowRight') s.camp.pick = (s.camp.pick + 1) % 3;
      if (k === 'Enter' || k === ' ') action('boon', s.camp.pick);
      return;
    }
    if (s.screen === 'victory') { if (k === 'Enter' || k === ' ') action('again'); return; }
    if (s.screen === 'defeat') { if (k === 'Enter' || k === ' ' || k === 'r' || k === 'R') action('retry'); if (k === 'Escape') action('title'); return; }
    if (k === 'p' || k === 'P') return action('pause');
    if (ui.paused) return;
    if (k === 'r' || k === 'R') return action('restart');
    if (k === 'e' || k === 'E') return endPhase();
    if (k === 'Tab') return cycle();
    if (k === 'Escape' || k === 'Backspace') return cancel();
    if (ui.mode === 'menu' && ui.menu && ui.menu.items) {
      const n = ui.menu.items.length;
      if (k === 'ArrowUp' || k === 'ArrowDown') {
        const d = k === 'ArrowUp' ? -1 : 1;
        let i = ui.menu.index;
        for (let j = 0; j < n; j++) { i = (i + d + n) % n; if (ui.menu.items[i].enabled) break; }
        ui.menu.index = i; sfx('blip'); return;
      }
      if (k === 'Enter' || k === ' ') return chooseMenu(ui.menu.index);
      if (k >= '1' && k <= String(n)) return chooseMenu(+k - 1);
      return;
    }
    const mv = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
    if (mv) {
      ui.cursor = { x: Math.max(0, Math.min(COLS - 1, ui.cursor.x + mv[0])), y: Math.max(0, Math.min(ROWS - 1, ui.cursor.y + mv[1])) };
      R(); return;
    }
    if (k === 'Enter' || k === ' ') clickTile(ui.cursor.x, ui.cursor.y);
  }

  function toCanvas(canvas, e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }
  function tileAt(p) {
    const tx = Math.floor((p.x - BX) / T), ty = Math.floor((p.y - BY) / T);
    return tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  }

  function attach(canvas) {
    canvas.addEventListener('mousemove', (e) => {
      ui.mouse = toCanvas(canvas, e);
      const t = tileAt(ui.mouse);
      if (t && (t.x !== ui.cursor.x || t.y !== ui.cursor.y) && S().screen === 'battle' && ui.mode !== 'menu') { ui.cursor = t; R(); }
    });
    canvas.addEventListener('mousedown', (e) => {
      app.audio.unlock();
      const p = toCanvas(canvas, e);
      if (e.button === 2) { cancel(); return; }
      const b = ui.buttons.slice().reverse().find((q) => p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h);
      if (b) return action(b.action, b.arg);
      if (S().screen === 'title') return action('start');
      const t = tileAt(p);
      if (t && !ui.menu) clickTile(t.x, t.y);
      else if (t && ui.mode === 'menu') cancel();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', onKey);
  }

  return { attach, onKey, refresh: R, deselect, action };
}
