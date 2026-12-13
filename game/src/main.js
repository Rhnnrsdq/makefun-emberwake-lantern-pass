// Boot, main loop and wiring.
import { newCampaign, enemyStep, endPlayerPhase, finishMap, living } from './game.js';
import { seedFromQuery } from './random.js';
import { createRenderer } from './render.js';
import { drawBattleHud, drawTitle, drawIntro, drawCamp, drawVictory, drawDefeat } from './hud.js';
import { createUi, createInput, refresh } from './input.js';
import { createAudio } from './audio.js';
import { stageShot, SHOTS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const search = location.search;
const shot = new URLSearchParams(search).get('shot');
const audio = createAudio();

const app = { state: newCampaign(seedFromQuery(search, 7)), ui: createUi(), audio, frozen: false, enemyDelay: 0, autoEnd: 0 };
app.R = createRenderer(ctx, { sound: (n) => audio.play(n) });
app.play = (ev) => app.R.play(ev, app.state);
app.newGame = (seed) => { app.state = newCampaign(seed); app.R.reset(app.state); app.ui.mode = 'idle'; app.ui.selectedId = null; app.ui.menu = null; };
app.startGame = () => { app.state.screen = 'intro'; };
const input = createInput(app);
input.attach(canvas);

if (shot && SHOTS.includes(shot)) {
  const res = stageShot(shot, seedFromQuery(search, 7));
  app.state = res.state;
  Object.assign(app.ui, res.ui);
  app.R.reset(app.state);
  if (res.play) {
    // Show HP as it was before the cast, then advance the real animation so bars drain and numbers float.
    for (const p of res.pre || []) app.R.disp.set(p.id, { x: p.x, y: p.y, hp: p.hp, hpT: p.hp, hpLag: p.hp, alpha: 1, flash: 0, lx: 0, ly: 0, gone: false });
    app.R.play(res.play, app.state);
    for (let t = 0; t < res.advance; t += 16) app.R.update(16, app.state);
  }
  refresh(app.state, app.ui);
  app.R.time = res.time;
  app.frozen = true;
  window.__shotReady = shot;
}

function tick(dt) {
  const s = app.state;
  if (s.screen !== 'battle' || app.R.busy()) return;
  if (s.result) { finishMap(s); app.ui.mode = 'idle'; app.ui.selectedId = null; app.ui.menu = null; return; }
  if (s.phase === 'enemy') {
    app.enemyDelay -= dt;
    if (app.enemyDelay <= 0) {
      const ev = enemyStep(s);
      if (ev) app.play(ev);
      app.enemyDelay = 220;
      if (s.phase === 'player') input.refresh();
    }
  } else if (living(s, 'player').every((u) => u.acted) && app.ui.mode === 'idle') {
    app.autoEnd += dt;
    if (app.autoEnd > 500) { app.autoEnd = 0; app.play(endPlayerPhase(s)); input.refresh(); }
  } else app.autoEnd = 0;
}

function draw() {
  const s = app.state, ui = app.ui, R = app.R;
  const bg = ctx.createLinearGradient(0, 0, 0, 800);
  bg.addColorStop(0, '#120e18'); bg.addColorStop(1, '#1d1418');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 1280, 800);
  if (s.screen === 'camp') return drawCamp(ctx, s, ui, R);
  if (s.screen === 'title') { R.draw(s, null); return drawTitle(ctx, s, ui, R); }
  R.draw(s, s.screen === 'battle' ? ui : null);
  drawBattleHud(ctx, s, ui, R);
  if (s.screen === 'intro') drawIntro(ctx, s, ui, R);
  else if (s.screen === 'victory') drawVictory(ctx, s, ui, R);
  else if (s.screen === 'defeat') drawDefeat(ctx, s, ui, R);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  if (!app.frozen && !app.ui.paused) { app.R.update(dt, app.state); tick(dt); }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function fit() {
  const k = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  canvas.style.width = `${Math.floor(1280 * k)}px`; canvas.style.height = `${Math.floor(800 * k)}px`;
}
window.addEventListener('resize', fit); fit();
