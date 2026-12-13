// Board rendering: code-drawn terrain, units, range overlays, path preview, animations and particles.
import { TILE, COLS, ROWS, CLASSES } from './config.js';
import { hash2 } from './random.js';

export const T = TILE, BX = 16, BY = 76, BW = COLS * TILE, BH = ROWS * TILE;
export const center = (x, y) => [BX + x * T + T / 2, BY + y * T + T / 2];
export const SIDE_COL = { player: '#5cc8ff', enemy: '#ff5b47' };

// ---------- small drawing helpers ----------
function poly(g, pts, fill, stroke, lw = 1.5) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function circ(g, x, y, r, fill, stroke, lw = 1.5) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function line(g, x1, y1, x2, y2, c, w = 2) {
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke();
}
export function rrect(g, x, y, w, h, r, fill, stroke, lw = 1) {
  g.beginPath(); g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
function glow(g, x, y, r, col, a) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, col.replace('A', a)); gr.addColorStop(1, col.replace('A', 0));
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}
const INK = '#14100e';

// ---------- class icons ----------
export function drawIcon(g, icon, x, y, r, col = '#f3e6c4', bg = 'rgba(16,14,20,0.9)') {
  circ(g, x, y, r, bg, col, 1.2);
  g.save(); g.translate(x, y); const s = r / 7; g.scale(s, s);
  g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 1.4; g.lineCap = 'round';
  if (icon === 'shield') poly(g, [-3.5, -4, 3.5, -4, 3.5, 0, 0, 4.5, -3.5, 0], col);
  else if (icon === 'bow') { g.beginPath(); g.arc(-2, 0, 5, -1.1, 1.1); g.stroke(); line(g, 0.3, -4.5, 0.3, 4.5, col, 0.8); }
  else if (icon === 'flame') { g.beginPath(); g.moveTo(0, -5); g.quadraticCurveTo(4.5, 0, 3, 3); g.quadraticCurveTo(0, 6, -3, 3); g.quadraticCurveTo(-4.5, 0, 0, -5); g.fill(); }
  else if (icon === 'horse') { g.beginPath(); g.arc(0, -0.5, 4, Math.PI * 0.15, Math.PI * 0.85, true); g.lineWidth = 2; g.stroke(); }
  else if (icon === 'cross') { g.fillRect(-1.3, -4.5, 2.6, 9); g.fillRect(-4.5, -1.3, 9, 2.6); }
  else if (icon === 'axe') { line(g, -3, 4.5, 2, -4, col, 1.4); g.beginPath(); g.arc(1.5, -2.5, 3, -0.3, 2.2); g.fill(); }
  else if (icon === 'fist') { rrect(g, -3.5, -3, 7, 6.5, 2, col); line(g, -1.5, -3, -1.5, 0, INK, 0.8); line(g, 1, -3, 1, 0, INK, 0.8); }
  else if (icon === 'eye') { g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(0, -5, 5, 0); g.quadraticCurveTo(0, 5, -5, 0); g.fill(); circ(g, 0, 0, 1.6, INK); }
  else if (icon === 'crown') poly(g, [-4.5, 3, -4.5, -3, -2, 0, 0, -4, 2, 0, 4.5, -3, 4.5, 3], col);
  g.restore();
}

// ---------- unit sprites (drawn facing right, centred, feet at y≈+18) ----------
const SKIN = '#e2b78f';
const SPRITES = {
  warden(g, c, t) {
    rrect(g, -8, 8, 5, 11, 1, '#2b3140'); rrect(g, 3, 8, 5, 11, 1, '#2b3140');
    rrect(g, -10, -8, 21, 18, 4, c.body, INK); line(g, -10, 4, 11, 4, c.trim, 2);
    circ(g, 1, -14, 7, SKIN, INK);
    g.beginPath(); g.arc(1, -15, 7.5, Math.PI, 0); g.fillStyle = '#a9b3bf'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
    line(g, 1, -23, 1, -28, c.trim, 3);
    line(g, 15, 20, 15, -24, '#7a5a3a', 3); poly(g, [15, -36, 11, -24, 19, -24], '#dfe6ee', INK, 1.2);
    rrect(g, -21, -10, 15, 25, [3, 3, 9, 9], c.body, c.trim, 2.2);
    circ(g, -13.5, 1, 3.4, '#ffb347'); glow(g, -13.5, 1, 7, 'rgba(255,190,90,A)', 0.5 + 0.2 * Math.sin(t * 5));
  },
  fletcher(g, c) {
    poly(g, [-11, 18, 11, 18, 6, -6, -6, -6], c.body, INK);
    rrect(g, -15, -10, 6, 18, 2, '#6a4a2c', INK, 1); line(g, -13, -10, -15, -15, '#e8e0c8', 2); line(g, -11, -10, -10, -15, '#e8e0c8', 2);
    circ(g, 0, -13, 8.5, c.body, INK); circ(g, 2.5, -12, 5, SKIN);
    g.beginPath(); g.arc(8, -1, 17, -1.2, 1.2); g.strokeStyle = '#8b5a2b'; g.lineWidth = 3; g.stroke();
    line(g, 14, -16.5, 14, 14.5, '#e8e0c8', 1); line(g, 2, 0, 15, 0, c.trim, 1.5);
  },
  lampwright(g, c, t) {
    poly(g, [-13, 18, 13, 18, 5, -8, -5, -8], c.body, INK); line(g, -9, 10, 9, 10, c.trim, 2);
    circ(g, 0, -12, 6.5, SKIN, INK);
    poly(g, [-11, -15, 11, -15, 3, -37], '#4a2f6b', INK); line(g, -11, -15, 11, -15, c.trim, 2);
    line(g, 15, 19, 15, -20, '#6b4a2e', 2.5); line(g, 15, -20, 9, -22, '#6b4a2e', 2);
    const f = 0.75 + 0.25 * Math.sin(t * 7);
    glow(g, 9, -16, 16, 'rgba(255,170,60,A)', 0.55 * f);
    rrect(g, 5.5, -21, 7, 9, 2, '#ffc061', INK, 1);
  },
  outrider(g, c, t) {
    const b = Math.sin(t * 4) * 0.8;
    for (const lx of [-11, -5, 6, 12]) line(g, lx, 8, lx + (lx > 0 ? 1 : -1), 19, '#4a3220', 3);
    g.beginPath(); g.ellipse(0, 4 + b, 16, 8, 0, 0, Math.PI * 2); g.fillStyle = '#7a5434'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
    poly(g, [12, 2 + b, 20, -10 + b, 26, -7 + b, 24, -3 + b, 17, 7 + b], '#7a5434', INK);
    line(g, 13, -2 + b, 19, -11 + b, '#2a1c12', 3); line(g, -15, 2 + b, -21, 10 + b, '#2a1c12', 3);
    rrect(g, -6, -15 + b, 11, 15, 3, c.body, INK); circ(g, -0.5, -19 + b, 5.5, SKIN, INK);
    g.beginPath(); g.arc(-0.5, -20 + b, 6, Math.PI, 0); g.fillStyle = c.trim; g.fill();
    line(g, -12, -2 + b, 30, -24 + b, '#c9b38a', 2.4); poly(g, [24, -21 + b, 16, -25 + b, 19, -17 + b], '#c84b31');
    rrect(g, -4, -2 + b, 10, 4, 1, c.trim);
  },
  mender(g, c, t) {
    poly(g, [-12, 18, 12, 18, 6, -7, -6, -7], c.body, INK); line(g, -6, -4, 8, 14, c.trim, 3);
    circ(g, 0, -13, 8, '#d8d0bc', INK); circ(g, 2.5, -12, 4.8, SKIN);
    line(g, -14, 19, -14, -20, '#7a5a3a', 2.5);
    glow(g, -14, -24, 12, 'rgba(110,230,190,A)', 0.4 + 0.15 * Math.sin(t * 3));
    g.fillStyle = c.trim; g.fillRect(-15.5, -30, 3, 11); g.fillRect(-19, -26.5, 10, 3);
  },
  raider(g, c) {
    rrect(g, -7, 9, 5, 10, 1, '#2a1d1a'); rrect(g, 3, 9, 5, 10, 1, '#2a1d1a');
    poly(g, [-11, 11, 11, 11, 9, -7, -4, -10, -12, -4], c.body, INK);
    circ(g, 1, -13, 6.5, '#b48c74', INK);
    g.beginPath(); g.arc(1, -14, 7, Math.PI, 0); g.fillStyle = c.trim; g.fill();
    poly(g, [-5, -16, -11, -27, -3, -20], '#d9cbb0', INK, 1); poly(g, [7, -16, 13, -27, 5, -20], '#d9cbb0', INK, 1);
    line(g, 10, 14, 17, -16, '#5a3a22', 2.6);
    g.beginPath(); g.moveTo(15, -18); g.quadraticCurveTo(28, -14, 22, -2); g.lineTo(16, -9); g.closePath(); g.fillStyle = '#c9ced6'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
  },
  bowman(g, c) {
    poly(g, [-11, 18, 11, 18, 7, -6, -7, -6], c.body, INK);
    poly(g, [-8, -8, 8, -8, 2, -26], c.trim, INK); circ(g, 1, -12, 4.5, '#b48c74');
    line(g, -2, -12, 5, -12, '#ff8a3a', 1.6);
    g.beginPath(); g.arc(6, 0, 19, -1.25, 1.25); g.strokeStyle = '#3a2414'; g.lineWidth = 3.4; g.stroke();
    line(g, 12, -18, 12, 18, '#e0c9a0', 1);
  },
  brute(g, c, t) {
    rrect(g, -10, 10, 7, 9, 2, '#2a1d1a'); rrect(g, 4, 10, 7, 9, 2, '#2a1d1a');
    g.beginPath(); g.ellipse(0, 0, 17, 14, 0, 0, Math.PI * 2); g.fillStyle = c.body; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke();
    const p = 0.6 + 0.4 * Math.sin(t * 3);
    g.globalAlpha = p; line(g, -8, -6, -2, 2, c.trim, 1.6); line(g, -2, 2, -5, 9, c.trim, 1.6); line(g, 6, -8, 9, 1, c.trim, 1.6); g.globalAlpha = 1;
    circ(g, 2, -16, 6, '#7a6458', INK); line(g, -1, -17, 5, -17, '#ff6a2a', 2);
    for (const fx of [-18, 19]) { glow(g, fx, 6, 13, 'rgba(255,110,40,A)', 0.45 * p); circ(g, fx, 6, 7, '#4a342c', INK); circ(g, fx, 6, 3.5, c.trim); }
  },
  hexer(g, c, t) {
    poly(g, [-12, 18, -8, 14, -4, 19, 0, 14, 4, 19, 8, 14, 12, 18, 6, -8, -6, -8], c.body, INK);
    poly(g, [-9, -6, 9, -6, 2, -27], '#241a2e', INK); circ(g, 1, -11, 3.5, '#d7a6ff');
    const fy = -22 + Math.sin(t * 2.5) * 3;
    glow(g, 15, fy, 15, 'rgba(180,108,255,A)', 0.6);
    g.beginPath(); g.moveTo(9, fy); g.quadraticCurveTo(15, fy - 6, 21, fy); g.quadraticCurveTo(15, fy + 6, 9, fy); g.fillStyle = '#efe2ff'; g.fill();
    circ(g, 15, fy, 2.4, '#5b1f8a');
    line(g, -14, 18, -12, -14, '#3a2a40', 2);
  },
  captain(g, c, t) {
    poly(g, [-16, 18, -10, -6, 4, -6, 8, 18], '#7a1f1a', INK);
    rrect(g, -8, 9, 6, 10, 1, '#1a1718'); rrect(g, 3, 9, 6, 10, 1, '#1a1718');
    rrect(g, -12, -10, 24, 21, 5, c.body, c.trim, 1.8); line(g, -12, 2, 12, 2, c.trim, 2);
    circ(g, 0, -16, 7.5, '#3a3438', INK); line(g, -3, -16, 4, -16, '#ffb000', 2);
    poly(g, [-8, -21, -6, -30, -3, -23, 0, -32, 3, -23, 6, -30, 8, -21], c.trim, INK, 1);
    const p = 0.7 + 0.3 * Math.sin(t * 4);
    glow(g, 18, -12, 20, 'rgba(255,120,30,A)', 0.5 * p);
    line(g, 8, 8, 24, -26, '#ff7a1a', 5); line(g, 8, 8, 24, -26, '#ffe2a0', 1.6); line(g, 4, 4, 13, 10, c.trim, 3);
  },
};

export function drawUnit(g, cls, side, x, y, scale = 1, t = 0) {
  const c = CLASSES[cls];
  g.save(); g.translate(x, y); g.scale(side === 'enemy' ? -scale : scale, scale);
  if (c.boss) g.scale(1.12, 1.12);
  SPRITES[cls](g, c, t);
  g.restore();
}

// ---------- terrain ----------
function cell(b, x, y) { return x < 0 || y < 0 || x >= b.w || y >= b.h ? null : b.cells[y][x]; }
const isWater = (ch) => ch === '~';

function grass(g, x, y, px, py, dark = 0) {
  const h = hash2(x, y);
  g.fillStyle = `hsl(${92 + h * 16},${30 + h * 8}%,${23 + h * 4 - dark}%)`; g.fillRect(px, py, T, T);
  for (let i = 0; i < 7; i++) {
    const a = hash2(x, y, i + 1), b = hash2(x, y, i + 20);
    const tx = px + 4 + a * (T - 8), ty = py + 6 + b * (T - 10);
    line(g, tx, ty, tx - 1.5, ty - 4, `hsla(${80 + a * 30},45%,${36 + b * 12 - dark}%,0.8)`, 1.2);
    line(g, tx + 2, ty, tx + 3, ty - 3.5, `hsla(${80 + a * 30},40%,${30 + b * 12 - dark}%,0.7)`, 1);
  }
  if (dark) return;
  // sparse alpine wildflowers and pebbles (deterministic per tile)
  for (let i = 0; i < 4; i++) {
    const a = hash2(x, y, i + 100);
    if (a > 0.45) continue;
    const fx = px + 6 + hash2(x, y, i + 110) * (T - 12), fy = py + 6 + hash2(x, y, i + 120) * (T - 12);
    if (a < 0.12) { circ(g, fx, fy, 2.2, 'rgba(150,145,130,0.8)', 'rgba(40,35,30,0.5)', 0.8); continue; }
    const col = ['#e8d36a', '#d9e2f2', '#c99be0', '#f0a5a0'][Math.floor(hash2(x, y, i + 130) * 4)];
    for (let p = 0; p < 4; p++) circ(g, fx + Math.cos(p * 1.57) * 1.6, fy + Math.sin(p * 1.57) * 1.6, 1.3, col);
    circ(g, fx, fy, 0.9, '#5a3a10');
  }
}

function pine(g, x, y, s) {
  line(g, x, y, x, y - 6 * s, '#3a2616', 2.5 * s);
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x + 3, y + 1, 9 * s, 3 * s, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 3; i++) {
    const yy = y - 4 * s - i * 7 * s, w = (11 - i * 3) * s;
    poly(g, [x - w, yy, x + w, yy, x, yy - 12 * s], i % 2 ? '#24473a' : '#1d3d31', '#0e1f18', 1);
    line(g, x, yy - 12 * s, x + w * 0.7, yy - 1, 'rgba(150,200,160,0.25)', 1);
  }
}

function rock(g, px, py, x, y) {
  g.fillStyle = '#2e2d33'; g.fillRect(px, py, T, T);
  for (let i = 0; i < 4; i++) {
    const h = hash2(x, y, i + 40), h2 = hash2(x, y, i + 60);
    const cx = px + 10 + h * 40, cy = py + 12 + h2 * 38, r = 10 + h * 10;
    poly(g, [cx - r, cy + r * 0.5, cx - r * 0.6, cy - r * 0.6, cx + r * 0.2, cy - r, cx + r, cy - r * 0.2, cx + r * 0.8, cy + r * 0.6], `hsl(250,6%,${30 + h2 * 14}%)`, '#18171b', 1.2);
    poly(g, [cx - r * 0.6, cy - r * 0.6, cx + r * 0.2, cy - r, cx + r * 0.1, cy - r * 0.2], 'rgba(255,255,255,0.12)');
    if (h > 0.6) poly(g, [cx + r * 0.2, cy - r, cx - r * 0.1, cy - r * 0.75, cx + r * 0.5, cy - r * 0.7], 'rgba(235,240,255,0.55)');
  }
}

function terrainBase(g, b, x, y) {
  const ch = cell(b, x, y), px = x * T, py = y * T;
  if (ch === '.' || ch === 'F') grass(g, x, y, px, py, ch === 'F' ? 5 : 0);
  else if (ch === '=') {
    grass(g, x, y, px, py);
    const conn = (dx, dy) => ['=', 'B', 'G', 'S'].includes(cell(b, x + dx, y + dy));
    g.fillStyle = '#7d6a4f';
    g.fillRect(px + 9, py + 9, T - 18, T - 18);
    if (conn(-1, 0)) g.fillRect(px, py + 9, 12, T - 18);
    if (conn(1, 0)) g.fillRect(px + T - 12, py + 9, 12, T - 18);
    if (conn(0, -1)) g.fillRect(px + 9, py, T - 18, 12);
    if (conn(0, 1)) g.fillRect(px + 9, py + T - 12, T - 18, 12);
    for (let i = 0; i < 6; i++) circ(g, px + 12 + hash2(x, y, i) * 36, py + 13 + hash2(x, y, i + 9) * 34, 1.5 + hash2(x, y, i + 3) * 2, 'rgba(200,180,140,0.45)');
  } else if (ch === 'H') {
    const h = hash2(x, y);
    g.fillStyle = `hsl(${70 + h * 10},26%,${31 + h * 4}%)`; g.fillRect(px, py, T, T);
    for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(px + 30, py + 34, 24 - i * 7, 14 - i * 4, 0, Math.PI, 0); g.strokeStyle = `rgba(230,225,170,${0.18 + i * 0.08})`; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + T - 5, T, 5);
    g.fillStyle = 'rgba(255,240,190,0.12)'; g.fillRect(px, py, T, 3);
  } else if (ch === '~') { g.fillStyle = '#163a56'; g.fillRect(px, py, T, T); }
  else if (ch === '#') rock(g, px, py, x, y);
  else if (ch === 'B') {
    g.fillStyle = '#163a56'; g.fillRect(px, py, T, T);
    g.fillStyle = '#8b8174'; g.fillRect(px, py + 4, T, T - 8);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const ox = (r % 2) * 10; rrect(g, px + c * 20 + ox - 8, py + 6 + r * 12.5, 18, 11, 2, `hsl(35,${10 + hash2(x + c, y + r) * 10}%,${46 + hash2(x, y, r * 3 + c) * 10}%)`, 'rgba(40,30,20,0.5)');
    }
    for (const [dy, ey] of [[-1, py + 2], [1, py + T - 6]]) if (isWater(cell(b, x, y + dy))) {
      g.fillStyle = '#5c544b'; g.fillRect(px, ey, T, 5);
      for (let i = 0; i < 3; i++) rrect(g, px + 6 + i * 20, ey - 4, 7, 11, 2, '#a69a8a', INK, 1);
    }
  } else if (ch === 'S') {
    g.fillStyle = '#5d5a4c'; g.fillRect(px, py, T, T);
    rrect(g, px + 4, py + 4, T - 8, T - 8, 6, '#9b9380', '#3a362c', 2);
    rrect(g, px + 10, py + 10, T - 20, T - 20, 4, '#b5ac94', '#5a5444', 1.5);
  } else if (ch === 'G') {
    g.fillStyle = '#5a5650'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) rrect(g, px + c * 15 + (r % 2) * 7 - 4, py + r * 12, 14, 11, 1, '#6f6a62', 'rgba(0,0,0,0.3)');
  } else if (ch === 'W') {
    g.fillStyle = '#4a4640'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) rrect(g, px + c * 16 + (r % 2) * 8 - 6, py + r * 10, 15, 9, 1, `hsl(30,6%,${34 + hash2(x * 4 + c, y * 6 + r) * 10}%)`, 'rgba(0,0,0,0.4)');
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + T - 8, py, 8, T);
  }
}

function terrainDetail(g, b, x, y) {
  const ch = cell(b, x, y), px = x * T, py = y * T;
  if (ch === 'F') {
    const n = 3 + (hash2(x, y, 5) > 0.5 ? 1 : 0);
    const pts = [];
    for (let i = 0; i < n; i++) pts.push([px + 10 + hash2(x, y, i + 70) * 40, py + 22 + hash2(x, y, i + 80) * 34, 0.8 + hash2(x, y, i + 90) * 0.45]);
    pts.sort((a, c) => a[1] - c[1]).forEach(([a, c, s]) => pine(g, a, c, s));
  } else if (ch === 'S') {
    const cx = px + 30, cy = py + 34;
    rrect(g, cx - 14, cy - 8, 28, 16, 2, '#6b2b22', INK);
    poly(g, [cx - 22, cy - 8, cx + 22, cy - 8, cx + 16, cy - 16, cx - 16, cy - 16], '#2c2a30', INK);
    line(g, cx - 24, cy - 8, cx - 20, cy - 12, '#2c2a30', 3); line(g, cx + 24, cy - 8, cx + 20, cy - 12, '#2c2a30', 3);
    rrect(g, cx - 5, cy - 6, 10, 12, 2, '#ffcc66', INK, 1);
  } else if (ch === 'G') {
    rrect(g, px + 10, py + 6, T - 20, T - 12, [20, 20, 2, 2], '#4a2e1a', INK, 2);
    for (const yy of [py + 22, py + 40]) { g.fillStyle = '#2a2a2e'; g.fillRect(px + 10, yy, T - 20, 4); }
    line(g, px + 30, py + 8, px + 30, py + T - 6, INK, 1.5);
  } else if (ch === '~') {
    // banks: earthy lip where water meets land
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const n = cell(b, x + dx, y + dy);
      if (n === null || n === '~' || n === 'B') continue;
      g.fillStyle = 'rgba(70,55,35,0.9)';
      if (dx === -1) g.fillRect(px, py, 4, T); if (dx === 1) g.fillRect(px + T - 4, py, 4, T);
      if (dy === -1) g.fillRect(px, py, T, 4); if (dy === 1) g.fillRect(px, py + T - 4, T, 4);
    }
  }
}

function buildTerrain(b) {
  const c = document.createElement('canvas'); c.width = BW; c.height = BH;
  const g = c.getContext('2d');
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) terrainBase(g, b, x, y);
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) terrainDetail(g, b, x, y);
  g.strokeStyle = 'rgba(10,12,20,0.28)'; g.lineWidth = 1;
  for (let x = 0; x <= b.w; x++) { g.beginPath(); g.moveTo(x * T + 0.5, 0); g.lineTo(x * T + 0.5, BH); g.stroke(); }
  for (let y = 0; y <= b.h; y++) { g.beginPath(); g.moveTo(0, y * T + 0.5); g.lineTo(BW, y * T + 0.5); g.stroke(); }
  return c;
}

function drawWater(g, b, t) {
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (b.cells[y][x] !== '~') continue;
    const px = BX + x * T, py = BY + y * T;
    g.save(); g.beginPath(); g.rect(px + 2, py + 2, T - 4, T - 4); g.clip();
    const sh = 0.5 + 0.5 * Math.sin(t * 0.9 + x * 0.7 + y * 0.4);
    g.fillStyle = `rgba(60,140,190,${0.12 + sh * 0.12})`; g.fillRect(px, py, T, T);
    for (let i = 0; i < 4; i++) {
      const yy = py + ((i * 17 + t * 14 + x * 9) % (T + 10)) - 5;
      g.beginPath();
      for (let k = 0; k <= 6; k++) { const xx = px + k * 10; const w = yy + Math.sin(t * 2 + k * 1.3 + i + y) * 2.2; k ? g.lineTo(xx, w) : g.moveTo(xx, w); }
      g.strokeStyle = `rgba(170,220,245,${0.16 + 0.1 * Math.sin(t * 3 + i)})`; g.lineWidth = 1.4; g.stroke();
    }
    for (let i = 0; i < 2; i++) {
      const a = hash2(x, y, i + 5);
      const s = 0.5 + 0.5 * Math.sin(t * 4 + a * 20);
      circ(g, px + 8 + a * 44, py + 8 + hash2(x, y, i + 9) * 44, 1.2 + s, `rgba(255,236,190,${0.25 * s})`);
    }
    g.restore();
  }
}

function drawDecor(g, map, t, frontOnly) {
  for (const d of map.decor) {
    const px = BX + d.x * T, py = BY + d.y * T;
    if (d.t === 'lantern') {
      const lx = px + 8, ly = py + 6;
      if (!frontOnly) {
        line(g, lx, ly + 2, lx, ly + 26, '#2a1d14', 3);
        line(g, lx, ly + 2, lx + 7, ly + 2, '#2a1d14', 2);
        const f = 0.8 + 0.2 * Math.sin(t * 9 + d.x * 3) * Math.sin(t * 5.3 + d.y);
        rrect(g, lx + 3, ly + 3, 8, 11, 3, `rgba(255,${170 + 40 * f},90,1)`, INK, 1);
      } else {
        const f = 0.8 + 0.2 * Math.sin(t * 9 + d.x * 3) * Math.sin(t * 5.3 + d.y);
        g.globalCompositeOperation = 'lighter';
        glow(g, lx + 7, ly + 9, 78, 'rgba(255,150,60,A)', 0.22 * f);
        glow(g, lx + 7, ly + 9, 16, 'rgba(255,220,150,A)', 0.5 * f);
        g.globalCompositeOperation = 'source-over';
      }
    } else if (d.t === 'banner' && !frontOnly) {
      const bx = px + 50, by = py + 4;
      line(g, bx, by, bx, by + 46, '#3a2a1a', 2.5); circ(g, bx, by, 2.5, '#d9c27a');
      const col = d.side === 'player' ? '#2f6fb0' : '#9a2a22';
      g.beginPath(); g.moveTo(bx, by + 3);
      const dir = d.side === 'player' ? 1 : -1;
      for (let k = 0; k <= 4; k++) g.lineTo(bx + dir * k * 4, by + 3 + Math.sin(t * 3 + k * 0.9 + d.y) * 1.6);
      for (let k = 4; k >= 0; k--) g.lineTo(bx + dir * k * 4, by + 25 + Math.sin(t * 3 + k * 0.9 + d.y) * 1.6 + (k === 4 ? -4 : 0));
      g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke();
      if (d.side === 'player') circ(g, bx + dir * 8, by + 13, 3, '#ffc061'); else poly(g, [bx + dir * 8, by + 8, bx + dir * 11, by + 16, bx + dir * 5, by + 16], '#ff8a3a');
    }
  }
}

// ---------- renderer ----------
export function createRenderer(ctx, hooks = {}) {
  const R = { time: 0, queue: [], cur: null, disp: new Map(), particles: [], floaters: [], banner: null, area: null, flashScreen: 0, terrain: null, mapId: null, shake: 0 };
  const sfx = (n) => hooks.sound && hooks.sound(n);

  R.reset = (state) => {
    R.terrain = buildTerrain(state.board); R.mapId = state.map.id + ':' + state.campaign.retries;
    R.queue = []; R.cur = null; R.disp.clear(); R.particles = []; R.floaters = []; R.banner = null; R.area = null;
    R.sync(state);
  };
  R.sync = (state) => {
    for (const u of state.units) {
      let d = R.disp.get(u.id);
      if (!d) { if (!u.alive) continue; d = { x: u.x, y: u.y, hp: u.hp, hpT: u.hp, hpLag: u.hp, alpha: 1, flash: 0, lx: 0, ly: 0, gone: false }; R.disp.set(u.id, d); }
      if (!u.alive) { if (!d.dying) d.gone = true; continue; }
      d.x = u.x; d.y = u.y; d.hpT = u.hp; d.gone = false; d.alpha = 1;
    }
  };
  R.busy = () => !!R.cur || R.queue.length > 0;
  R.play = (events, state) => { for (const e of events || []) R.queue.push({ e, t: 0, dur: durOf(e, state), hit: false, started: false }); };

  function durOf(e) {
    switch (e.type) {
      case 'phase': return 1150;
      case 'move': return 120 * (e.path.length - 1) + 60;
      case 'attack': return e.ranged ? 620 : 480;
      case 'ability': return 1150;
      case 'death': return 650;
      case 'heal': return 700;
      case 'spawn': return 500;
      case 'result': return 900;
      default: return 80;
    }
  }

  function px(id) { const d = R.disp.get(id); return d ? center(d.x, d.y) : [0, 0]; }
  function burst(x, y, n, col, speed = 90, life = 0.8, size = 3, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      R.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, life, max: life, col, size: size * (0.5 + Math.random()) });
    }
  }
  function floater(x, y, text, col, big = false) { R.floaters.push({ x, y, text, col, life: 1.3, max: 1.3, big }); }
  function hurt(id, dmg, hpAfter, crit, warded) {
    const d = R.disp.get(id); if (!d) return;
    const [x, y] = px(id);
    if (warded) { floater(x, y - 26, 'WARD', '#8fe9ff'); burst(x, y, 14, '#8fe9ff', 70); sfx('ward'); return; }
    d.hpT = hpAfter; d.flash = 1; R.shake = crit ? 7 : 3;
    floater(x, y - 26, crit ? `${dmg}!` : `${dmg}`, crit ? '#ffd23f' : '#ffffff', crit);
    burst(x, y - 4, crit ? 22 : 12, crit ? '#ffd23f' : '#ff7a4a', 110);
    sfx(crit ? 'crit' : 'hit');
  }

  function begin(q, state) {
    const e = q.e;
    if (e.type === 'phase') { R.banner = { side: e.side, round: e.round, t: 0 }; sfx('horn'); }
    else if (e.type === 'spawn') { const u = state && state.units.find((v) => v.id === e.id); if (u) R.disp.set(u.id, { x: u.x, y: u.y, hp: u.hp, hpT: u.hp, hpLag: u.hp, alpha: 0, flash: 0, lx: 0, ly: 0, spawning: true }); }
    else if (e.type === 'attack') sfx(e.ranged ? (e.magic ? 'spell' : 'bow') : 'swing');
    else if (e.type === 'ability') {
      const col = { embernova: 'rgba(255,120,40,', volley: 'rgba(255,220,120,', mend: 'rgba(110,240,190,', shieldwall: 'rgba(110,190,255,', warcry: 'rgba(255,150,40,', hexbolt: 'rgba(180,108,255,', charge: 'rgba(255,210,120,', slam: 'rgba(255,110,40,' }[e.ability] || 'rgba(255,255,255,';
      R.area = { tiles: e.tiles, col, t: 0 };
      sfx(e.ability === 'mend' ? 'heal' : e.ability === 'volley' ? 'bow' : e.kind === 'strike' ? 'swing' : 'spell');
    } else if (e.type === 'death') { const d = R.disp.get(e.id); if (d) d.dying = true; sfx('thud'); }
    else if (e.type === 'heal') { const d = R.disp.get(e.id); if (d) { d.hpT = e.hpAfter; const [x, y] = px(e.id); floater(x, y - 26, `+${e.amount}`, '#7dffb0'); burst(x, y, 14, '#7dffb0', 40, 1, 2.5, 40); } sfx('heal'); }
    else if (e.type === 'result') sfx(e.result === 'win' ? 'fanfare' : 'thud');
  }

  function step(q, k, state) {
    const e = q.e;
    if (e.type === 'move') {
      const d = R.disp.get(e.id); if (!d) return;
      const segs = e.path.length - 1, f = Math.min(segs, k * (q.dur / (q.dur - 60)) * segs);
      const i = Math.min(segs - 1, Math.floor(f)), r = f - i;
      const a = e.path[i], b = e.path[Math.min(segs, i + 1)];
      d.x = a.x + (b.x - a.x) * r; d.y = a.y + (b.y - a.y) * r;
      const stepIdx = Math.floor(f); if (stepIdx !== q.lastStep) { q.lastStep = stepIdx; sfx('step'); }
      if (k >= 1) { d.x = e.path[segs].x; d.y = e.path[segs].y; }
    } else if (e.type === 'attack' || (e.type === 'ability' && e.kind === 'strike')) {
      const a = R.disp.get(e.id), tid = e.tid ?? (e.effects[0] && e.effects[0].id);
      const [ax, ay] = px(e.id), [tx, ty] = px(tid);
      const impactAt = e.ranged ? 0.78 : 0.5;
      if (e.type === 'attack' && e.ranged) {
        q.proj = k < impactAt ? { x0: ax, y0: ay - 10, x1: tx, y1: ty - 6, k: k / impactAt, magic: e.magic } : null;
      } else if (a) {
        const l = Math.sin(Math.min(1, k / 0.85) * Math.PI) * 0.35;
        a.lx = (tx - ax) * l / T; a.ly = (ty - ay) * l / T;
      }
      if (!q.hit && k >= (e.type === 'ability' ? 0.45 : impactAt)) {
        q.hit = true;
        if (e.type === 'attack') { if (e.hit) hurt(e.tid, e.dmg, e.hpAfter, e.crit, e.warded); else { floater(tx, ty - 26, 'MISS', '#b9c4d6'); sfx('miss'); } }
        else for (const ef of e.effects) { if (ef.dmg != null) hurt(ef.id, ef.dmg, ef.hpAfter, false, ef.warded); if (ef.status === 'hex') { const [x, y] = px(ef.id); floater(x, y - 44, 'HEXED', '#d7a6ff'); } }
      }
      if (k >= 1 && a) { a.lx = 0; a.ly = 0; }
    } else if (e.type === 'ability') {
      if (R.area) R.area.t = k;
      const [cx, cy] = center(e.tx, e.ty);
      if (e.ability === 'embernova' && Math.random() < 0.7 && k < 0.6) burst(cx, cy, 3, Math.random() < 0.5 ? '#ffb347' : '#ff5a1f', 160, 0.7, 3);
      if (e.ability === 'volley' && k < 0.5) for (const t of e.tiles) if (Math.random() < 0.25) { const [x, y] = center(t.x, t.y); R.particles.push({ x: x + (Math.random() - 0.5) * 40, y: y - 60, vx: 0, vy: 260, life: 0.22, max: 0.22, col: '#f3e6c4', size: 2, streak: true }); }
      if (!q.hit && k >= 0.45) {
        q.hit = true;
        for (const ef of e.effects) {
          const [x, y] = px(ef.id), d = R.disp.get(ef.id);
          if (ef.dmg != null) hurt(ef.id, ef.dmg, ef.hpAfter, false, ef.warded);
          else if (ef.heal != null) { if (d) d.hpT = ef.hpAfter; floater(x, y - 26, `+${ef.heal}`, '#7dffb0'); burst(x, y, 18, '#7dffb0', 50, 1.1, 2.5, 50); if (ef.cleanse) floater(x, y - 46, 'CLEANSED', '#bff'); }
          else if (ef.status) { floater(x, y - 26, ef.status === 'wall' ? '+3 DEF' : '+2 ATK', ef.status === 'wall' ? '#9fd4ff' : '#ffb35a'); burst(x, y, 10, ef.status === 'wall' ? '#9fd4ff' : '#ffb35a', 60); }
        }
        if (e.ability === 'embernova') { burst(cx, cy, 50, '#ff8a2a', 220, 0.9, 3.5); R.flashScreen = 0.35; }
      }
    } else if (e.type === 'death') {
      const d = R.disp.get(e.id);
      if (d) { d.alpha = 1 - k; if (!q.hit) { q.hit = true; const [x, y] = px(e.id); burst(x, y, 34, '#cfc6b8', 80, 1.2, 3, 30); burst(x, y, 16, '#ff9a4a', 120, 0.8, 2.5); } if (k >= 1) { d.gone = true; d.dying = false; } }
    } else if (e.type === 'spawn') {
      const d = R.disp.get(e.id); if (d) { d.alpha = k; if (!q.hit) { q.hit = true; const [x, y] = px(e.id); burst(x, y, 24, '#ff6a2a', 90, 0.9, 3, 40); } if (k >= 1) d.spawning = false; }
    }
  }

  R.update = (dtMs, state) => {
    const dt = dtMs / 1000;
    R.time += dt;
    let budget = dtMs;
    while (budget > 0) {
      if (!R.cur) { R.cur = R.queue.shift() || null; if (!R.cur) break; }
      const q = R.cur;
      if (!q.started) { q.started = true; begin(q, state); }
      const use = Math.min(budget, q.dur - q.t);
      q.t += use; budget -= use;
      step(q, Math.min(1, q.t / q.dur), state);
      if (q.t >= q.dur) { if (q.e.type === 'ability') R.area = null; R.cur = null; } else break;
    }
    if (!R.busy() && state) R.sync(state);
    for (const d of R.disp.values()) {
      d.hp += (d.hpT - d.hp) * Math.min(1, dt * 7);
      if (Math.abs(d.hp - d.hpT) < 0.05) d.hp = d.hpT;
      d.hpLag = d.hpLag > d.hp ? Math.max(d.hp, d.hpLag - dt * 6) : d.hp;
      d.flash = Math.max(0, d.flash - dt * 4);
    }
    if (R.banner) { R.banner.t += dt; if (R.banner.t > 1.3) R.banner = null; }
    R.flashScreen = Math.max(0, R.flashScreen - dt);
    R.shake = Math.max(0, R.shake - dt * 30);
    for (const p of R.particles) { p.x += p.vx * dt; p.y += p.vy * dt; if (!p.streak) { p.vy += 120 * dt; p.vx *= 0.97; } p.life -= dt; }
    R.particles = R.particles.filter((p) => p.life > 0);
    for (const f of R.floaters) { f.y -= dt * 28; f.life -= dt; }
    R.floaters = R.floaters.filter((f) => f.life > 0);
  };
  R.finish = (state) => { let n = 0; while (R.busy() && n++ < 400) R.update(50, state); R.particles = []; R.floaters = []; R.banner = null; R.area = null; R.sync(state); };

  // ---------- draw ----------
  R.draw = (state, ui) => {
    const g = ctx, t = R.time;
    if (!R.terrain || R.mapId !== state.map.id + ':' + state.campaign.retries) R.reset(state);
    g.save();
    if (R.shake > 0) g.translate((Math.random() - 0.5) * R.shake, (Math.random() - 0.5) * R.shake);
    rrect(g, BX - 6, BY - 6, BW + 12, BH + 12, 8, '#0d0b10', '#5a4a32', 2);
    g.drawImage(R.terrain, BX, BY);
    drawWater(g, state.board, t);
    drawDecor(g, state.map, t, false);
    g.fillStyle = 'rgba(18,22,58,0.22)'; g.fillRect(BX, BY, BW, BH);
    if (state.map.shrine) {
      const [sx, sy] = center(state.map.shrine[0], state.map.shrine[1]);
      g.globalCompositeOperation = 'lighter'; glow(g, sx, sy, 90, 'rgba(255,190,90,A)', 0.25 + 0.06 * Math.sin(t * 2)); g.globalCompositeOperation = 'source-over';
    }
    drawOverlays(g, state, ui, t);
    drawUnits(g, state, ui, t);
    drawDecor(g, state.map, t, true);
    if (R.area) drawArea(g, R.area, t);
    const proj = R.cur && R.cur.proj;
    if (proj) drawProjectile(g, proj);
    for (const p of R.particles) {
      g.globalAlpha = Math.max(0, p.life / p.max);
      if (p.streak) line(g, p.x, p.y - 10, p.x, p.y, p.col, 1.5);
      else { g.fillStyle = p.col; g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
    }
    g.globalAlpha = 1;
    for (const f of R.floaters) {
      const a = Math.min(1, f.life / 0.4);
      g.globalAlpha = a; g.font = `900 ${f.big ? 30 : 22}px system-ui, sans-serif`; g.textAlign = 'center';
      g.lineWidth = 4; g.strokeStyle = 'rgba(10,8,12,0.9)'; g.strokeText(f.text, f.x, f.y); g.fillStyle = f.col; g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
    // vignette
    const vg = g.createRadialGradient(BX + BW / 2, BY + BH / 2, BH * 0.45, BX + BW / 2, BY + BH / 2, BW * 0.72);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(5,4,14,0.45)');
    g.fillStyle = vg; g.fillRect(BX, BY, BW, BH);
    if (R.flashScreen > 0) { g.fillStyle = `rgba(255,170,80,${R.flashScreen * 0.5})`; g.fillRect(BX, BY, BW, BH); }
    if (R.banner) drawBanner(g, R.banner);
    g.restore();
  };

  function tileFill(g, x, y, fill, stroke, inset = 2) {
    const px0 = BX + x * T + inset, py0 = BY + y * T + inset;
    rrect(g, px0, py0, T - inset * 2, T - inset * 2, 6, fill, stroke, 2);
  }

  // A tile set drawn as one region: flat fill plus a single outline along its outer boundary.
  function region(g, b, tiles, fill, edge) {
    const set = new Set(tiles.map((p) => p.y * b.w + p.x));
    g.fillStyle = fill;
    for (const p of tiles) g.fillRect(BX + p.x * T + 1, BY + p.y * T + 1, T - 2, T - 2);
    g.beginPath();
    for (const p of tiles) {
      const x0 = BX + p.x * T + 1.5, y0 = BY + p.y * T + 1.5, x1 = x0 + T - 3, y1 = y0 + T - 3;
      if (!set.has(p.y * b.w + p.x - 1) || p.x === 0) { g.moveTo(x0, y0); g.lineTo(x0, y1); }
      if (!set.has(p.y * b.w + p.x + 1) || p.x === b.w - 1) { g.moveTo(x1, y0); g.lineTo(x1, y1); }
      if (!set.has((p.y - 1) * b.w + p.x)) { g.moveTo(x0, y0); g.lineTo(x1, y0); }
      if (!set.has((p.y + 1) * b.w + p.x)) { g.moveTo(x0, y1); g.lineTo(x1, y1); }
    }
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 4; g.stroke();
    g.strokeStyle = edge; g.lineWidth = 2; g.stroke();
  }

  function drawOverlays(g, state, ui, t) {
    if (!ui) return;
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    if (ui.threat) for (const k of ui.threat) tileFill(g, k % state.board.w, Math.floor(k / state.board.w), 'rgba(255,70,50,0.10)', null, 6);
    if (ui.reach) {
      const tiles = [...ui.reach.values()];
      region(g, state.board, tiles, `rgba(64,146,255,${0.30 + pulse * 0.07})`, '#bfe0ff');
      g.font = '700 9px system-ui, sans-serif'; g.textAlign = 'right'; g.fillStyle = 'rgba(220,238,255,0.75)';
      for (const n of tiles) if (n.cost > 0) g.fillText(n.cost, BX + n.x * T + T - 4, BY + n.y * T + 11);
    }
    if (ui.attack) region(g, state.board, ui.attack, `rgba(255,60,44,${0.28 + pulse * 0.07})`, '#ffb3a6');
    if (ui.targets) for (const a of ui.targets) tileFill(g, a.x, a.y, `rgba(255,190,60,${0.18 + pulse * 0.1})`, 'rgba(255,220,140,0.85)');
    if (ui.areaTiles) for (const a of ui.areaTiles) tileFill(g, a.x, a.y, `rgba(255,120,40,${0.35 + pulse * 0.15})`, '#ffd08a', 4);
    if (ui.path && ui.path.length > 1) {
      g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); ui.path.forEach((p, i) => { const [x, y] = center(p.x, p.y); i ? g.lineTo(x, y) : g.moveTo(x, y); });
      g.strokeStyle = 'rgba(10,20,40,0.65)'; g.lineWidth = 11; g.stroke();
      g.strokeStyle = '#eaf6ff'; g.lineWidth = 5; g.setLineDash([10, 7]); g.lineDashOffset = -t * 30; g.stroke(); g.setLineDash([]);
      const a = ui.path[ui.path.length - 2], b = ui.path[ui.path.length - 1];
      const [x1, y1] = center(a.x, a.y), [x2, y2] = center(b.x, b.y), ang = Math.atan2(y2 - y1, x2 - x1);
      g.translate(x2, y2); g.rotate(ang); poly(g, [8, 0, -8, -10, -8, 10], '#eaf6ff', 'rgba(10,20,40,0.8)', 2);
      g.restore();
    }
    for (const c of [ui.hover, ui.cursor]) if (c) {
      const x0 = BX + c.x * T, y0 = BY + c.y * T, L = 14;
      g.strokeStyle = c === ui.cursor ? '#ffe9a8' : 'rgba(255,255,255,0.7)'; g.lineWidth = 3;
      g.beginPath();
      for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x0 + T, y0, -1, 1], [x0, y0 + T, 1, -1], [x0 + T, y0 + T, -1, -1]]) { g.moveTo(cx + dx * L, cy); g.lineTo(cx, cy); g.lineTo(cx, cy + dy * L); }
      g.stroke();
    }
  }

  function drawUnits(g, state, ui, t) {
    const list = [...R.disp.entries()].filter(([, d]) => !d.gone).map(([id, d]) => [state.units.find((u) => u.id === id), d]).filter(([u]) => u).sort((a, b) => a[1].y - b[1].y);
    for (const [u, d] of list) {
      const [cx, cy] = center(d.x + d.lx, d.y + d.ly);
      const sel = ui && (ui.selectedId === u.id), active = state.activeId === u.id && state.phase === 'enemy';
      g.save(); g.globalAlpha = d.alpha;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(cx, cy + 19, 19, 6, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(cx, cy + 19, 21, 7.5, 0, 0, Math.PI * 2);
      g.strokeStyle = SIDE_COL[u.side]; g.lineWidth = sel || active ? 3.5 : 2; g.globalAlpha = d.alpha * (sel || active ? 0.7 + 0.3 * Math.sin(t * 6) : 0.85); g.stroke();
      g.globalAlpha = d.alpha * (u.acted && u.alive ? 0.55 : 1);
      // team back-light so silhouettes separate from dark forest / rock at dusk
      glow(g, cx, cy - 4, 30, u.side === 'player' ? 'rgba(110,190,255,A)' : 'rgba(255,90,60,A)', u.acted ? 0.12 : 0.28);
      drawUnit(g, u.cls, u.side, cx, cy - 2, 1, t + u.id);
      if (d.flash > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = d.flash * 0.8; glow(g, cx, cy, 30, 'rgba(255,255,255,A)', 0.9); g.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = d.alpha;
      // HP bar
      const bw = 42, bx = cx - bw / 2, by = cy + 24;
      rrect(g, bx - 1, by - 1, bw + 2, 7, 2, 'rgba(8,6,10,0.9)');
      const fr = Math.max(0, d.hp / u.maxHp), lag = Math.max(0, d.hpLag / u.maxHp);
      g.fillStyle = '#f2e6c8'; g.fillRect(bx, by, bw * lag, 5);
      g.fillStyle = u.side === 'player' ? (fr > 0.5 ? '#58d68d' : fr > 0.25 ? '#f4c542' : '#ff5a4a') : (fr > 0.5 ? '#ff6b57' : fr > 0.25 ? '#ff9f43' : '#ffd23f');
      g.fillRect(bx, by, bw * fr, 5);
      g.fillStyle = 'rgba(8,6,10,0.75)';
      for (let hp = 5; hp < u.maxHp; hp += 5) g.fillRect(bx + (bw * hp) / u.maxHp - 0.5, by, 1, 5);
      // level badge
      circ(g, cx - 22, cy - 22, 8, '#16121c', SIDE_COL[u.side], 1.5);
      g.font = '700 10px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(u.lvl, cx - 22, cy - 21.5);
      // class icon
      drawIcon(g, CLASSES[u.cls].icon, cx + 22, cy + 12, 7, u.side === 'player' ? '#cfeeff' : '#ffd0c4');
      // acted pip
      if (u.acted && u.alive) { circ(g, cx + 22, cy - 22, 7, '#2a2a33', '#9aa0aa', 1.5); line(g, cx + 18.5, cy - 22, cx + 21, cy - 19.5, '#c8ccd4', 2); line(g, cx + 21, cy - 19.5, cx + 25.5, cy - 25, '#c8ccd4', 2); }
      // status pips
      let sx = cx - 12;
      for (const [k, col] of [['wall', '#7cc4ff'], ['hex', '#c07dff'], ['ward', '#8fe9ff'], ['rally', '#ffa040']]) if (u.status[k]) { circ(g, sx, cy - 30, 4, col, INK, 1); sx += 9; }
      if (u.boss) { g.font = '800 9px system-ui, sans-serif'; g.fillStyle = '#ffb000'; g.fillText('CAPTAIN', cx, cy + 36); }
      g.restore();
      g.textBaseline = 'alphabetic';
    }
  }

  function drawArea(g, a, t) {
    for (const tl of a.tiles) {
      const [x, y] = center(tl.x, tl.y);
      const k = a.t, r = 22 + 10 * Math.sin(k * Math.PI);
      tileFill(g, tl.x, tl.y, `${a.col}${0.25 + 0.35 * Math.sin(k * Math.PI)})`, `${a.col}0.95)`, 3);
      g.globalCompositeOperation = 'lighter'; glow(g, x, y, r + 14, `${a.col}A)`, 0.5 * Math.sin(k * Math.PI)); g.globalCompositeOperation = 'source-over';
      g.beginPath(); g.arc(x, y, r * k * 1.4, 0, Math.PI * 2); g.strokeStyle = `${a.col}${0.9 * (1 - k)})`; g.lineWidth = 3; g.stroke();
    }
  }

  function drawProjectile(g, p) {
    const x = p.x0 + (p.x1 - p.x0) * p.k, h = Math.hypot(p.x1 - p.x0, p.y1 - p.y0);
    const y = p.y0 + (p.y1 - p.y0) * p.k - Math.sin(p.k * Math.PI) * h * 0.3;
    const k2 = Math.min(1, p.k + 0.05);
    const x2 = p.x0 + (p.x1 - p.x0) * k2, y2 = p.y0 + (p.y1 - p.y0) * k2 - Math.sin(k2 * Math.PI) * h * 0.3;
    const ang = Math.atan2(y2 - y, x2 - x);
    if (p.magic) {
      g.globalCompositeOperation = 'lighter'; glow(g, x, y, 18, 'rgba(255,150,50,A)', 0.9); g.globalCompositeOperation = 'source-over';
      circ(g, x, y, 5, '#ffe2a0'); R.particles.push({ x, y, vx: (Math.random() - 0.5) * 30, vy: -20, life: 0.35, max: 0.35, col: '#ff9a3a', size: 3 });
    } else {
      g.save(); g.translate(x, y); g.rotate(ang);
      line(g, -14, 0, 6, 0, '#e8dcc0', 2); poly(g, [10, 0, 4, -3, 4, 3], '#cfd6e0'); line(g, -14, 0, -10, -4, '#ff8a6a', 1.5); line(g, -14, 0, -10, 4, '#ff8a6a', 1.5);
      g.restore();
    }
  }

  function drawBanner(g, b) {
    const k = b.t, inA = Math.min(1, k / 0.25), out = k > 1.0 ? 1 - (k - 1.0) / 0.3 : 1, a = Math.max(0, Math.min(inA, out));
    const y = BY + BH / 2 - 44, off = (1 - inA) * -200;
    g.save(); g.globalAlpha = a;
    const grd = g.createLinearGradient(BX, 0, BX + BW, 0);
    const col = b.side === 'player' ? '40,110,190' : '170,40,30';
    grd.addColorStop(0, `rgba(${col},0)`); grd.addColorStop(0.2, `rgba(${col},0.88)`); grd.addColorStop(0.8, `rgba(${col},0.88)`); grd.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grd; g.fillRect(BX, y, BW, 88);
    line(g, BX + 80, y + 2, BX + BW - 80, y + 2, 'rgba(255,230,170,0.8)', 1.5); line(g, BX + 80, y + 86, BX + BW - 80, y + 86, 'rgba(255,230,170,0.8)', 1.5);
    g.textAlign = 'center'; g.fillStyle = '#fff6e0'; g.font = '900 40px system-ui, sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 8;
    g.fillText(b.side === 'player' ? 'WARDEN PHASE' : 'CINDER HOST PHASE', BX + BW / 2 + off, y + 52);
    g.font = '600 15px system-ui, sans-serif'; g.fillStyle = 'rgba(255,240,210,0.9)';
    g.fillText(`ROUND ${b.round}`, BX + BW / 2 - off, y + 76);
    g.restore();
  }

  return R;
}
