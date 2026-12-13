// HUD: turn-order strip, unit/terrain cards, forecast, action menu, combat log, and full screens.
import { CLASSES, ABILITIES, BOONS, MAPS, GAME_NAME, GAME_SUB, PREMISE, TERRAIN } from './config.js';
import { turnOrder, living, abilityOf, byId, unitAt } from './game.js';
import { terrainAt } from './board.js';
import { drawUnit, drawIcon, rrect, BX, BY, BW, BH, T, SIDE_COL, center } from './render.js';

const W = 1280, H = 800, PX = 872, PW = 392;
const GOLD = '#ffc061', INKC = '#f1e6cf', DIM = '#a89f8e', PANEL = 'rgba(19,16,25,0.94)', EDGE = '#6b5634';
const F = (s, w = 600) => `${w} ${s}px system-ui, -apple-system, "Segoe UI", sans-serif`;

function text(g, s, x, y, size = 14, col = INKC, w = 600, align = 'left') {
  g.font = F(size, w); g.fillStyle = col; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}
function wrap(g, s, x, y, maxW, lh, size = 13, col = DIM, w = 500, maxLines = 9) {
  g.font = F(size, w); g.fillStyle = col; g.textAlign = 'left';
  let lineS = '', n = 0;
  for (const word of s.split(' ')) {
    const tst = lineS ? lineS + ' ' + word : word;
    if (g.measureText(tst).width > maxW && lineS) { g.fillText(lineS, x, y + n * lh); n++; lineS = word; if (n >= maxLines) return n; }
    else lineS = tst;
  }
  if (lineS) { g.fillText(lineS, x, y + n * lh); n++; }
  return n;
}
function panel(g, x, y, w, h, title) {
  rrect(g, x, y, w, h, 8, PANEL, EDGE, 1.5);
  rrect(g, x + 3, y + 3, w - 6, h - 6, 6, null, 'rgba(255,220,160,0.07)', 1);
  if (title) { text(g, title, x + 12, y + 19, 11, GOLD, 800); g.fillStyle = 'rgba(255,192,97,0.25)'; g.fillRect(x + 12, y + 24, w - 24, 1); }
}
function bar(g, x, y, w, h, frac, col, bg = 'rgba(0,0,0,0.6)') {
  rrect(g, x, y, w, h, h / 2, bg); if (frac > 0) rrect(g, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2, col);
}
function button(g, ui, x, y, w, h, label, action, opts = {}) {
  const hov = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + w && ui.mouse.y >= y && ui.mouse.y <= y + h;
  const on = opts.enabled !== false;
  rrect(g, x, y, w, h, 7, !on ? 'rgba(40,36,44,0.8)' : hov || opts.hot ? (opts.col || '#8a5a1c') : (opts.bg || 'rgba(60,44,24,0.92)'), on ? GOLD : '#555', hov ? 2 : 1.2);
  text(g, label, x + w / 2, y + h / 2 + (opts.size || 14) * 0.36, opts.size || 14, on ? '#fff3dc' : '#777', 700, 'center');
  if (on) ui.buttons.push({ x, y, w, h, action, arg: opts.arg });
}
function portrait(g, u, x, y, s, t) {
  rrect(g, x, y, s, s, 7, u.side === 'player' ? 'rgba(30,60,96,0.9)' : 'rgba(92,30,26,0.9)', SIDE_COL[u.side], 1.5);
  g.save(); g.beginPath(); g.roundRect(x, y, s, s, 7); g.clip();
  drawUnit(g, u.cls, u.side, x + s / 2, y + s * 0.58, s / 64, t);
  g.restore();
}
const cdText = (u) => (u.cds[u.ability] > 0 ? `${u.cds[u.ability]} rd${u.cds[u.ability] > 1 ? 's' : ''}` : 'READY');

// ---------- battle HUD ----------
export function drawBattleHud(g, state, ui, R) {
  ui.buttons = [];
  const t = R.time;
  drawStrip(g, state, ui, t);
  drawHeader(g, state);
  const focus = (ui.hover && unitAt(state, ui.hover.x, ui.hover.y)) || byId(state, ui.selectedId) || null;
  drawUnitCard(g, state, focus, t);
  drawTerrainCard(g, state, ui.hover || ui.cursor, R);
  if (ui.forecast) drawForecast(g, state, ui.forecast, t);
  else if (ui.abilityPreview) drawAbilityPreview(g, state, ui.abilityPreview, t);
  else drawHelp(g, state, ui);
  drawLog(g, state);
  drawButtons(g, state, ui);
  if (state.map.objective === 'hold') drawShrineRibbon(g, state, t);
  if (ui.menu && ui.menu.items && !R.busy()) drawMenu(g, state, ui);
  if (ui.paused) {
    g.fillStyle = 'rgba(8,6,14,0.7)'; g.fillRect(BX, BY, BW, BH);
    text(g, 'PAUSED', BX + BW / 2, BY + BH / 2, 48, GOLD, 900, 'center');
    text(g, 'Press P to resume', BX + BW / 2, BY + BH / 2 + 34, 16, INKC, 500, 'center');
  }
}

function drawStrip(g, state, ui, t) {
  rrect(g, 16, 8, 1248, 58, 8, PANEL, EDGE, 1.5);
  text(g, `ROUND ${state.round}`, 30, 33, 20, '#fff3dc', 900);
  const pc = state.phase === 'player' ? '#7cc8ff' : '#ff8a72';
  text(g, state.phase === 'player' ? 'WARDEN PHASE' : 'CINDER PHASE', 30, 54, 12, pc, 800);
  const order = turnOrder(state);
  let cur = state.phase === 'enemy' ? state.activeId : ui.selectedId;
  if (cur == null && state.phase === 'player') { const f = order.find((u) => u.side === 'player' && !u.acted); cur = f && f.id; }
  let x = 168, prev = null;
  text(g, 'INITIATIVE ▸', x - 6, 20, 9, DIM, 700);
  for (const u of order) {
    if (prev && prev !== u.side) { g.fillStyle = 'rgba(255,192,97,0.5)'; g.fillRect(x + 1, 22, 2, 38); x += 10; }
    prev = u.side;
    const isCur = u.id === cur, s = 40, y = 22;
    portrait(g, u, x, y, s, t + u.id);
    const fr = u.hp / u.maxHp;
    bar(g, x + 3, y + s - 6, s - 6, 4, fr, u.side === 'player' ? '#58d68d' : '#ff6b57');
    if (u.acted) {
      rrect(g, x, y, s, s, 7, 'rgba(10,8,14,0.62)');
      g.strokeStyle = '#c8ccd4'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x + 13, y + 20); g.lineTo(x + 18, y + 26); g.lineTo(x + 28, y + 13); g.stroke();
    }
    if (isCur) {
      rrect(g, x - 2, y - 2, s + 4, s + 4, 8, null, GOLD, 3);
      g.fillStyle = GOLD; g.beginPath(); g.moveTo(x + s / 2 - 5, 70); g.lineTo(x + s / 2 + 5, 70); g.lineTo(x + s / 2, 65); g.fill();
    }
    x += 44;
  }
}

function objectiveLine(state) {
  const m = state.map;
  if (m.objective === 'hold') return { label: `Shrine held ${state.progress}/${m.holdRounds} rounds`, frac: state.progress / m.holdRounds };
  if (m.objective === 'boss') {
    const b = state.units.find((u) => u.boss);
    return { label: `Kilnlord Vorrak ${b ? b.hp : 0}/${b ? b.maxHp : 0} HP`, frac: b ? 1 - b.hp / b.maxHp : 1 };
  }
  const total = state.units.filter((u) => u.side === 'enemy').length, left = living(state, 'enemy').length;
  return { label: `Host routed ${total - left}/${total}`, frac: (total - left) / total };
}

// Objective ribbon on the board for the hold-the-shrine map: lantern pips per round held.
function drawShrineRibbon(g, state, t) {
  const n = state.map.holdRounds, w = 300, x = BX + (BW - w) / 2, y = BY + 8;
  rrect(g, x, y, w, 34, 17, 'rgba(18,14,22,0.88)', GOLD, 1.5);
  text(g, 'SHRINE HELD', x + 18, y + 22, 12, GOLD, 900);
  for (let i = 0; i < n; i++) {
    const cx = x + 132 + i * 26, lit = i < state.progress;
    if (lit) { g.fillStyle = `rgba(255,170,60,${0.35 + 0.15 * Math.sin(t * 4 + i)})`; g.beginPath(); g.arc(cx, y + 17, 11, 0, 7); g.fill(); }
    rrect(g, cx - 5, y + 9, 10, 15, 3, lit ? '#ffc061' : 'rgba(255,255,255,0.12)', lit ? '#fff0c0' : '#6b5634', 1);
  }
  text(g, `${state.progress}/${n}`, x + w - 16, y + 22, 13, '#fff3dc', 800, 'right');
}

function drawHeader(g, state) {
  const x = PX, y = 76, w = PW, h = 128;
  panel(g, x, y, w, h);
  text(g, `CHAPTER ${state.map.chapter}`, x + 14, y + 22, 11, GOLD, 800);
  text(g, `seed ${state.seed}`, x + w - 14, y + 22, 11, DIM, 600, 'right');
  text(g, state.map.name, x + 14, y + 48, 24, '#fff3dc', 800);
  text(g, `◆ ${state.map.objText}`, x + 14, y + 70, 13, INKC, 600);
  const o = objectiveLine(state);
  bar(g, x + 14, y + 80, w - 28, 9, o.frac, '#e8a33a');
  if (state.map.objective === 'hold') for (let i = 1; i < state.map.holdRounds; i++) { g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x + 14 + (w - 28) * i / state.map.holdRounds, y + 80, 2, 9); }
  text(g, o.label, x + 14, y + 106, 12, INKC, 600);
  const p = living(state, 'player').length, e = living(state, 'enemy').length;
  text(g, `Round ${state.round} · ${state.phase === 'player' ? 'Warden' : 'Host'} phase`, x + 14, y + 122, 11, DIM, 600);
  text(g, `● ${p}`, x + w - 74, y + 112, 16, '#7cc8ff', 800, 'right');
  text(g, `● ${e}`, x + w - 16, y + 112, 16, '#ff8a72', 800, 'right');
  text(g, 'WARDENS   HOST', x + w - 16, y + 124, 8, DIM, 700, 'right');
}

function drawUnitCard(g, state, u, t) {
  const x = PX, y = 212, w = PW, h = 196;
  panel(g, x, y, w, h);
  if (!u) { text(g, 'Hover or select a unit', x + w / 2, y + h / 2, 14, DIM, 500, 'center'); return; }
  const c = CLASSES[u.cls];
  portrait(g, u, x + 12, y + 12, 76, t);
  drawIcon(g, c.icon, x + 82, y + 82, 10, u.side === 'player' ? '#cfeeff' : '#ffd0c4');
  text(g, u.name, x + 100, y + 32, 19, '#fff3dc', 800);
  text(g, `Lv ${u.lvl} ${c.name} · ${c.role}`, x + 100, y + 50, 12, u.side === 'player' ? '#9fd4ff' : '#ff9c8a', 700);
  text(g, `HP ${u.hp}/${u.maxHp}`, x + 100, y + 70, 12, INKC, 700);
  const fr = u.hp / u.maxHp;
  bar(g, x + 170, y + 61, w - 184, 10, fr, fr > 0.5 ? '#58d68d' : fr > 0.25 ? '#f4c542' : '#ff5a4a');
  const stats = [['ATK', u.atk + (u.status.rally ? 2 : 0)], ['DEF', u.def + (u.status.wall ? 3 : 0) - (u.status.hex ? 2 : 0)], ['SKL', u.skl], ['SPD', u.spd], ['MOV', u.mov], ['RNG', u.rng[0] === u.rng[1] ? `${u.rng[0]}` : `${u.rng[0]}-${u.rng[1]}`]];
  stats.forEach(([k, v], i) => {
    const sx = x + 100 + (i % 3) * 94, sy = y + 90 + Math.floor(i / 3) * 18;
    text(g, k, sx, sy, 10, DIM, 800); text(g, String(v), sx + 30, sy, 13, '#fff3dc', 800);
  });
  const st = Object.keys(u.status).map((k) => ({ wall: 'Shield Wall +3 DEF', hex: `Hexed -2 DEF (${u.status.hex})`, ward: 'Ward ready', rally: 'Roused +2 ATK' }[k])).filter(Boolean);
  if (u.acted) st.push('Has acted');
  // Player classes define a trait; enemy classes don't, so fall back to role + faction (never "undefined").
  const blurb = c.trait || `${c.role} of the Cinder Host${c.boss ? ' · its fall breaks the siege' : ''}`;
  text(g, st.join(' · ') || blurb, x + 14, y + 128, 11, st.length ? '#d7b8ff' : DIM, 600);
  const ab = abilityOf(u);
  if (ab) {
    rrect(g, x + 10, y + 136, w - 20, 52, 6, 'rgba(255,192,97,0.08)', 'rgba(255,192,97,0.3)');
    text(g, ab.name, x + 20, y + 154, 13, GOLD, 800);
    const ready = !(u.cds[u.ability] > 0);
    rrect(g, x + w - 92, y + 142, 74, 18, 9, ready ? 'rgba(88,214,141,0.25)' : 'rgba(255,90,74,0.2)', ready ? '#58d68d' : '#ff8a72');
    text(g, ready ? 'READY' : `CD ${cdText(u)}`, x + w - 55, y + 155, 10, ready ? '#a8f0c4' : '#ffb4a6', 800, 'center');
    wrap(g, `${ab.desc} (cooldown ${ab.cd})`, x + 20, y + 172, w - 40, 13, 11, DIM, 500, 2);
  } else text(g, 'No ability', x + 20, y + 160, 12, DIM, 500);
}

function drawTerrainCard(g, state, tile, R) {
  const x = PX, y = 416, w = PW, h = 76;
  panel(g, x, y, w, h);
  if (!tile) return;
  const tr = terrainAt(state.board, tile.x, tile.y);
  if (R.terrain) { g.drawImage(R.terrain, tile.x * T, tile.y * T, T, T, x + 10, y + 10, 56, 56); rrect(g, x + 10, y + 10, 56, 56, 4, null, GOLD, 1); }
  text(g, tr.name, x + 78, y + 28, 16, '#fff3dc', 800);
  text(g, `(${tile.x},${tile.y})`, x + w - 14, y + 28, 11, DIM, 600, 'right');
  const parts = tr.block ? ['Impassable'] : [`Move ${tr.cost}`, `DEF +${tr.def}`, `AVO +${tr.avoid}%`];
  text(g, parts.join('  ·  '), x + 78, y + 48, 12, INKC, 700);
  text(g, tr.note ? (tr.high ? 'High ground: +1 ATK, +10 hit, bows/spells +1 range' : tr.note) : 'Open ground', x + 78, y + 65, 11, tr.high ? '#e8d48a' : DIM, 600);
}

function drawForecast(g, state, f, t) {
  const x = PX, y = 500, w = PW, h = 176;
  panel(g, x, y, w, h, f.label || 'ATTACK FORECAST');
  const { a, d, fc } = f;
  // side bands: attacker (blue) left, defender (red) right, for at-a-glance contrast
  const lg = g.createLinearGradient(x + 6, 0, x + w - 6, 0);
  lg.addColorStop(0, 'rgba(60,140,230,0.38)'); lg.addColorStop(0.32, 'rgba(60,140,230,0.10)');
  lg.addColorStop(0.68, 'rgba(230,70,50,0.10)'); lg.addColorStop(1, 'rgba(230,70,50,0.38)');
  rrect(g, x + 6, y + 30, w - 12, 86, 6, lg);
  portrait(g, a, x + 12, y + 34, 58, t); portrait(g, d, x + w - 70, y + 34, 58, t);
  text(g, a.name, x + 12, y + 108, 12, '#9fd4ff', 800); text(g, d.name, x + w - 12, y + 108, 12, '#ff9c8a', 800, 'right');
  const A = fc.att, C = fc.counter;
  const rows = [
    ['HP', `${a.hp}`, `${d.hp}`],
    ['DMG', f.noCounter ? `${A.dmg}` : `${A.dmg}${A.crit ? ` (${A.critDmg})` : ''}`, C && !f.noCounter ? `${C.dmg}` : '—'],
    ['HIT', f.sure ? '100%' : `${A.hit}%`, C && !f.noCounter ? `${C.hit}%` : '—'],
    ['CRIT', f.sure ? '—' : `${A.crit}%`, C && !f.noCounter ? `${C.crit}%` : '—'],
  ];
  rows.forEach(([k, l, r], i) => {
    const ry = y + 46 + i * 18;
    rrect(g, x + 80, ry - 12, w - 160, 16, 4, i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)');
    text(g, l, x + 120, ry, 14, '#bfe4ff', 800, 'center');
    text(g, k, x + w / 2, ry, 10, GOLD, 800, 'center');
    text(g, r, x + w - 120, ry, 14, '#ffc2b6', 800, 'center');
  });
  const after = Math.max(0, d.hp - A.dmg);
  bar(g, x + 80, y + 122, w - 160, 8, d.hp / d.maxHp, 'rgba(255,240,220,0.35)');
  bar(g, x + 80, y + 122, w - 160, 8, after / d.maxHp, '#ff6b57', 'rgba(0,0,0,0)');
  if (after === 0) {
    rrect(g, x + w / 2 - 70, y + 132, 140, 18, 9, '#ffd23f', '#3a2a00');
    text(g, `LETHAL · ${A.hit}% to kill`, x + w / 2, y + 145, 11, '#2a1a00', 900, 'center');
  } else text(g, `${d.name}: ${d.hp} → ${after} HP on hit`, x + w / 2, y + 144, 12, INKC, 700, 'center');
  const notes = [];
  if (A.high) notes.push('High ground +1 ATK, +10 hit');
  const td = terrainAt(state.board, d.x, d.y);
  if (td.def || td.avoid) notes.push(`${td.name} cover`);
  if (!C && !f.noCounter) notes.push(fc.range === 1 ? 'No counter (cannot reach adjacent)' : 'No counter (out of range)');
  if (f.noCounter) notes.push('Ability: no counter');
  text(g, notes.join(' · ') || 'Enter / click to confirm · Esc back', x + w / 2, y + 164, 10, DIM, 600, 'center');
}

function drawAbilityPreview(g, state, p, t) {
  const x = PX, y = 500, w = PW, h = 176;
  const ab = ABILITIES[p.pv.ability];
  panel(g, x, y, w, h, `${ab.name.toUpperCase()} — PREVIEW`);
  wrap(g, ab.desc, x + 14, y + 44, w - 28, 14, 12, INKC, 500, 2);
  if (!p.pv.effects.length) text(g, 'No units in the area.', x + 14, y + 86, 12, DIM, 600);
  p.pv.effects.slice(0, 4).forEach((ef, i) => {
    const v = byId(state, ef.id), ry = y + 70 + i * 24;
    portrait(g, v, x + 14, ry, 20, t);
    text(g, v.name, x + 42, ry + 15, 12, v.side === 'player' ? '#9fd4ff' : '#ff9c8a', 700);
    const s = ef.dmg != null ? `-${ef.dmg} HP${ef.dmg >= v.hp ? '  LETHAL' : ''}` : ef.heal != null ? `+${ef.heal} HP${ef.cleanse ? ' · cleanse' : ''}` : ef.status === 'wall' ? '+3 DEF' : '+2 ATK';
    text(g, s, x + w - 14, ry + 15, 13, ef.dmg != null ? '#ffb08a' : '#9ff0c4', 800, 'right');
  });
  text(g, 'Always hits · Enter / click to cast · Esc back', x + w / 2, y + 166, 10, DIM, 600, 'center');
}

function drawHelp(g, state, ui) {
  const x = PX, y = 500, w = PW, h = 176;
  panel(g, x, y, w, h, 'ORDERS');
  const lines = state.phase === 'enemy'
    ? ['The Cinder Host is moving…', 'Watch the chronicle below.']
    : ['Click a warden (or Tab) to select it.', 'Blue = move · red = attack from the hovered tile.',
      'Hover a red enemy to preview the strike and path.', 'Arrows move the cursor · Enter confirms · Esc cancels.',
      'E ends the phase · Esc after moving undoes it.', 'P pause · M mute · R restart map.'];
  lines.forEach((s, i) => text(g, s, x + 14, y + 46 + i * 20, 12, i === 0 ? INKC : DIM, 600));
}

function drawLog(g, state) {
  const x = BX - 6, y = 686, w = BW + 12, h = 106;
  panel(g, x, y, w, h, 'CHRONICLE');
  const rows = state.log.slice(-5);
  rows.forEach((e, i) => {
    const col = e.side === 'player' ? '#a8d8ff' : e.side === 'enemy' ? '#ffab98' : '#e9d9b0';
    text(g, `R${e.round}`, x + 14, y + 44 + i * 15, 10, DIM, 700);
    text(g, e.text, x + 42, y + 44 + i * 15, 12, col, i === rows.length - 1 ? 700 : 500);
  });
}

function drawButtons(g, state, ui) {
  const y = 686;
  panel(g, PX, y, PW, 106);
  const canEnd = state.phase === 'player' && !state.result;
  button(g, ui, PX + 12, y + 12, 180, 38, 'End Phase  [E]', 'end', { enabled: canEnd, hot: canEnd && living(state, 'player').every((u) => u.acted) });
  button(g, ui, PX + 200, y + 12, 86, 38, 'Pause [P]', 'pause', { size: 12 });
  button(g, ui, PX + 294, y + 12, 86, 38, ui.muted ? 'Sound off' : 'Sound [M]', 'mute', { size: 12 });
  button(g, ui, PX + 12, y + 58, 180, 34, 'Restart map  [R]', 'restart', { size: 12, bg: 'rgba(50,30,30,0.9)' });
  text(g, 'Tab cycles units', PX + 290, y + 80, 11, DIM, 600, 'center');
}

function drawMenu(g, state, ui) {
  const m = ui.menu, u = byId(state, ui.selectedId);
  if (!u) return;
  const [cx, cy] = center(u.x, u.y);
  const w = 176, ih = 32, h = m.items.length * ih + 30;
  let x = cx + 40, y = cy - h / 2;
  if (x + w > BX + BW) x = cx - 40 - w;
  y = Math.max(BY + 4, Math.min(BY + BH - h - 4, y));
  rrect(g, x + 4, y + 5, w, h, 9, 'rgba(0,0,0,0.5)');
  rrect(g, x, y, w, h, 9, 'rgba(22,18,28,0.97)', GOLD, 1.8);
  text(g, u.name.toUpperCase(), x + 12, y + 19, 11, GOLD, 800);
  m.items.forEach((it, i) => {
    const iy = y + 26 + i * ih, sel = i === m.index;
    if (sel) rrect(g, x + 5, iy, w - 10, ih - 3, 6, 'rgba(255,192,97,0.22)', GOLD, 1);
    text(g, `${i + 1}`, x + 18, iy + 20, 11, DIM, 800, 'center');
    text(g, it.label, x + 32, iy + 20, 14, it.enabled ? '#fff3dc' : '#6d665c', sel ? 800 : 600);
    if (it.sub) text(g, it.sub, x + w - 12, iy + 20, 10, it.enabled ? '#a8f0c4' : '#ff9c8a', 700, 'right');
    if (it.enabled) ui.buttons.push({ x, y: iy, w, h: ih, action: 'menu', arg: i });
  });
}

// ---------- full screens ----------
function veil(g, a = 0.6) { g.fillStyle = `rgba(6,5,12,${a})`; g.fillRect(0, 0, W, H); }

export function drawTitle(g, state, ui, R) {
  ui.buttons = [];
  const t = R.time;
  const grd = g.createLinearGradient(0, 0, 0, 74);
  grd.addColorStop(0, 'rgba(20,10,8,0.96)'); grd.addColorStop(1, 'rgba(20,10,8,0.7)');
  g.fillStyle = grd; g.fillRect(0, 0, W, 72);
  g.shadowColor = 'rgba(255,150,50,0.9)'; g.shadowBlur = 18;
  text(g, GAME_NAME, 28, 54, 46, '#ffd48a', 900);
  g.shadowBlur = 0;
  text(g, GAME_SUB.toUpperCase(), 330, 52, 16, '#f1e6cf', 700);
  text(g, 'an original turn-based tactics campaign · 3 chapters', 1252, 46, 12, DIM, 600, 'right');
  const x = PX, y = 76, w = PW;
  panel(g, x, y, w, 716);
  wrap(g, PREMISE, x + 18, y + 34, w - 36, 22, 17, '#fff3dc', 600, 3);
  text(g, 'THE LANTERN WARDENS', x + 18, y + 108, 11, GOLD, 800);
  const roster = state.units.filter((u) => u.side === 'player');
  roster.forEach((u, i) => {
    const px0 = x + 18 + i * 72;
    portrait(g, u, px0, y + 116, 64, t + i);
    text(g, CLASSES[u.cls].name, px0 + 32, y + 196, 11, INKC, 700, 'center');
    text(g, CLASSES[u.cls].role, px0 + 32, y + 210, 9, DIM, 600, 'center');
  });
  text(g, 'THE CINDER HOST', x + 18, y + 238, 11, '#ff9c8a', 800);
  ['raider', 'bowman', 'brute', 'hexer', 'captain'].forEach((c, i) => {
    const px0 = x + 18 + i * 72;
    portrait(g, { cls: c, side: 'enemy' }, px0, y + 246, 64, t + i);
    text(g, CLASSES[c].boss ? 'Kilnlord' : CLASSES[c].name.split(' ').pop(), px0 + 32, y + 326, 11, INKC, 700, 'center');
  });
  text(g, 'CONTROLS', x + 18, y + 362, 11, GOLD, 800);
  const ctrl = [['Click / Enter', 'select · move · confirm'], ['Arrow keys', 'move the cursor'], ['Tab', 'cycle ready units'], ['Esc', 'cancel · undo move'],
    ['1-3', 'action menu'], ['E', 'end phase'], ['P / M / R', 'pause · mute · restart map']];
  ctrl.forEach(([k, v], i) => {
    rrect(g, x + 18, y + 372 + i * 26, 104, 20, 5, 'rgba(255,255,255,0.08)', 'rgba(255,192,97,0.35)');
    text(g, k, x + 70, y + 386 + i * 26, 11, '#fff3dc', 800, 'center');
    text(g, v, x + 134, y + 386 + i * 26, 12, DIM, 600);
  });
  const pulse = 0.5 + 0.5 * Math.sin(t * 3);
  g.shadowColor = `rgba(255,170,60,${0.4 + pulse * 0.5})`; g.shadowBlur = 20;
  button(g, ui, x + 40, y + 574, w - 80, 56, 'LIGHT THE LANTERNS  ▸', 'start', { size: 18, hot: true, col: '#a8661e', bg: '#8a5a1c' });
  g.shadowBlur = 0;
  text(g, 'Click or press Enter to begin', x + w / 2, y + 654, 12, INKC, 600, 'center');
  text(g, `seed ${state.seed} · add ?seed=N to the URL for a new campaign`, x + w / 2, y + 680, 10, DIM, 500, 'center');
  // board caption
  rrect(g, BX + 12, BY + 12, 300, 30, 6, 'rgba(14,10,18,0.8)', EDGE);
  text(g, `Chapter I · ${MAPS[0].name} — both squads deployed`, BX + 24, BY + 32, 12, INKC, 600);
  rrect(g, BX - 6, 686, BW + 12, 106, 8, PANEL, EDGE, 1.5);
  wrap(g, 'Three linked battles: hold the bridge, retake the shrine terrace, then break the siege at the Ember Gate. Forest gives cover, high ground lends reach, rivers and cliffs block the way. Survivors level up at camp, where you choose one boon before the next battle.', BX + 10, 716, BW - 20, 20, 14, INKC, 500, 4);
}

export function drawIntro(g, state, ui, R) {
  ui.buttons = [];
  veil(g, 0.45);
  const w = 600, h = 330, x = BX + (BW - w) / 2, y = BY + (BH - h) / 2;
  rrect(g, x + 6, y + 8, w, h, 12, 'rgba(0,0,0,0.5)');
  panel(g, x, y, w, h);
  text(g, `CHAPTER ${state.map.chapter} OF ${MAPS.length}`, x + w / 2, y + 40, 13, GOLD, 800, 'center');
  text(g, state.map.name, x + w / 2, y + 84, 40, '#fff3dc', 900, 'center');
  rrect(g, x + 110, y + 104, w - 220, 30, 15, 'rgba(255,192,97,0.15)', GOLD);
  text(g, `Objective: ${state.map.objText}`, x + w / 2, y + 124, 15, GOLD, 800, 'center');
  wrap(g, state.map.intro, x + 40, y + 166, w - 80, 21, 15, INKC, 500, 4);
  if (state.campaign.boons.length) text(g, `Boons: ${state.campaign.boons.map((b) => BOONS.find((q) => q.id === b).name).join(', ')}`, x + w / 2, y + 262, 12, '#a8f0c4', 600, 'center');
  button(g, ui, x + w / 2 - 120, y + 274, 240, 42, 'BEGIN BATTLE  [Enter]', 'begin', { hot: true });
}

export function drawCamp(g, state, ui, R) {
  ui.buttons = [];
  const t = R.time;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d1024'); bg.addColorStop(0.6, '#1b1420'); bg.addColorStop(1, '#2a1a12');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) { const sx = (i * 197) % W, sy = (i * 89) % 260; g.fillStyle = `rgba(255,255,230,${0.3 + 0.3 * Math.sin(t * 2 + i)})`; g.fillRect(sx, sy, 2, 2); }
  g.fillStyle = '#141018'; g.beginPath(); g.moveTo(0, 330);
  for (let x = 0; x <= W; x += 80) g.lineTo(x, 250 + Math.sin(x * 0.013) * 50 + Math.cos(x * 0.031) * 25);
  g.lineTo(W, H); g.lineTo(0, H); g.fill();
  // campfire
  const fx = W / 2, fy = 330;
  const gl = g.createRadialGradient(fx, fy, 0, fx, fy, 260); gl.addColorStop(0, 'rgba(255,140,50,0.35)'); gl.addColorStop(1, 'rgba(255,140,50,0)');
  g.fillStyle = gl; g.fillRect(fx - 260, fy - 260, 520, 520);
  for (let i = 0; i < 3; i++) { g.strokeStyle = '#4a2e1a'; g.lineWidth = 7; g.beginPath(); g.moveTo(fx - 26 + i * 8, fy + 16); g.lineTo(fx + 26 - i * 14, fy + 4); g.stroke(); }
  for (let i = 0; i < 5; i++) {
    const fh = 30 + 12 * Math.sin(t * 8 + i * 1.7);
    g.fillStyle = ['#ff5a1f', '#ff8a2a', '#ffb347', '#ffd48a', '#ff7a2a'][i];
    g.beginPath(); g.moveTo(fx - 16 + i * 8, fy + 6); g.quadraticCurveTo(fx - 10 + i * 6, fy - fh * 0.6, fx - 6 + i * 4 + Math.sin(t * 6 + i) * 3, fy - fh); g.quadraticCurveTo(fx + i * 3, fy - fh * 0.4, fx - 4 + i * 6, fy + 6); g.fill();
  }
  text(g, 'CAMP AT THE PINE HOLLOW', W / 2, 60, 30, '#ffd48a', 900, 'center');
  const r = state.campaign.results.at(-1);
  text(g, `${r.map} held in ${r.rounds} rounds · ${r.fallen ? `${r.fallen} wounded` : 'no one fell'} · next: ${MAPS[state.campaign.mapIndex + 1].name}`, W / 2, 86, 14, INKC, 600, 'center');
  // level-up cards
  const lu = state.camp.levelUps, cw = 220, cx0 = (W - lu.length * (cw + 14) + 14) / 2;
  lu.forEach((l, i) => {
    const x = cx0 + i * (cw + 14), y = 110;
    panel(g, x, y, cw, 190);
    portrait(g, { cls: l.cls, side: 'player' }, x + 12, y + 12, 64, t + i);
    text(g, l.name, x + 86, y + 34, 17, '#fff3dc', 800);
    text(g, CLASSES[l.cls].name, x + 86, y + 52, 11, '#9fd4ff', 700);
    if (l.fell) {
      text(g, 'Wounded — rests by the fire', x + 12, y + 106, 12, '#ff9c8a', 700);
      wrap(g, 'Rejoins next battle at full strength, but gains no level.', x + 12, y + 126, cw - 24, 15, 11, DIM, 500, 3);
      return;
    }
    rrect(g, x + 86, y + 58, 92, 20, 10, 'rgba(255,192,97,0.2)', GOLD);
    text(g, `LV ${l.lvl - 1} → ${l.lvl}`, x + 132, y + 72, 11, GOLD, 900, 'center');
    const ro = state.campaign.roster.find((q) => q.cls === l.cls);
    const st = [['HP', 'hp', ro.maxHp], ['ATK', 'atk', ro.atk], ['DEF', 'def', ro.def], ['SKL', 'skl', ro.skl], ['SPD', 'spd', ro.spd]];
    st.forEach(([k, s, v], j) => {
      const sy = y + 100 + j * 17, gain = l.gains[s];
      text(g, k, x + 16, sy, 11, DIM, 800); text(g, String(v), x + 60, sy, 13, '#fff3dc', 800);
      bar(g, x + 86, sy - 8, 80, 7, v / (s === 'hp' ? 40 : 14), gain ? '#58d68d' : 'rgba(255,255,255,0.25)');
      if (gain) text(g, `+${gain}`, x + cw - 14, sy, 13, '#7dffb0', 900, 'right');
    });
  });
  text(g, 'CHOOSE ONE BOON FOR THE ROAD', W / 2, 352, 16, GOLD, 900, 'center');
  state.camp.offers.forEach((b, i) => {
    const bw = 330, x = (W - 3 * bw - 40) / 2 + i * (bw + 20), y = 372, h = 210;
    const hov = ui.mouse && ui.mouse.x >= x && ui.mouse.x <= x + bw && ui.mouse.y >= y && ui.mouse.y <= y + h;
    const sel = hov || state.camp.pick === i;
    rrect(g, x, y, bw, h, 12, sel ? 'rgba(60,40,20,0.96)' : PANEL, sel ? GOLD : EDGE, sel ? 2.5 : 1.5);
    drawIcon(g, b.icon, x + bw / 2, y + 56, 30, '#ffd48a', 'rgba(30,20,12,0.95)');
    text(g, b.name, x + bw / 2, y + 118, 20, '#fff3dc', 800, 'center');
    wrap(g, b.desc, x + 30, y + 146, bw - 60, 18, 14, INKC, 500, 3);
    text(g, `[${i + 1}]`, x + bw / 2, y + h - 12, 12, DIM, 800, 'center');
    ui.buttons.push({ x, y, w: bw, h, action: 'boon', arg: i });
  });
  const taken = state.campaign.boons;
  text(g, taken.length ? `Boons carried: ${taken.map((id) => BOONS.find((q) => q.id === id).name).join(', ')}` : 'Fallen wardens recover by the fire and rejoin the march.', W / 2, 620, 13, DIM, 600, 'center');
  text(g, 'Click a boon or press 1-3 · Arrows + Enter also work', W / 2, 650, 13, INKC, 600, 'center');
  text(g, `seed ${state.seed}`, W - 20, H - 16, 11, DIM, 600, 'right');
}

export function drawVictory(g, state, ui, R) {
  ui.buttons = [];
  veil(g, 0.72);
  const f = state.final, w = 640, h = 470, x = (W - w) / 2, y = (H - h) / 2;
  panel(g, x, y, w, h);
  g.shadowColor = 'rgba(255,170,60,0.9)'; g.shadowBlur = 24;
  text(g, 'THE PASS IS LIT', x + w / 2, y + 62, 40, '#ffd48a', 900, 'center');
  g.shadowBlur = 0;
  text(g, 'Kilnlord Vorrak is broken and the Cinder Host scatters into the snow.', x + w / 2, y + 92, 14, INKC, 500, 'center');
  rrect(g, x + 40, y + 124, 170, 190, 12, 'rgba(255,192,97,0.12)', GOLD, 2);
  text(g, 'GRADE', x + 125, y + 152, 13, GOLD, 800, 'center');
  text(g, f.grade, x + 125, y + 262, 110, '#ffd48a', 900, 'center');
  const rows = [['Rounds taken', f.rounds], ['Wardens standing', `${f.standing}/5`], ['Times fallen', f.fallen], ['Retries', f.retries], ['Foes felled', f.kills], ['Boons', state.campaign.boons.length]];
  rows.forEach(([k, v], i) => {
    const ry = y + 150 + i * 28;
    text(g, k, x + 240, ry, 15, DIM, 600); text(g, String(v), x + w - 50, ry, 17, '#fff3dc', 800, 'right');
    g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 240, ry + 8, w - 290, 1);
  });
  state.campaign.results.forEach((r, i) => text(g, `${['I', 'II', 'III'][i]}. ${r.map} — ${r.rounds} rounds`, x + 40 + i * 200, y + 350, 12, INKC, 600));
  button(g, ui, x + w / 2 - 130, y + 386, 260, 48, 'PLAY AGAIN  [Enter]', 'again', { hot: true, size: 16 });
  text(g, `seed ${state.seed}`, x + w / 2, y + h - 14, 11, DIM, 600, 'center');
}

export function drawDefeat(g, state, ui, R) {
  ui.buttons = [];
  veil(g, 0.7);
  const w = 560, h = 300, x = BX + (BW - w) / 2, y = BY + (BH - h) / 2;
  panel(g, x, y, w, h);
  text(g, 'THE LANTERNS GUTTER OUT', x + w / 2, y + 60, 30, '#ff8a72', 900, 'center');
  wrap(g, state.reason, x + 50, y + 100, w - 100, 20, 15, INKC, 500, 2);
  text(g, `${state.map.name} · round ${state.round} · ${living(state, 'enemy').length} foes remain`, x + w / 2, y + 160, 13, DIM, 600, 'center');
  button(g, ui, x + 60, y + 200, 200, 46, 'RETRY MAP  [Enter]', 'retry', { hot: true });
  button(g, ui, x + w - 260, y + 200, 200, 46, 'TITLE  [Esc]', 'title');
}
