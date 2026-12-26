// Turns floor data into meshes: carved stone, merged props, coloured windows, and torchlight baked into the corners.
import * as THREE from '../vendor/three.min.js';
import { T, VOID, FLOOR, WALL, PILLAR, LOW } from './gen.js';
import { Kit, shapes as S, BELL } from './rigs.js';
import { makeRng, clamp, lerp, TAU } from './util.js';
import { HOOD } from './models.js';
import { G, hallMaterial, picture } from './surface.js';

// lit and shade: the stone's colour where dry and where damp or rusted. wet: how much it shines.
export const THEMES = [
  { key: 'ossuary', lit: '#b3a184', shade: '#746b58', wall: ['#8f7f68', '#6d6150'], stone: ['#8d7f69', '#75695a', '#5c5247'], wet: .3, torch: 0xff9440, cand: 0xffa860, sky: 0x7a8c94, ground: 0x2a211c, moon: 0x9ab4c4, moonI: .8, hemi: .4, fog: 0x090a0c, top: 0x100e0c, air: 0x8a7c68 },
  { key: 'nave', lit: '#8fa098', shade: '#4d6656', wall: ['#7c8c84', '#5c6c64'], stone: ['#75857d', '#5e6d66', '#47544f'], wet: 1, torch: 0x84d2ba, cand: 0xffb070, sky: 0x6a9a9a, ground: 0x16221f, moon: 0x90c8c8, moonI: .9, hemi: .48, fog: 0x070d0e, top: 0x0b1110, air: 0x5f8a86 },
  { key: 'foundry', lit: '#9a8d86', shade: '#7c5442', wall: ['#86746a', '#695a52'], stone: ['#7d6e66', '#665a53', '#50463f'], wet: .75, torch: 0xff9152, cand: 0xffa45c, sky: 0xa09890, ground: 0x34201a, moon: 0xc8a89c, moonI: .8, hemi: .5, fog: 0x0c0806, top: 0x120d0a, air: 0x9a5c38 },
  { key: 'belfry', lit: '#a39aa0', shade: '#6f6560', wall: ['#877f84', '#696166'], stone: ['#857d82', '#6c656a', '#544e53'], wet: .45, torch: 0xff8a40, cand: 0xffa860, sky: 0x8aa0b4, ground: 0x241a1e, moon: 0xa8c0dc, moonI: 1.05, hemi: .45, fog: 0x08080c, top: 0x100e12, air: 0x8890a4 },
];

// The same halls under the bell, where the light has gone wrong.
export const DEEP_THEMES = [
  { ...THEMES[0], lit: '#948ca6', shade: '#5c5470', wall: ['#7a7288', '#5e576c'], stone: ['#7d7688', '#686174', '#524c5e'], torch: 0x9d7bff, cand: 0xc9b0ff, sky: 0x7a74a8, ground: 0x1c1626, moon: 0xa8a0e0, fog: 0x08070e, air: 0x6a5c98 },
  { ...THEMES[1], lit: '#a4a4ac', shade: '#6a6a74', wall: ['#8a8a92', '#6a6a72'], stone: ['#8a8a92', '#70707a', '#585860'], torch: 0xe6e8ff, cand: 0xffe2b8, sky: 0x9090a4, ground: 0x18181e, moon: 0xd0d4e8, fog: 0x08080a, air: 0x8c8ca0, water: [[.02, .02, .03], [.7, .72, .85]] },
  { ...THEMES[2], lit: '#8a98a6', shade: '#54728c', wall: ['#72808e', '#58646e'], stone: ['#74828e', '#5c6874', '#48525c'], torch: 0x58b4ff, cand: 0x9ad8ff, sky: 0x7aa0c0, ground: 0x101c28, moon: 0xa8d0f0, fog: 0x05080c, air: 0x4a7ca8 },
  { ...THEMES[3], lit: '#a09a7c', shade: '#626a48', wall: ['#827c62', '#645f4a'], stone: ['#827c66', '#6a6552', '#545040'], torch: 0xc8ff70, cand: 0xe8ffb0, sky: 0x90a070, ground: 0x1a200e, moon: 0xd0e0a0, fog: 0x080a05, air: 0x7c8a4c },
];

const mats = {};
export function themeMats(ti, deep) {
  const k = ti + (deep ? 4 : 0), th = (deep ? DEEP_THEMES : THEMES)[ti];
  if (!mats[k]) mats[k] = { floor: hallMaterial('stone', picture('floor' + ti, [120, 128, 128]), th), wall: hallMaterial('stone', picture('wall' + ti, [110, 128, 128]), { ...th, lit: mix(th.lit, .88), shade: mix(th.shade, .9), wet: th.wet * .35 }), prop: mats.prop || (mats.prop = hallMaterial('prop')) };
  return mats[k];
}
const mix = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
// Coloured glass, or the fire behind a grate: laid over the wall, with the light it throws into the room.
const glowMat = {}; function glassMat(ti, th) { const k = ti + th.key + th.torch; if (glowMat[k]) return glowMat[k];
  const blend = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide }, tint = new THREE.Color(th.torch).lerp(new THREE.Color(0xffffff), .55), u = { map: picture('glass' + ti, [0, 0, 0], 'jpg', false), t: G.time, tint: { value: ti === 2 ? new THREE.Color(th.torch).multiplyScalar(1.2) : tint }, far: { value: 40 } };
  return glowMat[k] = new THREE.ShaderMaterial({ ...blend, uniforms: u, vertexShader: 'attribute vec3 uvk; varying vec3 q; varying float d; void main(){ q = uvk; vec4 v = viewMatrix * vec4(position, 1.); d = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform sampler2D map; uniform vec3 tint; uniform float t; varying vec3 q; varying float d; void main(){ vec3 c; if (q.z < .5) { c = texture2D(map, q.xy).rgb; c = c * c * ${ti === 2 ? '(1.1 + .22 * sin(t * 7. + q.y * 9.) + .12 * sin(t * 17.))' : '.85'}; } else { float e = smoothstep(0., .28, q.x) * smoothstep(1., .72, q.x), f = q.y * q.y * smoothstep(1., .8, q.y); vec3 k = texture2D(map, vec2(.25 + q.x * .5, .55)).rgb + .12; c = k * tint * e * f * (.85 + .15 * sin(t * .5 + q.x * 7.)) * .16; } gl_FragColor = vec4(c * ${ti === 2 ? 'tint' : 'mix(vec3(1.), tint, .5)'} * smoothstep(48., 26., d), 1.); }` });
}

// ---- Mesh buffers -----------------------------------------------------------------------
class Buf {
  constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.d = []; this.uv = []; this.i = []; }
  v(x, y, z, nx, ny, nz, c, l, k, g, u, v) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c, c, c); this.l.push(l[0] * k + g, l[1] * k + g, l[2] * k + g); this.d.push(l[3], l[4], l[5]); this.uv.push(u, v); return this.p.length / 3 - 1; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  mesh(mat) { if (!this.p.length) return null; const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aLight', this.l, 3); f('aDir', this.d, 3); f('aUv', this.uv, 2); g.setIndex(this.i); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; return m; }
}
export const TALL = 3.5, SHORT = .5;

export class Level {
  constructor(f, ti = f.ch) {
    this.f = f; this.ti = ti; this.th = (f.deep ? DEEP_THEMES : THEMES)[ti]; this.group = new THREE.Group(); this.flames = []; const { W, H, g } = f, at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? VOID : g[y * W + x];
    const rng = makeRng(f.seed + 5), th = this.th, open = v => v === FLOOR || v === PILLAR || v === LOW;
    const lc = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; }, tc = lc(th.torch), cc = lc(th.cand);
    this.lights = f.lights.map(l => ({ x: l.x + (l.face === 'x' ? .5 : 0), z: l.z + (l.face === 'z' ? .5 : 0), y: l.y + (l.kind === 'torch' ? .3 : .35), c: l.kind === 'torch' ? tc : cc, r: l.kind === 'torch' ? 9.5 : 5.5, k: l.kind === 'torch' ? (ti > 1 ? 3.5 : 2.8) : 1.6 }));
    for (const s of f.shrines) this.lights.push({ x: s.x, z: s.z, y: 1.4, c: lc({ fury: 0xff4a30, stone: 0xb8c8d0, haste: 0x7fe0c0, font: 0xe05070, cursed: 0xb83cc0 }[s.kind]), r: 5.5, k: 1.7 });
    if (f.boss) { const r = f.rooms[f.exitRoom]; this.lights.push({ x: (r.x + r.w / 2) * T, z: (r.y + r.h / 2) * T, y: 5, c: f.deep ? tc : ti === 1 ? lc(0x3fc0b0) : lc(0xff7a38), r: 17, k: 1.1 }); }
    if (ti === 1 || ti === 3) this.glass = [];
    // Which tiles can each light see? Keeps light from leaking through walls.
    const solid = (x, y) => { const v = at(x, y); return v === WALL || v === VOID; };
    for (const L of this.lights) {
      const x0 = Math.floor(L.x / T), y0 = Math.floor(L.z / T), R = Math.ceil(L.r / T) + 1; L.vis = new Set();
      for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) { let ok = true; const n = Math.max(Math.abs(x - x0), Math.abs(y - y0)) * 2; for (let i = 1; i < n; i++) { const a = Math.floor(x0 + .5 + (x - x0) * i / n), b = Math.floor(y0 + .5 + (y - y0) * i / n); if ((a !== x || b !== y) && solid(a, b)) { ok = false; break; } } if (ok) L.vis.add(y * W + x); }
    }
    const dark = [0, 0, 0, 0, 0, 0];
    const bake = (x, y, z, nx, ny, nz, tx, ty) => {
      const o = [0, 0, 0, 0, 0, 0], id = ty * W + tx; let sum = 0;
      for (const L of this.lights) { const dx = L.x - x, dy = L.y - y, dz = L.z - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > L.r || !L.vis.has(id)) continue; const nl = (dx * nx + dy * ny + dz * nz) / (d + .01), a = 1 - d / L.r, k = L.k * a * a * (.35 + .65 * Math.max(0, nl)) / (1 + d * .12), w = k * (L.c[0] + L.c[1] + L.c[2]) / (d + .01); o[0] += L.c[0] * k; o[1] += L.c[1] * k; o[2] += L.c[2] * k; o[3] += dx * w; o[4] += dy * w; o[5] += dz * w; sum += w * d; }
      if (sum > 0) { o[3] /= sum; o[4] /= sum; o[5] /= sum; } return o;
    };
    this.bake = bake;
    // Per-tile light for characters
    this.amb = new Float32Array(W * H * 3); this.ambD = new Float32Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(at(x, y))) { const l = bake((x + .5) * T, 1, (y + .5) * T, 0, 1, 0, x, y); this.amb.set(l.slice(0, 3), (y * W + x) * 3); this.ambD.set(l.slice(3), (y * W + x) * 3); }

    // Tall walls only where they cannot hide floor behind them (the camera looks toward -x,-z).
    const tall = (x, y) => { for (let a = 0; a <= 2; a++) for (let b = 0; b <= 2; b++) if ((a || b) && open(at(x - a, y - b))) return false; return true; };
    this.tall = tall;
    const CH = 12, M = themeMats(ti, f.deep), root = this.group, Gl = { p: [], u: [], i: [] };
    for (let cy = 0; cy < H; cy += CH) for (let cx = 0; cx < W; cx += CH) {
      const F = new Buf(), Wl = new Buf(), K = new Kit(cx * 7 + cy + 3, G.lod), PL = [];
      for (let y = cy; y < Math.min(H, cy + CH); y++) for (let x = cx; x < Math.min(W, cx + CH); x++) {
        const v = at(x, y); if (v === VOID) continue; const X = x * T, Z = y * T;
        if (open(v)) {
          const base = .9 + rng() * .2, ids = [];
          for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { // corners darken against walls
            let ao = 1; for (const [a, b] of [[i === 0 ? -1 : i === 2 ? 1 : 0, 0], [0, j === 0 ? -1 : j === 2 ? 1 : 0], [i === 0 ? -1 : i === 2 ? 1 : 0, j === 0 ? -1 : j === 2 ? 1 : 0]]) if ((a || b) && !open(at(x + a, y + b))) { ao = .5; break; }
            const px = X + i, pz = Z + j, l = bake(px, 0, pz, 0, 1, 0, x, y); ids.push(F.v(px, 0, pz, 0, 1, 0, base * ao, l, ao < 1 ? .62 : 1, 0, px / 8, pz / 8));
          }
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; F.q(ids[a], ids[a + 3], ids[a + 4], ids[a + 1]); }
        } else {
          const tl = tall(x, y), h = tl ? TALL : SHORT, face = (fx) => { // fx: face looks to +x, otherwise +z
            const nb = fx ? at(x + 1, y) : at(x, y + 1); if (!(open(nb) || (!open(nb) && (nb === VOID ? !tl : tl && !tall(fx ? x + 1 : x, fx ? y : y + 1))))) return;
            const lit = open(nb), seed = (x * 73856093 ^ y * 19349663 ^ (fx ? 7 : 0)) >>> 0, r = (seed % 1000) / 1000; let p = !lit || !tl ? 0 : r < .34 ? 0 : r < .62 ? 1 : r < .82 ? 2 : 3; if (f.lights.some(l => l.kind === 'torch' && Math.abs(l.x - (fx ? X + T + .12 : X + 1)) < .3 && Math.abs(l.z - (fx ? Z + 1 : Z + T + .12)) < .3)) p = 0;
            const tx = fx ? x + 1 : x, ty = fx ? y : y + 1, rows = tl ? 4 : 1, cols = 2, ids = [], c = lit ? 1 : .35;
            for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const u = i / cols, py = h * j / rows, wx = fx ? X + T : X + u * T, wz = fx ? Z + T - u * T : Z + T, l = lit ? bake(wx, py, wz, fx ? 1 : 0, 0, fx ? 0 : 1, tx, ty) : dark; ids.push(Wl.v(wx, py, wz, fx ? 1 : 0, 0, fx ? 0 : 1, c * (.62 + .38 * Math.min(1, py / 1.2)), l, 1, 0, (p + .006 + u * .988) / 4, py / TALL)); }
            if (lit && tl && (p === 3 && (ti === 1 || ti === 3) || p === 2 && ti === 2)) this.pane(Gl, fx, X, Z, ti);
            for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i; Wl.q(ids[a], ids[a + 1], ids[a + 4], ids[a + 3]); }
          };
          face(true); face(false);
          K.add(S.sheet(), th.top, { p: [X + 1, h + .01, Z + 1], s: [T, 1, T], tone: .05 });
          if (!tl) for (const [a, b] of [[-1, 0], [0, -1]]) if (open(at(x + a, y + b))) for (let q = 0; q < 3; q++) { const o = (q - 1) * .66 + rng.range(-.05, .05), t = .3 + rng() * .1; K.add(S.box(), rng() < .5 ? th.wall[0] : th.stone[0], { p: [X + 1 + (a ? a * .84 : o), h + rng.range(-.02, .07), Z + 1 + (b ? b * .84 : o)], r: [rng.range(-.04, .04), rng.range(-.07, .07), rng.range(-.04, .04)], s: [a ? t : .64, .22, a ? .64 : t], tone: .2 }); }
          // Ribbed half-columns between panels
          if (tl) { if (open(at(x + 1, y)) && (y % 2 === 0)) column(K, th, X + T, Z, true); if (open(at(x, y + 1)) && (x % 2 === 0)) column(K, th, X, Z + T, false); }
        }
      }
      for (const p of f.props) if (Math.floor(p.x / T / CH) * CH === cx && Math.floor(p.z / T / CH) * CH === cy) (PROPS[p.t] || PROPS.rubble)(K, p, th, ti, this);
      for (const l of f.lights) if (l.kind === 'torch' && Math.floor(l.x / T / CH) * CH === cx && Math.floor(l.z / T / CH) * CH === cy) { const ax = l.face === 'x' ? 1 : 0, az = 1 - ax; const o = (d, y) => [l.x + ax * d, y, l.z + az * d], ir = 0x2e2a29; K.add(S.lathe('cup', [[0, 0], [.16, .05], [.3, .45], [.5, .9], [.46, 1], [.3, .8]], 8), ir, { p: o(.2, 1.68), s: [.3, .3, .3], m: 'metal' }).add(S.box(), ir, { p: o(.03, 1.6), r: [0, ax ? Math.PI / 2 : 0, 0], s: [.12, .5, .05], m: 'metal' }).add(S.cyl(6), ir, { p: o(.12, 1.64), r: [az * 1.1, 0, -ax * 1.1], s: [.05, .26, .05], m: 'metal' }).add(S.ball(0), th.torch, { p: o(.2, 1.94), s: [.24, .14, .24], glow: 1.8 }); }
      const fm = F.mesh(M.floor), wm = Wl.mesh(M.wall); if (fm) root.add(fm); if (wm) root.add(wm);
      if (K.p.length) { // props take baked light from the tile they stand on
        const g2 = K.build(false), n = K.p.length / 3, L = new Float32Array(n * 3), D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = K.p[i * 3], y = K.p[i * 3 + 1], z = K.p[i * 3 + 2], nx = K.n[i * 3], ny = K.n[i * 3 + 1], nz = K.n[i * 3 + 2], l = bake(x, y, z, nx, ny, nz, clamp(Math.floor((x + nx * .2) / T), 0, W - 1), clamp(Math.floor((z + nz * .2) / T), 0, H - 1)), gl = K.g[i], q = .07 * Math.max(0, nx + nz), oc = .45 + .55 * Math.min(1, y * 2.2 + Math.max(0, ny)); for (let k = 0; k < 3; k++) { L[i * 3 + k] = l[k] * oc + gl + q; D[i * 3 + k] = l[3 + k]; } }
        g2.setAttribute('aLight', new THREE.BufferAttribute(L, 3)); g2.setAttribute('aDir', new THREE.BufferAttribute(D, 3)); const m = new THREE.Mesh(g2, M.prop); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; root.add(m);
      }
    }
    if (Gl.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Gl.p, 3)); g.setAttribute('uvk', new THREE.Float32BufferAttribute(Gl.u, 3)); g.setIndex(Gl.i); const m = this.glassM = new THREE.Mesh(g, glassMat(ti, th)); m.renderOrder = 3; m.frustumCulled = false; root.add(m); }
    for (const l of f.lights) this.flames.push(l.kind === 'torch' ? { x: l.x + (l.face === 'x' ? .2 : 0), y: 2.16, z: l.z + (l.face === 'z' ? .2 : 0), s: 1, c: th.torch } : { x: l.x, y: .62, z: l.z, s: .42, c: th.cand });
    if (ti === 1) this.addWater(); if (f.ch === 3) this.addBell();
  }
  pane(o, fx, X, Z, ti) { // the lit picture itself, and a slanting shaft of its light
    const e = .015, P = (u, y, d) => fx ? [X + T + d, y, Z + T - u * T] : [X + u * T, y, Z + T + d], add = (pts, k) => { const b = o.p.length / 3; for (const [p, u, v] of pts) { o.p.push(...p); o.u.push(u, v, k); } o.i.push(b, b + 1, b + 2, b, b + 2, b + 3); };
    add([[P(0, 0, e), 0, 0], [P(1, 0, e), 1, 0], [P(1, TALL, e), 1, 1], [P(0, TALL, e), 0, 1]], 0); if (ti !== 2) add([[P(.08, .02, 3.4), 0, 0], [P(.92, .02, 3.4), 1, 0], [P(.76, 3, .02), 1, 1], [P(.24, 3, .02), 0, 1]], 1);
  }
  addWater() { // a thin dark sheet of water with moving glints
    const f = this.f, pos = []; for (let y = 0; y < f.H; y++) for (let x = 0; x < f.W; x++) { const v = f.g[y * f.W + x]; if (v === FLOOR || v === LOW || v === PILLAR) { const X = x * T, Z = y * T; pos.push(X, .035, Z, X, .035, Z + T, X + T, .035, Z + T, X, .035, Z, X + T, .035, Z + T, X + T, .035, Z); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.water = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: new THREE.Vector3() }, wa: { value: new THREE.Vector3(...(this.th.water || [[.01, .045, .05]])[0]) }, wb: { value: new THREE.Vector3(...(this.th.water || [0, [.4, .66, .62]])[1]) } }, vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.); }',
      fragmentShader: `uniform float t; uniform vec3 h, wa, wb; varying vec3 w; float n(vec2 p){ p += vec2(sin(p.y*.9+t*.5), sin(p.x*.8-t*.4))*.9; return sin(p.x*1.7+t*.9)*sin(p.y*1.3-t*.7)+sin((p.x*.7+p.y)*1.1-t*1.1)*.7; }
      void main(){ vec2 p = w.xz; float pool = smoothstep(-.2,.7, sin(p.x*.31)*sin(p.y*.27+1.)+.35*sin(p.x*.8+p.y*.6)); float a = n(p*3.1)+n(p*5.3+3.); float g = smoothstep(.9,2.6,a) * .6; float d = distance(p,h.xz); float rip = smoothstep(.12,.0,abs(fract(d*.7-t*.9)-.5)-.38)*smoothstep(3.2,.4,d);
      gl_FragColor = vec4(mix(wa, wb, g*.42+rip*.3), pool*(.5+g*.15+rip*.2)); }` });
    const m = new THREE.Mesh(g, this.water); m.renderOrder = 1; this.group.add(m);
  }
  addBell() { // the great bell above the last hall
    const f = this.f, r = f.rooms[f.exitRoom], k = new Kit(3, 2); k.tone = .16;
    k.add(S.lathe('bell', BELL, 26), 0x42331d, { s: [5.4, 5.2, 5.4], m: 'metal', tone: .05 }); const rim = (y, r, w, c) => k.add(S.ring(.03, 34), c, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], s: [r * 2, r * 2, w], m: 'metal', tone: .05 }); for (const [y, r, w, c] of [[1.0, 1.99, 1.6, 0x4a3a22], [1.16, 1.94, 1.6, 0x3f7468], [1.32, 1.9, 1.6, 0x4a3a22], [3.02, 1.6, 1.4, 0x4a3a22], [3.6, 1.52, 1.4, 0x3f7468], [3.76, 1.49, 1.4, 0x4a3a22]]) rim(y, r, w, c);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; k.add(S.skull(), 0x42331d, { p: [Math.sin(a) * 1.64, 3.3, Math.cos(a) * 1.64], r: [0, a, 0], s: [.24, .3, .2], m: 'metal' }); } for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(S.spike(), 0x6a5230, { p: [Math.sin(a) * 1.78, 2.1, Math.cos(a) * 1.78], r: [-.1 * Math.cos(a), a, .1 * Math.sin(a)], s: [.1, 1.5, .08], m: 'metal' }); }
    for (const [a, y, h, r] of [[.72, .55, 1, .35], [.82, 1.35, .9, -.3], [.74, 2.1, .85, .32], [.83, 2.75, .7, -.2]]) { const q = y < .7 ? 2.3 : 1.93 - (y - 1.3) * .14; k.add(S.box(), 0xff6a28, { p: [Math.sin(a) * q, y, Math.cos(a) * q], r: [-.12, a, r], s: [.05, h, .06], glow: 2.2, m: 'stone' }); }
    k.add(S.ring(.13, 14), 0x42331d, { p: [0, 5.6, 0], s: 1.1, m: 'metal' }); for (let i = 0; i < 10; i++) k.add(S.ring(.13, 10), 0x3a3634, { p: [0, 6.3 + i * .62, 0], r: [0, i % 2 ? Math.PI / 2 : 0, 0], s: [.62, .85, .85], m: 'metal' });
    const g = k.build(false), n = k.p.length / 3, L = new Float32Array(n * 3), D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const e = k.g[i], up = Math.max(0, -k.n[i * 3 + 1]) * .4 + .22 + Math.max(0, k.n[i * 3] + k.n[i * 3 + 2]) * .5; L[i * 3] = e + up; L[i * 3 + 1] = e + up * .6; L[i * 3 + 2] = e + up * .42; D[i * 3] = .62; D[i * 3 + 1] = -.25; D[i * 3 + 2] = .62; } g.setAttribute('aLight', new THREE.BufferAttribute(L, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(D, 3));
    this.bell = new THREE.Mesh(g, themeMats(this.ti).prop); this.bell.position.set((r.x - .2) * T, 1.1, (r.y - .2) * T); this.group.add(this.bell);
  }
  light(x, z, out) { // smooth lookup between tile centres
    const { W, H } = this.f, fx = clamp(x / T - .5, 0, W - 2), fz = clamp(z / T - .5, 0, H - 2), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = this.amb, q = (j * W + i) * 3, c = [0, 0, 0];
    for (let k = 0; k < 3; k++) c[k] = lerp(lerp(a[q + k], a[q + 3 + k], u), lerp(a[q + W * 3 + k], a[q + W * 3 + 3 + k], u), v); const D = this.ambD, w = (v < .5 ? 0 : W) + (u < .5 ? 0 : 1); (out.dir || (out.dir = new THREE.Vector3())).set(D[q + w * 3], D[q + w * 3 + 1], D[q + w * 3 + 2]); if (out.dir.lengthSq() < .001) out.dir.set(.3, .9, .3); else out.dir.normalize(); return out.setRGB(c[0], c[1], c[2]);
  }
  update(t, dt, hx, hz) { if (this.water) { this.water.uniforms.t.value = t; this.water.uniforms.h.value.set(hx, 0, hz); } if (this.bell) { this.swing = (this.swing || 0) * Math.exp(-dt * .5); this.bell.rotation.z = Math.sin(t * 1.6) * (.03 + this.swing); this.bell.rotation.x = Math.cos(t * 1.3) * .02; } }
  dispose() { this.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); if (this.water) this.water.dispose(); }
}
function column(K, th, x, z, ax) { // three thin shafts bundled on one foot, like the piers of a church
  const c = th.wall[0], o = (d, s) => ax ? [x + d, z + s] : [x + s, z + d]; for (const [d, s, r] of [[.1, 0, .26], [.02, .15, .18], [.02, -.15, .18]]) { const [a, b] = o(d, s); K.add(S.tube(8), c, { p: [a, TALL / 2, b], s: [r, TALL, r], tone: .06 }); }
  const [a, b] = o(.06, 0); K.add(S.cyl(8, .8), c, { p: [a, .17, b], s: [.6, .34, .6] }).add(S.ring(.1, 10), c, { p: [a, .38, b], r: [Math.PI / 2, 0, 0], s: [.46, .46, .7] }).add(S.cyl(8, 1.7), th.wall[1], { p: [a, TALL - .34, b], s: [.36, .34, .36] }).add(S.box(), c, { p: [a, TALL - .1, b], s: [.7, .16, .7] }).add(S.ring(.1, 10), c, { p: [a, TALL - .54, b], r: [Math.PI / 2, 0, 0], s: [.38, .38, .6] });
}

// ---- Props ------------------------------------------------------------------------------------
const PROPS = {
  pillar(k, p, th) { const c = th.wall[0], h = 3.1; k.add(S.cyl(8), th.stone[1], { p: [p.x, .12, p.z], s: [1.72, .24, 1.72] }).add(S.cyl(14, .9), c, { p: [p.x, .34, p.z], s: [1.4, .24, 1.4] }).add(S.ring(.08, 18), c, { p: [p.x, .5, p.z], r: [Math.PI / 2, 0, 0], s: [1.2, 1.2, 1.1] }).add(S.cyl(12), c, { p: [p.x, h / 2 + .4, p.z], s: [.84, h - .3, .84], tone: .06 }); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39, r = i % 2 ? .16 : .25; k.add(S.tube(6), c, { p: [p.x + Math.cos(a) * .45, h / 2 + .4, p.z + Math.sin(a) * .45], s: [r, h - .3, r], tone: .06 }); } k.add(S.ring(.08, 18), c, { p: [p.x, h + .16, p.z], r: [Math.PI / 2, 0, 0], s: [1.14, 1.14, 1] }).add(S.cyl(14, 1.5), th.wall[1], { p: [p.x, h + .34, p.z], s: [1.0, .34, 1.0] }).add(S.box(), c, { p: [p.x, h + .56, p.z], r: [0, .78, 0], s: [1.5, .14, 1.5] }); },
  tomb(k, p, th, ti) { const c = th.stone[0], a = p.rot, o = (x, y, z, s, r = [0, 0, 0], m = {}) => { const X = x * Math.cos(a) + z * Math.sin(a), Z = -x * Math.sin(a) + z * Math.cos(a); return { p: [p.x + X, y, p.z + Z], r: [r[0], a + r[1], r[2]], s, ...m }; }, W = { m: 'wood' }, I = { m: 'metal' };
    if (ti === 2) { k.add(S.slab(), 0x3f3b38, o(0, .14, 0, [1.0, .28, 1.0], [0, .4, 0], W)).add(S.cyl(10), 0x4a3526, o(0, .36, 0, [.86, .5, .86], [0, 0, 0], W)).add(S.ring(.05, 16), 0x2b2726, { p: [p.x, .5, p.z], r: [Math.PI / 2, 0, 0], s: [.88, .88, 1.2], ...I }).add(S.slab(), 0x55524f, o(0, .72, 0, [1.05, .22, .44], [0, 0, 0], I)).add(S.slab(), 0x55524f, o(0, .62, 0, [.6, .14, .34], [0, 0, 0], I)).add(S.cone(7), 0x55524f, { p: [p.x + Math.cos(a) * .72, .74, p.z - Math.sin(a) * .72], r: [0, a, -Math.PI / 2], s: [.2, .46, .24], ...I }); return; }
    if (ti === 1 && p.v < 2) { k.add(S.box(), 0x3c2c22, o(0, .42, 0, [1.7, .08, .48], [0, 0, 0], W)).add(S.box(), 0x3c2c22, o(0, .74, -.26, [1.7, .66, .06], [-.12, 0, 0], W)).add(S.box(), 0x33251c, o(0, 1.08, -.3, [1.76, .08, .14], [-.12, 0, 0], W)); for (const s of [-1, 1]) k.add(S.box(), 0x2f221a, o(s * .82, .42, -.02, [.09, .84, .6], [0, 0, 0], W)).add(S.ball(0), 0x2f221a, o(s * .82, 1.16, -.3, .14, [0, 0, 0], W)).add(S.box(), 0x2f221a, o(s * .82, .8, -.26, [.09, .7, .1], [-.12, 0, 0], W)); return; }
    k.add(S.slab(), th.stone[1], o(0, .09, 0, [1.8, .18, 1.12])).add(S.box(), th.stone[1], o(0, .42, 0, [1.5, .52, .82])); for (let i = 0; i < 4; i++) k.add(S.box(), c, o(-.6 + i * .4, .42, .42, [.05, .46, .05])).add(S.ring(.09, 9, Math.PI), c, o(-.4 + (i % 3) * .4, .5, .42, [.34, .34, .4])); const off = p.v === 1; k.add(S.box(), c, o(off ? .16 : 0, .74, off ? .12 : 0, [1.7, .14, 1.0], [0, off ? .2 : 0, 0]));
    if (!off) { const m = c; const lay = (x, y, z, s, g, r = [0, 0, Math.PI / 2]) => k.add(g, m, o(x, y, z, s, r)); lay(-.2, .87, 0, [.3, .62, .36], S.torso(), [0, 0, Math.PI / 2]); lay(.3, .85, .09, [.13, .74, .13], S.limb(1.2)); lay(.3, .85, -.09, [.13, .74, .13], S.limb(1.2)); lay(-.6, .92, 0, [.22, .28, .26], S.ball(1)); lay(-.62, .83, 0, [.3, .1, .4], S.slab(), [0, 0, 0]); lay(-.16, .97, 0, [.2, .1, .14], S.fist(), [0, 0, 0]); lay(.1, .99, 0, [.8, .03, .06], S.box(), [0, 0, 0]); lay(.68, .92, 0, [.1, .2, .26], S.slab(), [0, 0, 0]); } },
  candles(k, p, th) { const r = makeRng(p.x * 91 + p.z); for (let i = 0; i < 7; i++) { const a = r() * 6.3, d = i ? .15 + r() * .24 : 0, h = .14 + r() * .4, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, w = .09 + r() * .04; k.add(S.cyl(8, .88), 0xc9bb98, { p: [x, h / 2, z], s: [w, h, w], m: 'wax', tone: .08 }).add(S.ball(0), 0xc9bb98, { p: [x + w * .4, h * .5, z + w * .3], s: [.03, h * .7, .03], m: 'wax' }); if (i < 5) k.add(S.oct(), th.cand, { p: [x, h + .07, z], s: [.045, .13, .045], glow: 2.4 }); } k.add(S.ball(1), 0xb8aa86, { p: [p.x, .01, p.z], s: [.74, .07, .7], m: 'wax' }); },
  bones(k, p) { const r = makeRng(p.x * 31 + p.z * 7), c = 0xa99c7e, m = { m: 'bone' }; for (let i = 0; i < 7; i++) { const x = p.x + r.range(-.42, .42), z = p.z + r.range(-.42, .42), a = r() * 6; k.add(S.limb(1), c, { p: [x, .05, z], r: [Math.PI / 2, 0, a], s: [.05, .34 + r() * .2, .05], ...m }); } for (let i = 0; i < 4; i++) k.add(S.ring(.05, 8, 2.6), c, { p: [p.x - .1 + i * .07, .1, p.z - .12], r: [0, 1.3 + i * .08, 0], s: [.32, .3, .4], ...m }); k.add(S.skull(), 0xbdb08e, { p: [p.x + .14, .13, p.z + .12], r: [-.35, r.range(-.6, 1.6), .2], s: [.23, .27, .28], ...m }); },
  rubble(k, p, th) { const r = makeRng(p.x * 17 + p.z * 5); for (let i = 0; i < 7; i++) { const s = .1 + r() * .3; k.add(S.rock(), th.stone[i % 2], { p: [p.x + r.range(-.5, .5), s * .28, p.z + r.range(-.5, .5)], r: [r() * 3, r() * 3, 0], s: [s, s * .75, s], tone: .2 }); } },
  crack(k, p, th) { const r = makeRng(p.x * 13 + p.z * 3); for (let i = 0; i < 2; i++) k.add(S.box(), th.stone[1], { p: [p.x + r.range(-.3, .3), .02, p.z + r.range(-.3, .3)], r: [r.range(-.08, .08), r() * 6, r.range(-.08, .08)], s: [.5, .07, .4] }); for (let i = 0; i < 4; i++) k.add(S.rock(), th.stone[1], { p: [p.x + r.range(-.5, .5), .03, p.z + r.range(-.5, .5)], r: [r() * 3, r() * 3, 0], s: .06 + r() * .09 }); },
  statue(k, p, th) { const c = th.stone[0], a = p.rot, q = (x, y, z, s, r = [0, 0, 0]) => ({ p: [p.x + x * Math.cos(a) + z * Math.sin(a), y, p.z - x * Math.sin(a) + z * Math.cos(a)], r: [r[0], a + r[1], r[2]], s, tone: .05 }); k.add(S.slab(), th.stone[1], q(0, .1, 0, [.96, .2, .96])).add(S.box(), th.stone[1], q(0, .32, 0, [.76, .3, .76])).add(S.skirt(.46, 8), c, q(0, .98, 0, [.74, 1.1, .64])).add(S.torso(), c, q(0, 1.58, 0, [.42, .5, .3])).add(HOOD(), c, q(0, 1.96, -.02, [.36, .44, .4])).add(S.face(), th.stone[2], q(0, 1.93, .0, [.24, .3, .26])); for (const s of [1, -1]) k.add(S.limb(1.2), c, q(s * .2, 1.58, .06, [.13, .4, .14], [-.4, 0, s * .15])).add(S.limb(1.1), c, q(s * .1, 1.42, .2, [.1, .3, .1], [-1.7, 0, s * .8])); k.add(S.blade(), c, { ...q(0, 1.45, .28, [.09, -1.05, .05]) }).add(S.box(), c, q(0, 1.47, .28, [.3, .05, .06])); },
  grave(k, p, th) { const q = { r: [.06, p.rot, .05] }; k.add(S.box(), th.stone[0], { p: [p.x, .4, p.z], ...q, s: [.62, .8, .15] }).add(S.cyl(16), th.stone[0], { p: [p.x, .8, p.z], r: [Math.PI / 2 + .06, 0, -p.rot], s: [.62, .15, .62] }).add(S.ring(.06, 12), th.stone[1], { p: [p.x + Math.sin(p.rot) * .08, .76, p.z + Math.cos(p.rot) * .08], ...q, s: [.32, .32, .5] }).add(S.slab(), th.stone[1], { p: [p.x, .05, p.z], r: [0, p.rot, 0], s: [.92, .12, .44] }); const r = makeRng(p.x * 7 + p.z); for (let i = 0; i < 3; i++) k.add(S.rock(), th.stone[1], { p: [p.x + r.range(-.5, .5), .05, p.z + r.range(.1, .5)], r: [r() * 3, 0, 0], s: .1 + r() * .1 }); },
  dress(k, p, th, ti) {
    const s = Math.sin(p.rot), c = Math.cos(p.rot), a = p.rot, W = { m: 'wood' }, I = { m: 'metal' }, r = makeRng(p.x * 5 + p.z * 11);
    if (ti === 2) { k.add(S.lathe('brazier', [[0, 0], [.2, .02], [.24, .3], [.5, .8], [.48, 1], [.4, .84], [0, .8]], 10), 0x35302e, { p: [p.x, 0, p.z], s: [.92, .84, .92], ...I }).add(S.ring(.05, 18), 0x4a4340, { p: [p.x, .82, p.z], r: [Math.PI / 2, 0, 0], s: [.9, .9, 1], ...I }).add(S.cyl(12), 0xff6a20, { p: [p.x, .74, p.z], s: [.74, .05, .74], glow: 1.3 }); for (let i = 0; i < 7; i++) k.add(S.rock(), i % 2 ? 0x241815 : 0xff7a2a, { p: [p.x + r.range(-.24, .24), .79, p.z + r.range(-.24, .24)], r: [r() * 3, r(), 0], s: .16, glow: i % 2 ? 0 : 1.2 }); return; }
    if (p.v < 2) { const o = (x, y, z) => [p.x + c * x + s * z, y, p.z - s * x + c * z]; k.add(S.box(), 0x2e211a, { p: o(0, .9, -.17), r: [0, a, 0], s: [1.3, 1.8, .06], ...W }); for (const x of [-.63, .63]) k.add(S.box(), 0x3a2a20, { p: o(x, .92, 0), r: [0, a, 0], s: [.07, 1.84, .42], ...W }); for (let j = 0; j < 4; j++) k.add(S.box(), 0x3a2a20, { p: o(0, .16 + j * .54, 0), r: [0, a, 0], s: [1.26, .05, .4], ...W }); k.add(S.box(), 0x3a2a20, { p: o(0, 1.86, .02), r: [0, a, 0], s: [1.42, .09, .5], ...W }); for (let j = 0; j < 3; j++) { let x = -.56; while (x < .52) { const w = .05 + r() * .07, h = .3 + r() * .14; if (r() > .12) k.add(S.box(), [0x5a2422, 0x34443f, 0x77602f, 0x3d3048, 0x4a3626][Math.floor(r() * 5)], { p: o(x + w / 2, .19 + j * .54 + h / 2, .03), r: [0, a, r() < .15 ? .18 : 0], s: [w * .92, h, .26], m: 'leather' }); x += w; } } return; }
    k.add(S.lathe('barrel', [[0, 0], [.42, 0], [.47, .2], [.5, .5], [.47, .8], [.42, 1], [.38, 1], [.38, .95], [0, .95]], 12), 0x4a3526, { p: [p.x, 0, p.z], s: [.74, .84, .74], ...W }); for (const y of [.1, .3, .54, .74]) k.add(S.ring(.035, 16), 0x2b2726, { p: [p.x, y, p.z], r: [Math.PI / 2, 0, 0], s: [.74, .74, 1.6].map((v, i) => i < 2 ? v * (y > .2 && y < .6 ? .995 : .945) : v), ...I });
  },
};

// Loose objects with a life of their own: urns, chests, shrines, gate.
export function thing(kind, extra) {
  const k = new Kit(9, G.lod), l = new Kit(9, G.lod), X = Math.PI / 2, I = { m: 'metal' }, W = { m: 'wood' };
  if (kind === 'urn') k.add(S.lathe('urn', [[0, 0], [.2, 0], [.22, .05], [.36, .3], [.36, .48], [.2, .66], [.17, .72], [.25, .8], [.23, .82], [.1, .66], [0, .6]], 10), 0x6e4f39, { tone: .06 }).add(S.ring(.05, 14), 0x4c8f80, { p: [0, .46, 0], r: [X, 0, 0], s: [.73, .73, .7] }).add(S.ring(.05, 14), 0x4c8f80, { p: [0, .54, 0], r: [X, 0, 0], s: [.62, .62, .5] }).add(S.ring(.09, 8), 0x6e4f39, { p: [.3, .62, 0], s: [.2, .26, .3] }).add(S.ring(.09, 8), 0x6e4f39, { p: [-.3, .62, 0], s: [.2, .26, .3] });
  if (kind === 'chest') { const s = extra ? 1.25 : 1, w = extra ? 0x552623 : 0x49321f, br = 0x97763a; for (let i = 0; i < 4; i++) k.add(S.box(), w, { p: [0, (.08 + i * .135) * s, 0], s: [1.06 * s, .125 * s, .68 * s], ...W }); for (const x of [-.47, 0, .47]) k.add(S.box(), br, { p: [x * s, .28 * s, 0], s: [.09 * s, .6 * s, .73 * s], ...I }); k.add(S.box(), br, { p: [0, .03 * s, 0], s: [1.12 * s, .07 * s, .74 * s], ...I }); for (let i = 0; i < 6; i++) k.add(S.ball(0), 0xc9a850, { p: [(i % 3 - 1) * .47 * s, (i < 3 ? .14 : .46) * s, .37 * s], s: .05 * s, ...I });
    l.add(S.cyl(12), w, { p: [0, 0, .35 * s], r: [0, 0, X], s: [.58 * s, 1.06 * s, .66 * s], ...W }); for (const x of [-.47, 0, .47]) l.add(S.cyl(12), br, { p: [x * s, 0, .35 * s], r: [0, 0, X], s: [.65 * s, .09 * s, .73 * s], ...I }); l.add(S.slab(), 0xc9a850, { p: [0, -.02, .72 * s], s: [.17 * s, .22 * s, .06], glow: .4, ...I }); }
  if (kind === 'shrine') { const c = extra; k.add(S.cyl(8), 0x5b5650, { p: [0, .1, 0], s: [1.6, .2, 1.6] }).add(S.cyl(8), 0x6b655c, { p: [0, .27, 0], s: [1.25, .16, 1.25] }).add(S.cyl(10, .75), 0x6b655c, { p: [0, .68, 0], s: [.56, .7, .56] }).add(S.ring(.12, 14), 0x5b5650, { p: [0, .98, 0], r: [X, 0, 0], s: [.5, .5, .7] }).add(S.cyl(10, 1.5), 0x6b655c, { p: [0, 1.12, 0], s: [.66, .2, .66] }); for (let i = 0; i < 4; i++) { const a = i * X + .78; k.add(S.limb(.5), 0x5b5650, { p: [Math.cos(a) * .42, 1.42, Math.sin(a) * .42], r: [-Math.sin(a) * -.2, 0, Math.cos(a) * -.2], s: [.13, .6, .13] }).add(S.skull(), 0xa99c7e, { p: [Math.cos(a) * .6, .28, Math.sin(a) * .6], r: [0, X - a, 0], s: [.2, .24, .22], m: 'bone' }); } l.add(S.oct(), c, { s: [.34, .6, .34], glow: 1.5 }); }
  if (kind === 'gate') { k.add(S.cyl(16), 0x4c4742, { p: [0, .05, 0], s: [3.3, .1, 3.3] }).add(S.ring(.045, 34), 0x4c8f80, { p: [0, .12, 0], r: [X, 0, 0], s: [2.95, 2.95, 1.2], glow: .25, ...I }); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; k.add(S.box(), i % 2 ? 0x5b5650 : 0x504b45, { p: [Math.cos(a) * 1.52, .13, Math.sin(a) * 1.52], r: [0, -a, 0], s: [.34, .24, .72], tone: .2 }); if (i % 3 === 0) k.add(S.spike(), 0x35302e, { p: [Math.cos(a) * 1.52, .5, Math.sin(a) * 1.52], s: [.14, .6, .14], ...I }); } l.add(S.cyl(16), 0x1d1a19, { p: [0, .13, 0], s: [2.55, .08, 2.55], ...I }); for (let i = 0; i < 7; i++) l.add(S.box(), 0x4a4541, { p: [-1.05 + i * .35, .21, 0], s: [.08, .08, 2.4 * Math.sqrt(1 - ((i - 3) / 3.7) ** 2)], ...I }); for (const z of [-.6, 0, .6]) l.add(S.box(), 0x4a4541, { p: [0, .24, z], s: [2.3 * Math.sqrt(1 - (z / 1.4) ** 2), .06, .1], ...I }); l.add(S.ring(.13, 12), 0x5a544e, { p: [0, .3, .0], r: [X - .2, 0, 0], s: .5, ...I }); }
  const mk = q => { if (!q.p.length) return null; const g = q.build(false), n = q.p.length / 3, L = new Float32Array(n * 3), D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { L[i * 3] = L[i * 3 + 1] = L[i * 3 + 2] = q.g[i]; D[i * 3] = D[i * 3 + 2] = .4; D[i * 3 + 1] = .8; } g.setAttribute('aLight', new THREE.BufferAttribute(L, 3)); g.setAttribute('aDir', new THREE.BufferAttribute(D, 3)); const m = new THREE.Mesh(g, themeMats(0).prop); m.castShadow = true; m.receiveShadow = true; return m; };
  const grp = new THREE.Group(), a = mk(k), b = mk(l); if (a) grp.add(a); if (b) grp.add(b); grp.lid = b;
  grp.lightUp = c => { for (const m of [a, b]) if (m) { const L = m.geometry.attributes.aLight, D = m.geometry.attributes.aDir, q = m === a ? k : l, d = c.dir; for (let i = 0; i < L.count; i++) { const n = .55 + .45 * q.n[i * 3 + 1], e = q.g[i]; L.setXYZ(i, c.r * n + e, c.g * n + e, c.b * n + e); if (d) D.setXYZ(i, d.x, d.y, d.z); } L.needsUpdate = D.needsUpdate = true; } };
  grp.dispose = () => { for (const m of [a, b]) if (m) m.geometry.dispose(); }; return grp;
}
