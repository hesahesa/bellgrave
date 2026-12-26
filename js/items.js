// Item generation, comparison and the hero's final stats.
import { clamp, fmtN } from './util.js';
import { treeSum } from './tree.js';
import { GEMS, fitGems, gemsOf, sockets } from './gems.js';
import { START_W, KIN, KIN_OF, varsOf, DEEP, LAST, below, RARITY, PLAIN, FINE, RARE, RELIC, CURSED, SET, SETS, setsFor, view, STATS, AFFIX, CURSES, SLOTS, CLASSES, WEAPONS, BASES, NAME_A, NAME_B, RELICS, BOONS } from './data.js';

let uid = 1;
export const setUid = n => { uid = Math.max(uid, n); };
export const weaponsOf = cls => Object.keys(WEAPONS).filter(k => WEAPONS[k].cls === cls);
export const relicsFor = cls => Object.keys(RELICS).filter(k => { const r = RELICS[k]; return r.base ? WEAPONS[r.base].cls === cls : !r.cls || r.cls === cls; });

export function rollRarity(rng, luck = 0, floor = 0, min = 0) {
  const l = 1 + luck / 100, w = [58 / l, 30, (9 + floor * 1.6) * l, (1.5 + floor * .45) * l, (1.4 + floor * .5) * l, (3.2 + floor * .9) * l];
  let i; for (let n = 0; n < 30; n++) { i = rng.weighted([0, 1, 2, 3, 4, 5], k => w[k]); if (i >= min) return i; } return Math.max(min, i);
}

// Weapon damage and armour both climb with item level.
export const weaponBase = il => 11 * Math.pow(1.26, il - 1);
export function makeItem(rng, { cls, ilvl, rarity, slot, base, relic, owned = [], have = [], set, steer = .65 }) {
  if (rarity === SET) { // lean toward a set already begun, and a slot of it still missing
    const n = {}; for (const i of have) if (i.set) (n[i.set] = n[i.set] || {})[i.slot] = 1; const began = Object.keys(n).filter(k => !SETS[k].cls || SETS[k].cls === cls);
    if (!set) { set = began.length && rng.chance(steer) ? rng.weighted(began, k => Object.keys(n[k]).length ** 1.5) : rng.pick(setsFor(cls)); const miss = SLOTS.filter(s => !(n[set] || {})[s]); if (!slot && miss.length) slot = rng.pick(miss); }
  }
  slot = slot || rng.weighted(SLOTS, s => s === 'weapon' ? 1.7 : 1);
  let r = rarity;
  if (r === RELIC && !relic) {
    let pool = relicsFor(cls).filter(k => !owned.includes(k)); const same = pool.filter(k => RELICS[k].slot === slot);
    if (same.length && rng.chance(.6)) pool = same; if (!pool.length) r = RARE; else relic = rng.pick(pool);
  }
  if (relic) { slot = RELICS[relic].slot; base = RELICS[relic].base || base; r = RELIC; }
  const it = { id: uid++, slot, rar: r, ilvl, plus: 0, aff: [] };
  if (slot === 'weapon') { it.base = base || rng.pick(weaponsOf(cls)); it.dmg = Math.round(weaponBase(ilvl) * rng.range(.9, 1.12) * (r === RELIC ? 1.12 : 1) * 10) / 10; }
  else it.base = base || BASES[slot][clamp(slot === 'armor' && cls === 'mage' ? 3 : slot === 'helm' && cls === 'mage' ? rng.pick([0, 3]) : rng.int(0, BASES[slot].length - 1), 0, 3)];
  if (slot === 'helm' || slot === 'armor' || slot === 'boots') it.arm = Math.round((slot === 'armor' ? 11 : 6) * Math.pow(1.3, ilvl - 1) * rng.range(.85, 1.15));
  const pool = AFFIX.filter(a => a.on.includes(slot) && (!a.cls || a.cls === cls)), used = {}, n = Math.max(rng.int(...RARITY[r].affix), slot === 'amulet' || slot === 'ring' ? 1 : 0), boost = r === CURSED ? 1.55 : 1;
  for (let i = 0; i < n; i++) { const c = pool.filter(a => !used[a.k]); if (!c.length) break; const a = rng.weighted(c, a => a.rare || 1); used[a.k] = 1; it.aff.push(rollAffix(rng, a, ilvl, boost)); }
  if (r === CURSED) it.curse = rng.int(0, CURSES.length - 1);
  if (relic) { it.relic = relic; it.name = RELICS[relic].name; }
  else if (r === SET) { it.set = set; it.name = SETS[set].name + (slot === 'weapon' ? ' ' + WEAPONS[it.base].name.toLowerCase().split(' ').pop() : ' ' + it.base.toLowerCase()); }
  else if (r >= RARE) it.name = rng.pick(NAME_A) + rng.pick(NAME_B[slot]);
  else { const b = slot === 'weapon' ? WEAPONS[it.base].name : it.base; it.name = r === FINE && it.aff[0] ? AFFIX.find(a => a.k === it.aff[0].k).a + ' ' + b.toLowerCase() : b; }
  return it;
}
export function rollAffix(rng, a, ilvl, boost = 1) {
  const v = rng.range(a.lo, a.hi) * (1 + a.g * (ilvl - 1)) * boost;
  return { k: a.k, v: Math.max(1, Math.round(v)) };
}
export function reforge(rng, it, idx, cls) {       // swap one line for a new one
  const boost = it.rar === CURSED ? 1.55 : 1, used = it.aff.map(a => a.k), pool = AFFIX.filter(a => a.on.includes(it.slot) && !used.includes(a.k) && (!a.cls || a.cls === cls));
  it.aff[idx] = rollAffix(rng, rng.weighted(pool, a => a.rare || 1), it.ilvl, boost * 1.1); it.forged = (it.forged || 0) + 1;
}
export const plusMul = it => 1 + .1 * (it.plus || 0);
export const baseName = it => it.slot === 'weapon' ? WEAPONS[it.base].name : it.base;
export const temperCost = it => Math.round((30 + it.ilvl * 14) * (1 + it.plus * .8));
export const reforgeCost = it => Math.round((24 + it.ilvl * 12) * (1 + (it.forged || 0) * .6));
export const price = it => Math.round([28, 60, 130, 330, 170, 210][it.rar] * (1 + it.ilvl * .13));
export const salvage = it => Math.round(RARITY[it.rar].salvage * (1 + it.ilvl * .12));
export const itemTint = it => RARITY[it.rar];

export function itemLines(it, cls) {
  const c = view(cls), m = plusMul(it), out = [];
  if (it.dmg) { const w = WEAPONS[it.base]; out.push({ t: `${fmtN(it.dmg * m * w.mult * .85)} to ${fmtN(it.dmg * m * w.mult * 1.15)} damage, ${(1 / w.time).toFixed(1)} per second`, base: 1 }); }
  if (it.arm) out.push({ t: `${fmtN(it.arm * m)} armour`, base: 1 });
  it.aff.forEach((a, i) => out.push({ t: STATS[a.k].t(scaled(a, m), c), i }));
  if (it.curse !== undefined) out.push({ t: CURSES[it.curse].t, curse: 1 });
  return out;
}
const scaled = (a, m) => a.k[0] === 's' && a.k.length === 2 ? a.v : Math.round(a.v * m);

// All numbers the fight code reads. `swap` previews another item in its slot.
export function computeStats(P, swap) {
  const c = CLASSES[P.cls], up = P.up || {}, s = { dmg: 0, as: 0, crit: c.crit, critd: 50, skill: 0, area: 0, life: 0, armor: c.armor, regen: 0, lok: 0, lokp: 0, leech: 0, ms: 0, cdr: 0, res: 0, burn: 0, chill: 0, shock: 0, bleed: 0, thorns: 0, gold: 0, luck: 0, s1: 0, s2: 0, s3: 0, lifep: 0, armorp: 0, evcd: 0, potion: 0, drain: 0, gearp: 0, flask: 0, bronze: 0, redraw: 0, min: 0, mlife: 0, tox: c.tox || 0 };
  const tr = treeSum(P.tree), tf = tr.f; for (const k in tr.s) s[k] += tr.s[k]; s.tf = tf; const gm = 1 + s.gearp / 100; let spared = tf.eater ? 1 : 0, worn = 0;
  const eq = { ...P.equip }; if (swap) eq[swap.slot] = swap;
  const gems = {}; const relics = {}, sets = {}; let w = null, wd = 0;
  for (const k of SLOTS) {
    const it = eq[k]; if (!it || (tf.one && (k === 'amulet' || k === 'ring'))) continue; const m = plusMul(it);
    if (k === 'weapon') { w = it; wd = it.dmg * m; }
    for (const g of gemsOf(it)) if (sockets(it)) gems[g.k] = Math.max(gems[g.k] || 0, g.r);
    if (it.arm) s.armor += it.arm * m;
    for (const a of it.aff) s[a.k] += scaled(a, m * gm) * (tf.one && k === 'weapon' ? 2 : 1);
    if (it.relic) { relics[it.relic] = 1; worn++; } if (it.set) sets[it.set] = (sets[it.set] || 0) + 1;
    if (it.curse !== undefined && !(spared-- > 0)) { const q = CURSES[it.curse]; if (q.pct) s[q.k + 'p'] += q.v * 100; else s[q.k] += q.v; }
  }
  for (const k in sets) if (sets[k] >= 2) for (const q in SETS[k].s) s[q] += SETS[k].s[q]; s.sets = sets;
  for (const k in P.boons) { const b = BOONS[k]; if (b && b.s) for (const q in b.s) s[q] += b.s[q] * P.boons[k]; }
  s.dmg += (up.might || 0) * 7 + (P.level - 1) * 5; s.luck += (up.fortune || 0) * 12; s.armor += (up.plate || 0) * 12; s.lifep += (up.vigor || 0) * 8;
  if (tf.bearer) { s.dmg += worn * 5; s.lifep += worn * 5; }
  s.maxLife = Math.max(20, Math.round((c.life * (1 + .07 * (P.level - 1)) + s.life) * Math.max(.3, 1 + s.lifep / 100)));
  s.armor = Math.max(0, s.armor * Math.max(0, 1 + s.armorp / 100));
  const fl = Math.min(P.floor || 0, LAST) + 1; s.red = clamp(s.armor / (s.armor + (70 + 34 * fl) * DEEP.arm ** below(P.floor || 0)), 0, .72);
  s.weapon = w ? w.base : START_W[P.cls]; s.wt = WEAPONS[s.weapon]; s.wd = wd || 8;
  s.crit = tf.calm ? 0 : clamp(s.crit, 0, 85); s.cdr = clamp(s.cdr, -30, 55); s.ms = clamp(s.ms, -30, 40); s.leech = Math.min(s.leech, 12);
  s.speed = c.ms * (1 + s.ms / 100); s.time = s.wt.time / (1 + s.as / 100); s.mul = 1 + s.dmg / 100; s.areaM = 1 + s.area / 100;
  s.relics = relics; s.gems = gems; s.gemN = Object.keys(gems).length; let gk = 0; for (const k in gems) gk += GEMS[k].est * [1, 1.35, 1.8][gems[k] - 1];
  // Two headline numbers for comparing gear: damage per second and how much punishment you can take.
  const dot = tf.offer ? 3 : 1, critM = (tf.breath ? .75 : 1) * (1 - s.crit / 100) + s.crit / 100 * (1 + s.critd / 100 + (tf.breath ? 1 : 0) + s.bleed / 100 * .6 * dot), proc = (tf.offer ? .7 : 1) + s.burn / 100 * .8 * dot + s.shock / 100 * .5 + s.chill / 100 * .35 + s.tox / 100 * .9 * (tf.venom ? 2 : 1) * (tf.slowv ? 1.25 : 1);
  const basic = s.wd * s.wt.mult / s.time * critM * proc * (1 + gk), sk = s.wd * 1.5 * (1 + s.skill / 100) * (1 + s.cdr / 160 + s.res / 220) * (1 + (s.s1 + s.s2 + s.s3) * .07) * critM * (1 + s.area / 250);
  s.dps = (basic * (1 + s.area / 400) + sk) * s.mul;
  if (P.cls === 'necro') { const v = varsOf('necro')[0], q = KIN[KIN_OF[v]]; s.kin = s.wd * (v === 2 ? q.mult * 1.5 : q.mult * 4) / q.time * (1 + s.min / 100) * (1 + s.skill / 100) * (1 + s.s1 * .25) * (1 + s.as / 200) * (1 + s.crit / 100 * (.5 + s.critd / 100)) * (tf.crown ? 1.5 : 1) * s.mul * .7 * (1 + gk / 4); s.dps = s.dps * (tf.crown ? .7 : 1) + s.kin; }
  s.tough = s.maxLife / (1 - s.red) * (1 + s.leech * .03 + s.lok * .006 + s.lokp * .05 + s.regen * .012 + s.ms * .003 + s.thorns * .001 + (s.weapon === 'scythe' ? .25 : 0)) * (1 + s.mlife * .0015);
  return s;
}
// How an item would change the hero: percent damage, percent toughness, and one verdict.
export function compare(P, it) {
  const a = computeStats(P), f = sockets(it) ? fitGems(P, it) : null, b = computeStats(P, f ? { ...it, gems: f.set } : it), d = (b.dps / a.dps - 1) * 100, t = (b.tough / a.tough - 1) * 100, old = P.equip[it.slot];
  const worth = q => { let v = 0; for (const k in q.sets) v += q.sets[k] >= 4 ? 24 : q.sets[k] === 3 ? 5 : q.sets[k] === 1 ? 1.5 : 0; return v; };
  const extra = (sockets(it) - sockets(old)) * 2 + worth(b) - worth(a) + (it.relic ? 9 : 0) - (old && old.relic ? 9 : 0) + ((sum(it, 'luck') - sum(old, 'luck')) + (sum(it, 'gold') - sum(old, 'gold')) * .5) * .12;
  return { d, t, score: d + t * .85 + extra, old };
}
const sum = (it, k) => it ? it.aff.reduce((a, x) => a + (x.k === k ? x.v : 0), 0) : 0;
export function starter(rng, cls, armory) {
  const base = START_W[cls];
  const w = makeItem(rng, { cls, ilvl: 1, rarity: armory || 0, slot: 'weapon', base: armory ? undefined : base });
  if (!armory) { w.aff = []; w.dmg = 11; w.name = 'Worn ' + WEAPONS[base].name.toLowerCase(); } return w;
}

// An heirloom goes back to the first floors, so it is brought down to their size.
export function shrink(it) {
  const o = JSON.parse(JSON.stringify(it)), il = it.ilvl, k = Math.pow(1.26, Math.max(0, il - 3)); o.ilvl = Math.min(il, 3); o.plus = 0; if (o.dmg) o.dmg = Math.round(o.dmg / k * 10) / 10; if (o.arm) o.arm = Math.round(o.arm / k);
  if (il > 8) for (const a of o.aff) { const g = AFFIX.find(q => q.k === a.k).g; a.v = Math.max(1, Math.round(a.v * (1 + g * 7) / (1 + g * (il - 1)))); } return o;
}
