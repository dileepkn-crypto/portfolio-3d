// Procedural art: every texture in the world is drawn on a canvas, so the whole
// portfolio ships with zero image dependencies except your own photo.
import * as THREE from 'three';
import { rng, clamp, lerp } from './util.js';

export const FONT = {
  serif: '"Instrument Serif", Georgia, serif',
  sans: '"Space Grotesk", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};
export const ART = { aniso: 8 };

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

export function tex(c, { repeat = false, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ART.aniso;
  return t;
}

const shade = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
export const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ── drawing helpers ──────────────────────────────────────────────────────────
export function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function txt(c, s, x, y, o = {}) {
  const { size = 16, weight = 400, font = FONT.sans, color = '#fff', align = 'left', ls = 0, alpha = 1, base = 'alphabetic' } = o;
  c.save();
  c.globalAlpha = alpha;
  c.font = `${weight} ${size}px ${font}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = base;
  if ('letterSpacing' in c) c.letterSpacing = ls + 'px';
  c.fillText(s, x, y);
  c.restore();
}

function wood(c, x, y, w, h, base, seed = 1) {
  const r = rng(seed);
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, 1.18));
  g.addColorStop(1, shade(base, 0.78));
  c.fillStyle = g;
  c.fillRect(x, y, w, h);
  c.save();
  c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.globalAlpha = 0.1;
  for (let i = 0; i < w / 2.5; i++) {
    c.strokeStyle = r() > 0.5 ? '#000' : '#b9772f';
    c.lineWidth = r() * 2 + 0.4;
    const px = x + r() * w;
    c.beginPath(); c.moveTo(px, y); c.lineTo(px + (r() - 0.5) * 18, y + h); c.stroke();
  }
  c.restore();
}

function starPath(p, cx, cy, R, r) {
  for (let k = 0; k < 8; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 4;
    const rad = k % 2 === 0 ? R : r;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    k ? p.lineTo(x, y) : p.moveTo(x, y);
  }
  p.closePath();
}

/** A carved jali (lattice) window: glowing cut-outs on the emissive canvas, carved teak on the colour canvas. */
function lattice(cc, ce, win, x0, y0, x1, y1, s, glowTop, glowBot, woodBase, seed) {
  ce.save(); ce.clip(win);
  const g = ce.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, glowTop); g.addColorStop(1, glowBot);
  ce.fillStyle = g; ce.fillRect(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8);
  ce.restore();

  const holes = new Path2D();
  holes.rect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
  for (let y = y0; y < y1 + s; y += s)
    for (let x = x0; x < x1 + s; x += s) {
      starPath(holes, x + s / 2, y + s / 2, s * 0.45, s * 0.17);
      holes.moveTo(x + s + s * 0.11, y + s);
      holes.arc(x + s, y + s, s * 0.11, 0, Math.PI * 2);
    }

  ce.save(); ce.clip(win); ce.fillStyle = '#000'; ce.fill(holes, 'evenodd'); ce.restore();

  cc.save(); cc.clip(win);
  cc.fillStyle = '#050201'; cc.fillRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
  const wg = cc.createLinearGradient(0, y0, 0, y1);
  wg.addColorStop(0, shade(woodBase, 1.25)); wg.addColorStop(1, shade(woodBase, 0.8));
  cc.fillStyle = wg; cc.fill(holes, 'evenodd');
  cc.strokeStyle = 'rgba(255,205,130,.28)'; cc.lineWidth = 2; cc.stroke(holes);
  cc.restore();
}

function bevelRect(c, x, y, w, h, base) {
  c.fillStyle = shade(base, 0.7); c.fillRect(x, y, w, h);
  c.fillStyle = shade(base, 1.0); c.fillRect(x + 6, y + 6, w - 12, h - 12);
  c.strokeStyle = 'rgba(255,200,120,.35)'; c.lineWidth = 2;
  c.strokeRect(x + 6, y + 6, w - 12, h - 12);
  c.strokeStyle = 'rgba(0,0,0,.5)'; c.strokeRect(x + 1, y + 1, w - 2, h - 2);
}

// ── world textures ───────────────────────────────────────────────────────────

/** One 9-unit-wide wall bay: cusped jali window, cornice and carved wainscot. */
export function makeWallBay() {
  const w = 1024, h = 854;
  const [C, c] = canvas(w, h), [E, e] = canvas(w, h);
  wood(c, 0, 0, w, h, '#33180a', 3);
  e.fillStyle = '#000'; e.fillRect(0, 0, w, h);

  c.fillStyle = '#170b04'; c.fillRect(0, 0, w, 62);
  c.fillStyle = '#b98a3e'; c.fillRect(0, 58, w, 5);
  e.fillStyle = '#5a3a10'; e.fillRect(0, 58, w, 5);

  const win = new Path2D();
  win.moveTo(150, 650); win.lineTo(150, 330);
  win.bezierCurveTo(150, 240, 420, 200, 512, 112);
  win.bezierCurveTo(604, 200, 874, 240, 874, 330);
  win.lineTo(874, 650); win.closePath();
  lattice(c, e, win, 150, 112, 874, 650, 56, '#ffe2b0', '#ff9330', '#6e3c17', 5);
  c.lineWidth = 16; c.strokeStyle = '#a97a35'; c.stroke(win);
  c.lineWidth = 4; c.strokeStyle = '#e9bd6b'; c.stroke(win);
  e.lineWidth = 10; e.strokeStyle = '#6a4818'; e.stroke(win);

  // sill + wainscot panels
  c.fillStyle = '#b98a3e'; c.fillRect(110, 658, 804, 8);
  for (let k = 0; k < 3; k++) bevelRect(c, 70 + k * 300, 700, 280, 130, '#3d1f0d');
  e.fillStyle = '#2a1a06';
  for (let k = 0; k < 3; k++) e.fillRect(80 + k * 300, 712, 260, 3);

  return { map: tex(C, { repeat: true }), emissiveMap: tex(E, { repeat: true }) };
}

/** Wood with an inlaid border and medallions, for door bulkheads and the ceiling. */
export function makeBulkhead() {
  const s = 512;
  const [C, c] = canvas(s, s), [E, e] = canvas(s, s);
  wood(c, 0, 0, s, s, '#2d1608', 9);
  e.fillStyle = '#000'; e.fillRect(0, 0, s, s);
  bevelRect(c, 24, 24, s - 48, s - 48, '#3a1d0c');
  c.strokeStyle = '#b98a3e'; c.lineWidth = 3; c.strokeRect(44, 44, s - 88, s - 88);
  e.strokeStyle = '#4a3010'; e.lineWidth = 3; e.strokeRect(44, 44, s - 88, s - 88);
  // medallion
  c.save(); c.translate(s / 2, s / 2);
  c.strokeStyle = '#c9983f'; c.lineWidth = 3;
  for (let k = 0; k < 8; k++) { c.rotate(Math.PI / 4); c.beginPath(); c.ellipse(0, 58, 18, 46, 0, 0, Math.PI * 2); c.stroke(); }
  c.beginPath(); c.arc(0, 0, 22, 0, Math.PI * 2); c.stroke();
  c.restore();
  e.save(); e.translate(s / 2, s / 2); e.strokeStyle = '#4e3210'; e.lineWidth = 3;
  for (let k = 0; k < 8; k++) { e.rotate(Math.PI / 4); e.beginPath(); e.ellipse(0, 58, 18, 46, 0, 0, Math.PI * 2); e.stroke(); }
  e.restore();
  return { map: tex(C, { repeat: true }), emissiveMap: tex(E, { repeat: true }) };
}

export function makeCeiling() {
  const s = 256;
  const [C, c] = canvas(s, s);
  wood(c, 0, 0, s, s, '#1c0e06', 21);
  c.strokeStyle = 'rgba(185,138,62,.45)'; c.lineWidth = 2; c.strokeRect(10, 10, s - 20, s - 20);
  return tex(C, { repeat: true });
}

/** Door leaf — carved teak with a lattice window that glows in the project's accent colour. */
export function makeDoorLeaf(accent) {
  const w = 512, h = 1024;
  const [C, c] = canvas(w, h), [E, e] = canvas(w, h);
  wood(c, 0, 0, w, h, '#2a1409', 12);
  e.fillStyle = '#000'; e.fillRect(0, 0, w, h);
  c.strokeStyle = '#b98a3e'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
  e.strokeStyle = mix(accent, '#000', 0.35); e.lineWidth = 4; e.strokeRect(14, 14, w - 28, h - 28);

  const win = new Path2D(); win.rect(56, 70, 400, 500);
  lattice(c, e, win, 56, 70, 456, 570, 50, mix(accent, '#fff', 0.55), accent, '#6a3a16', 14);
  c.lineWidth = 12; c.strokeStyle = '#a97a35'; c.stroke(win);
  e.lineWidth = 8; e.strokeStyle = mix(accent, '#000', 0.2); e.stroke(win);

  c.fillStyle = '#b98a3e'; c.fillRect(40, 590, w - 80, 10);
  e.fillStyle = mix(accent, '#000', 0.4); e.fillRect(40, 590, w - 80, 10);
  bevelRect(c, 56, 630, 400, 340, '#3b1e0d');
  // carved diamond
  c.strokeStyle = '#c9983f'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(256, 690); c.lineTo(396, 800); c.lineTo(256, 910); c.lineTo(116, 800); c.closePath(); c.stroke();
  e.strokeStyle = mix(accent, '#000', 0.45); e.lineWidth = 3;
  e.beginPath(); e.moveTo(256, 690); e.lineTo(396, 800); e.lineTo(256, 910); e.lineTo(116, 800); e.closePath(); e.stroke();
  // studs
  c.fillStyle = '#e9bd6b';
  for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40], [40, 610], [w - 40, 610]]) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); }
  return { map: tex(C), emissiveMap: tex(E) };
}

/** Lintel plate above each door. */
export function makeSign(label, title, accent) {
  const w = 1024, h = 220;
  const [C, c] = canvas(w, h);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1f0f06'); g.addColorStop(1, '#0d0603');
  rr(c, 6, 6, w - 12, h - 12, 18); c.fillStyle = g; c.fill();
  c.lineWidth = 4; c.strokeStyle = '#b98a3e'; c.stroke();
  rr(c, 18, 18, w - 36, h - 36, 12); c.lineWidth = 1.5; c.strokeStyle = 'rgba(233,189,107,.35)'; c.stroke();
  txt(c, label, w / 2, 78, { size: 30, font: FONT.mono, color: accent, align: 'center', ls: 8 });
  let size = 70;
  c.font = `700 ${size}px ${FONT.sans}`;
  while (c.measureText(title).width > w - 120 && size > 28) { size -= 2; c.font = `700 ${size}px ${FONT.sans}`; }
  txt(c, title, w / 2, 78 + size + 6, { size, weight: 700, color: '#f6ead6', align: 'center', ls: 2 });
  c.fillStyle = accent; c.fillRect(w / 2 - 70, h - 34, 140, 4);
  return tex(C);
}

export function makeGlow(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const [C, c] = canvas(256, 256);
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '.35)')); g.addColorStop(1, outer);
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  return tex(C);
}

export function makeBeam() {
  const [C, c] = canvas(64, 256);
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.25, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 256);
  const h = c.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, 'rgba(0,0,0,1)'); h.addColorStop(0.5, 'rgba(0,0,0,0)'); h.addColorStop(1, 'rgba(0,0,0,1)');
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = h; c.fillRect(0, 0, 64, 256);
  return tex(C);
}

/** Polished-stone floor tint with gold inlay lines. Alpha lets the reflection show through. */
export function makeFloor() {
  const s = 512;
  const [C, c] = canvas(s, s);
  c.fillStyle = 'rgba(8,5,3,0.80)'; c.fillRect(0, 0, s, s);
  const r = rng(77);
  for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(${60 + r() * 40},${40 + r() * 20},${20},${0.05 * r()})`; c.fillRect(r() * s, r() * s, 40 + r() * 60, 1 + r() * 2); }
  c.strokeStyle = 'rgba(214,170,90,.75)'; c.lineWidth = 3;
  c.strokeRect(1.5, 1.5, s - 3, s - 3);
  c.strokeStyle = 'rgba(214,170,90,.22)'; c.lineWidth = 1;
  c.strokeRect(14, 14, s - 28, s - 28);
  return tex(C, { repeat: true });
}

export function makeRunner() {
  const w = 256, h = 512;
  const [C, c] = canvas(w, h);
  c.fillStyle = 'rgba(70,12,14,.86)'; c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(30,5,6,.5)'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(233,189,107,.9)'; c.lineWidth = 5; c.strokeRect(10, 0, w - 20, h);
  c.lineWidth = 2; c.strokeRect(24, 0, w - 48, h);
  c.strokeStyle = 'rgba(233,189,107,.55)'; c.lineWidth = 3;
  for (let k = 0; k < 2; k++) {
    const cy = 128 + k * 256;
    c.beginPath(); c.moveTo(w / 2, cy - 70); c.lineTo(w / 2 + 52, cy); c.lineTo(w / 2, cy + 70); c.lineTo(w / 2 - 52, cy); c.closePath(); c.stroke();
    c.beginPath(); c.arc(w / 2, cy, 18, 0, 7); c.stroke();
  }
  return tex(C, { repeat: true });
}

/** Rangoli / kolam medallion for the finale floor. */
export function makeRangoli(accent = '#ffb454') {
  const s = 1024;
  const [C, c] = canvas(s, s);
  c.translate(s / 2, s / 2);
  c.lineCap = 'round';
  const ring = (r, a, lw) => { c.strokeStyle = a; c.lineWidth = lw; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); };
  ring(490, accent, 5); ring(470, mix(accent, '#000', 0.5), 2); ring(260, accent, 3); ring(90, accent, 4);
  for (let k = 0; k < 16; k++) {
    c.save(); c.rotate((k * Math.PI * 2) / 16);
    c.strokeStyle = accent; c.lineWidth = 3;
    c.beginPath(); c.moveTo(0, -280); c.bezierCurveTo(60, -340, 60, -420, 0, -470); c.bezierCurveTo(-60, -420, -60, -340, 0, -280); c.stroke();
    c.strokeStyle = mix(accent, '#fff', 0.4); c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -100); c.lineTo(26, -170); c.lineTo(0, -240); c.lineTo(-26, -170); c.closePath(); c.stroke();
    c.restore();
  }
  for (let k = 0; k < 32; k++) { c.save(); c.rotate((k * Math.PI * 2) / 32); c.fillStyle = accent; c.beginPath(); c.arc(0, -490, 7, 0, 7); c.fill(); c.restore(); }
  return tex(C);
}

export function makePlaque(title, issuer, accent = '#e9bd6b', n = 1) {
  const w = 640, h = 440;
  const [C, c] = canvas(w, h);
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#2a160a'); g.addColorStop(1, '#120a05');
  rr(c, 8, 8, w - 16, h - 16, 20); c.fillStyle = g; c.fill();
  c.lineWidth = 5; c.strokeStyle = accent; c.stroke();
  rr(c, 26, 26, w - 52, h - 52, 12); c.lineWidth = 1.5; c.strokeStyle = 'rgba(233,189,107,.4)'; c.stroke();
  txt(c, `CERTIFICATE · 0${n}`, 56, 82, { size: 20, font: FONT.mono, color: accent, ls: 5 });
  // seal
  c.save(); c.translate(w - 96, 92); c.strokeStyle = accent; c.lineWidth = 3;
  for (let k = 0; k < 12; k++) { c.rotate(Math.PI / 6); c.beginPath(); c.moveTo(0, 18); c.lineTo(0, 36); c.stroke(); }
  c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke(); c.restore();
  // title (wrap; long titles drop a size so they never run into the issuer line)
  const words = title.split(' ');
  const wrap = (px) => { c.font = `500 ${px}px ${FONT.serif}`; const out = []; let cur = ''; for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (c.measureText(t).width > w - 112 && cur) { out.push(cur); cur = wd; } else cur = t; } out.push(cur); return out; };
  let px = 54, lines = wrap(px); if (lines.length > 3) { px = 44; lines = wrap(px); }
  lines.forEach((l, i) => txt(c, l, 56, 186 + i * (px + 4), { size: px, font: FONT.serif, color: '#f6ead6' }));
  c.fillStyle = accent; c.fillRect(56, h - 118, 90, 4);
  txt(c, (issuer || '').toUpperCase(), 56, h - 70, { size: 22, font: FONT.mono, color: '#cdb892', ls: 4 });
  return tex(C);
}

export function makeLabel(text, color = '#fff', size = 34, w = 512, h = 96, bg = null) {
  const [C, c] = canvas(w, h);
  if (bg) { rr(c, 2, 2, w - 4, h - 4, 14); c.fillStyle = bg; c.fill(); c.strokeStyle = color; c.lineWidth = 2; c.stroke(); }
  txt(c, text, w / 2, h / 2, { size, font: FONT.mono, color, align: 'center', base: 'middle', ls: 3, weight: 500 });
  return tex(C);
}

// ── project screens (animated canvases) ──────────────────────────────────────
const noise = (x) => Math.sin(x * 1.7) * 0.5 + Math.sin(x * 0.63 + 1.3) * 0.3 + Math.sin(x * 3.1 + 0.4) * 0.2;

function chip(c, x, y, w, h, label, color = '#8d93a1', bg = '#1a1f28') {
  rr(c, x, y, w, h, h / 2); c.fillStyle = bg; c.fill();
  txt(c, label, x + w / 2, y + h / 2 + 1, { size: 13, font: FONT.mono, color, align: 'center', base: 'middle' });
}

function line(c, pts, color, lw = 3, fill = null, y1 = 0) {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.lineWidth = lw; c.strokeStyle = color; c.lineJoin = 'round'; c.stroke();
  if (fill) { c.lineTo(pts[pts.length - 1][0], y1); c.lineTo(pts[0][0], y1); c.closePath(); c.fillStyle = fill; c.fill(); }
}

function drawAW(c, w, h, t) {
  const Y = '#f2c811';
  c.fillStyle = '#0d1015'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#151a22'; c.fillRect(0, 0, w, 82);
  c.fillStyle = Y; c.fillRect(0, 0, 8, 82);
  txt(c, 'GLOBAL SALES COMMAND CENTER', 36, 44, { size: 28, weight: 700, color: Y, ls: 3 });
  txt(c, 'Adventure Works  ·  Power BI', 36, 68, { size: 14, font: FONT.mono, color: '#8d93a1', ls: 1 });
  ['FY · All', 'Region · All', 'Category · All'].forEach((s, i) => chip(c, w - 468 + i * 152, 26, 142, 30, s));

  const kpis = [['SALES', 4.2, '$', 'M'], ['PROFIT', 1.1, '$', 'M'], ['ORDERS', 31.5, '', 'K'], ['CUSTOMERS', 18.8, '', 'K']];
  kpis.forEach(([l, b, pre, suf], i) => {
    const x = 36 + i * 208, y = 106;
    rr(c, x, y, 194, 118, 12); c.fillStyle = '#151a22'; c.fill();
    txt(c, l, x + 16, y + 28, { size: 13, font: FONT.mono, color: '#8d93a1', ls: 2 });
    const v = b * (1 + 0.012 * Math.sin(t * 0.9 + i * 1.7));
    txt(c, `${pre}${v.toFixed(1)}${suf}`, x + 16, y + 72, { size: 40, weight: 700, color: '#f4f1e8' });
    const pts = []; for (let k = 0; k < 16; k++) pts.push([x + 16 + k * 10.5, y + 104 - (noise(k * 0.55 + i * 2 + t * 0.2) * 0.5 + 0.55) * 20]);
    line(c, pts, Y, 2);
    txt(c, '▲', x + 168, y + 30, { size: 13, color: '#6cd48c', align: 'center' });
  });

  // monthly trend
  rr(c, 36, 244, 830, 250, 12); c.fillStyle = '#151a22'; c.fill();
  txt(c, 'SALES TREND', 54, 274, { size: 13, font: FONT.mono, color: '#8d93a1', ls: 2 });
  const gx = 56, gw = 792, gy = 292, gh = 176;
  c.strokeStyle = '#242b36'; c.lineWidth = 1;
  for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(gx, gy + (gh * k) / 4); c.lineTo(gx + gw, gy + (gh * k) / 4); c.stroke(); }
  const s1 = [], s2 = [];
  for (let k = 0; k < 36; k++) {
    const x = gx + (k / 35) * gw;
    s1.push([x, gy + gh - (0.35 + 0.4 * (k / 35) + 0.13 * noise(k * 0.5)) * gh]);
    s2.push([x, gy + gh - (0.22 + 0.25 * (k / 35) + 0.1 * noise(k * 0.5 + 4)) * gh]);
  }
  line(c, s1, Y, 3, 'rgba(242,200,17,.12)', gy + gh);
  line(c, s2, '#6bb5ff', 2.5);
  const cur = ((t * 0.12) % 1), cx = gx + cur * gw, ci = Math.min(35, Math.floor(cur * 35));
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.setLineDash([4, 5]); c.beginPath(); c.moveTo(cx, gy); c.lineTo(cx, gy + gh); c.stroke(); c.setLineDash([]);
  c.fillStyle = Y; c.beginPath(); c.arc(cx, s1[ci][1], 6, 0, 7); c.fill();

  // category bars
  rr(c, 36, 510, 830, 180, 12); c.fillStyle = '#151a22'; c.fill();
  txt(c, 'SALES BY CATEGORY', 54, 540, { size: 13, font: FONT.mono, color: '#8d93a1', ls: 2 });
  ['Bikes', 'Components', 'Clothing', 'Accessories'].forEach((n, i) => {
    const base = [0.92, 0.55, 0.3, 0.22][i];
    const v = base * (0.96 + 0.04 * Math.sin(t * 1.1 + i));
    txt(c, n, 54, 574 + i * 28, { size: 14, color: '#c9cdd6', base: 'middle' });
    c.fillStyle = '#242b36'; rr(c, 160, 564 + i * 28, 660, 16, 8); c.fill();
    c.fillStyle = i === 0 ? Y : mix(Y, '#6bb5ff', i / 4); rr(c, 160, 564 + i * 28, 660 * v, 16, 8); c.fill();
  });

  // territories
  rr(c, 890, 106, 354, 400, 12); c.fillStyle = '#151a22'; c.fill();
  txt(c, 'SALES BY TERRITORY', 908, 136, { size: 13, font: FONT.mono, color: '#8d93a1', ls: 2 });
  ['Northwest', 'Southwest', 'Canada', 'Northeast', 'Central', 'Southeast', 'France', 'Germany', 'Australia', 'United Kingdom'].forEach((n, i) => {
    const v = [0.95, 0.85, 0.7, 0.4, 0.38, 0.35, 0.55, 0.5, 0.62, 0.58][i] * (0.97 + 0.03 * Math.sin(t + i));
    const y = 162 + i * 33;
    txt(c, n, 908, y + 10, { size: 13, color: '#c9cdd6', base: 'middle' });
    c.fillStyle = '#242b36'; rr(c, 1030, y, 190, 14, 7); c.fill();
    c.fillStyle = Y; rr(c, 1030, y, 190 * v, 14, 7); c.fill();
  });

  // donut
  rr(c, 890, 522, 354, 168, 12); c.fillStyle = '#151a22'; c.fill();
  txt(c, 'CHANNEL MIX', 908, 552, { size: 13, font: FONT.mono, color: '#8d93a1', ls: 2 });
  const dcx = 1010, dcy = 622, a0 = -Math.PI / 2, split = 0.62 + 0.02 * Math.sin(t);
  c.lineWidth = 22;
  c.strokeStyle = Y; c.beginPath(); c.arc(dcx, dcy, 42, a0, a0 + split * Math.PI * 2); c.stroke();
  c.strokeStyle = '#6bb5ff'; c.beginPath(); c.arc(dcx, dcy, 42, a0 + split * Math.PI * 2, a0 + Math.PI * 2); c.stroke();
  txt(c, 'Internet', 1090, 606, { size: 14, color: '#c9cdd6' }); c.fillStyle = Y; c.fillRect(1074, 596, 10, 10);
  txt(c, 'Reseller', 1090, 636, { size: 14, color: '#c9cdd6' }); c.fillStyle = '#6bb5ff'; c.fillRect(1074, 626, 10, 10);
  txt(c, 'ILLUSTRATIVE PREVIEW', w - 20, h - 12, { size: 11, font: FONT.mono, color: '#4a505c', align: 'right', ls: 2 });
}

function drawTriton(c, w, h, t) {
  const O = '#ff7a45';
  c.fillStyle = '#0b0e13'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#12161d'; c.fillRect(0, 0, 84, h);
  ['▣', '◔', '≋', '⚙', '☰'].forEach((g, i) => txt(c, g, 42, 70 + i * 62, { size: 26, color: i === 1 ? O : '#4c5563', align: 'center', base: 'middle' }));
  c.fillStyle = '#12161d'; c.fillRect(84, 0, w - 84, 72);
  txt(c, 'TRITON IDSS', 112, 44, { size: 26, weight: 700, color: '#f4f1e8', ls: 4 });
  txt(c, 'Industrial Decision Support System · failure intelligence', 112, 63, { size: 13, font: FONT.mono, color: '#7b8494' });
  chip(c, w - 220, 20, 190, 32, '● LIVE · sensors', '#6cd48c', '#16251d');

  // machine table
  rr(c, 112, 96, 470, 330, 12); c.fillStyle = '#12161d'; c.fill();
  txt(c, 'EQUIPMENT RISK', 132, 126, { size: 13, font: FONT.mono, color: '#7b8494', ls: 2 });
  const rows = [['Valve line · Press 01', 0.12], ['Valve line · Press 02', 0.34], ['Machining cell · CNC 03', 0.78], ['Assembly · Station 04', 0.21], ['Valve line · Press 05', 0.55], ['Testing rig · 06', 0.09]];
  rows.forEach(([n, r], i) => {
    const y = 150 + i * 44, rv = clamp(r + 0.04 * Math.sin(t * 0.9 + i * 2));
    c.fillStyle = i % 2 ? 'transparent' : '#171c25'; c.fillRect(124, y, 446, 40);
    txt(c, n, 136, y + 25, { size: 15, color: '#c9cdd6' });
    c.fillStyle = '#242b36'; rr(c, 340, y + 14, 140, 10, 5); c.fill();
    const col = rv > 0.66 ? '#ff5a4a' : rv > 0.4 ? '#ffb347' : '#5be584';
    c.fillStyle = col; rr(c, 340, y + 14, 140 * rv, 10, 5); c.fill();
    chip(c, 490, y + 8, 70, 24, rv > 0.66 ? 'HIGH' : rv > 0.4 ? 'MED' : 'LOW', col, '#1a1f28');
  });

  // sensor chart with anomaly
  rr(c, 604, 96, 636, 330, 12); c.fillStyle = '#12161d'; c.fill();
  txt(c, 'SENSOR SIGNAL · ANOMALY WINDOW', 624, 126, { size: 13, font: FONT.mono, color: '#7b8494', ls: 2 });
  const gx = 624, gy = 150, gw = 596, gh = 250, pts = [];
  for (let k = 0; k < 120; k++) {
    const x = gx + (k / 119) * gw;
    let v = 0.5 + 0.08 * noise(k * 0.4 + t * 0.6) + 0.04 * Math.sin(k * 1.9);
    if (k > 78) v += ((k - 78) / 41) ** 2 * 0.32;
    pts.push([x, gy + gh - v * gh]);
  }
  c.fillStyle = 'rgba(255,90,74,.10)'; c.fillRect(gx + (78 / 119) * gw, gy, gw * (41 / 119), gh);
  c.strokeStyle = '#242b36'; c.lineWidth = 1;
  for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(gx, gy + (gh * k) / 4); c.lineTo(gx + gw, gy + (gh * k) / 4); c.stroke(); }
  line(c, pts, O, 3, 'rgba(255,122,69,.12)', gy + gh);
  txt(c, 'predicted failure window', gx + gw - 8, gy + 20, { size: 13, font: FONT.mono, color: '#ff5a4a', align: 'right' });

  // recommendation + gauge
  rr(c, 112, 446, 740, 230, 12); c.fillStyle = '#12161d'; c.fill();
  txt(c, 'RECOMMENDED ACTION', 132, 476, { size: 13, font: FONT.mono, color: '#7b8494', ls: 2 });
  txt(c, 'Inspect CNC 03 spindle bearing', 132, 522, { size: 30, weight: 700, color: '#f4f1e8' });
  txt(c, 'Failure risk trending up — schedule in the next maintenance window.', 132, 556, { size: 16, color: '#9aa2b1' });
  ['Schedule', 'Assign crew', 'Order spares'].forEach((s, i) => { rr(c, 132 + i * 170, 596, 156, 44, 22); c.fillStyle = i ? '#1a1f28' : O; c.fill(); txt(c, s, 210 + i * 170, 619, { size: 15, weight: 700, color: i ? '#c9cdd6' : '#190b04', align: 'center', base: 'middle' }); });
  rr(c, 876, 446, 364, 230, 12); c.fillStyle = '#12161d'; c.fill();
  txt(c, 'FAILURE RISK', 896, 476, { size: 13, font: FONT.mono, color: '#7b8494', ls: 2 });
  const rk = 0.72 + 0.04 * Math.sin(t * 1.3);
  c.lineWidth = 20; c.lineCap = 'round';
  c.strokeStyle = '#242b36'; c.beginPath(); c.arc(1058, 620, 90, Math.PI, Math.PI * 2); c.stroke();
  c.strokeStyle = O; c.beginPath(); c.arc(1058, 620, 90, Math.PI, Math.PI + Math.PI * rk); c.stroke();
  txt(c, Math.round(rk * 100) + '%', 1058, 612, { size: 44, weight: 700, color: '#f4f1e8', align: 'center' });
}

function drawDrowsy(c, w, h, t) {
  const P = '#ff5c8a';
  const T = (t % 11);
  // openness over a repeating timeline
  let o = 1;
  const blink = (t0) => { const d = T - t0; if (d > 0 && d < 0.22) o = Math.min(o, 1 - Math.sin((d / 0.22) * Math.PI) * 0.92); };
  blink(1.1); blink(3.0); blink(4.7);
  if (T > 6.4 && T < 9.0) {
    const down = clamp((T - 6.4) / 0.9), up = clamp((T - 8.6) / 0.4);
    o = Math.min(o, 1 - 0.9 * (down * (1 - up)));
  }
  const R = 190, a = 78 * o + 6, cx = 330, cy = 250;
  // points
  const p1 = [cx - R, cy], p4 = [cx + R, cy];
  const p2 = [cx - R * 0.38, cy - a], p3 = [cx + R * 0.38, cy - a];
  const p6 = [cx - R * 0.38, cy + a * 0.72], p5 = [cx + R * 0.38, cy + a * 0.72];
  const d = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
  const ear = (d(p2, p6) + d(p3, p5)) / (2 * d(p1, p4));
  const alarm = T > 7.4 && T < 8.9;

  c.fillStyle = '#0b0710'; c.fillRect(0, 0, w, h);
  const bg = c.createRadialGradient(cx, cy, 20, cx, cy, 420);
  bg.addColorStop(0, alarm ? 'rgba(255,60,90,.22)' : 'rgba(255,92,138,.10)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(255,92,138,.08)'; c.lineWidth = 1;
  for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y < h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }

  txt(c, 'DROWSINESS MONITOR', 28, 40, { size: 22, weight: 700, color: '#f4e8ee', ls: 4 });
  txt(c, 'OpenCV · Eye Aspect Ratio', 28, 62, { size: 13, font: FONT.mono, color: '#8a7a86' });
  chip(c, w - 190, 22, 160, 30, '● TRACKING', '#6cd48c', '#16251d');

  // eye
  c.save();
  c.beginPath();
  c.moveTo(p1[0], p1[1]);
  c.bezierCurveTo(p1[0] + 70, cy - a * 1.9, p4[0] - 70, cy - a * 1.9, p4[0], p4[1]);
  c.bezierCurveTo(p4[0] - 70, cy + a * 1.45, p1[0] + 70, cy + a * 1.45, p1[0], p1[1]);
  c.closePath();
  c.fillStyle = '#f1e9ee'; c.fill();
  c.clip();
  const ig = c.createRadialGradient(cx + 6, cy, 6, cx + 6, cy, 78);
  ig.addColorStop(0, '#120a10'); ig.addColorStop(0.35, '#3b1d2a'); ig.addColorStop(0.7, '#8b3a55'); ig.addColorStop(1, '#2a1018');
  c.fillStyle = ig; c.beginPath(); c.arc(cx + 6, cy, 78, 0, 7); c.fill();
  c.fillStyle = '#05030a'; c.beginPath(); c.arc(cx + 6, cy, 30, 0, 7); c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.arc(cx + 30, cy - 26, 9, 0, 7); c.fill();
  c.restore();
  c.lineWidth = 6; c.strokeStyle = '#1b0f18';
  c.beginPath(); c.moveTo(p1[0], p1[1]); c.bezierCurveTo(p1[0] + 70, cy - a * 1.9, p4[0] - 70, cy - a * 1.9, p4[0], p4[1]); c.stroke();

  // EAR landmarks & measuring lines
  c.strokeStyle = P; c.lineWidth = 2; c.setLineDash([5, 5]);
  [[p2, p6], [p3, p5], [p1, p4]].forEach(([u, v]) => { c.beginPath(); c.moveTo(u[0], u[1]); c.lineTo(v[0], v[1]); c.stroke(); });
  c.setLineDash([]);
  [p1, p2, p3, p4, p5, p6].forEach((p, i) => {
    c.fillStyle = '#0b0710'; c.beginPath(); c.arc(p[0], p[1], 8, 0, 7); c.fill();
    c.fillStyle = P; c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill();
    txt(c, 'p' + (i + 1), p[0] + (i === 3 ? 14 : i === 0 ? -34 : -6), p[1] + (i === 1 || i === 2 ? -16 : i === 4 || i === 5 ? 28 : 5), { size: 13, font: FONT.mono, color: '#ffc2d3' });
  });

  // EAR formula + value
  txt(c, 'EAR = ( ‖p2−p6‖ + ‖p3−p5‖ ) / ( 2·‖p1−p4‖ )', 28, 440, { size: 15, font: FONT.mono, color: '#a8949f' });
  txt(c, ear.toFixed(2), 28, 505, { size: 64, weight: 700, color: alarm ? '#ff4d6d' : '#f4e8ee' });
  txt(c, 'EYE ASPECT RATIO', 150, 505, { size: 13, font: FONT.mono, color: '#8a7a86', ls: 2 });

  // history graph
  const gx = 28, gy = 540, gw = w - 56, gh = 96;
  rr(c, gx, gy, gw, gh, 10); c.fillStyle = '#120b16'; c.fill();
  const thr = 0.215, toY = (v) => gy + gh - 8 - clamp(v / 0.4) * (gh - 16);
  c.strokeStyle = '#ffb347'; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(gx, toY(thr)); c.lineTo(gx + gw, toY(thr)); c.stroke(); c.setLineDash([]);
  txt(c, 'threshold', gx + gw - 8, toY(thr) - 6, { size: 11, font: FONT.mono, color: '#ffb347', align: 'right' });
  const pts = [];
  for (let k = 0; k <= 160; k++) {
    const tt = t - (160 - k) * 0.04, Tt = ((tt % 11) + 11) % 11;
    let oo = 1;
    const bl = (t0) => { const dd = Tt - t0; if (dd > 0 && dd < 0.22) oo = Math.min(oo, 1 - Math.sin((dd / 0.22) * Math.PI) * 0.92); };
    bl(1.1); bl(3.0); bl(4.7);
    if (Tt > 6.4 && Tt < 9.0) { const dn = clamp((Tt - 6.4) / 0.9), up = clamp((Tt - 8.6) / 0.4); oo = Math.min(oo, 1 - 0.9 * (dn * (1 - up))); }
    pts.push([gx + 10 + (k / 160) * (gw - 20), toY(0.012 + 0.33 * oo * 0.98)]);
  }
  line(c, pts, alarm ? '#ff4d6d' : P, 2.5);

  if (alarm) {
    rr(c, 610, 110, 330, 84, 14); c.fillStyle = 'rgba(255,60,90,.16)'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#ff4d6d'; c.stroke();
    txt(c, 'DROWSINESS ALERT', 775, 146, { size: 24, weight: 700, color: '#ff8aa3', align: 'center', ls: 3 });
    txt(c, 'event logged · clip saved', 775, 174, { size: 14, font: FONT.mono, color: '#ffc2d3', align: 'center' });
    c.strokeStyle = '#ff4d6d'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  }
  // log panel
  rr(c, 610, 230, 330, 270, 12); c.fillStyle = '#120b16'; c.fill();
  txt(c, 'EVENT LOG', 630, 260, { size: 13, font: FONT.mono, color: '#8a7a86', ls: 2 });
  const log = [['10:42:07', 'blink', '#8a7a86'], ['10:42:09', 'blink', '#8a7a86'], ['10:42:14', 'drowsy · 1.4 s', '#ff4d6d'], ['10:43:31', 'blink', '#8a7a86'], ['10:44:02', 'drowsy · 1.8 s', '#ff4d6d']];
  log.forEach(([ts, ev, col], i) => { txt(c, ts, 630, 296 + i * 40, { size: 15, font: FONT.mono, color: '#a8949f' }); txt(c, ev, 740, 296 + i * 40, { size: 15, font: FONT.mono, color: col }); });
  txt(c, '→ summary.xlsx · footage/clip_02.mp4', 630, 484, { size: 12, font: FONT.mono, color: '#6a5b66' });
}

function drawChat(c, w, h) {
  c.fillStyle = '#0e1621'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#17212b'; c.fillRect(0, 0, w, 84);
  c.fillStyle = '#3ee0ff'; c.beginPath(); c.arc(52, 42, 22, 0, 7); c.fill();
  txt(c, 'R', 52, 43, { size: 24, weight: 700, color: '#06222a', align: 'center', base: 'middle' });
  txt(c, 'RailSentinel Bot', 90, 40, { size: 24, weight: 700, color: '#f4f8fb' });
  txt(c, 'online', 90, 66, { size: 15, color: '#6c8aa0' });
  const bubble = (txt1, y, hh, hl) => {
    rr(c, 28, y, w - 90, hh, 18); c.fillStyle = hl ? '#3a1a1c' : '#182533'; c.fill();
    if (hl) { c.lineWidth = 2; c.strokeStyle = '#ff5a4a'; c.stroke(); }
    txt1.forEach((l, i) => txt(c, l, 48, y + 38 + i * 30, { size: 21, color: hl ? '#ffb3aa' : '#dbe7f0', weight: hl && i === 0 ? 700 : 400 }));
  };
  bubble(['⚠ Crack detected', 'IR sensor flagged the left rail'], 120, 100, true);
  bubble(['Obstacle ahead', 'Ultrasonic: vehicle stopped'], 240, 100, false);
  bubble(['Live camera stream', 'http://192.168.x.x/video'], 360, 100, false);
  txt(c, 'Telegram alert', w / 2, h - 28, { size: 14, font: FONT.mono, color: '#4f6a80', align: 'center', ls: 3 });
}

// ── extra project screens ────────────────────────────────────────────────────
const PHISH_URLS = [
  ['http://secure-acc0unt-verify.example/login', true],
  ['https://www.python.org/downloads', false],
  ['http://free-gift-claim.example/win?id=88', true],
  ['https://www.wikipedia.org', false],
];
const h01 = (s, i) => { let h = 2166136261 ^ i; for (let k = 0; k < s.length; k++) { h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return ((h >>> 0) % 1000) / 1000; };
const tick = (c, x, y, s, col, lw = 8) => { c.beginPath(); c.moveTo(x - s * 0.5, y); c.lineTo(x - s * 0.12, y + s * 0.38); c.lineTo(x + s * 0.55, y - s * 0.4); c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); };
const cross = (c, x, y, s, col, lw = 8) => { c.beginPath(); c.moveTo(x - s * 0.4, y - s * 0.4); c.lineTo(x + s * 0.4, y + s * 0.4); c.moveTo(x + s * 0.4, y - s * 0.4); c.lineTo(x - s * 0.4, y + s * 0.4); c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.stroke(); };

/** Which verdict the phishing screen is showing at time t (shared with the 3D shield). */
export function phishState(t) {
  const CYC = 8, i = Math.floor(t / CYC) % PHISH_URLS.length, T = t % CYC;
  return { bad: PHISH_URLS[i][1], verdict: T > 4.4, T, i };
}

function drawPhish(c, w, h, t) {
  const VI = '#a78bfa';
  const { i, T, bad, verdict } = phishState(t);
  const url = PHISH_URLS[i][0];
  const s1 = clamp((T - 0.5) / 1.7), s2 = clamp((T - 2.3) / 1.9);
  c.fillStyle = '#0b0d17'; c.fillRect(0, 0, w, h);
  // browser chrome
  c.fillStyle = '#151827'; c.fillRect(0, 0, w, 78);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(36 + k * 28, 39, 8, 0, 7); c.fill(); });
  rr(c, 150, 17, w - 190, 44, 22); c.fillStyle = '#0a0c15'; c.fill();
  const shown = url.slice(0, Math.max(6, Math.floor(url.length * clamp(T / 0.9))));
  txt(c, shown, 180, 46, { size: 21, font: FONT.mono, color: verdict ? (bad ? '#ff9a9a' : '#8ff0c0') : '#cfc9f2' });
  // stage 1
  const card = (x, title, sub) => {
    rr(c, x, 112, 500, 330, 16); c.fillStyle = '#111426'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(167,139,250,.35)'; c.stroke();
    txt(c, title, x + 26, 156, { size: 20, weight: 700, font: FONT.mono, color: VI, ls: 2 });
    txt(c, sub, x + 26, 184, { size: 15, font: FONT.mono, color: '#7f7aa6' });
  };
  card(40, 'STAGE 1 · LINEAR SVM', 'TF-IDF on character n-grams');
  const host = url.replace(/^https?:\/\//, '');
  const nShow = Math.floor(s1 * 12);
  for (let k = 0; k < 12; k++) {
    const gram = host.substr(k * 2, 3).padEnd(3, '·'), wgt = h01(host, k);
    const x = 66 + (k % 4) * 114, y = 212 + Math.floor(k / 4) * 46, on = k < nShow;
    rr(c, x, y, 104, 34, 17);
    c.fillStyle = on ? `rgba(167,139,250,${0.12 + wgt * 0.5})` : 'rgba(255,255,255,.03)'; c.fill();
    txt(c, gram, x + 52, y + 18, { size: 17, font: FONT.mono, color: on ? '#efeaff' : '#4a4766', align: 'center', base: 'middle' });
  }
  txt(c, 'SVM score', 66, 388, { size: 15, font: FONT.mono, color: '#8a85b3' });
  rr(c, 66, 400, 440, 16, 8); c.fillStyle = '#1b1e35'; c.fill();
  const sc = s1 * (bad ? 0.86 : 0.14);
  rr(c, 66, 400, Math.max(16, 440 * sc), 16, 8); c.fillStyle = bad ? '#ff6b7a' : '#5ff0b0'; c.fill();
  // arrow
  c.fillStyle = VI; [0, 14].forEach((d) => { c.beginPath(); c.moveTo(548 + d, 262); c.lineTo(562 + d, 277); c.lineTo(548 + d, 292); c.lineTo(552 + d, 277); c.closePath(); c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 - d * 0.2); c.fill(); c.globalAlpha = 1; });
  // stage 2
  card(580, 'STAGE 2 · GRADIENT BOOSTING', 'classification of the SVM output');
  for (let k = 0; k < 9; k++) {
    const target = (bad ? 0.35 + 0.6 * h01('b', k) : 0.2 + 0.4 * h01('g', k)) * clamp(s2 * 9 - k + 1);
    const x = 612 + k * 50, hh = 150 * target;
    rr(c, x, 392 - hh - 70, 34, Math.max(4, hh), 6); c.fillStyle = `rgba(167,139,250,${0.35 + 0.6 * target})`; c.fill();
  }
  txt(c, 'P(phishing)', 606, 388, { size: 15, font: FONT.mono, color: '#8a85b3' });
  rr(c, 606, 400, 440, 16, 8); c.fillStyle = '#1b1e35'; c.fill();
  const pp = lerp(0.5, bad ? 0.95 : 0.04, s2);
  rr(c, 606, 400, Math.max(16, 440 * pp), 16, 8); c.fillStyle = bad ? '#ff6b7a' : '#5ff0b0'; c.fill();
  txt(c, Math.round(pp * 100) + '%', 1046, 386, { size: 22, weight: 700, font: FONT.mono, color: '#efeaff', align: 'right' });
  // verdict
  rr(c, 40, 470, 1040, 150, 18);
  c.fillStyle = !verdict ? '#111426' : bad ? 'rgba(255,60,80,.16)' : 'rgba(40,220,150,.14)'; c.fill();
  c.lineWidth = 3; c.strokeStyle = !verdict ? 'rgba(167,139,250,.3)' : bad ? '#ff4d63' : '#35e0a0'; c.stroke();
  if (!verdict) {
    txt(c, 'ANALYSING' + '.'.repeat(1 + Math.floor(t * 3) % 3), w / 2, 556, { size: 40, weight: 700, font: FONT.mono, color: '#bcb2ff', align: 'center', ls: 6 });
    c.fillStyle = '#1b1e35'; c.fillRect(120, 590, 880, 6); c.fillStyle = VI; c.fillRect(120, 590, 880 * clamp(T / 4.4), 6);
  } else if (bad) {
    c.beginPath(); c.moveTo(150, 508); c.lineTo(205, 590); c.lineTo(95, 590); c.closePath(); c.fillStyle = '#ff4d63'; c.fill();
    txt(c, '!', 150, 572, { size: 52, weight: 700, color: '#2a0910', align: 'center' });
    txt(c, 'PHISHING SITE · BLOCKED', 250, 560, { size: 50, weight: 700, color: '#ff8a98', ls: 3 });
    txt(c, 'Flagged by the two-stage model', 252, 596, { size: 20, font: FONT.mono, color: '#c78892' });
  } else {
    c.beginPath(); c.arc(150, 548, 44, 0, 7); c.fillStyle = '#35e0a0'; c.fill(); tick(c, 150, 548, 52, '#04241a', 9);
    txt(c, 'LEGITIMATE WEBSITE', 250, 560, { size: 50, weight: 700, color: '#8ff5c8', ls: 3 });
    txt(c, 'Safe to open', 252, 596, { size: 20, font: FONT.mono, color: '#74c4a4' });
  }
  txt(c, 'ILLUSTRATIVE PREVIEW', w - 24, h - 16, { size: 12, font: FONT.mono, color: '#4a4766', align: 'right', ls: 2 });
}

const CERT_HEX = (() => { const r = rng(2024); return Array.from({ length: 64 }, () => '0123456789abcdef'[Math.floor(r() * 16)]).join(''); })();

/** true while the certificate screen is showing its 'tampered copy' cycle (shared with the 3D scene). */
export function certState(t) {
  const CYC = 9, T = t % CYC, tamper = Math.floor(t / CYC) % 3 === 2;
  return { T, tamper, verdict: T > 3.6 };
}

function drawCert(c, w, h, t) {
  const G = '#2de2b0';
  const { T, tamper, verdict } = certState(t);
  const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#06161b'); g.addColorStop(1, '#0c2a30');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  rr(c, 22, 22, w - 44, h - 44, 18); c.lineWidth = 5; c.strokeStyle = G; c.globalAlpha = 0.8; c.stroke(); c.globalAlpha = 1;
  rr(c, 38, 38, w - 76, h - 76, 12); c.lineWidth = 1.5; c.strokeStyle = 'rgba(45,226,176,.35)'; c.stroke();
  txt(c, 'CERTIFICATE OF COMPLETION', w / 2, 128, { size: 44, font: FONT.serif, color: '#e9fff8', align: 'center', ls: 6 });
  txt(c, 'THIS CERTIFIES THAT', w / 2, 184, { size: 16, font: FONT.mono, color: '#7fb9ab', align: 'center', ls: 5 });
  txt(c, 'Recipient Name', w / 2, 262, { size: 70, font: FONT.serif, color: '#ffffff', align: 'center' });
  c.fillStyle = 'rgba(45,226,176,.5)'; c.fillRect(w / 2 - 250, 282, 500, 2);
  txt(c, 'has successfully completed', w / 2, 326, { size: 20, color: '#8fc3b6', align: 'center' });
  txt(c, 'Course / Programme Title', w / 2, 384, { size: 36, weight: 700, color: G, align: 'center' });
  // hash
  txt(c, 'SHA-256', 70, 462, { size: 15, font: FONT.mono, color: '#6fb3a3', ls: 3 });
  const bad = tamper && verdict ? 37 : -1;
  for (let row = 0; row < 2; row++) for (let k = 0; k < 32; k++) {
    const idx = row * 32 + k, ch = idx === bad ? (CERT_HEX[idx] === 'a' ? 'b' : 'a') : CERT_HEX[idx];
    const x = 70 + k * 23.2, y = 492 + row * 28;
    if (idx === bad) { c.fillStyle = 'rgba(255,70,90,.35)'; c.fillRect(x - 3, y - 18, 21, 24); }
    txt(c, ch, x, y, { size: 19, font: FONT.mono, color: idx === bad ? '#ff8896' : '#8ff0d2' });
  }
  // signature squiggle
  c.beginPath(); for (let x = 0; x < 150; x += 3) { const y = 590 + Math.sin(x * 0.17) * 9 * Math.sin(x * 0.03 + 0.5); x ? c.lineTo(70 + x, y) : c.moveTo(70, y); }
  c.lineWidth = 2.5; c.strokeStyle = '#5fe0c0'; c.stroke();
  txt(c, 'RSA-PSS signature', 232, 596, { size: 14, font: FONT.mono, color: '#6fb3a3', ls: 2 });
  // seal
  const sx = w - 150, sy = h - 175;
  const rg = c.createRadialGradient(sx, sy, 6, sx, sy, 64);
  rg.addColorStop(0, verdict ? (tamper ? '#ff8896' : '#7ff5d0') : '#356a62'); rg.addColorStop(1, verdict ? (tamper ? '#b82a40' : '#12987a') : '#143c38');
  c.beginPath(); c.arc(sx, sy, 62, 0, 7); c.fillStyle = rg; c.fill(); c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
  if (verdict) (tamper ? cross : tick)(c, sx, sy + (tamper ? 0 : 4), 56, '#031a15', 9);
  // scanning beam
  if (T < 3.4) {
    const bx = lerp(40, w - 40, clamp((T - 0.5) / 2.7));
    const sg = c.createLinearGradient(bx - 70, 0, bx + 4, 0); sg.addColorStop(0, 'rgba(45,226,176,0)'); sg.addColorStop(1, 'rgba(120,255,220,.45)');
    c.fillStyle = sg; c.fillRect(bx - 70, 40, 74, h - 80);
  }
  // status
  const col = !verdict ? '#ffd166' : tamper ? '#ff6b7e' : '#5ff0c0';
  rr(c, w / 2 - 230, h - 84, 460, 44, 22); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill(); c.lineWidth = 2; c.strokeStyle = col; c.stroke();
  txt(c, !verdict ? 'VERIFYING SIGNATURE…' : tamper ? 'TAMPERED · HASH MISMATCH' : 'VERIFIED · SIGNATURE VALID', w / 2, h - 61, { size: 20, weight: 700, font: FONT.mono, color: col, align: 'center', base: 'middle', ls: 2 });
  txt(c, 'ILLUSTRATIVE PREVIEW', w - 56, 64, { size: 11, font: FONT.mono, color: '#3f7a6e', align: 'right', ls: 2 });
}

function drawRag(c, w, h, t) {
  const B = '#6c8cff';
  const CYC = 11, T = t % CYC;
  c.fillStyle = '#0a0e1c'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#121833'; c.fillRect(0, 0, w, 78);
  c.fillStyle = B; c.beginPath(); c.arc(44, 39, 18, 0, 7); c.fill();
  txt(c, 'K', 44, 40, { size: 22, weight: 700, color: '#0a1030', align: 'center', base: 'middle' });
  txt(c, 'Knowledge Intelligence', 78, 38, { size: 24, weight: 700, color: '#eef1ff' });
  txt(c, 'citation-backed answers', 78, 62, { size: 14, font: FONT.mono, color: '#7c88c4' });
  c.fillStyle = '#4ade80'; c.beginPath(); c.arc(w - 40, 39, 6, 0, 7); c.fill();
  // question
  const q = 'Summarise the methodology of the uploaded paper.';
  rr(c, 96, 104, w - 124, 62, 20); c.fillStyle = '#1d2a5c'; c.fill();
  txt(c, q, 120, 142, { size: 20, color: '#dfe6ff' });
  // retrieval chips
  const steps = ['retrieve top-K', 'rerank', 'build context', 'generate'];
  steps.forEach((s, k) => {
    const on = T > 0.6 + k * 0.9, x = 28 + k * 178;
    rr(c, x, 190, 166, 32, 16); c.fillStyle = on ? 'rgba(108,140,255,.28)' : 'rgba(255,255,255,.04)'; c.fill();
    txt(c, s, x + 83, 206, { size: 14, font: FONT.mono, color: on ? '#cfd8ff' : '#4b5486', align: 'center', base: 'middle' });
  });
  // answer (typed)
  const A = ['The study follows a two-phase approach: data collection,', 'then model evaluation on a held-out split [1].', 'Limitations are discussed in the closing section [2].'];
  rr(c, 28, 244, w - 56, 214, 20); c.fillStyle = '#111733'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(108,140,255,.35)'; c.stroke();
  let left = Math.max(0, Math.floor((T - 3.6) * 34));
  A.forEach((l, k) => { const n = Math.min(l.length, left); left -= n; if (n > 0) txt(c, l.slice(0, n), 52, 288 + k * 36, { size: 20, color: '#e6eaff' }); });
  if (T > 3.6 && T < 7.2) { c.fillStyle = B; c.fillRect(52 + 8, 420, 10, 3); }
  [['[1]', 52], ['[2]', 112]].forEach(([s, x], k) => { if (T > 7.0 + k * 0.4) { rr(c, x, 400, 50, 30, 15); c.fillStyle = B; c.fill(); txt(c, s, x + 25, 416, { size: 15, weight: 700, font: FONT.mono, color: '#0a1030', align: 'center', base: 'middle' }); } });
  // sources
  txt(c, 'SOURCES', 32, 496, { size: 13, font: FONT.mono, color: '#7c88c4', ls: 4 });
  [['[1]  research_paper.pdf · p.4', 0.91], ['[2]  thesis_notes.docx · p.12', 0.87], ['[3]  lecture.txt', 0.82]].forEach(([s, sc], k) => {
    const y = 524 + k * 34, on = T > 6.2 + k * 0.35;
    txt(c, s, 32, y, { size: 16, font: FONT.mono, color: on ? '#c5cffc' : '#3d4673' });
    rr(c, w - 200, y - 12, 150, 8, 4); c.fillStyle = '#1b2349'; c.fill();
    if (on) { rr(c, w - 200, y - 12, 150 * sc, 8, 4); c.fillStyle = B; c.fill(); txt(c, sc.toFixed(2), w - 34, y, { size: 14, font: FONT.mono, color: '#9fb0ff', align: 'right' }); }
  });
  txt(c, 'ILLUSTRATIVE PREVIEW', w / 2, h - 12, { size: 11, font: FONT.mono, color: '#3a4272', align: 'center', ls: 2 });
}

const MART = [
  ['Tomatoes', 'Rs 40 / kg', '#ff5a4a', '#c93a2c'], ['Onions', 'Rs 30 / kg', '#d9a0e0', '#a56bb0'], ['Carrots', 'Rs 55 / kg', '#ff9a3c', '#d1761c'],
  ['Mangoes', 'Rs 120 / kg', '#ffd23f', '#e0a800'], ['Maize', 'Rs 25 / kg', '#f4e27a', '#c9b449'], ['Spinach', 'Rs 20 / bunch', '#5fd36a', '#2f9a3d'],
];

function drawMart(c, w, h, t) {
  const L = '#a6e22e';
  c.fillStyle = '#0d1308'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#141d0c'; c.fillRect(0, 0, w, 84);
  c.fillStyle = L; c.beginPath(); c.arc(50, 42, 20, 0, 7); c.fill();
  txt(c, 'A', 50, 43, { size: 24, weight: 700, color: '#142004', align: 'center', base: 'middle' });
  txt(c, 'AgriMart', 84, 51, { size: 32, weight: 700, color: '#f1f9e2' });
  rr(c, 300, 22, 380, 40, 20); c.fillStyle = '#0d1308'; c.fill(); txt(c, 'Search fresh produce…', 326, 48, { size: 16, color: '#6f8352' });
  const n = 1 + Math.floor((t % 12) / 2);
  rr(c, w - 270, 22, 120, 40, 20); c.fillStyle = 'rgba(166,226,46,.18)'; c.fill();
  txt(c, 'Cart · ' + n, w - 210, 48, { size: 16, weight: 700, font: FONT.mono, color: L, align: 'center' });
  txt(c, 'Login', w - 90, 48, { size: 16, color: '#b9d08e', align: 'center' });
  ['Vegetables', 'Fruits', 'Grains', 'Leafy greens'].forEach((s, k) => { rr(c, 36 + k * 160, 104, 148, 34, 17); c.fillStyle = k === 0 ? L : 'rgba(255,255,255,.06)'; c.fill(); txt(c, s, 110 + k * 160, 122, { size: 15, weight: 600, color: k === 0 ? '#142004' : '#b9c9a0', align: 'center', base: 'middle' }); });
  const hl = Math.floor(t / 1.6) % 6, press = (t % 1.6) > 1.2;
  MART.forEach(([name, price, c1, c2], k) => {
    const x = 36 + (k % 3) * 304, y = 162 + Math.floor(k / 3) * 214, on = k === hl;
    rr(c, x, y, 288, 200, 18); c.fillStyle = '#131c0b'; c.fill(); c.lineWidth = on ? 3 : 1.5; c.strokeStyle = on ? L : 'rgba(166,226,46,.2)'; c.stroke();
    const gg = c.createRadialGradient(x + 76, y + 70, 4, x + 76, y + 70, 56); gg.addColorStop(0, c1); gg.addColorStop(1, c2);
    c.beginPath(); c.arc(x + 76, y + 70, 48, 0, 7); c.fillStyle = gg; c.fill();
    c.beginPath(); c.arc(x + 132, y + 92, 32, 0, 7); c.fillStyle = c2; c.fill();
    txt(c, name, x + 22, y + 150, { size: 22, weight: 700, color: '#f1f9e2' });
    txt(c, price, x + 22, y + 178, { size: 15, font: FONT.mono, color: '#9fb57a' });
    rr(c, x + 182, y + 144, 86, 36, 18); c.fillStyle = on && press ? '#e6ff9a' : on ? L : 'rgba(166,226,46,.25)'; c.fill();
    txt(c, 'Add', x + 225, y + 162, { size: 16, weight: 700, color: on ? '#142004' : '#b9d08e', align: 'center', base: 'middle' });
  });
  rr(c, 36, h - 70, w - 72, 44, 14); c.fillStyle = 'rgba(166,226,46,.09)'; c.fill();
  ['Admin panel', 'Sellers', 'Orders', 'Products'].forEach((s, k) => txt(c, s, 150 + k * 220, h - 42, { size: 15, font: FONT.mono, color: '#9fb57a', align: 'center', ls: 1 }));
  txt(c, 'ILLUSTRATIVE PREVIEW', w - 20, 100, { size: 11, font: FONT.mono, color: '#44562c', align: 'right', ls: 2 });
}

/** Creates an animated screen: { texture, update(t) }.  If `image` loads, it replaces the generated art. */
export function makeScreen(kind, { image = null } = {}) {
  const sizes = { aw: [1280, 720], triton: [1280, 720], drowsy: [960, 660], chat: [512, 560], phish: [1120, 680], cert: [900, 640], rag: [760, 640], mart: [960, 640] };
  const [w, h] = sizes[kind];
  const [C, c] = canvas(w, h);
  const draw = { aw: drawAW, triton: drawTriton, drowsy: drawDrowsy, chat: drawChat, phish: drawPhish, cert: drawCert, rag: drawRag, mart: drawMart }[kind];
  const texture = tex(C);
  const api = { texture, w, h, aspect: w / h, live: true, last: -1, update(t) {
    if (!api.live) return;
    if (t - api.last < (kind === 'drowsy' ? 1 / 30 : 1 / 10)) return;
    api.last = t;
    draw(c, w, h, t);
    texture.needsUpdate = true;
  } };
  draw(c, w, h, 0); texture.needsUpdate = true;
  if (image) {
    const img = new Image();
    img.onload = () => {
      const r = img.width / img.height;
      api.live = false; api.aspect = r;
      const [C2, c2] = canvas(Math.min(img.width, 1920), Math.round(Math.min(img.width, 1920) / r));
      c2.drawImage(img, 0, 0, C2.width, C2.height);
      const t2 = new THREE.CanvasTexture(C2); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = ART.aniso;
      api.texture = t2; api.onSwap && api.onSwap(t2, r);
    };
    img.onerror = () => {}; // no screenshot supplied → keep the generated art
    img.src = image;
  }
  return api;
}
