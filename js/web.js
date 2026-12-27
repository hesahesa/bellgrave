// The skill tree screen: one tall window of three lights per class, on a canvas you can drag, pinch and tap. Draws only when something changes.
import { NODES, EDGES, TREES, START, GX, reach, pathTo } from './tree.js';
import { I } from './icons.js';
import { CLASS_ICON } from './data.js';
import { clamp, TAU } from './util.js';
const R0 = [19, 27, 36, 34], paths = {}, glyph = k => paths[k] || (paths[k] = { f: I[k] && I[k].f ? new Path2D(I[k].f) : null, s: I[k] && I[k].s ? new Path2D(I[k].s) : null });
const LEAD = '#0c0b0a', WIDE = 906, TOP = -1440, LOW = 96;
// Colours are drawn a third of the way to grey, so the glass looks old.
const mix = (h, k, a = 1) => { const n = parseInt(h.slice(1), 16), R = n >> 16, G = n >> 8 & 255, B = n & 255, l = R * .3 + G * .59 + B * .11, f = v => Math.min(255, Math.round((v * .68 + l * .32) * k)); return `rgba(${f(R)},${f(G)},${f(B)},${a})`; };
const lancet = (g, x, q) => { const w = 132 + q, b = -146 + q, s = -930; g.beginPath(); g.moveTo(x - w, b); g.lineTo(x - w, s); g.quadraticCurveTo(x - w, s - 290, x, s - 470 - q * 1.5); g.quadraticCurveTo(x + w, s - 290, x + w, s); g.lineTo(x + w, b); g.closePath(); };
// Every pane of glass belongs to the node nearest to it, and lights up with that node.
const PANES = (() => { const o = []; for (let i = 0; i < 3; i++) { const L = Object.values(NODES).filter(n => n.cls === 'warrior' && n.light === i && !n.pair && n.kind < 3), X = (i - 1) * GX; for (let r = 0; r < 34; r++) for (let c = -3; c < 4; c++) { const x = X + (c + (r % 2 ? .5 : 0)) * 44, y = -150 - r * 38; let b = null, bd = 1e9; for (const n of L) { const d = (n.x - x) ** 2 + (n.y - y) ** 2; if (d < bd) { bd = d; b = n; } } o.push([i, x, y, b.id.slice(7), .75 + ((r * 7 + c * 13 + i * 5) & 7) / 14]); } } return o; })();

export class Web {
  constructor(canvas, onTap) {
    this.c = canvas; this.v = canvas.getContext('2d', { alpha: false }); this.b = document.createElement('canvas'); this.g = this.b.getContext('2d', { alpha: false }); this.onTap = onTap; this.z = .43; this.x = this.y = 0; this.vx = this.vy = 0; this.sel = null; this.path = []; this.taken = []; this.cls = 'warrior'; this.pts = new Map(); this.dirty = true; this.pad = [120, 0]; this.size();
    const L = canvas; L.addEventListener('pointerdown', e => { try { L.setPointerCapture(e.pointerId); } catch { /* fine */ } this.pts.set(e.pointerId, [e.offsetX, e.offsetY]); this.vx = this.vy = 0; this.goal = null; if (this.pts.size === 1) this.tap = { x: e.offsetX, y: e.offsetY, t: performance.now() }; else this.tap = null; });
    L.addEventListener('pointermove', e => { const p = this.pts.get(e.pointerId); if (!p) return; const n = [e.offsetX, e.offsetY];
      if (this.pts.size === 1) { const dx = n[0] - p[0], dy = n[1] - p[1]; if (this.tap && Math.hypot(n[0] - this.tap.x, n[1] - this.tap.y) > 9) this.tap = null; if (!this.tap) { this.x -= dx / this.z; this.y -= dy / this.z; this.vx = -dx / this.z; this.vy = -dy / this.z; this.moved = performance.now(); } }
      else if (this.pts.size === 2) { const o = [...this.pts.entries()].find(q => q[0] !== e.pointerId)[1], d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(n[0] - o[0], n[1] - o[1]); this.x -= (n[0] - p[0]) / 2 / this.z; this.y -= (n[1] - p[1]) / 2 / this.z; if (d0 > 5) this.zoom(d1 / d0, (n[0] + o[0]) / 2, (n[1] + o[1]) / 2); }
      this.pts.set(e.pointerId, n); this.clampView(); this.dirty = true; });
    const up = e => { if (!this.pts.delete(e.pointerId)) return; if (e.type === 'pointerup' && this.tap && performance.now() - this.tap.t < 600) this.hit(e.offsetX, e.offsetY); this.tap = null; if (performance.now() - (this.moved || 0) > 60 || this.pts.size) this.vx = this.vy = 0; }; L.addEventListener('pointerup', up); L.addEventListener('pointercancel', up);
    L.addEventListener('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0015), e.offsetX, e.offsetY); this.clampView(); }, { passive: false });
  }
  // pad: how much of the top, and of the left on a wide screen, the header covers. The view's middle is the middle of what is left.
  size() { const r = this.c.getBoundingClientRect(); this.w = r.width || innerWidth; this.h = r.height || innerHeight; this.dpr = Math.min(devicePixelRatio || 1, 2); this.c.width = Math.round(this.w * this.dpr); this.c.height = Math.round(this.h * this.dpr); this.frameIn(); this.b.width = Math.round(this.c.width * 1.5); this.b.height = Math.round(this.c.height * 1.5); this.at = null; this.dirty = true; }
  frameIn() { this.cx = (this.w + this.pad[1]) / 2; this.cy = (this.h + this.pad[0]) / 2; const w = this.w - this.pad[1], h = this.h - this.pad[0]; this.fit = clamp(w / WIDE, .3, .8); this.min = Math.max(.12, Math.min(this.fit, h / (LOW - TOP))); }
  zoom(k, sx, sy) { const z = clamp(this.z * k, this.min, 2), wx = this.x + (sx - this.cx) / this.z, wy = this.y + (sy - this.cy) / this.z; this.x = wx - (sx - this.cx) / z; this.y = wy - (sy - this.cy) / z; this.z = z; this.dirty = true; }
  clampView() { const hw = (this.w - this.pad[1]) / 2 / this.z, hh = (this.h - this.pad[0]) / 2 / this.z, l = Math.max(0, WIDE / 2 + 30 - hw); this.x = clamp(this.x, -l, l); const a = TOP + hh, b = LOW + 60 - hh + 190 / this.z; this.y = a < b ? clamp(this.y, a, b) : (a + b) / 2; }
  screen(n) { return [(n.x - this.x) * this.z + this.cx, (n.y - this.y) * this.z + this.cy]; }
  home(whole) { const hh = (this.h - this.pad[0]) / 2; this.goal = whole ? { x: 0, y: (TOP + LOW) / 2, z: this.min } : { x: 0, y: LOW - (hh - (this.low || 0)) / this.fit + 6, z: this.fit }; }
  set(cls, taken) { this.cls = cls; this.taken = taken; this.own = reach(cls, new Set(taken)); this.path = this.sel ? pathTo(cls, taken, this.sel) : []; this.at = null; this.dirty = true; }
  pick(id, cardH, near) { this.sel = id; this.path = id ? pathTo(this.cls, this.taken, id) : []; if (id) { const n = NODES[id], z = near ? Math.max(this.z, .62) : this.z, sx = (n.x - this.x) * z + this.cx, sy = (n.y - this.y) * z + this.cy, top = this.pad[0] + 40, bot = this.h - cardH - 46; let dy = near ? sy - (top + Math.max(top, bot)) / 2 : sy > bot ? sy - bot : sy < top ? sy - top : 0, dx = near ? sx - this.cx : sx < this.pad[1] + 44 ? sx - this.pad[1] - 44 : sx > this.w - 44 ? sx - this.w + 44 : 0; if (dx || dy || z !== this.z) this.goal = { x: this.x + dx / z, y: this.y + dy / z, z }; } this.at = null; this.dirty = true; }
  hit(sx, sy) { let b = null, bd = 1e9; for (const id in NODES) { const n = NODES[id]; if (n.cls !== this.cls) continue; const [x, y] = this.screen(n), d = Math.hypot(x - sx, y - sy) - R0[n.kind] * this.z * .5; if (d < bd) { bd = d; b = id; } } this.onTap(bd < Math.max(22, 22 * this.z) ? b : null); }
  frame(dt) {
    if (this.goal) { const k = 1 - Math.exp(-dt * 9), q = this.goal; this.x += (q.x - this.x) * k; this.y += (q.y - this.y) * k; this.z += (q.z - this.z) * k; this.dirty = true; if (Math.abs(q.x - this.x) + Math.abs(q.y - this.y) < .5 && Math.abs(q.z - this.z) < .003) this.goal = null; }
    else if (!this.pts.size && Math.abs(this.vx) + Math.abs(this.vy) > .2) { this.x += this.vx; this.y += this.vy; const f = Math.exp(-dt * 5); this.vx *= f; this.vy *= f; this.clampView(); this.dirty = true; }
    // While it moves, slide the last picture around and only draw afresh when that runs out or gets blurry.
    const moving = this.pts.size || this.goal || Math.abs(this.vx) + Math.abs(this.vy) > .2; if (this.dirty) { this.dirty = false; const a = this.at; let ok = 0; if (a && moving) { const k = this.z / a.z, px = Math.abs(this.x - a.x) * this.z + Math.max(this.cx, this.w - this.cx), py = Math.abs(this.y - a.y) * this.z + Math.max(this.cy, this.h - this.cy); ok = k < 1.4 && k > .6 && px <= this.w * .75 * k && py <= this.h * .75 * k; } if (!ok) this.draw(); this.blit(); if (moving) this.soft = 1; } else if (this.soft && !moving) { this.soft = 0; const a = this.at; if (a && (a.x !== this.x || a.y !== this.y || a.z !== this.z)) { this.draw(); this.blit(); } }
  }
  blit() { const v = this.v, a = this.at, k = this.z / a.z, d = this.dpr; v.fillStyle = '#11100f'; v.fillRect(0, 0, this.c.width, this.c.height); const w = this.b.width * k, h = this.b.height * k; v.drawImage(this.b, this.cx * d - w / 2 + (a.x - this.x) * this.z * d, this.cy * d - h / 2 + (a.y - this.y) * this.z * d, w, h); }
  draw() {
    this.at = { x: this.x, y: this.y, z: this.z }; const g = this.g, z = this.z, own = this.own, path = new Set(this.path), d = this.dpr, T = TREES[this.cls].lights, mx = this.w * .75 / z + 60, my = this.h * .75 / z + 60, out = (x, y) => Math.abs(x - this.x) > mx || Math.abs(y - this.y) > my; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#11100f'; g.fillRect(0, 0, this.b.width, this.b.height); g.setTransform(z * d, 0, 0, z * d, (this.w * .75 - this.x * z) * d, (this.h * .75 - this.y * z) * d); g.lineCap = 'round'; g.lineJoin = 'round';
    // Stone round three lights of leaded glass
    for (let i = 0; i < 3; i++) { const X = (i - 1) * GX; lancet(g, X, 17); g.fillStyle = '#26221f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#564e45'; g.stroke(); lancet(g, X, 0); g.fillStyle = LEAD; g.fill(); }
    for (let i = 0; i < 3; i++) { // panes of one shade are painted in one go
      const S = new Map(); for (const [j, x, y, near, k] of PANES) { if (j !== i || out(x, y)) continue; const q = (own.has(this.cls + near) ? .78 : .2) * k; (S.get(q) || S.set(q, []).get(q)).push(x, y); } if (!S.size) continue;
      g.save(); lancet(g, (i - 1) * GX, -3); g.clip(); for (const [q, L] of S) { g.beginPath(); for (let j = 0; j < L.length; j += 2) { const x = L[j], y = L[j + 1]; g.moveTo(x, y - 36); g.lineTo(x + 20.5, y); g.lineTo(x, y + 36); g.lineTo(x - 20.5, y); g.closePath(); } g.fillStyle = mix(T[i].color, q); g.fill(); } g.restore();
    }
    for (let i = 0; i < 2; i++) for (const id of ['t' + i, 'x' + i]) { const n = NODES[this.cls + id], q = n.kind === 2 ? 66 : 48; if (out(n.x, n.y)) continue; g.beginPath(); g.arc(n.x, n.y, q, 0, TAU); g.fillStyle = '#26221f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#564e45'; g.stroke(); g.beginPath(); g.arc(n.x, n.y, q - 9, 0, TAU); g.fillStyle = own.has(n.id) ? '#6f5a38' : '#191614'; g.fill(); g.lineWidth = 4; g.strokeStyle = LEAD; g.stroke(); }
    // Links
    const st = [[], [], [], []]; for (const e of EDGES[this.cls]) { const a = own.has(e[0]), b = own.has(e[1]), p = (path.has(e[0]) || a) && (path.has(e[1]) || b) && (path.has(e[0]) || path.has(e[1])); st[a && b ? 3 : p ? 2 : a || b ? 1 : 0].push(e); }
    [['#6b6257', 4], ['#a89d8a', 5], ['#d2503f', 8], ['#eee5d1', 7]].forEach(([c, w], i) => { const seg = e => { const A = NODES[e[0]], B = NODES[e[1]]; g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); }; for (const [q, l] of [[LEAD, w + 6], [c, w]]) { g.strokeStyle = q; g.lineWidth = l; g.beginPath(); st[i].forEach(seg); g.stroke(); } });
    // Nodes
    for (const id in NODES) {
      const n = NODES[id]; if (n.cls !== this.cls || out(n.x, n.y)) continue; const r = R0[n.kind], mine = own.has(id), can = !mine && n.links.some(l => own.has(l) && (NODES[l].kind !== 2 || own.has(l))), want = path.has(id), c = n.kind === 3 || n.pair ? '#b99a60' : T[n.light].color;
      if (mine) { g.fillStyle = mix(c, 1.9, .3); g.beginPath(); g.arc(n.x, n.y, r + 12, 0, TAU); g.fill(); }
      const shape = q => { g.beginPath(); if (n.kind === 2) for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * TAU; g.lineTo(n.x + Math.cos(a) * q, n.y + Math.sin(a) * q); } else if (n.kind === 1) for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; g.lineTo(n.x + Math.cos(a) * q * 1.18, n.y + Math.sin(a) * q * 1.18); } else g.arc(n.x, n.y, q, 0, TAU); g.closePath(); };
      if (n.kind === 2) { shape(r + 11); g.fillStyle = mine ? '#e8c37a' : want ? '#d2503f' : '#7a6236'; g.fill(); } shape(r + 4); g.fillStyle = LEAD; g.fill(); shape(r); g.fillStyle = mine ? mix(c, 1.35) : want ? '#4a1b16' : '#1b1817'; g.fill(); g.lineWidth = mine || want ? 4.5 : 3.5; g.strokeStyle = want ? '#e8705d' : mine ? '#eee5d1' : can ? '#e6dabf' : n.kind ? '#8d8175' : '#655c52'; g.stroke();
      if (z > .36 || n.kind) { const q = glyph(n.kind === 3 ? CLASS_ICON[this.cls] : n.icon), s = r * (n.kind === 1 ? 1.05 : 1.2) / 24; g.save(); g.translate(n.x - 12 * s, n.y - 12 * s); g.scale(s, s); g.fillStyle = g.strokeStyle = mine ? '#fff7e2' : can || want ? '#eee4cc' : n.kind === 2 ? '#d8c08c' : '#9d9182'; g.lineWidth = 2.4; if (q.f) g.fill(q.f, 'evenodd'); if (q.s) g.stroke(q.s); g.restore(); }
      if (id === this.sel) { g.lineWidth = 5; g.strokeStyle = '#fff'; g.beginPath(); g.arc(n.x, n.y, r + 17, 0, TAU); g.stroke(); }
    }
    // Words, always the same size on screen
    g.textAlign = 'center'; g.textBaseline = 'middle'; const text = (t, x, y, px, c, f = '700', fam = '"Alegreya Sans", sans-serif') => { g.font = `${f} ${px / z}px ${fam}`; g.lineWidth = 4 / z; g.strokeStyle = 'rgba(8,7,8,.92)'; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    T.forEach((L, i) => { const X = (i - 1) * GX; for (const y of [58 + 6 / z, -1442 + 6 / z]) text(L.name, X, y, z < .3 ? 15 : 21, '#f3e9d2', '400', '"IM Fell English SC", serif'); });
    if (z > .72) for (const id in NODES) { const n = NODES[id]; if (n.cls === this.cls && (n.kind === 1 || n.kind === 2) && !out(n.x, n.y)) text(n.name, n.x, n.y + R0[n.kind] + 8 + 9 / z, 14, own.has(id) ? '#fff2d0' : n.kind === 2 ? '#ecd08e' : '#d8cdb6'); }
  }
}
