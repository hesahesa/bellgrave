// The skill web screen: a rose window on a canvas you can drag, pinch and tap. Draws only when something changes.
import { NODES, EDGES, PETALS, PET, WINGS, START, reach, pathTo } from './tree.js';
import { I } from './icons.js';
import { CLASSES, CLASS_ICON } from './data.js';
import { clamp, TAU } from './util.js';
const R0 = [14, 23, 31, 27], paths = {}, glyph = k => paths[k] || (paths[k] = { f: I[k] && I[k].f ? new Path2D(I[k].f) : null, s: I[k] && I[k].s ? new Path2D(I[k].s) : null });
const DOOR = {}; for (const c in START) DOOR[START[c]] = c;
// Colours are drawn a third of the way to grey, so the glass looks old.
const RIM = 690, mix = (h, k, a = 1) => { const n = parseInt(h.slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255, l = R * .3 + G * .59 + B * .11, f = v => Math.min(255, Math.round((v * .68 + l * .32) * k)); return `rgba(${f(R)},${f(G)},${f(B)},${a})`; };

// Where a petal's name fits best: the clearest spot inside its wedge, found once.
const SPOT = PETALS.map((p, i) => { let b = null, bd = -1; const hw = p.name.length * 6.2 + 8, hh = 15; for (let r = 230; r < 600; r += 6) for (let o = -12; o <= 12; o += 2) { const a = (i * 30 + o - 90) / 360 * TAU, x = Math.cos(a) * r, y = Math.sin(a) * r; let d = 1e9; for (const id in NODES) { const n = NODES[id]; d = Math.min(d, Math.hypot(Math.max(0, Math.abs(n.x - x) - hw), Math.max(0, Math.abs(n.y - y) - hh)) - R0[n.kind]); } for (const e of EDGES) { if (e[2]) continue; const A = NODES[e[0]], B = NODES[e[1]]; for (let t = .1; t < 1; t += .1) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(A.x + (B.x - A.x) * t - x) - hw), Math.max(0, Math.abs(A.y + (B.y - A.y) * t - y) - hh)) + 1); } d = Math.min(d, 14) - Math.abs(o) * .15 - Math.abs(r - 400) * .004; if (d > bd) { bd = d; b = [x, y]; } } return b || [Math.cos((i * 30 - 90) / 360 * TAU) * 330, Math.sin((i * 30 - 90) / 360 * TAU) * 330]; });

export class Web {
  constructor(canvas, onTap) {
    this.c = canvas; this.v = canvas.getContext('2d', { alpha: false }); this.b = document.createElement('canvas'); this.g = this.b.getContext('2d', { alpha: false }); this.onTap = onTap; this.z = .7; this.x = this.y = 0; this.vx = this.vy = 0; this.sel = null; this.path = []; this.taken = []; this.cls = 'warrior'; this.pts = new Map(); this.dirty = true; this.pad = [120, 0]; this.size();
    const L = canvas; L.addEventListener('pointerdown', e => { try { L.setPointerCapture(e.pointerId); } catch { /* fine */ } this.pts.set(e.pointerId, [e.offsetX, e.offsetY]); this.vx = this.vy = 0; this.goal = null; if (this.pts.size === 1) this.tap = { x: e.offsetX, y: e.offsetY, t: performance.now() }; else this.tap = null; });
    L.addEventListener('pointermove', e => { const p = this.pts.get(e.pointerId); if (!p) return; const n = [e.offsetX, e.offsetY];
      if (this.pts.size === 1) { const dx = n[0] - p[0], dy = n[1] - p[1]; if (this.tap && Math.hypot(n[0] - this.tap.x, n[1] - this.tap.y) > 9) this.tap = null; if (!this.tap) { this.x -= dx / this.z; this.y -= dy / this.z; this.vx = -dx / this.z; this.vy = -dy / this.z; this.moved = performance.now(); } }
      else if (this.pts.size === 2) { const o = [...this.pts.entries()].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(n[0] - o[0], n[1] - o[1]); this.x -= (n[0] - p[0]) / 2 / this.z; this.y -= (n[1] - p[1]) / 2 / this.z; if (d0 > 5) this.zoom(d1 / d0, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2); }
      this.pts.set(e.pointerId, n); this.clampView(); this.dirty = true; });
    const up = e => { if (!this.pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && this.tap && performance.now() - this.tap.t < 600) this.hit(e.offsetX, e.offsetY); this.tap = null; if (performance.now() - (this.moved || 0) > 60 || this.pts.size) this.vx = this.vy = 0; }; L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up);
    L.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); this.clampView(); }, { passive: false });
  }
  size() { const r = this.c.getBoundingClientRect(); this.w = r.width || innerWidth; this.h = r.height || innerHeight; this.dpr = Math.min(devicePixelRatio || 1, 2); this.c.width = Math.round(this.w * this.dpr); this.c.height = Math.round(this.h * this.dpr); this.min = Math.max(Math.min(this.w / 1480, this.h / 2700), Math.min(this.w, this.h) / 1900); this.b.width = Math.round(this.c.width * 1.5); this.b.height = Math.round(this.c.height * 1.5); this.at = null; this.dirty = true; }
  zoom(k, sx, sy) { const z = clamp(this.z * k, this.min, 2), wx = this.x + (sx - this.w / 2) / this.z, wy = this.y + (sy - this.h / 2) / this.z; this.x = wx - (sx - this.w / 2) / z; this.y = wy - (sy - this.h / 2) / z; this.z = z; this.dirty = true; }
  clampView() { this.y = clamp(this.y, -1130, 1130); const l = Math.abs(this.y) > 700 ? 230 : 660; this.x = clamp(this.x, -l, l); }
  screen(n) { return [(n.x - this.x) * this.z + this.w / 2, (n.y - this.y) * this.z + this.h / 2]; }
  home(cls, whole) { if (whole) { this.goal = { x: 0, y: 0, z: this.min }; return; } const n = NODES[START[cls]], z = clamp(Math.min(this.w, this.h) / 560, .55, 1.1), k = n.only ? .97 : 1.9; this.goal = { x: n.x * k, y: n.y * k - 10 / z, z }; }
  set(cls, taken) { this.cls = cls; this.taken = taken; this.own = reach(cls, new Set(taken)); this.path = this.sel ? pathTo(cls, taken, this.sel) : []; this.at = null; this.dirty = true; }
  pick(id, cardH) { this.sel = id; this.path = id ? pathTo(this.cls, this.taken, id) : []; if (id) { const [sx, sy] = this.screen(NODES[id]), top = this.pad[0] + 40, bot = this.h - cardH - 46; let dy = sy > bot ? sy - bot : sy < top ? sy - top : 0, dx = sx < 44 ? sx - 44 : sx > this.w - 44 ? sx - this.w + 44 : 0; if (dx || dy) this.goal = { x: this.x + dx / this.z, y: this.y + dy / this.z, z: this.z }; } this.at = null; this.dirty = true; }
  hit(sx, sy) { let b = null, bd = 1e9; for (const id in NODES) { const n = NODES[id], [x, y] = this.screen(n), d = Math.hypot(x - sx, y - sy) - R0[n.kind] * this.z * .5; if (d < bd) { bd = d; b = id; } } this.onTap(bd < Math.max(24, 20 * this.z) ? b : null); }
  frame(dt) {
    if (this.goal) { const k = 1 - Math.exp(-dt * 9), q = this.goal; this.x += (q.x - this.x) * k; this.y += (q.y - this.y) * k; this.z += (q.z - this.z) * k; this.dirty = true; if (Math.abs(q.x - this.x) + Math.abs(q.y - this.y) < .5 && Math.abs(q.z - this.z) < .003) this.goal = null; }
    else if (!this.pts.size && Math.abs(this.vx) + Math.abs(this.vy) > .2) { this.x += this.vx; this.y += this.vy; const f = Math.exp(-dt * 5); this.vx *= f; this.vy *= f; this.clampView(); this.dirty = true; }
    // While it moves, slide the last picture around and only draw afresh when that runs out or gets blurry.
    const moving = this.pts.size || this.goal || Math.abs(this.vx) + Math.abs(this.vy) > .2; if (this.dirty) { this.dirty = false; const a = this.at; let ok = 0; if (a && moving) { const k = this.z / a.z, px = Math.abs(this.x - a.x) * this.z + this.w / 2, py = Math.abs(this.y - a.y) * this.z + this.h / 2; ok = k < 1.4 && (this.z <= this.min * 1.7 ? k > .8 : px <= this.w * .75 * k && py <= this.h * .75 * k); } if (!ok) this.draw(); this.blit(); if (moving) this.soft = 1; } else if (this.soft && !moving) { this.soft = 0; const a = this.at; if (a && (a.x !== this.x || a.y !== this.y || a.z !== this.z)) { this.draw(); this.blit(); } }
  }
  blit() { const v = this.v, a = this.at, k = this.z / a.z, d = this.dpr, W = this.c.width, H = this.c.height; v.fillStyle = '#11100f'; v.fillRect(0, 0, W, H); const w = this.b.width * k, h = this.b.height * k; v.drawImage(this.b, W / 2 - w / 2 + (a.x - this.x) * this.z * d, H / 2 - h / 2 + (a.y - this.y) * this.z * d, w, h); }
  draw() {
    this.at = { x: this.x, y: this.y, z: this.z }; const g = this.g, z = this.z, own = this.own, path = new Set(this.path), d = this.dpr; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#11100f'; g.fillRect(0, 0, this.b.width, this.b.height); g.setTransform(z * d, 0, 0, z * d, (this.w * .75 - this.x * z) * d, (this.h * .75 - this.y * z) * d); g.lineCap = 'round'; g.lineJoin = 'round';
    // Stone rim and glass. A petal's glass brightens as its nodes are taken.
    g.lineWidth = 34; g.strokeStyle = '#26221f'; g.beginPath(); g.arc(0, 0, RIM + 14, 0, TAU); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#564e45'; for (const r of [RIM - 4, RIM + 32]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
    for (const w of WINGS) { const y = w.side * 985, k = Math.min(1, [...own].filter(i => NODES[i].only === w.cls && NODES[i].kind !== 3).length / 12), dim = this.cls !== w.cls; g.globalAlpha = dim ? .5 : 1;
      g.beginPath(); g.arc(0, y, 268, 0, TAU); g.fillStyle = mix(w.color, .12 + k * .1); g.fill(); g.lineWidth = 22; g.strokeStyle = '#26221f'; g.beginPath(); g.arc(0, y, 280, 0, TAU); g.stroke(); g.lineWidth = 3; g.strokeStyle = '#564e45'; for (const r of [269, 292]) { g.beginPath(); g.arc(0, y, r, 0, TAU); g.stroke(); }
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, P = (r, o) => [Math.sin(a + o) * r, y - w.side * Math.cos(a + o) * r]; g.beginPath(); g.moveTo(...P(36, 0)); g.quadraticCurveTo(...P(150, -.42), ...P(262, 0)); g.quadraticCurveTo(...P(150, .42), ...P(36, 0)); g.fillStyle = mix(w.color, .3 + k * .45); g.fill(); g.lineWidth = 4; g.strokeStyle = '#0c0b0a'; g.stroke(); } g.globalAlpha = 1; }
    const lit = PET.map(() => 0); for (const id of own) if (NODES[id].kind !== 3) lit[NODES[id].petal]++;
    PETALS.forEach((p, i) => {
      const a = i * 30, P = (r, x) => { const t = (a + x - 90) / 360 * TAU; return [Math.cos(t) * r, Math.sin(t) * r]; }, k = Math.min(1, lit[i] / 9), sh = () => { g.beginPath(); g.moveTo(...P(150, 0)); g.quadraticCurveTo(...P(300, -13.5), ...P(430, -11.6)); g.quadraticCurveTo(...P(520, -9.5), ...P(566, 0)); g.quadraticCurveTo(...P(520, 9.5), ...P(430, 11.6)); g.quadraticCurveTo(...P(300, 13.5), ...P(150, 0)); };
      g.beginPath(); g.arc(0, 0, RIM - 6, (a - 105) / 360 * TAU, (a - 75) / 360 * TAU); g.arc(0, 0, 150, (a - 75) / 360 * TAU, (a - 105) / 360 * TAU, true); g.fillStyle = mix(p.color, .1 + k * .1); g.fill(); sh(); g.fillStyle = mix(p.color, .26 + k * .42); g.fill(); g.lineWidth = 5; g.strokeStyle = '#0c0b0a'; g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(...P(150, 15)); g.lineTo(...P(RIM - 8, 15)); g.stroke();
    });
    g.fillStyle = '#151312'; g.beginPath(); g.arc(0, 0, 148, 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#0c0b0a'; g.stroke();
    // Links
    const seg = (a, b, arc) => { const A = NODES[a], B = NODES[b]; g.beginPath(); if (arc && Math.abs(A.r - B.r) < 9) { let u = (A.deg - 90) / 360 * TAU, v = (B.deg - 90) / 360 * TAU, q = v - u; while (q > Math.PI) q -= TAU; while (q < -Math.PI) q += TAU; g.arc(0, 0, (A.r + B.r) / 2, u, u + q, q < 0); } else { g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); } g.stroke(); };
    const st = [[], [], [], []]; for (const e of EDGES) { const a = own.has(e[0]), b = own.has(e[1]), p = (path.has(e[0]) || a) && (path.has(e[1]) || b) && (path.has(e[0]) || path.has(e[1])); st[a && b ? 3 : p ? 2 : a || b ? 1 : 0].push(e); }
    [['#4d463f', 3], ['#8d8372', 4], ['#c2473a', 7], ['#eee5d1', 6]].forEach(([c, w], i) => { g.strokeStyle = '#0c0b0a'; g.lineWidth = w + 5; for (const e of st[i]) seg(...e); g.strokeStyle = c; g.lineWidth = w; for (const e of st[i]) seg(...e); });
    // Nodes
    const big = z > .5, mx = this.w * .75 / z + 40, my = this.h * .75 / z + 40;
    for (const id in NODES) {
      const n = NODES[id]; if (Math.abs(n.x - this.x) > mx || Math.abs(n.y - this.y) > my) continue; const r = R0[n.kind], mine = own.has(id), can = !mine && n.kind !== 3 && !(n.only && n.only !== this.cls) && n.links.some(l => own.has(l)), want = path.has(id), c = PET[n.petal].color, res = CLASSES[DOOR[id]], shut = n.only && n.only !== this.cls;
      g.globalAlpha = shut ? .45 : 1; if (mine) { g.fillStyle = mix(c, 1.7, .32); g.beginPath(); g.arc(n.x, n.y, r + 11, 0, TAU); g.fill(); }
      const shape = q => { g.beginPath(); if (n.kind === 2) for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; g.lineTo(n.x + Math.cos(a) * q, n.y + Math.sin(a) * q); } else if (n.kind === 1) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.lineTo(n.x + Math.cos(a) * q * 1.18, n.y + Math.sin(a) * q * 1.18); } else g.arc(n.x, n.y, q, 0, TAU); g.closePath(); };
      shape(r + 4); g.fillStyle = '#0c0b0a'; g.fill(); shape(r); g.fillStyle = mine ? mix(c, 1.45) : want ? '#4a1b16' : '#1b1817'; g.fill(); g.lineWidth = mine || want ? 4 : 3; g.strokeStyle = want ? '#d9604f' : mine ? '#eee5d1' : can ? '#d9cdb2' : n.kind ? '#7d7268' : '#5a524a'; g.stroke();
      if (big || n.kind) { const q = glyph(res ? CLASS_ICON[res.key] : n.icon), s = r * (n.kind === 1 ? 1.05 : 1.18) / 24; g.save(); g.translate(n.x - 12 * s, n.y - 12 * s); g.scale(s, s); g.fillStyle = g.strokeStyle = mine ? '#fff7e2' : can || want ? '#e4dac2' : '#978b7c'; g.lineWidth = 2.4; if (q.f) g.fill(q.f, 'evenodd'); if (q.s) g.stroke(q.s); g.restore(); }
      if (id === this.sel) { g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(n.x, n.y, r + 13, 0, TAU); g.stroke(); }
    }
    g.globalAlpha = 1;
    // Words, always the same size on screen
    g.textAlign = 'center'; g.textBaseline = 'middle'; const text = (t, x, y, px, c, f = '700', fam = '"Alegreya Sans", sans-serif') => { g.font = `${f} ${px / z}px ${fam}`; g.lineWidth = 4 / z; g.strokeStyle = 'rgba(8,7,8,.92)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    if (z > .78) { for (const id in NODES) { const n = NODES[id]; if (n.kind && Math.abs(n.x - this.x) < mx && Math.abs(n.y - this.y) < my) text(n.name, n.x, n.y + R0[n.kind] + 6 + 9 / z, 13, own.has(id) ? '#fff2d0' : '#cfc4ad'); } }
    else PETALS.forEach((p, i) => { const s = SPOT[i], a = (i * 30 - 90) / 360 * TAU; text(p.name, z < .45 ? Math.cos(a) * 345 : s[0], z < .45 ? Math.sin(a) * 345 : s[1], z < .3 ? 14 : 16, '#f3e9d2', '400', '"IM Fell English SC", serif'); });
    if (z < .45) for (const w of WINGS) text(w.cls === 'necro' ? 'Necromancer' : 'Assassin', 0, w.side * 985, z < .3 ? 14 : 16, this.cls === w.cls ? '#f3e9d2' : '#a59a88', '400', '"IM Fell English SC", serif');
  }
}
