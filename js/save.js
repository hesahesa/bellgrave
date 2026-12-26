// Progress lives on this device. If storage is blocked the game still runs, and says so.
import { convertOld, clean } from './tree.js';
import { UPGRADES, CLASSES } from './data.js';
const KEY = 'bellgrave.v1', RUN = 'bellgrave.run.v1';
export const store = { ok: true };
const mem = {};
function read(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : mem[k] || null; } catch { store.ok = false; return mem[k] || null; } }
function write(k, v) { mem[k] = v; try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch { store.ok = false; return false; } }
try { localStorage.setItem('bellgrave.t', '1'); localStorage.removeItem('bellgrave.t'); } catch { store.ok = false; }

const fresh = () => ({ v: 1, bronze: 0, up: {}, runs: 0, wins: 0, best: 0, bestTime: 0, kills: 0, relics: {}, heirloom: null, goods: {}, vars: {}, lastB: null, deep: {}, bestBy: null, toll: 1, maxToll: 1, cls: 'warrior', seenHelp: false, set: { sound: 1, music: 1, shake: 1, auto: 0, quality: 'auto', big: 0 } });
export function loadMeta() { const r = read(KEY), f = fresh(), m = r && r.v === 1 ? { ...f, ...r, set: { ...f.set, ...r.set } } : f; if (!m.tree) { convertOld(m, UPGRADES); if (r) write(KEY, m); } clean(m.tree); if (!m.deep || typeof m.deep !== 'object') m.deep = {}; if (!m.vars || typeof m.vars !== 'object') m.vars = {}; for (const c in CLASSES) m.vars[c] = [0, 1, 2].map(i => { const v = (m.vars[c] || [])[i]; return v === 1 || v === 2 ? v : 0; }); return m; }
export const saveMeta = m => write(KEY, m);
export const loadRun = () => read(RUN);
export const saveRun = r => write(RUN, r);
export const clearRun = () => write(RUN, null);
// Keeps progress through a page update even where storage is blocked.
export const hotState = () => ({ m: mem[KEY] || null, r: mem[RUN] || null });
export function hotLoad(d) { if (!d || store.ok) return; if (d.m) mem[KEY] = d.m; if (d.r) mem[RUN] = d.r; }
// Moving house: everything there is, and putting it in place of what is here. The replaced save stays in a drawer, one deep.
const OLD = 'bellgrave.old.v1';
export const rawSave = meta => ({ m: JSON.parse(JSON.stringify(meta)), r: loadRun() });
export const oldSave = () => read(OLD);
export function putSave(m, r) { const was = { m: read(KEY), r: read(RUN) }; write(OLD, was.m && (was.m.runs || was.r) ? was : null); const ok = write(KEY, m) && write(RUN, r || null); if (!ok && store.ok) { write(KEY, was.m); write(RUN, was.r); } return ok || !store.ok; }
