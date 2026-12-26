// Gems: ten stones that change what a basic attack does. Rules, sockets and the pouch; items.js counts them, ui.js shows them.
import { R } from './util.js';
import { play } from './audio.js';

// v = strength at each of the three grades, as a share of the attack. est = what the stone adds to the damage number, for comparing gear.
export const GEMS = {
  opal: { name: 'Twin opal', icon: 'twin', hex: 0xa8c8e8, v: [.45, .6, .78], est: .12, d: p => `Your attacks also strike behind you for ${p}% damage.` },
  agate: { name: 'Splinter agate', icon: 'fork', hex: 0xd89a5a, v: [.5, .66, .88], est: .15, d: p => `Every third attack forks: it also strikes to both sides for ${p}% damage.` },
  jet: { name: 'Crescent jet', icon: 'arc', hex: 0x9a8ac8, v: [.7, .95, 1.25], est: .14, d: p => `Every fourth attack throws a pale blade across the room for ${p}% damage.` },
  pearl: { name: 'Hollow pearl', icon: 'echo', hex: 0xe8dcc8, v: [.17, .23, .31], est: .15, d: p => `Half a second later, each attack lands again where it struck, for ${p}% damage.` },
  lode: { name: 'Lodestone', icon: 'pull', hex: 0x8a94a4, v: [3, 4, 5], est: .1, raw: 1, d: p => `Your attacks drag foes within ${p} paces toward the one you hit.` },
  moth: { name: 'Moth quartz', icon: 'moth', hex: 0xb8e0a0, v: [.42, .57, .76], est: .14, d: p => `Every second attack frees a pale moth. It hunts another foe for ${p}% damage.` },
  amber: { name: 'Candle amber', icon: 'flame', hex: 0xffa040, v: [.15, .2, .27], est: .17, d: p => `Every fifth attack sets the floor burning for 3 seconds. It does ${p}% damage about twice a second.` },
  salt: { name: 'Grave salt', icon: 'salt', hex: 0xc8e4e0, v: [.8, 1.1, 1.5], est: .06, raw: 1, d: p => `Every fifth hit on a foe holds it in place for ${p} seconds. Bosses are only slowed.` },
  bell: { name: 'Bell stone', icon: 'bell', hex: 0x5fc0a8, v: [.65, .9, 1.2], est: .08, d: p => `Every sixth attack rings out and throws back all foes near you for ${p}% damage.` },
  carn: { name: 'Red carnelian', icon: 'burst', hex: 0xe05a4a, v: [.85, 1.15, 1.55], est: .1, d: p => `Foes killed by your attacks burst, hurting those around them for ${p}% damage.` },
}, GEM_KEYS = Object.keys(GEMS), GRADE = ['Rough', 'Cut', 'Flawless'];
export const gemText = g => { const q = GEMS[g.k], v = q.v[g.r - 1]; return q.d(q.raw ? v : Math.round(v * 100)); };
export const gemColor = k => '#' + GEMS[k].hex.toString(16).padStart(6, '0');
export const gemPrice = (g, lvl) => Math.round([55, 130, 320][g.r - 1] * (1 + lvl * .13));
// A weapon has one socket, or two from Rare up. An amulet has one. Items from older saves follow the same rule.
export const sockets = it => !it ? 0 : it.slot === 'weapon' ? (it.rar >= 2 ? 2 : 1) : it.slot === 'amulet' ? 1 : 0;
export const gemsOf = it => ((it && it.gems) || []).filter(Boolean);
const SLOT2 = ['weapon', 'amulet'];
// Which gems `it` would hold once worn: what the old piece held moves over, best first, one of each kind across all gear.
export function fitGems(P, it) {
  const n = sockets(it); if (!n) return { set: [], out: [] }; const old = P.equip[it.slot], other = SLOT2.filter(s => s !== it.slot).flatMap(s => gemsOf(P.equip[s])), set = [], out = [];
  for (const g of [...gemsOf(old === it ? null : old), ...gemsOf(it)].sort((a, b) => b.r - a.r)) (set.length < n && !set.some(q => q.k === g.k) && !other.some(q => q.k === g.k) ? set : out).push(g); return { set, out };
}
export const worn = P => SLOT2.flatMap(s => { const it = P.equip[s]; return Array.from({ length: sockets(it) }, (_, i) => ({ slot: s, i, it, g: (it.gems && it.gems[i]) || null })); });

export const GemMixin = {
  pouch() { return this.run.gems || (this.run.gems = []); },
  spill(it) { if (it && it.gems) { this.pouch().push(...gemsOf(it)); delete it.gems; } },     // before an item is broken down
  newGem(bonus = 0) { const r = this.run, dn = Math.max(0, r.floor - 6), have = [...gemsOf(r.equip.weapon), ...gemsOf(r.equip.amulet), ...this.pouch()].map(g => g.k), fresh = GEM_KEYS.filter(k => !have.includes(k)); return { k: R.pick(fresh.length && R.chance(.7) ? fresh : GEM_KEYS), r: R.chance(Math.min(.75, bonus + dn * .09)) ? (R.chance(Math.min(.35, dn * .03)) ? 3 : 2) : 1 }; },
  dropGem(x, z, bonus) { this.run.gem1 = 1; this.drop(x, z, { gem: this.newGem(bonus) }); },
  takeGem(g) { this.pouch().push(g); play('gem'); this.run.gemNew = 1; this.ui.foundGem(g); },
  gemPlace(g) { const w = worn(this.run), same = w.find(q => q.g && q.g.k === g.k); return same ? (same.g.r < g.r ? same : null) : w.find(q => !q.g) || null; }, // where a tap would put it: an empty socket, or over a weaker one of its kind
  setGem(g, at) { // from the pouch into a socket; whatever was there goes back
    const p = this.pouch(), i = p.indexOf(g), w = worn(this.run), same = w.find(q => q.g && q.g.k === g.k); at = same || at || this.gemPlace(g); at = at && w.find(q => q.slot === at.slot && q.i === at.i); if (i < 0 || !at) return false;
    p.splice(i, 1); const it = at.it; it.gems = Array.from({ length: sockets(it) }, (_, j) => (it.gems && it.gems[j]) || null); if (it.gems[at.i]) p.push(it.gems[at.i]); it.gems[at.i] = g; play('equip'); this.refresh(); return true;
  },
  pullGem(at) { const q = worn(this.run).find(q => q.slot === at.slot && q.i === at.i); if (!q || !q.g) return; q.it.gems[q.i] = null; this.pouch().push(q.g); play('tap'); this.refresh(); },
  feedGem(g, food) { const p = this.pouch(), i = p.indexOf(food); if (i < 0 || food === g || g.r > 2 || food.r !== g.r) return false; p.splice(i, 1); g.r++; play('block'); play('gem'); this.refresh(); return true; }, // grinds one stone up to improve another of the same grade
  moveGems(it, old) { const { set, out } = fitGems(this.run, it); if (old) delete old.gems; delete it.gems; if (set.length) it.gems = Array.from({ length: sockets(it) }, (_, i) => set[i] || null); if (out.length) { this.pouch().push(...out); this.ui.toast(`${GEMS[out[0].k].name}${out.length > 1 ? ' and one more' : ''} went back to your pouch`, 1800); } },

  // ---- In a fight -------------------------------------------------------------------------------------
  // Called once for each real attack: never for echoes, twins, shadows or what the gems themselves throw out.
  gemAttack(y) {
    const s = this.stats, G = s.gems, H = this.hero, W = s.wt.mult, ar = s.areaM, n = H.gemN = (H.gemN || 0) + 1, wide = s.weapon === 'censer' || s.weapon === 'sickles' ? .5 : 1, v = k => GEMS[k].v[G[k] - 1], O = { proc: 1, gem: 1 };
    H.gemF = { pearl: G.pearl, lode: G.lode, amber: G.amber && n % 5 === 0 };
    if (G.opal) this.later(.05, () => this.gemStrike(y + Math.PI, v('opal') * wide));
    if (G.agate && n % 3 === 0) { const a = s.wt.time > .7 || this.reach() < 4 ? .95 : .42; this.later(.06, () => { this.gemStrike(y + a, v('agate') * wide); this.gemStrike(y - a, v('agate') * wide); }); }
    if (G.jet && n % 4 === 0) { this.shot({ x: H.x + Math.sin(y) * .7, z: H.z + Math.cos(y) * .7, yaw: y, v: 13, dmg: W * v('jet'), r: 1 * ar, life: .75, pierce: 99, look: 'wave', c: GEMS.jet.hex, kb: 1.5, ...O }); play('swing'); }
    if (G.moth && n % 2 === 0) this.moth(H.x, H.z, W * v('moth'), O);
    if (G.bell && n % 6 === 0) { this.boom(H.x, H.z, 3.3 * ar, W * v('bell'), { ...O, kb: 6, stag: .3 }, GEMS.bell.hex); play('bronze'); }
  },
  gemStrike(y, k) { const H = this.hero; if (this.state !== 'play' || H.dash) return; const keep = H.yaw; H.yaw = y; this.twinK = k; this.gemK = 1; this.strike(true); this.twinK = this.gemK = 0; H.yaw = keep; },
  moth(x, z, dmg, o) { if (this.near(x, z, 10).length) this.shot({ x, z, yaw: this.hero.yaw + R.range(1.2, 2.2) * (R.chance(.5) ? 1 : -1), v: 9.5, dmg, r: .3, life: 1.5, look: 'moth', c: GEMS.moth.hex, turn: 7, any: 1, kb: .4, ...o }); },
  gemHit(f) { // the first foe an attack touches carries the stones that work on impact
    const H = this.hero, s = this.stats, G = s.gems, F = H.gemF || {}, W = s.wt.mult, v = k => GEMS[k].v[G[k] - 1], x = f.x, z = f.z;
    if (F.pearl && G.pearl) { F.pearl = 0; this.gemPearl(x, z, W * v('pearl'), { proc: 1, gem: 1 }); }
    if (F.lode && G.lode) { F.lode = 0; if (!(H.lodeT > this.t)) { H.lodeT = this.t + .3; this.gemPull(x, z, v('lode')); } }
    if (F.amber && G.amber) { F.amber = 0; this.zone({ kind: 'fire', x, z, r: 1.4 * s.areaM, dur: 3, dmg: W * v('amber'), own: 1 }); }
    if (G.salt) this.gemSalt(f, 1);
  },
  gemPearl(x, z, m, o) { this.later(.5, () => { const r = 1.5 * this.stats.areaM; this.fx.ring(x, z, r, GEMS.pearl.hex, .28, .7); for (const f of this.near(x, z, r)) this.hit(f, m, { ...o, kb: 0, quiet: 1 }); }); },
  gemPull(x, z, r) { this.drag(x, z, r, .24); this.fx.ring(x, z, r * .8, GEMS.lode.hex, .22, .35); },
  gemSalt(f, n) { if (f.dead || !this.stats.gems.salt) return; f.salt = (f.salt || 0) + n; if (f.salt < 5) return; f.salt = 0; const t = GEMS.salt.v[this.stats.gems.salt - 1]; if (f.boss) f.mire = Math.max(f.mire || 0, t); else f.root = Math.max(f.root || 0, t * (f.elite ? .6 : 1)); this.fx.burst(f.x, .3, f.z, 8, GEMS.salt.hex, { sp: 2.4, up: 3, s: .16 }); },
  // Every fourth blow of the raised dead uses one of the hero's gems, each in turn.
  gemKin(k, f) {
    const G = this.stats.gems, ks = Object.keys(G); k.blows = (k.blows || 0) + 1; if (!ks.length || k.blows % 4) return; const q = ks[(k.gi = (k.gi || 0) + 1) % ks.length], v = GEMS[q].v[G[q] - 1], M = this.kinPow(k), O = { proc: 1, kin: 1, gem: 1, fx: k.x, fz: k.z }, y = Math.atan2(f.x - k.x, f.z - k.z), bit = a => this.shot({ x: k.x, z: k.z, yaw: y + a, v: 15, dmg: M * v, r: .3, life: .45, look: 'shard', c: GEMS[q].hex, pierce: 1, kb: 1, ...O });
    if (q === 'opal') bit(Math.PI); if (q === 'agate') { bit(.5); bit(-.5); } if (q === 'jet') this.shot({ x: k.x, z: k.z, yaw: y, v: 13, dmg: M * v, r: .8, life: .5, pierce: 99, look: 'wave', c: GEMS.jet.hex, kb: 1, ...O }); if (q === 'pearl') this.gemPearl(f.x, f.z, M * v * 2, O); if (q === 'lode') this.gemPull(f.x, f.z, v); if (q === 'moth') this.moth(k.x, k.z, M * v, O);
    if (q === 'amber') this.zone({ kind: 'fire', x: f.x, z: f.z, r: 1.1, dur: 2, dmg: M * v, own: 1 }); if (q === 'salt') this.gemSalt(f, 5); if (q === 'bell') this.boom(k.x, k.z, 2.3, M * v, { ...O, kb: 4, stag: .2 }, GEMS.bell.hex); if (q === 'carn') this.boom(f.x, f.z, 1.7, M * v * .6, { ...O, kb: 1 }, GEMS.carn.hex);
  },
};
