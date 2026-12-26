// Every character and prop is built from shaped parts, coloured per corner, joined over a skeleton and moved by code.
import * as THREE from '../vendor/three.min.js';
import { clamp, lerp, TAU, makeRng } from './util.js';
import { charMaterial, MAT, G as SURF } from './surface.js';

// ---- Shapes: each is { p, n, i, k }: corners, facing, triangles and how shaded a corner is by its own form ----------------
// Every shape comes in three finenesses (2 near, 1 middling, 0 far or slow phones); a part takes one by its size and by how close its owner is seen.
let L = 2; const by = (a, b, c) => L > 1 ? a : L ? b : c, sg = (n, min = 5) => by(n, Math.max(min, Math.round(n * .68)), Math.max(min, Math.round(n * .5)));
const prim = {}, P = (k, f) => prim[k] || (prim[k] = { c: [], at(l) { if (!this.c[l]) { const o = L; L = l; this.c[l] = f(); L = o; } return this.c[l]; } });
const grid = (nu, nv, f, { loop = 1, flat = 0 } = {}) => { // a sheet of nu by nv cells; facing is worked out from the shape
  const p = [], i = [], k = [], w = nu + 1; for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) { const q = f(a / nu, b / nv); p.push(q[0], q[1], q[2]); k.push(q[3] === undefined ? 1 : q[3]); }
  for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const c = b * w + a; i.push(c, c + 1, c + w + 1, c, c + w + 1, c + w); } const n = facing(p, i);
  if (loop) for (let b = 0; b <= nv; b++) { const x = b * w * 3, y = (b * w + nu) * 3; for (let c = 0; c < 3; c++) n[x + c] = n[y + c] = n[x + c] + n[y + c]; } unit(n); return { p, n, i, k };
};
function facing(p, i) { const n = new Array(p.length).fill(0); for (let t = 0; t < i.length; t += 3) { const [a, b, c] = [i[t] * 3, i[t + 1] * 3, i[t + 2] * 3], x1 = p[b] - p[a], y1 = p[b + 1] - p[a + 1], z1 = p[b + 2] - p[a + 2], x2 = p[c] - p[a], y2 = p[c + 1] - p[a + 1], z2 = p[c + 2] - p[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (const q of [a, b, c]) { n[q] += nx; n[q + 1] += ny; n[q + 2] += nz; } } return n; }
function unit(n) { for (let q = 0; q < n.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= l; n[q + 1] /= l; n[q + 2] /= l; } return n; }
const flat = g => { const p = [], i = []; for (const q of g.i) { i.push(p.length / 3); p.push(g.p[q * 3], g.p[q * 3 + 1], g.p[q * 3 + 2]); } return { p, n: unit(facing(p, i)), i, k: i.map(() => 1) }; };
const from = g => { const a = g.index ? [...g.index.array] : [...g.attributes.position.array].slice(0, g.attributes.position.count).map((_, i) => i); return { p: [...g.attributes.position.array], n: [...g.attributes.normal.array], i: a, k: new Array(g.attributes.position.count).fill(1) }; };
const join = (...gs) => { const o = { p: [], n: [], i: [], k: [] }; for (const g of gs) { const b = o.p.length / 3; o.p.push(...g.p); o.n.push(...g.n); o.k.push(...g.k); for (const q of g.i) o.i.push(q + b); } return o; };
// A turned shape from a list of [radius, height]; close corners stay soft, far ones too, caps are flat fans.
const turned = (pts, n, { sx = 1, sz = 1, fold = 0, deep = 0, k } = {}) => grid(n, pts.length - 1, (u, v) => { const j = Math.round(v * (pts.length - 1)), [r0, y] = pts[j], a = u * TAU, w = fold ? 1 + Math.cos(a * fold) * deep * (pts[j][2] || 0) : 1, r = r0 * w; return [Math.sin(a) * r * sx, y, Math.cos(a) * r * sz, (k ? k(v, a) : 1) * (fold ? .78 + .22 * (w - 1 + deep) / (2 * deep || 1) + (pts[j][2] ? 0 : .22) : 1)]; });
const cap = (r, y, n, up) => { const p = [0, y, 0], nn = [0, up, 0], i = [], k = [1]; for (let a = 0; a <= n; a++) { const t = a / n * TAU; p.push(Math.sin(t) * r, y, Math.cos(t) * r); nn.push(0, up, 0); k.push(1); } for (let a = 1; a <= n; a++) up > 0 ? i.push(0, a, a + 1) : i.push(0, a + 1, a); return { p, n: nn, i, k }; };
function bevelBox(b) { // soft-edged block: six faces, twelve edges, eight corners
  const p = [], n = [], i = [], h = .5, q = .5 - b, id = {}; const V = (x, y, z, f) => { const key = [x, y, z, f].join(); if (id[key] !== undefined) return id[key]; const e = [x * q, y * q, z * q]; e[f] = [x, y, z][f] * h; p.push(...e); n.push(f === 0 ? x : 0, f === 1 ? y : 0, f === 2 ? z : 0); return id[key] = p.length / 3 - 1; };
  const tri = (a, b, c) => { const A = [0, 1, 2].map(k => p[a * 3 + k]), B = [0, 1, 2].map(k => p[b * 3 + k]), C = [0, 1, 2].map(k => p[c * 3 + k]), u = B.map((v, k) => v - A[k]), v = C.map((v, k) => v - A[k]), c0 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; c0[0] * (A[0] + B[0] + C[0]) + c0[1] * (A[1] + B[1] + C[1]) + c0[2] * (A[2] + B[2] + C[2]) > 0 ? i.push(a, b, c) : i.push(a, c, b); }, quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); }, S = [1, -1];
  for (let f = 0; f < 3; f++) for (const s of S) { const c = (a, b) => { const e = [0, 0, 0]; e[f] = s; e[(f + 1) % 3] = a; e[(f + 2) % 3] = b; return V(e[0], e[1], e[2], f); }; quad(c(1, 1), c(-1, 1), c(-1, -1), c(1, -1)); }
  for (let f = 0; f < 3; f++) for (const s of S) for (const t of S) { const g = (f + 1) % 3, o = (f + 2) % 3, c = (w, face) => { const e = [0, 0, 0]; e[f] = s; e[g] = t; e[o] = w; return V(e[0], e[1], e[2], face); }; quad(c(1, f), c(-1, f), c(-1, g), c(1, g)); }
  for (const x of S) for (const y of S) for (const z of S) tri(V(x, y, z, 0), V(x, y, z, 1), V(x, y, z, 2)); return { p, n, i, k: new Array(p.length / 3).fill(1) };
}
const soften = g => { unit(g.n); return g; };
const ico = d => { const g = from(new THREE.IcosahedronGeometry(.5, d)), id = {}, p = [], i = []; for (const q of g.i) { const x = g.p.slice(q * 3, q * 3 + 3), key = x.map(v => v.toFixed(4)).join(); if (id[key] === undefined) { id[key] = p.length / 3; p.push(...x); } i.push(id[key]); } return { p, n: p.map(v => v * 2), i, k: new Array(p.length / 3).fill(1) }; };
const bend = (g, f) => { const k = []; for (let q = 0; q < g.p.length; q += 3) { const r = f(g.p[q] * 2, g.p[q + 1] * 2, g.p[q + 2] * 2); g.p[q] = r[0] / 2; g.p[q + 1] = r[1] / 2; g.p[q + 2] = r[2] / 2; k.push(r[3] === undefined ? 1 : r[3]); } g.n = unit(facing(g.p, g.i)); g.k = k; return g; };
const bmp = (x, y, a, b, r) => Math.max(0, 1 - Math.hypot((x - a) / r, (y - b) / r));
export const shapes = {
  box: () => P('box', () => L > 1 ? bevelBox(.09) : from(new THREE.BoxGeometry(1, 1, 1))),
  slab: () => P('slab', () => L ? bevelBox(.2) : from(new THREE.BoxGeometry(1, 1, 1))),
  cyl: (n = 7, top = 1) => P('c' + n + '_' + top, () => { const t = .5 * top; if (n < 5) return L ? flat(join(turned([[.5, -.5], [t, .5]], n), cap(t, .5, n, 1), cap(.5, -.5, n, -1))) : flatCyl(n, top); const m = by(Math.max(9, n + 2), Math.max(6, n), Math.max(5, Math.min(7, n - 1))); return L > 1 ? join(turned([[.5 * .86, -.5], [.5, -.455], [.5 * .5 + t * .5, 0], [t, .455], [t * .86, .5]], m), cap(t * .86, .5, m, 1), cap(.43, -.5, m, -1)) : join(flatCyl(m, top)); }),
  tube: (n = 8) => P('t' + n, () => turned([[.5, -.5], [.5, .5]], by(n + 3, n, Math.max(5, n - 2)))), // open ends, for shafts that stand between two other parts
  sheet: () => P('sheet', () => ({ p: [-.5, 0, -.5, -.5, 0, .5, .5, 0, .5, .5, 0, -.5], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], i: [0, 1, 2, 0, 2, 3], k: [1, 1, 1, 1] })),
  limb: (top = 1, mid = 1.06) => P('m' + top + '_' + mid, () => { const t = .5 * top; return turned(L > 1 ? [[0, -.54], [.33, -.5], [.47, -.42], [.5 * mid * .98, -.18], [(.5 + t) / 2 * mid * 1.03, .14], [t, .4], [t * .72, .5], [0, .55]] : L ? [[0, -.54], [.44, -.45], [.5 * mid, -.1], [t * 1.02, .36], [0, .55]] : [[.3, -.52], [.5 * mid, -.12], [t * .8, .5]], by(9, 7, 5)); }),
  cone: (n = 6) => P('k' + n, () => { const m = n < 5 ? 5 : by(n + 2, n, 5); return n === 3 ? flat(turned([[.5, -.5], [0, .5]], 3)) : join(turned(L > 1 ? [[.5, -.5], [.3, -.05], [.12, .3], [0, .5]] : [[.5, -.5], [.22, .1], [0, .5]], m), cap(.5, -.5, m, -1)); }),
  spike: () => P('spike', () => turned(L > 1 ? [[.5, -.5], [.36, -.2], [.2, .15], [0, .5]] : [[.5, -.5], [0, .5]], by(5, 4, 4))),
  ball: (d = 1) => P('b' + d, () => ico(by(d + 1, Math.max(1, d), Math.min(d, 1)))),
  rock: () => P('rock', () => { const r = makeRng(5), g = ico(by(1, 1, 0)); for (let q = 0; q < g.p.length; q += 3) { const m = .78 + r() * .34; g.p[q] *= m; g.p[q + 1] *= m; g.p[q + 2] *= m; } return flat(g); }),
  oct: () => P('o', () => { const p = [], i = [], n = 6; const g = join(turned([[0, -.5], [.36, -.06], [.36, .1], [0, .5]], n)); return flat(g); }),
  ring: (th = .12, n = 12, arc = TAU) => P('r' + th + '_' + n + '_' + arc, () => from(new THREE.TorusGeometry(.5, th, by(6, 4, 3), by(Math.round(n * 1.4), n, Math.max(6, Math.round(n * .7))), arc))),
  lathe: (key, pts, n = 10) => P('l' + key + n, () => turned(pts, by(n + 6, n, Math.max(6, n - 3)))),
  blade: () => P('blade', () => { const y = [0, .6, .84, 1], w = [.5, .47, .4, 0], z = [.5, .46, .36, 0], p = [], i = []; for (let j = 0; j < 4; j++) p.push(-w[j], y[j], 0, 0, y[j], z[j], w[j], y[j], 0, 0, y[j], -z[j]); for (let j = 0; j < 3; j++) for (let a = 0; a < 4; a++) { const c = j * 4 + a, d = j * 4 + (a + 1) % 4; i.push(c, d, d + 4, c, d + 4, c + 4); } i.push(0, 3, 2, 0, 2, 1); return flat({ p, i }); }),
  torso: () => P('torso', () => turned([[.30, -.52], [.375, -.5], [.36, -.32], [.37, -.16], [.45, .04], [.5, .2], [.49, .32], [.4, .42], [.24, .49], [.12, .56]].filter((_, i) => L > 1 || ![1, 3, 6, 8].includes(i)), by(14, 10, 7), { k: v => .72 + .28 * Math.min(1, v * 2.4) })),
  skirt: (top = .5, folds = 7) => P('sk' + top + folds, () => turned([[.5 * top * .96, .5, 0], [.5 * top, .44, .2], [.5 * (top * .7 + .3), .2, .6], [.5 * (top * .4 + .6), -.1, .9], [.5 * (top * .14 + .86), -.34, 1], [.5, -.5, 1], [.46, -.49, .8], [.36, -.3, .5]].filter((_, i) => L > 1 || ![0, 4, 7].includes(i)).reverse(), folds * by(4, 3, 2), { fold: folds, deep: .085, k: v => .62 + .38 * Math.min(1, v * 1.7) })),
  drape: () => P('drape', () => { const f = back => (u, v) => { const a = (u - .5) * 2.7 * (1 - v * .12), y = .5 - v, w = v * v * .9 + .1, fo = Math.cos(u * 26) * .055 * w, r = .5 * (.62 + .38 * v) + fo - (back ? .02 : 0); return [Math.sin(a) * r, y - Math.abs(u - .5) * .1 * v, -Math.cos(a) * r - v * .16, (.7 + .3 * (fo / .055 + 1) / 2) * (back ? .5 : 1)]; }; const nu = by(16, 10, 6), nv = by(7, 5, 3), a = grid(nu, nv, f(0), { loop: 0 }), b = grid(nu, nv, f(1), { loop: 0 }); for (let q = 0; q < a.i.length; q += 3) { const t = a.i[q + 1]; a.i[q + 1] = a.i[q + 2]; a.i[q + 2] = t; } a.n = a.n.map(v => -v); return join(a, b); }),
  boot: () => P('boot', () => bend(ico(by(2, 1, 1)), (x, y, z) => { const t = Math.max(0, z); return [Math.sign(x) * Math.abs(x) ** .7 * (1 - .12 * Math.max(0, -z)), y < 0 ? -.8 + (y + 1) * .1 : y * (1 - t * .55), z, y < -.4 ? .55 : 1]; })),
  skull: () => P('skull', () => bend(ico(by(4, 3, 2)), (x, y, z) => { const lo = Math.max(0, -y - .1), f = Math.max(0, z), e = Math.max(bmp(x, y, .36, -.02, .3), bmp(x, y, -.36, -.02, .3)) * (z > 0 ? 1 : 0), n = bmp(x, y * .7, 0, -.25, .16) * (z > 0 ? 1 : 0), ch = Math.max(bmp(x, y, .56, -.28, .3), bmp(x, y, -.56, -.28, .3)) * f, sq = 1 - lo * .42; const d = 1 - Math.min(1, e * 2.2) * .34 - Math.min(1, n * 2) * .22; return [x * sq * (1 + ch * .12), y * (y < 0 ? 1.12 : 1), z * (z < 0 ? 1.06 : .92 * d - lo * .06), 1 - Math.min(1, e * 2.6) * .95 - Math.min(1, n * 2.6) * .8 - lo * .12]; })),
  face: () => P('face', () => bend(ico(by(4, 3, 2)), (x, y, z) => { const lo = Math.max(0, -y), f = z > 0 ? 1 : 0, e = Math.max(bmp(x, y, .34, .08, .24), bmp(x, y, -.34, .08, .24)) * f, nz = Math.max(0, 1 - Math.abs(x) / .17) * Math.max(0, 1 - Math.abs(y + .12) / .3) * f, br = Math.max(0, 1 - Math.abs(y - .28) / .14) * Math.max(0, 1 - Math.abs(x) / .7) * f, m = Math.max(0, 1 - Math.abs(y + .52) / .06) * Math.max(0, 1 - Math.abs(x) / .3) * f; return [x * (1 - lo * .32), y * 1.04, z * (z < 0 ? 1.05 : .9) - e * .16 + nz * .24 + br * .06, 1 - e * .75 - m * .5 - lo * .1]; })),
  fist: () => P('fist', () => bend(ico(by(2, 1, 1)), (x, y, z) => [Math.sign(x) * Math.abs(x) ** .75 * .9, Math.sign(y) * Math.abs(y) ** .8, Math.sign(z) * Math.abs(z) ** .75 * (1 + .1 * Math.cos(x * 9)), z > .3 ? .85 + .15 * Math.cos(x * 9) : 1])),
};
function flatCyl(n, top) { return join(turned([[.5, -.5], [.5 * top, .5]], n), cap(.5 * top, .5, n, 1), cap(.5, -.5, n, -1)); }
export { MAT };
export const BELL = [[.0, .3], [.24, .32], [.3, .1], [.44, -.015], [.5, 0], [.455, .06], [.385, .17], [.335, .3], [.31, .45], [.295, .62], [.28, .76], [.24, .87], [.17, .95], [.09, .985], [0, 1]];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), C = new THREE.Color();

// What a colour is made of, unless a part says so itself.
const MADE = new Map(); export const made = (m, ...cs) => { for (const c of cs) MADE.set(c, MAT[m]); };
export class Kit {
  constructor(seed = 1, lod = 1, cast = false) { this.lod = lod; this.cast = cast ? new Kit(1, -9) : null; // a coarser twin that only throws the shadow
    this.p = []; this.n = []; this.c = []; this.g = []; this.m = []; this.f = []; this.b = []; this.j = []; this.idx = []; this.rng = makeRng(seed); this.bone = 0; this.tone = .1; this.mat = 0; this.tris = 0; }
  // m: material, soft: bends over the joint, skirt: follows the legs, flap: moves in the wind
  add(shape, color, { b = this.bone, p = [0, 0, 0], r = [0, 0, 0], s = 1, glow = 0, tone = this.tone, m, soft = 0, skirt = 0, flap = 0 } = {}) {
    const sc = Array.isArray(s) ? s : [s, s, s], big = Math.max(Math.abs(sc[0]), Math.abs(sc[1]), Math.abs(sc[2])), mid = Math.abs(sc[0]) + Math.abs(sc[1]) + Math.abs(sc[2]) - big - Math.min(Math.abs(sc[0]), Math.abs(sc[1]), Math.abs(sc[2])), g = shape.at ? shape.at(this.lod < 0 ? 0 : clamp(this.lod - (mid < .105 ? 1 : 0) - (mid < .05 ? 1 : 0) + (big > 1.3 && this.lod ? 1 : 0), 0, 2)) : shape, base = this.p.length / 3;
    E.set(r[0], r[1], r[2]); Q.setFromEuler(E); M.compose(V.set(p[0], p[1], p[2]), Q, S3.set(sc[0], sc[1], sc[2])); const turn = sc[0] * sc[1] * sc[2] < 0, e = M.elements;
    if (this.cast && mid >= .05) this.cast.add(shape, color, { b, p, r, s, soft, skirt });
    const mt = m !== undefined ? (MAT[m] === undefined ? m : MAT[m]) : MADE.has(color) ? MADE.get(color) : this.mat, sh = 1 + (this.rng() - .5) * 1.2 * tone; C.set(color);
    for (let i = 0; i < g.p.length; i += 3) {
      const x = g.p[i], y = g.p[i + 1], z = g.p[i + 2]; this.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      V.set(g.n[i] / (sc[0] || 1e-4), g.n[i + 1] / (sc[1] || 1e-4), g.n[i + 2] / (sc[2] || 1e-4)).applyQuaternion(Q).normalize(); this.n.push(V.x, V.y, V.z);
      const q = sh * g.k[i / 3] * (1 + (this.rng() - .5) * tone * .7); this.c.push(C.r * q, C.g * q, C.b * q); this.g.push(glow); this.m.push(mt); this.b.push(b); this.j.push(soft ? 1 : skirt ? 2 : 0); this.f.push(flap ? flap * clamp(.5 - y) : 0);
    }
    for (let i = 0; i < g.i.length; i += 3) turn ? this.idx.push(base + g.i[i], base + g.i[i + 2], base + g.i[i + 1]) : this.idx.push(base + g.i[i], base + g.i[i + 1], base + g.i[i + 2]);
    return this;
  }
  build(skin = true, kind = 'human') {
    const main = this.idx.length, twin = skin && this.cast; if (twin) { const o = this.p.length / 3; for (const k of ['p', 'n', 'c', 'g', 'm', 'f', 'b', 'j']) for (const v of twin[k]) this[k].push(v); for (const q of twin.idx) this.idx.push(q + o); }
    const g = new THREE.BufferGeometry(), n = this.p.length / 3, f = (k, a, s) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); f('normal', this.n, 3); f('color', this.c, 3); g.setIndex(n > 65535 ? this.idx : new THREE.Uint16BufferAttribute(this.idx, 1));
    if (!skin) { f('position', this.p, 3); f('aM', this.m, 1); return g; }
    const O = OFF[kind], pos = new Float32Array(n * 3), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), aS = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const b = this.b[i], o = O[b], x = pos[i * 3] = this.p[i * 3] + o[0], y = pos[i * 3 + 1] = this.p[i * 3 + 1] + o[1]; pos[i * 3 + 2] = this.p[i * 3 + 2] + o[2]; aS[i * 3] = this.g[i]; aS[i * 3 + 1] = this.m[i]; aS[i * 3 + 2] = this.f[i];
      let b2 = b, w = 0; if (this.j[i] === 1) { for (const [c, pa, r] of JOINTS) { if (c === b) { const t = sstep(-r, r, y - O[c][1]); if (t > w) { w = t; b2 = pa; } } else if (pa === b && (kind !== 'beast' || c < 1 || b > 2)) { const t = c === 1 ? sstep(-r, r, y - O[c][1]) : (c === 7 || c === 9 || c === 3 || c === 5) ? 0 : 1 - sstep(-r, r, y - O[c][1]); if (t > w) { w = t; b2 = c; } } } } else if (this.j[i] === 2) { const d = this.p[i * 3 + 1]; w = clamp(-d / .75) * .5; b2 = this.p[i * 3] > 0 ? 7 : 9; w *= sstep(0, .16, Math.abs(this.p[i * 3])) ; }
      const q = Math.round(w * 255); si[i * 4] = b; si[i * 4 + 1] = b2; sw[i * 4] = 255 - q; sw[i * 4 + 1] = q; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); if (twin) { g.setDrawRange(0, main); g.main = main; g.cast = twin.idx.length; } return g;
  }
}
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---- Skeletons -----------------------------------------------------------------
export const B = { hips: 0, chest: 1, head: 2, uaL: 3, faL: 4, uaR: 5, faR: 6, thL: 7, shL: 8, thR: 9, shR: 10, cape: 11, wR: 12, wL: 13 };
const PARENT = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9, 1, 6, 4];
const human = { hips: [0, .94, 0], chest: [0, .12, 0], head: [0, .56, .02], uaL: [.33, .46, 0], faL: [.03, -.31, 0], uaR: [-.33, .46, 0], faR: [-.03, -.31, 0], thL: [.14, -.02, 0], shL: [0, -.44, 0], thR: [-.14, -.02, 0], shR: [0, -.44, 0], cape: [0, .5, -.17], wR: [0, -.32, .02], wL: [0, -.32, .02] };
const beast = { hips: [0, .62, 0], chest: [0, .05, .3], head: [0, .14, .32], uaL: [.2, -.05, .1], faL: [0, -.28, 0], uaR: [-.2, -.05, .1], faR: [0, -.28, 0], thL: [.2, 0, -.34], shL: [0, -.28, -.02], thR: [-.2, 0, -.34], shR: [0, -.28, -.02], cape: [0, .08, -.42], wR: [0, 0, 0], wL: [0, 0, 0] };
const KEYS = Object.keys(B), offs = piv => KEYS.map((k, i) => { const o = [0, 0, 0]; for (let j = i; j >= 0; j = PARENT[j]) for (let a = 0; a < 3; a++) o[a] += piv[KEYS[j]][a]; return o; }), OFF = { human: offs(human), beast: offs(beast) };
// Where parts bend: child, parent, how wide the bend is
const JOINTS = [[B.faL, B.uaL, .075], [B.faR, B.uaR, .075], [B.shL, B.thL, .09], [B.shR, B.thR, .09], [B.chest, B.hips, .1], [B.head, B.chest, .05]];

export class Rig {
  constructor(geo, kind = 'human', scale = 1, head = .88) {
    this.kind = kind; this.scale = scale; const piv = kind === 'beast' ? beast : human;
    this.group = new THREE.Group(); this.bones = KEYS.map(k => { const b = new THREE.Bone(); b.position.set(...piv[k]); return b; });
    this.base = KEYS.map(k => piv[k].slice()); this.bones.forEach((b, i) => { if (PARENT[i] >= 0) this.bones[PARENT[i]].add(b); });
    this.mat = charMaterial(); this.mesh = new THREE.SkinnedMesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = false; this.mesh.onBeforeShadow = (r, o, c, sc, g) => { if (g.cast) g.setDrawRange(g.main, g.cast); }; this.mesh.onAfterShadow = (r, o, c, sc, g) => { if (g.cast) g.setDrawRange(0, g.main); };
    const inv = OFF[kind].map(o => new THREE.Matrix4().makeTranslation(-o[0], -o[1], -o[2]));
    this.mesh.add(this.bones[0]); this.skel = new THREE.Skeleton(this.bones, inv); this.mesh.bind(this.skel, new THREE.Matrix4());
    if (kind === 'human') this.bones[2].scale.setScalar(head); this.body = new THREE.Group(); this.body.add(this.mesh); this.group.add(this.body); this.body.scale.setScalar(scale);
    this.rot = KEYS.map(() => [0, 0, 0]); this.tgt = KEYS.map(() => [0, 0, 0]); this.ph = Math.random() * 6; this.y = 0; this.ty = 0; this.lean = 0; this.flash = 0; this.flashK = scale > 1.7 ? .16 : .42; this.t = Math.random() * 9;
  }
  setGeo(g) { const o = this.mesh.geometry; this.mesh.geometry = g; if (o && !o.shared) o.dispose(); }
  light(c) { this.mat.u.uAmb.value.copy(c); if (c.dir) this.mat.u.uDir.value.copy(c.dir); }
  // st: { mv 0..1.5 pace, act, t 0..1, stance, float, dead 0..1, stun }
  update(dt, st) {
    this.t += dt; const T0 = this.tgt; for (const a of T0) a[0] = a[1] = a[2] = 0; this.ty = 0;
    let snap = 14; const mv = st.mv || 0; this.ph += dt * (4.2 + mv * 5.6) * (mv > .05 ? 1 : 0);
    (this.kind === 'beast' ? poseBeast : poseHuman)(this, T0, st, mv);
    if (st.act) { const f = ACTS[st.act]; if (f) { f(T0, clamp(st.t), this, st); snap = 34; } }
    if (st.dead) { const d = Math.min(1, st.dead * 2.2), e = d * d; T0[0][0] = -1.45 * e; T0[1][0] = -.2 * e; T0[3][2] = 1.1 * e; T0[5][2] = -1.1 * e; T0[7][0] = -.5 * e; T0[9][0] = .3 * e; T0[2][0] = -.5 * e; this.ty = -.72 * e; snap = 30; }
    const k = 1 - Math.exp(-snap * dt); this.y += (this.ty - this.y) * k;
    for (let i = 0; i < 14; i++) { const r = this.rot[i], t = T0[i]; r[0] += (t[0] - r[0]) * k; r[1] += (t[1] - r[1]) * k; r[2] += (t[2] - r[2]) * k; this.bones[i].rotation.set(r[0], r[1], r[2]); }
    this.bones[0].position.y = this.base[0][1] + this.y;
    const u = this.mat.u.uFlash.value; if (this.flash > 0) this.flash -= dt * 7; u.w = clamp(this.flash) * this.flashK;
  }
  dispose() { this.mat.dispose(); this.skel.dispose(); if (!this.mesh.geometry.shared) this.mesh.geometry.dispose(); }
}

function poseHuman(R, T, st, mv) {
  const s = Math.sin(R.ph), c = Math.cos(R.ph), br = Math.sin(R.t * 1.9), stn = st.stance;
  if (st.float) { R.ty = .18 + Math.sin(R.t * 1.7) * .08; T[0][0] = mv * .22; T[7][0] = .15; T[9][0] = .05; T[8][0] = T[10][0] = .5; T[11][0] = .3 + mv * .5 + br * .06; }
  else {
    const w = Math.min(1, mv); T[7][0] = -s * .85 * w; T[9][0] = s * .85 * w; T[8][0] = Math.max(0, c) * 1.15 * w + .06; T[10][0] = Math.max(0, -c) * 1.15 * w + .06; R.ty = Math.abs(c) * .06 * w - .03 * w - .02;
    T[1][0] = .06 + .16 * w; T[1][1] = s * .16 * w; T[0][1] = -s * .1 * w; T[2][0] = -.05 - .1 * w; T[11][0] = .1 + .55 * w + br * .05 + Math.abs(s) * .1 * w;
    if (w < .1) { T[7][2] = .1; T[9][2] = -.1; T[7][0] = -.12; T[9][0] = .16; T[8][0] = .1; T[10][0] = .12; }
  }
  const w = Math.min(1, mv); T[3][0] = s * .6 * w + br * .03; T[5][0] = -s * .5 * w - br * .03; T[3][2] = .16; T[5][2] = -.16; T[4][0] = -.35 - .4 * w; T[6][0] = -.35 - .3 * w; T[1][0] += br * .015;
  if (stn === 'melee') { T[5][0] = -.25 - s * .25 * w; T[6][0] = -.75; T[3][0] = -.35; T[4][0] = -1.0; T[3][1] = -.35; T[5][2] = -.28; }
  else if (stn === 'two') { T[5][0] = -.5; T[6][0] = -.7; T[5][1] = .35; T[3][0] = -.75; T[4][0] = -.65; T[3][1] = -.7; T[12][0] = .25; T[1][1] += .15; }
  else if (stn === 'bow') { T[3][0] = -.5 + s * .1 * w; T[4][0] = -.35; T[5][0] = .2 - s * .3 * w; T[6][0] = -.7; T[1][1] += -.12; }
  else if (stn === 'xbow') { T[5][0] = -.7; T[6][0] = -.85; T[3][0] = -.95; T[4][0] = -.55; T[3][1] = -.5; T[12][0] = 1.5; }
  else if (stn === 'staff') { T[5][0] = -.35 - s * .15 * w; T[6][0] = -1.15; T[5][2] = -.3; T[3][0] = s * .45 * w; T[12][0] = -.05; }
  else if (stn === 'tome') { T[3][0] = -.55; T[4][0] = -1.05; T[3][1] = -.25; T[5][0] = -.2 - s * .3 * w; T[6][0] = -.9; T[5][2] = -.35; }
  else if (stn === 'claw') { T[1][0] += .3; T[2][0] -= .3; T[3][0] = -.9 + s * .25 * w; T[5][0] = -.9 - s * .25 * w; T[4][0] = T[6][0] = -.5; }
  else if (stn === 'heavy') { T[1][0] += .18; T[3][2] = .4; T[5][2] = -.4; T[4][0] = T[6][0] = -.5; }
  else if (stn === 'dual') { T[5][0] = -.35 - s * .3 * w; T[6][0] = -1.05; T[3][0] = -.35 + s * .3 * w; T[4][0] = -1.05; T[5][2] = -.35; T[3][2] = .35; T[12][0] = T[13][0] = .55; T[1][0] += .16; }
  else if (stn === 'lamp') { T[3][0] = -1.05 + s * .1 * w; T[4][0] = -.7; T[3][2] = .2; T[5][0] = -.2 - s * .4 * w; T[6][0] = -.6; }
  if (st.stun) { T[2][2] = Math.sin(R.t * 9) * .3; T[1][2] = Math.sin(R.t * 5) * .12; T[1][0] = .35; }
}
function poseBeast(R, T, st, mv) {
  const s = Math.sin(R.ph * 1.3), w = Math.min(1, mv), br = Math.sin(R.t * 3);
  T[3][0] = s * .9 * w; T[5][0] = Math.sin(R.ph * 1.3 + .7) * .9 * w; T[7][0] = -s * .9 * w; T[9][0] = -Math.sin(R.ph * 1.3 + .7) * .9 * w; T[4][0] = -.35 - .3 * w; T[6][0] = T[4][0]; T[8][0] = .5; T[10][0] = .5;
  R.ty = Math.abs(s) * .1 * w; T[0][0] = s * .1 * w; T[2][0] = .12 + br * .04 - s * .1 * w; T[11][0] = .5 + br * .2; T[11][1] = Math.sin(R.t * 5) * .3;
}

// ---- Attacks. t runs 0..1; swings land at about a third of the way. ----------
const kf = (t, ...k) => { for (let i = 1; i < k.length; i++) if (t <= k[i][0]) { let u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); u = u * u * (3 - 2 * u); return lerp(k[i - 1][1], k[i][1], u); } return k[k.length - 1][1]; };
export const ACTS = {
  slashR(T, t) { T[1][1] = kf(t, [0, 0], [.16, -.75], [.42, .85], [1, .15]); T[5][0] = kf(t, [0, -.5], [.16, -1.35], [.42, -1.25], [1, -.3]); T[5][1] = kf(t, [0, 0], [.16, -1.1], [.42, .9], [1, 0]); T[6][0] = kf(t, [0, -.8], [.16, -.9], [.35, -.1], [1, -.7]); T[12][0] = kf(t, [0, 0], [.2, .4], [.4, 1.2], [1, .1]); T[2][1] = -T[1][1] * .6; },
  slashL(T, t) { T[1][1] = kf(t, [0, .3], [.16, .85], [.42, -.8], [1, 0]); T[5][0] = kf(t, [0, -.9], [.16, -1.3], [.42, -1.3], [1, -.3]); T[5][1] = kf(t, [0, .4], [.16, 1.0], [.42, -1.0], [1, 0]); T[6][0] = kf(t, [0, -.6], [.16, -.8], [.35, -.1], [1, -.7]); T[12][0] = kf(t, [0, .3], [.4, 1.2], [1, .1]); T[2][1] = -T[1][1] * .6; },
  slam(T, t, R) { T[1][0] = kf(t, [0, 0], [.3, -.45], [.46, .65], [.7, .55], [1, .1]); const a = kf(t, [0, -.6], [.3, -3.0], [.46, -.7], [.75, -.7], [1, -.5]); T[5][0] = a; T[3][0] = a; T[5][1] = .3; T[3][1] = -.45; T[6][0] = kf(t, [0, -.7], [.3, -.8], [.46, -.15], [1, -.7]); T[4][0] = T[6][0]; T[12][0] = kf(t, [0, .2], [.3, -.2], [.46, 1.35], [.8, 1.3], [1, .25]); R.ty = kf(t, [0, 0], [.3, .08], [.46, -.2], [1, 0]); T[7][0] = -.5; T[8][0] = .5; T[9][0] = .45; T[10][0] = .4; },
  whirl(T, t) { T[5][0] = T[3][0] = -1.45; T[5][2] = -.4; T[3][2] = 1.2; T[5][1] = -.6; T[6][0] = -.05; T[4][0] = -.2; T[12][0] = 1.45; T[1][0] = .12; T[7][0] = -.3; T[9][0] = .3; },
  shoot(T, t) { const d = kf(t, [0, .3], [.3, 1], [.36, 0], [1, .1]); T[1][1] = -.7; T[2][1] = .65; T[3][0] = -1.5; T[3][1] = .55; T[4][0] = -.05; T[5][0] = -1.4; T[5][1] = lerp(.2, -.95, d); T[6][0] = lerp(-.7, -1.9, d); T[5][2] = 0; T[3][2] = 0; },
  xbow(T, t) { const k = kf(t, [0, 0], [.2, 1], [1, 0]); T[5][0] = -1.25 - k * .15; T[6][0] = -.35 - k * .2; T[3][0] = -1.35; T[3][1] = -.55; T[4][0] = -.2; T[12][0] = 1.55; T[1][0] = .05 - k * .1; },
  throwk(T, t) { T[1][1] = kf(t, [0, 0], [.2, -.6], [.42, .6], [1, 0]); T[5][0] = kf(t, [0, -.4], [.2, -2.4], [.42, -1.0], [1, -.3]); T[6][0] = kf(t, [0, -.6], [.2, -1.5], [.42, -.1], [1, -.5]); T[3][0] = -.6; T[3][2] = .6; },
  cast(T, t) { T[1][1] = kf(t, [0, 0], [.22, -.35], [.42, .35], [1, 0]); T[5][0] = kf(t, [0, -.4], [.22, -1.0], [.42, -1.45], [1, -.4]); T[6][0] = kf(t, [0, -1.1], [.22, -1.4], [.42, -.35], [1, -1.1]); T[12][0] = kf(t, [0, 0], [.42, .5], [1, 0]); T[3][0] = kf(t, [0, 0], [.42, -.8], [1, 0]); T[3][2] = .5; },
  wand(T, t) { T[5][0] = -1.45; T[6][0] = kf(t, [0, -.5], [.35, -.05], [1, -.45]); T[12][0] = 1.3; T[1][1] = .25; T[3][2] = .5; T[3][0] = .3; },
  tomecast(T, t) { T[3][0] = -.7; T[4][0] = -1.0; T[3][1] = -.2; T[5][0] = kf(t, [0, -.6], [.3, -1.9], [.45, -1.5], [1, -.4]); T[6][0] = kf(t, [0, -1], [.3, -.6], [.45, -.05], [1, -.9]); T[1][1] = kf(t, [0, 0], [.4, .3], [1, 0]); },
  raise(T, t) { const k = kf(t, [0, 0], [.35, 1], [.7, 1], [1, 0]); T[3][0] = T[5][0] = -2.6 * k; T[3][2] = .45 * k; T[5][2] = -.45 * k; T[4][0] = T[6][0] = -.25; T[1][0] = -.25 * k; T[2][0] = -.4 * k; T[12][0] = .1; },
  stabR(T, t) { T[1][1] = kf(t, [0, -.2], [.18, -.5], [.4, .6], [1, 0]); T[5][0] = kf(t, [0, -.6], [.18, -.5], [.4, -1.55], [1, -.5]); T[6][0] = kf(t, [0, -1.2], [.18, -1.8], [.4, -.05], [1, -1]); T[12][0] = kf(t, [0, .5], [.4, 1.5], [1, .4]); T[3][0] = -.5; T[4][0] = -1.5; T[1][0] = .25; },
  stabL(T, t) { T[1][1] = kf(t, [0, .2], [.18, .5], [.4, -.6], [1, 0]); T[3][0] = kf(t, [0, -.6], [.18, -.5], [.4, -1.55], [1, -.5]); T[4][0] = kf(t, [0, -1.2], [.18, -1.8], [.4, -.05], [1, -1]); T[13][0] = kf(t, [0, .5], [.4, 1.5], [1, .4]); T[5][0] = -.5; T[6][0] = -1.5; T[1][0] = .25; },
  cross(T, t) { const k = kf(t, [0, 0], [.2, -1], [.42, 1], [1, .1]); T[5][0] = T[3][0] = -1.35; T[5][1] = -.2 + .9 * k; T[3][1] = .2 - .9 * k; T[5][2] = kf(t, [0, -.3], [.2, -.9], [.42, .1], [1, -.2]); T[3][2] = -T[5][2]; T[6][0] = T[4][0] = -.25; T[12][0] = T[13][0] = 1.2; T[1][0] = .1 + .2 * k; },
  lamp(T, t) { T[3][0] = -1.5; T[4][0] = -.25; T[3][1] = -.25; T[5][0] = kf(t, [0, -.4], [.35, -.9], [1, -.4]); T[6][0] = -.8; T[1][1] = -.25; T[13][0] = .15 * Math.sin(t * 6); },
  leap(T, t, R) { T[7][0] = -1.0; T[8][0] = 1.5; T[9][0] = -.2; T[10][0] = 1.2; ACTS.slam(T, .12 + t * .36, R); T[7][0] = kf(t, [0, -.4], [.4, -1.2], [1, -.6]); T[8][0] = 1.2; T[10][0] = kf(t, [0, .4], [.5, 1.5], [1, .5]); R.ty = 0; },
  rush(T) { T[1][0] = .55; T[1][1] = .5; T[2][0] = -.4; T[2][1] = -.4; T[3][0] = -1.2; T[4][0] = -1.1; T[3][1] = -.6; T[5][0] = .7; T[6][0] = -.6; T[7][0] = -.9; T[8][0] = .7; T[9][0] = .8; T[10][0] = .4; T[11][0] = 1.1; },
  tumble(T, t, R) { T[1][0] = 1.2; T[2][0] = .7; T[7][0] = T[9][0] = -1.9; T[8][0] = T[10][0] = 2.1; T[3][0] = T[5][0] = -1.0; T[4][0] = T[6][0] = -1.6; R.ty = -.42; },
  // Foes: "w" poses hold the wind-up, "r" poses are the release.
  wStrike(T, t) { const k = Math.min(1, t * 1.6); T[1][1] = -.6 * k; T[1][0] = -.15 * k; T[5][0] = -2.3 * k; T[6][0] = -1.0 * k; T[3][0] = -.6 * k; T[2][1] = .4 * k; },
  rStrike(T, t) { T[1][1] = kf(t, [0, -.6], [.25, .75], [1, .1]); T[1][0] = kf(t, [0, 0], [.25, .4], [1, .1]); T[5][0] = kf(t, [0, -2.3], [.25, -.7], [1, -.3]); T[6][0] = kf(t, [0, -1], [.25, -.1], [1, -.5]); T[12][0] = kf(t, [0, 0], [.25, 1], [1, .2]); },
  wShoot(T, t) { ACTS.shoot(T, t * .29); }, rShoot(T, t) { ACTS.shoot(T, .36 + t * .64); },
  wCast(T, t) { const k = Math.min(1, t * 1.5); T[3][0] = T[5][0] = -1.9 * k; T[3][2] = .7 * k; T[5][2] = -.7 * k; T[4][0] = T[6][0] = -.6; T[1][0] = -.2 * k; T[2][0] = -.3 * k; },
  rCast(T, t) { const k = 1 - t; T[3][0] = T[5][0] = -1.4 * k; T[4][0] = T[6][0] = -.1; T[1][0] = .3 * k; },
  wSlam(T, t, R) { ACTS.slam(T, Math.min(.3, t * .42), R); T[5][2] = -.2; T[3][2] = .2; }, rSlam(T, t, R) { ACTS.slam(T, .34 + t * .66, R); },
  wSwell(T, t) { T[3][2] = 1.2 * t; T[5][2] = -1.2 * t; T[2][0] = -.7 * t; T[1][0] = -.2 * t; },
  wSweep(T, t) { const k = Math.min(1, t * 1.5); T[1][1] = -1.0 * k; T[5][0] = -1.4 * k; T[5][1] = -1.0 * k; T[6][0] = -.4; T[3][0] = -.5; }, rSweep(T, t) { T[1][1] = kf(t, [0, -1], [.3, 1.1], [1, .1]); T[5][0] = -1.35 * (1 - t); T[5][1] = kf(t, [0, -1], [.3, 1], [1, 0]); T[12][0] = 1.2 * (1 - t); },
  wLunge(T, t, R) { R.ty = -.16 * t; T[0][0] = .16 * t; T[2][0] = -.25 * t; T[7][0] = -.5 * t; T[9][0] = -.5 * t; T[8][0] = T[10][0] = 1.0 * t + .3; }, rLunge(T, t) { T[0][0] = -.3 * (1 - t); T[2][0] = .3 - t * .3; T[3][0] = T[5][0] = -1.1 * (1 - t); T[7][0] = T[9][0] = .9 * (1 - t); },
  drink(T, t) { const k = kf(t, [0, 0], [.3, 1], [.8, 1], [1, 0]); T[3][0] = -1.9 * k; T[4][0] = -1.9 * k; T[3][1] = -.4 * k; T[2][0] = -.35 * k; },
  sit(T, t, R) { T[1][0] = .15; T[5][0] = -.9; T[6][0] = -.7; T[2][0] = .1; },
};
export const boneWorld = (rig, i, v) => { rig.group.updateWorldMatrix(true, true); return v.setFromMatrixPosition(rig.bones[i].matrixWorld); };
