// The skill web: a rose window of 154 nodes shared by every class, and two small side windows of 21 that belong to one class each.
// Layout, rules and lasting points; no drawing here.
import { TAU } from './util.js';

// Twelve petals. a, b, c = the three small bonuses that make up a petal; m and n = its two named nodes.
const PETALS = [
  { name: 'Blade', color: '#b5403a', icon: 'sword', a: { dmg: 3 }, b: { lifep: 2 }, c: { dmg: 2, as: 1 }, m: ['follow', 'Follow through', 'Every third basic attack hits 35% harder', {}], n: ['stand', 'Stand fast', 'After half a second of standing still: +12% damage and 8% less damage taken', {}] },
  { name: 'Blood', color: '#8f2438', icon: 'heart', a: { lifep: 3 }, b: { lok: 2 }, c: { leech: 1, lifep: 1 }, m: ['harvest', 'Red harvest', 'Each kill heals 2% of your life', { lokp: 2 }], n: ['flask', 'Deeper flask', '+1 flask, and flasks heal 15% more', { potion: .15, flask: 1 }] },
  { name: 'Fortune', color: '#b8923a', icon: 'coin', a: { luck: 8 }, b: { gold: 12 }, c: { luck: 5, lifep: 2 }, m: ['robber', 'Grave robber', 'Chests hold one more item', { luck: 8 }], n: ['eye', 'Sharp eye', 'Plain items never drop. The worst you find is Fine', {}] },
  { name: 'Wound', color: '#a2543c', icon: 'eye', a: { crit: 2 }, b: { critd: 7 }, c: { bleed: 10 }, m: ['vein', 'Open vein', 'Bleeding foes take 10% more damage', { bleed: 20 }], n: ['stroke', 'Killing stroke', 'A critical hit on a foe below 15% life kills it. Bosses are spared', { crit: 2 }] },
  { name: 'Hunt', color: '#7a8b3c', icon: 'bow', a: { as: 2 }, b: { dmg: 2 }, c: { as: 1, crit: 1 }, m: ['far', 'Long draw', '+12% damage to foes more than five paces away', {}], n: ['again', 'Another arrow', 'Basic attacks have a 10% chance to strike twice', {}] },
  { name: 'Wind', color: '#4d9a7c', icon: 'boot', a: { ms: 2 }, b: { evcd: 6 }, c: { ms: 1, dmg: 1 }, m: ['step', 'Second step', '+1 evade charge', {}], n: ['slip', 'Slipstream', '+15% damage for 3 seconds after an evade', {}] },
  { name: 'Craft', color: '#8a7660', icon: 'anvil', a: { gearp: 2 }, b: { armorp: 5 }, c: { gearp: 1, gold: 6 }, m: ['smith', 'Smith\'s ear', 'The smith charges 30% less and can temper gear to +7', {}], n: ['master', 'Masterwork', 'Every bonus on your gear is 8% stronger', { gearp: 8 }] },
  { name: 'Weather', color: '#4a86a8', icon: 'frost', a: { chill: 4 }, b: { shock: 4 }, c: { chill: 2, shock: 2 }, m: ['brittle', 'Brittle', 'Frozen foes take 18% more damage', { chill: 4 }], n: ['conduct', 'Conductor', 'Your lightning arcs to two more foes', { shock: 5 }] },
  { name: 'Study', color: '#5a5fa8', icon: 'book', a: { skill: 4 }, b: { res: 6 }, c: { cdr: 2 }, m: ['well', 'Deep well', 'Skills cost 15% less', {}], n: ['words', 'Old words', '+1 rank to all three skills', { s1: 1, s2: 1, s3: 1 }] },
  { name: 'Ember', color: '#c06428', icon: 'flame', a: { burn: 5 }, b: { area: 3 }, c: { burn: 3, skill: 2 }, m: ['slow', 'Slow fire', 'Burns and bleeds last two seconds longer, and poison deals 25% more', {}], n: ['kindle', 'Kindling', 'Burning foes have a 35% chance to explode when they die', { burn: 8 }] },
  { name: 'Reliquary', color: '#8a4a8c', icon: 'amulet', a: { dmg: 1, lifep: 2 }, b: { luck: 6 }, c: { gearp: 1, skill: 2 }, m: ['bearer', 'Relic bearer', '+5% damage and +5% life for each relic you wear', {}], n: ['eater', 'Curse eater', 'The first cursed piece you wear has no curse', {}] },
  { name: 'Iron', color: '#6b7682', icon: 'shield', a: { armor: 6 }, b: { thorns: 5 }, c: { armorp: 4, lifep: 1 }, m: ['barbs', 'Barbs', 'Your thorns strike every foe near you', { thorns: 8 }], n: ['line', 'Hold the line', 'Take 3% less damage for each foe close to you, up to 15%', {}] },
];
// The rim: gap g lies between petal g and g + 1. Big nodes change a rule and ask for something back.
const RIM = [
  ['price', 'Blood price', 'Skills cost life and nothing else', {}, 1, 'heart'],
  ['second', 'Second toll', 'Once per run, rise again with half your life', {}, 0, 'skull'],
  ['few', 'Few and fine', 'Every item you find is Rare or better, but only half as many drop', {}, 1, 'chest'],
  ['breath', 'One breath', 'Critical hits deal another 100% damage. All other hits deal 25% less', {}, 1, 'eye'],
  ['still', 'Never still', '+24% damage while you move, 20% less while you stand', {}, 1, 'haste'],
  ['fourth', 'Fourth path', 'Choose from four boons and not three', {}, 0, 'book'],
  ['one', 'One true blade', 'The bonuses on your weapon count twice. Your amulet and ring give nothing', {}, 1, 'sword'],
  ['calm', 'Dead calm', 'Two chills freeze a foe and not four. You never land critical hits', { chill: 10 }, 1, 'frost'],
  ['offer', 'Burnt offering', 'Burns and bleeds deal three times as much, and poison twice. Direct hits deal 30% less', { burn: 10 }, 1, 'flame'],
  ['tithe', 'Tithe', '+25% bell bronze, and redraw your boon choices once per run', { bronze: 25, redraw: 1 }, 0, 'bell'],
  ['dry', 'Dry flask', '+30% damage, but flasks heal nothing', {}, 1, 'cracked'],
  ['rock', 'Immovable', 'Take 18% less damage and double your armour. Evade returns half as fast', { armorp: 100 }, 1, 'shield'],
];
const HEART = ['heart', 'Heart of the bell', 'Every 12 seconds in a fight the bell tolls, hurting and stunning foes near you. Your skills return 15% slower', { cdr: -15 }, 1, 'bell'];
// The side windows. Each hangs off the rim, holds its class's door at its heart, and opens to nobody else.
export const WINGS = [
  { cls: 'assassin', name: 'Shadow', color: '#7a4fa6', icon: 'daggers', side: -1, gate: 'o0', p: { tox: 5 }, q: [{ critd: 6 }, { tox: 4, ms: 1 }, { crit: 2 }], bridge: { tox: 5, lifep: 2 },
    tips: [['bad', 'Bad blood', 'When a poisoned foe dies, half its poison passes to the nearest foe', { tox: 5 }, 1, 'burst'], ['venom', 'Nothing but venom', 'Poison is twice as strong. Direct hits deal 35% less', {}, 2, 'vial'], ['spine', 'Twist the knife', 'Hits from behind deal 15% more', {}, 1, 'behind'], ['clean', 'One clean cut', 'Strikes from hiding deal another 120%', { lifep: -15 }, 2, 'redline'], ['soles', 'Soft soles', 'Hiding lasts one second longer', { ms: 2 }, 1, 'boot']],
    extra: [['slowv', 'Patient venom', 'Poison deals 25% more, over a longer time', {}, 1, 'hour'], ['breathless', 'Stolen breath', 'A strike from hiding gives back 25 nerve and your evade', {}, 1, 'haste']] },
  { cls: 'necro', name: 'Graves', color: '#5f8a3e', icon: 'skull', side: 1, gate: 'o6', p: { min: 4 }, q: [{ mlife: 6 }, { min: 3, lifep: 1 }, { res: 6 }], bridge: { min: 4, lifep: 2 },
    tips: [['soil', 'Grave soil', 'Your dead mend 3% of their life every second', { mlife: 5 }, 1, 'heart'], ['crown', 'Throne of bones', 'Your dead deal 50% more damage. You deal 30% less', {}, 2, 'giant'], ['wall', 'Shoulder to shoulder', 'Take 4% less damage for each of your dead near you, up to 20%', {}, 1, 'shield'], ['rush', 'Restless ground', 'Raising calls two at a time and they burst when they fall, but they last only 15 seconds', {}, 2, 'burst'], ['shovel', 'Second shovel', 'One more of your dead can stand at once. A giant grows 30% stronger and tougher', {}, 1, 'raise']],
    extra: [['led', 'Well led', 'Your dead strike 15% faster', {}, 1, 'haste'], ['last', 'Last order', 'When one of your dead falls, the others hit 30% harder for 4 seconds', { min: 5 }, 1, 'oath']] },
];
export const START = { warrior: 's0', ranger: 's4', mage: 's8', necro: 'w1s', assassin: 'w0s' };
export const PET = [];                     // petals and side windows together: NODES[id].petal points here

// kind: 0 small, 1 named, 2 big, 3 class start
export const NODES = {}; export const EDGES = [];
const at = (id, r, deg, kind, s, o = {}) => { const a = (deg - 90) / 360 * TAU; NODES[id] = { id, x: Math.cos(a) * r, y: Math.sin(a) * r, r, deg, kind, s, links: [], ...o }; };
const link = (a, b, arc) => { NODES[a].links.push(b); NODES[b].links.push(a); EDGES.push([a, b, !!arc]); };
const plus = (a, b, k = 1) => { const o = {}; for (const s of [a, b]) for (const q in s) o[q] = Math.max(1, Math.round((o[q] || 0) + s[q] * k)); return o; };
PETALS.forEach((p, i) => {
  const d = i * 30, q = PETALS[(i + 1) % 12], o = { petal: i, icon: p.icon, name: p.name };
  at('a' + i, 190, d, 0, p.a, o); at('b' + i, 278, d, 0, p.b, o); at('cl' + i, 352, d - 6.4, 0, p.a, o); at('cr' + i, 352, d + 6.4, 0, p.c, o);
  at('m' + i, 402, d, 1, p.m[3], { ...o, flag: p.m[0], name: p.m[1], d: p.m[2] }); at('dl' + i, 446, d - 7.2, 0, p.b, o); at('dr' + i, 446, d + 7.2, 0, p.c, o);
  at('n' + i, 512, d, 1, p.n[3], { ...o, flag: p.n[0], name: p.n[1], d: p.n[2] }); at('o' + i, 588, d, 0, plus(p.a, p.a), o);
  at('e' + i, 452, d + 15, 0, plus(p.a, q.a, .6), { ...o, name: p.name + ' and ' + q.name.toLowerCase() }); at('f' + i, 278, d + 15, 0, plus(p.b, q.b, .6), { ...o, name: p.name + ' and ' + q.name.toLowerCase() });
  const k = RIM[i]; at('k' + i, 640, d + 15, k[4] ? 2 : 1, k[3], { petal: i, flag: k[0], name: k[1], d: k[2], icon: k[5] });
});
for (const i of [0, 4, 8]) { at('s' + i, 118, i * 30, 3, {}, { petal: i, icon: PETALS[i].icon, name: { 0: 'Warrior', 4: 'Ranger', 8: 'Mage' }[i] + '\'s door' }); at('i' + i, 62, i * 30, 0, { lifep: 3, dmg: 3 }, { petal: i, icon: 'bell', name: 'Bell rope' }); }
for (const i of [2, 6, 10]) at('i' + i, 100, i * 30, 0, { lifep: 3, dmg: 3 }, { petal: i, icon: 'bell', name: 'Bell rope' });
at('h', 0, 0, 2, HEART[3], { flag: HEART[0], name: HEART[1], d: HEART[2], icon: HEART[5], petal: 0 });
for (let i = 0; i < 12; i++) {
  const j = (i + 1) % 12; link('a' + i, 'a' + j, 1); link('a' + i, 'b' + i); link('b' + i, 'cl' + i); link('b' + i, 'cr' + i); link('cl' + i, 'm' + i); link('cr' + i, 'm' + i); link('cl' + i, 'dl' + i); link('cr' + i, 'dr' + i); link('dl' + i, 'n' + i); link('dr' + i, 'n' + i); link('n' + i, 'o' + i);
  link('dr' + i, 'e' + i, 1); link('e' + i, 'dl' + j, 1); link('b' + i, 'f' + i, 1); link('f' + i, 'b' + j, 1); link('o' + i, 'k' + i); link('k' + i, 'o' + j);
}
for (const i of [0, 4, 8]) { for (const d of [11, 0, 1]) link('s' + i, 'a' + (i + d) % 12); link('s' + i, 'i' + i); link('i' + i, 'h'); }
for (const i of [2, 6, 10]) { link('a' + i, 'i' + i); link('i' + i, 'h'); } // the ropes that need no door
WINGS.forEach((w, wi) => {
  const P = 'w' + wi, cy = w.side * 985, o = { petal: 12 + wi, icon: w.icon, name: w.name, only: w.cls }, put = (id, r, i, kind, s, m) => { const a = i / 6 * TAU, x = Math.sin(a) * r, y = cy - w.side * Math.cos(a) * r; NODES[P + id] = { id: P + id, x, y, r: Math.hypot(x, y), deg: 0, kind, s, links: [], ...o, ...m }; };
  put('s', 0, 0, 3, {}, { name: { necro: 'Necromancer', assassin: 'Assassin' }[w.cls] + '\'s door' });
  for (let i = 0; i < 6; i++) { put('p' + i, 82, i, 0, w.p); put('q' + i, 156, i, 0, w.q[i % 3]); const t = i ? w.tips[i - 1] : null; if (t) put('t' + i, 232, i, t[4], t[3], { flag: t[0], name: t[1], d: t[2], icon: t[5] }); else put('g', 222, 0, 0, w.bridge); }
  w.extra.forEach((t, i) => put('x' + i, 214, i ? 4.5 : 1.5, t[4], t[3], { flag: t[0], name: t[1], d: t[2], icon: t[5] }));
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; link(P + 's', P + 'p' + i); link(P + 'p' + i, P + 'p' + j); link(P + 'p' + i, P + 'q' + i); link(P + 'q' + i, P + 'q' + j); if (i) link(P + 'q' + i, P + 't' + i); }
  link(P + 'q0', P + 'g'); link(P + 'g', w.gate); link(P + 'q1', P + 'x0'); link(P + 'q2', P + 'x0'); link(P + 'q4', P + 'x1'); link(P + 'q5', P + 'x1');
});
PET.push(...PETALS, ...WINGS);
export { PETALS };

// ---- Lasting points -------------------------------------------------------------------------
export const CAP = 75;                    // about half the web, so every build leaves something behind
export const NEED = l => Math.round(160 * Math.pow(1.06, l));   // experience for lasting level l + 1
export const REFUND = 3;                  // bell bronze per node given back
export const freshTree = () => ({ xp: 0, lvl: 0, boss: 0, gift: 0, last: '', got: [], alloc: { warrior: [], ranger: [], mage: [], necro: [], assassin: [] } });
export const points = t => Math.min(CAP, t.lvl + t.boss + t.gift);
export const open = (id, cls) => !NODES[id].only || NODES[id].only === cls;   // side windows open to one class
export const freePts = (t, cls) => points(t) - t.alloc[cls].length;
export function addXp(t, x) { if (points(t) >= CAP) return 0; let n = 0; t.xp += x; while (t.xp >= NEED(t.lvl) && points(t) < CAP) { t.xp -= NEED(t.lvl); t.lvl++; n++; } return n; }
export function bossPoint(t, seed, floor) { const k = String(seed); if (t.last !== k) { t.last = k; t.got = []; } if (t.got.includes(floor)) return 0; t.got.push(floor); if (points(t) >= CAP) return 0; t.boss++; return 1; }

// ---- Walking the web --------------------------------------------------------------------------
export function reach(cls, set) { const s = START[cls], seen = new Set([s]), q = [s]; while (q.length) for (const n of NODES[q.pop()].links) if (set.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } return seen; }
export function pathTo(cls, taken, id) { // cheapest chain of new nodes from what you hold to id, never through another class's door
  const own = reach(cls, new Set(taken)); if (own.has(id) || NODES[id].kind === 3 || !open(id, cls)) return []; const prev = {}, q = [...own], seen = new Set(q);
  for (let i = 0; i < q.length; i++) { if (q[i] === id) break; for (const n of NODES[q[i]].links) if (!seen.has(n) && NODES[n].kind !== 3 && open(n, cls)) { seen.add(n); prev[n] = q[i]; q.push(n); } } if (!seen.has(id)) return [];
  const out = []; for (let c = id; c && !own.has(c); c = prev[c]) out.unshift(c); return out;
}
export function cutBy(cls, taken, id) { const s = new Set(taken); s.delete(id); const r = reach(cls, s); return taken.filter(n => !r.has(n)); }   // id and everything it was holding up
export function clean(t) { for (const c in START) { const a = [...new Set(t.alloc[c] || [])].filter(n => NODES[n] && NODES[n].kind !== 3 && open(n, c)), r = reach(c, new Set(a)); t.alloc[c] = a.filter(n => r.has(n)).slice(0, points(t)); const r2 = reach(c, new Set(t.alloc[c])); t.alloc[c] = t.alloc[c].filter(n => r2.has(n)); } return t; }

const memo = new WeakMap(), NONE = { s: {}, f: {} };
export function treeSum(ids) { if (!ids || !ids.length) return NONE; let m = memo.get(ids); if (m && m.n === ids.length) return m; m = { s: {}, f: {}, n: ids.length }; for (const id of ids) { const n = NODES[id]; if (!n) continue; for (const k in n.s) m.s[k] = (m.s[k] || 0) + n.s[k]; if (n.flag) m.f[n.flag] = 1; } memo.set(ids, m); return m; }
export const LINE = { lifep: v => v < 0 ? `${-v}% less life` : `+${v}% life`, armorp: v => `+${v}% armour`, lokp: v => `Kills heal ${v}% of your life`, evcd: v => `Evade returns ${v}% sooner`, potion: v => `Flasks heal ${Math.round(v * 100)}% more`, flask: v => `+${v} flask`, gearp: v => `+${v}% to every bonus on your gear`, bronze: v => `+${v}% bell bronze`, redraw: v => `${v} boon redraw per run`, lok: v => `+${v} life per kill`, cdr: v => v < 0 ? `${-v}% slower cooldowns` : `${v}% faster cooldowns` };

// Old saves: every upgrade rank becomes a point, and the bronze it cost comes back.
export function convertOld(m, UPS) { const up = m.up || {}; let ranks = 0, bronze = 0; for (const u of UPS) for (let i = 0; i < (up[u.k] || 0); i++) { ranks++; bronze += u.cost[i] || 0; } m.tree = freshTree(); m.tree.gift = ranks; m.bronze = (m.bronze || 0) + bronze; if (ranks) m.moved = { ranks, bronze }; m.up = {}; }
// Autoplay helper: spend n points walking toward named nodes, as a player might.
export function autoTree(cls, n, rnd = Math.random, must) { const t = must ? pathTo(cls, [], must) : []; let g = 0; while (t.length < n && g++ < 400) { const c = Object.values(NODES).filter(q => q.kind === 1 || q.kind === 2).map(q => [pathTo(cls, t, q.id), q]).filter(q => q[0].length && q[0].length <= n - t.length).map(q => [q[0].length + rnd() * 3 + (q[1].kind === 2 ? 2 : 0), q[0]]).sort((a, b) => a[0] - b[0]); if (c.length) { t.push(...c[0][1]); continue; } const own = reach(cls, new Set(t)), e = [...own].flatMap(i => NODES[i].links).filter(i => !own.has(i) && NODES[i].kind !== 3 && open(i, cls)); if (!e.length) break; t.push(e[Math.floor(rnd() * e.length)]); } return t; }
