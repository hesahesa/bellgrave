// Carries all progress to another address as one line of text, and takes such a line back in only when every part of it checks out.
import { rawSave, putSave, loadMeta } from './save.js';
import { computeStats, itemLines, baseName } from './items.js';
import { CLASSES, SLOTS, RARITY, RELICS, SETS, CURSES, BOONS, floorDef } from './data.js';
import { GEMS } from './gems.js';
import { points } from './tree.js';
const HEAD = 'BELL1';
const pack = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unpack = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36).padStart(7, '0'); };
const pipe = async (b, T, way) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new T(way))).arrayBuffer());
export async function makeCode(meta) {
  let b = new TextEncoder().encode(JSON.stringify({ ...rawSave(meta), at: Date.now() })), z = 'p'; try { b = await pipe(b, CompressionStream, 'deflate-raw'); z = 'z'; } catch {}
  const s = z + pack(b); return `${HEAD}.${s}.${sum(s)}`;
}
const no = m => { throw new Error(m); };
// Plain data only: no markup in any text, no odd keys, no broken numbers.
function plain(v, d = 0) {
  if (d > 12) no('deep'); if (v === null || typeof v === 'boolean') return; if (typeof v === 'number') { if (!isFinite(v)) no('number'); return; }
  if (typeof v === 'string') { if (/[<>"&`]/.test(v) || v.length > 400) no('text'); return; }
  if (Array.isArray(v)) return v.forEach(x => plain(x, d + 1)); for (const k of Object.keys(v)) { if (/[<>"&`]|^__proto__$|^constructor$|^prototype$/.test(k)) no('key'); plain(v[k], d + 1); }
}
const item = (it, cls) => { if (!it) return; if (!SLOTS.includes(it.slot) || !RARITY[it.rar] || !Array.isArray(it.aff) || typeof it.name !== 'string' || !baseName(it) || (it.relic && !RELICS[it.relic]) || (it.set && !SETS[it.set]) || (it.curse !== undefined && !CURSES[it.curse]) || (it.gems || []).some(g => !GEMS[g.k])) no('item'); itemLines(it, cls); };
export async function readCode(text) {
  const s = String(text).replace(/\s+/g, ''), m = s.match(/BELL(\d+)\.([zp][\w-]+)\.([a-z0-9]{7})/); if (!m) return { err: /^BELL|BELL\d/.test(s) ? 'cut' : 'none' };
  if (m[1] !== '1') return { err: 'new' }; if (sum(m[2]) !== m[3]) return { err: 'cut' };
  let d; try { let b = unpack(m[2].slice(1)); if (m[2][0] === 'z') b = await pipe(b, DecompressionStream, 'deflate-raw'); d = JSON.parse(new TextDecoder().decode(b)); } catch { return { err: 'cut' }; }
  try {
    plain(d); const q = d.m, r = d.r || null; if (!q || q.v !== 1 || !CLASSES[q.cls] || typeof q.set !== 'object') no('save'); if (q.heirloom) item(q.heirloom.item, q.heirloom.cls);
    if (r) { if (!CLASSES[r.cls] || !(r.floor >= 0) || !floorDef(r.floor) || !Array.isArray(r.bag) || Object.keys(r.boons || {}).some(k => !BOONS[k]) || (r.gems || []).some(g => !GEMS[g.k])) no('run'); for (const it of [...r.bag, ...Object.values(r.equip), ...(r.stk || [])]) item(it, r.cls); const st = computeStats(r); if (!isFinite(st.dps) || !isFinite(st.maxLife)) no('stats'); }
    return { m: q, r, at: +d.at || 0 };
  } catch { return { err: 'new' }; }
}
// In words, so the player sees what a code or this device holds before anything is replaced.
export function describe(m, r) {
  const best = Math.max(0, m.best || 0), L = [`${m.runs || 0} run${m.runs === 1 ? '' : 's'}, ${m.wins || 0} won`, `${m.tree ? points(m.tree) : 0} skill points, ${m.bronze || 0} bronze`]; if (best) L.push(`Deepest floor ${best}`);
  L.push(r ? `A run in progress: ${CLASSES[r.cls].name.toLowerCase()}, level ${r.level}, floor ${r.floor + 1}` : 'No run in progress'); return L;
}
export function takeIn(meta, d) { if (!putSave(d.m, d.r)) return false; const n = loadMeta(); for (const k of Object.keys(meta)) delete meta[k]; Object.assign(meta, n); return true; }
