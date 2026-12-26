// Small maths and random helpers shared by every module.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const dist2 = (ax, az, bx, bz) => { const x = ax - bx, z = az - bz; return x * x + z * z; };
export const dist = (ax, az, bx, bz) => Math.sqrt(dist2(ax, az, bx, bz));
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const smooth = t => t * t * (3 - 2 * t);
export const easeOut = t => 1 - (1 - t) * (1 - t);

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  const f = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (a, b) => a + (b - a) * f();
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1));
  f.pick = a => a[Math.floor(f() * a.length)];
  f.chance = p => f() < p;
  f.weighted = (list, w) => { let t = 0; for (const x of list) t += w(x); let r = f() * t; for (const x of list) { r -= w(x); if (r <= 0) return x; } return list[list.length - 1]; };
  f.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}
// Combat rolls that need no seed.
export const R = makeRng((Date.now() ^ (Math.random() * 1e9)) >>> 0);
// Big numbers stay short: 9400, 12.4k, 3.1m.
export const fmtN = v => { v = Math.round(v); return v < 1e4 ? String(v) : v < 1e6 ? (v < 1e5 ? (v / 1e3).toFixed(1).replace('.0', '') : Math.round(v / 1e3)) + 'k' : v < 1e9 ? (v < 1e8 ? (v / 1e6).toFixed(1).replace('.0', '') : Math.round(v / 1e6)) + 'm' : Math.round(v / 1e8) / 10 + 'b'; };
export const fmtTime = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
