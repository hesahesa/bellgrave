// The skill trees: one gothic window for each class. Three tall lights are three ways to play, 120 nodes in all, 8 of them keystones.
// Layout, rules and lasting points; no drawing here.

// Named nodes that more than one class can have.
const N = {
  stand: ['Stand fast', 'After half a second of standing still: +12% damage and 8% less damage taken', {}, 'stone'],
  line: ['Hold the line', 'Take 3% less damage for each foe close to you, up to 15%', {}, 'shield'],
  barbs: ['Barbs', 'Your thorns strike every foe near you', { thorns: 8 }, 'spike'],
  low: ['Last stand', 'Take 25% less damage while below 35% life', {}, 'heart'],
  high: ['Clear head', '+15% damage while above 80% life', {}, 'haste'],
  follow: ['Follow through', 'Every third basic attack hits 35% harder', {}, 'slam'],
  harvest: ['Red harvest', 'Each kill heals 2% of your life', { lokp: 2 }, 'heart'],
  vein: ['Open vein', 'Bleeding foes take 10% more damage', { bleed: 20 }, 'redline'],
  stroke: ['Killing stroke', 'A critical hit on a foe below 15% life kills it. Bosses are spared', { crit: 2 }, 'skull'],
  hunt: ['Big game', '+15% damage to bosses and named foes', {}, 'eye'],
  again: ['Another blow', 'Basic attacks have a 10% chance to strike twice', {}, 'twin'],
  words: ['Old words', '+1 rank to all three skills', { s1: 1, s2: 1, s3: 1 }, 'book'],
  well: ['Deep well', 'Skills cost 15% less', {}, 'moon'],
  spill: ['Spare breath', 'Skills have a 20% chance to cost nothing', {}, 'flask'],
  surge: ['After-spark', 'The basic attack after a skill hits 60% harder', {}, 'bolt'],
  veil: ['Woven veil', 'Each skill gives you a shield worth 5% of your life', {}, 'shell'],
  step: ['Second step', '+1 evade charge', {}, 'boot'],
  slip: ['Slipstream', '+15% damage for 3 seconds after an evade', {}, 'haste'],
  gone: ['Light feet', 'Each kill brings your evade back half a second sooner', {}, 'boot'],
  slow: ['Slow fire', 'Burns and bleeds last two seconds longer', {}, 'flame'],
  kindle: ['Kindling', 'Burning foes have a 35% chance to explode when they die', { burn: 8 }, 'burst'],
  flask: ['Deeper flask', '+1 flask, and flasks heal 15% more', { potion: .15, flask: 1 }, 'flask'],
  smith: ["Smith's ear", 'The smith charges 30% less and can temper gear to +7', {}, 'anvil'],
  robber: ['Grave robber', 'Chests hold one more item', { luck: 8 }, 'chest'],
  eye: ['Sharp eye', 'Plain items never drop. The worst you find is Fine', { luck: 6 }, 'eye'],
  fourth: ['Fourth path', 'Choose from four boons and not three', {}, 'book'],
  tithe: ['Tithe', '+25% bell bronze, and redraw your boon choices once per run', { bronze: 25, redraw: 1 }, 'bell'],
  second: ['Second toll', 'Once per run, rise again with half your life', {}, 'bell'],
  bearer: ['Relic bearer', '+5% damage and +5% life for each relic you wear', {}, 'amulet'],
  eater: ['Curse eater', 'The first cursed piece you wear has no curse', {}, 'ring'],
};
// kinds: a up the left side, b up the right side, c the middle, d the crown.
// named: five per light. keys: the middle keystone, then the one at the top. A keystone is [flag, name, what it gives, what it takes, icon, stats, flags it cannot stand beside].
export const TREES = {
  warrior: { low: ['flask', 'smith'], lights: [
    { name: 'Wall', color: '#6b7682', icon: 'shield', line: 'Stand and hold', a: { lifep: 2 }, b: { armor: 5, thorns: 3 }, c: { armorp: 4 }, d: { lok: 1, lifep: 1 },
      named: ['line', 'stand', ['guard1', 'Shield arm', 'Your rush leaves you a shield worth 10% of your life', {}, 'shield'], 'barbs', 'low'],
      keys: [['debt', 'Borrowed time', 'Damage is held back for 4 seconds. A kill wipes all of it out, and blows on a boss work it off.', 'What you still owe then lands at once, 30% harder.', 'hour'],
        ['statue', 'Living statue', 'Each half second you stand still turns you to stone: 7% more damage and 6% less taken, up to eight times.', 'One step breaks the stone, and you walk 20% slower.', 'stone', { ms: -20 }]] },
    { name: 'Rage', color: '#b5403a', icon: 'sword', line: 'Faster with every kill', a: { dmg: 2 }, b: { as: 1 }, c: { critd: 4, bleed: 3 }, d: { leech: 1 },
      named: ['follow', 'harvest', 'vein', ['fuel', 'Old scars', 'Every blow you take gives 10 more fury', {}, 'flame'], 'stroke'],
      keys: [['grip', 'Loose grip', 'You throw your weapon. It flies through everyone, turns in the air and cuts them again on the way back.', 'Your hands are empty until it returns. Walk toward it to catch it sooner.', 'hurl'],
        ['spree', 'Killing spree', 'Each kill makes you 4% faster at everything, up to 25 times, while the next comes within 3 seconds.', 'When the spree ends you are winded, 40% slower for 2 seconds.', 'haste']] },
    { name: 'Bell', color: '#b8923a', icon: 'bell', line: 'Skills that shake the hall', a: { skill: 3 }, b: { area: 2 }, c: { cdr: 1 }, d: { res: 4 },
      named: [['heart', 'Heart of the bell', 'Every 12 seconds in a fight the bell tolls, hurting and stunning foes near you', {}, 'bell'], 'well', ['stund', 'Ringing ears', 'Stunned foes take 20% more damage', {}, 'fork'], ['toll3', 'Quick hammer', 'Each kill brings your third skill back half a second sooner', {}, 'oath'], 'words'],
      keys: [['toll4', 'Fourth toll', 'Every fourth blow rings out: everyone within 4 paces is hit three times as hard and stunned.', 'The three blows before it are half as hard.', 'oath'],
        ['bells', 'Falling bells', 'Each skill you use calls a bell down on your foe a second later, crushing everyone under it.', 'It does not care who stands there. Under it, you lose 20% of your life.', 'bell']] }],
    cross: [['headlong', 'Headlong', 'Your rush hits three times as hard, and is ready again at once when it strikes a foe.', 'Your basic attacks deal 40% less.', 'lance', {}, ['come']],
      ['come', 'Come to me', 'Your rush becomes a pull: everyone within 8 paces is dragged to your feet and stunned.', 'You no longer rush, so nothing carries you out of harm.', 'pull', {}, ['headlong']]] },
  ranger: { low: ['robber', 'eye'], lights: [
    { name: 'Wild', color: '#7a8b3c', icon: 'trap', line: 'Traps and ravens', a: { bleed: 6 }, b: { area: 2, skill: 1 }, c: { skill: 2, lifep: 1 }, d: { luck: 5, lifep: 1 },
      named: [['snare', 'Caught', 'Foes that are slowed, held, stunned or frozen take 15% more damage', {}, 'trap'], 'vein', ['omen', 'Bad omen', 'Critical hits have a 12% chance to send a raven', {}, 'crowf'], 'slow', 'words'],
      keys: [['trapline', 'Trap line', 'Your second skill has no cooldown and costs half.', 'Your basic attacks deal 40% less.', 'trap'],
        ['flock', 'The flock stays', 'Three ravens hunt beside you all the time and tear at whatever is near.', 'Your third skill is gone.', 'raven']] },
    { name: 'Quiver', color: '#a2543c', icon: 'bow', line: 'The shot itself', a: { dmg: 2 }, b: { crit: 1 }, c: { as: 1 }, d: { critd: 5 },
      named: [['far', 'Far shot', '+12% damage to foes more than five paces away', {}, 'lance'], 'again', ['two', 'Second arrow', 'Two sure shots after a tumble, not one', {}, 'volley'], 'hunt', 'stroke'],
      keys: [['recall', 'Called back', 'Your arrows stay where they land. A tumble calls them all back to you, through every foe in the way.', 'They hit 35% less on the way out.', 'pull'],
        ['greatbow', 'The great bow', 'Each shot hits more than three times as hard, passes through everyone in line and throws them back.', 'You draw slowly, less than half as often, and stand still while you do.', 'bow']] },
    { name: 'Wind', color: '#4d9a7c', icon: 'boot', line: 'Never be there', a: { ms: 1 }, b: { evcd: 4 }, c: { lifep: 2 }, d: { dmg: 1, lok: 1 },
      named: ['slip', ['breathe', 'Caught breath', 'Each tumble gives back 15 focus', {}, 'haste'], 'step', 'harvest', 'gone'],
      keys: [['runfire', 'Running fire', 'While you run you shoot 40% faster, and shooting never slows you.', 'Standing still, you cannot shoot at all.', 'roll'],
        ['escape', 'Narrow escape', 'Tumble through a blow and time stops for everyone else for 2 seconds. Bosses only slow.', 'You have one tumble less.', 'hour']] }],
    cross: [['prime', 'First blood', 'Your first hit on a foe deals three times the damage. Leave it alone for 5 seconds and it counts as first again.', 'Every hit after that deals 20% less.', 'redline'],
      ['skip', 'Skipping arrows', 'Each arrow leaps on from the foe it hits, up to four times.', 'It no longer flies through, and each hit deals 25% less.', 'fork']] },
  mage: { low: ['fourth', 'tithe'], lights: [
    { name: 'Ember', color: '#c06428', icon: 'flame', line: 'Set it all alight', a: { burn: 3 }, b: { dmg: 2 }, c: { area: 2 }, d: { burn: 2, skill: 1 },
      named: ['kindle', 'slow', 'surge', 'high', 'spill'],
      keys: [['unend', 'Unending', 'Your skills have no cooldown.', 'Each cast in a row costs half as much again, and what your mana cannot pay burns you.', 'comet'],
        ['ashes', 'Banked fire', 'Blink sets off all the fire in foes around you at once, for three times its strength.', 'Until you blink, your burns do nothing.', 'flame']] },
    { name: 'Rime', color: '#4a86a8', icon: 'frost', line: 'Hold them still', a: { chill: 3 }, b: { lifep: 2 }, c: { armorp: 4 }, d: { critd: 4, chill: 1 },
      named: [['brittle', 'Brittle', 'Frozen foes take 18% more damage', { chill: 4 }, 'shell'], 'veil', ['numb', 'Cold skin', 'A foe that strikes you freezes for a second and a half', {}, 'frost'], 'harvest', 'low'],
      keys: [['glass', 'Glass bell', 'A shield as large as your life surrounds you. Go 3 seconds unhurt and it is whole again.', 'Under it you have a single point of life, and nothing can heal you. Flasks mend a third of the shield.', 'bell'],
        ['shatter', 'Shatterpoint', 'Two chills freeze a foe, not four. Your next hit shatters it for four times the damage and sprays those beside it.', 'Foes that are not frozen take 25% less damage.', 'heartice', { chill: 12 }]] },
    { name: 'Storm', color: '#5a5fa8', icon: 'bolt', line: 'Always moving', a: { skill: 3 }, b: { res: 4 }, c: { cdr: 1 }, d: { shock: 3 },
      named: [['conduct', 'Conductor', 'Your lightning arcs to two more foes', { shock: 5 }, 'bolt'], 'well', 'slip', 'step', 'words'],
      keys: [['charge', 'Static', 'Walking gathers sparks, up to six. Your next basic attack looses them all as lightning.', 'A basic attack without sparks deals 35% less.', 'bolt'],
        ['thunder', 'Thunder step', 'Blink has no cooldown. It costs 22 mana, and lightning strikes where you leave and where you land.', 'You walk 35% slower.', 'blink', { ms: -35 }]] }],
    cross: [['twice', 'Never twice', 'A skill deals 80% more when the skill before it was a different one.', 'The same skill twice in a row deals half.', 'twin'],
      ['empty', 'Empty hands', 'Skills cost nothing and return a third faster. The big button casts your first skill.', 'You have no basic attack.', 'burst', {}, ['unend', 'charge']]] },
  necro: { low: ['second', 'bearer'], lights: [
    { name: 'Host', color: '#5f8a3e', icon: 'raise', line: 'More of them', a: { min: 2 }, b: { mlife: 3 }, c: { min: 1, mlife: 1 }, d: { as: 1, min: 1 },
      named: [['led', 'Well led', 'Your dead strike 15% faster', {}, 'haste'], ['soil', 'Grave soil', 'Your dead mend 3% of their life every second', { mlife: 5 }, 'heart'], ['rise', 'Loud arrival', 'The dead you raise break out of the floor and hurt foes near them', {}, 'burst'], ['last', 'Last order', 'When one of your dead falls, the others hit 30% harder for 4 seconds', { min: 5 }, 'oath'], ['shovel', 'Second shovel', 'One more of your dead can stand at once. A giant grows 30% stronger and tougher', {}, 'raise']],
      keys: [['horde', 'Restless horde', 'Twice as many dead can stand, two rise at a time, and each one bursts when it falls.', 'They last only 15 seconds.', 'graves', {}, ['bones']],
        ['baton', 'The baton', 'Your dead drop everything for the foe you strike, and hit it twice as hard.', 'They hit every other foe half as hard.', 'fork', {}, ['bones']]] },
    { name: 'Grave', color: '#8a7660', icon: 'scythe', line: 'Do it yourself', a: { dmg: 2 }, b: { area: 2 }, c: { skill: 3 }, d: { luck: 5 },
      named: [['field', 'Among the fallen', '+3% damage for each body on the floor near you, up to 15%', {}, 'skull'], 'harvest', 'again', 'hunt', 'words'],
      keys: [['feast', 'Feast of bodies', 'Walk over a body to eat it. It heals 4% of your life and adds 5% damage for 10 seconds, up to twelve times.', 'In a fight, hunger takes 1.5% of your life every second.', 'hands'],
        ['early', 'Early grave', 'Any foe you or your dead bring below a quarter of its life falls at once. Bosses fall below a tenth.', 'Foes above half their life take 25% less.', 'mark']] },
    { name: 'Pact', color: '#8f2438', icon: 'heart', line: 'Your life for theirs', a: { lifep: 2 }, b: { res: 4 }, c: { armorp: 4 }, d: { cdr: 1, min: 1 },
      named: [['wall', 'Shoulder to shoulder', 'Take 3% less damage for each of your dead near you, up to 15%', {}, 'shield'], ['sup', 'Shared supper', 'Each kill by your dead heals you for 1% of your life', {}, 'heart'], 'well', 'veil', 'low'],
      keys: [['pact', 'Blood pact', 'Raising costs no essence, and each of your dead stands with 60% more life and damage.', 'Each one locks away 8% of your life for as long as it stands. A giant locks away 20%.', 'redline', {}, ['bones']],
        ['ghost', 'Ghost', 'While one of your dead stands, nothing can hurt you. Blows meant for you land on them.', 'When the last one falls you have 3 seconds to raise another, or you die.', 'skull', {}, ['bones']]] }],
    cross: [['byhand', 'By your own hand', 'Every foe you kill yourself stands up and fights for you for 12 seconds, up to eight at once.', 'Your first skill is gone.', 'hands', {}, ['bones', 'horde']],
      ['bones', 'Worn bones', 'Your first skill wraps you in bone: a shield in up to four layers, and each layer adds 25% damage.', 'You raise no dead. You fight alone.', 'bstorm', {}, ['horde', 'baton', 'pact', 'ghost', 'byhand']]] },
  assassin: { low: ['eater', 'flask'], lights: [
    { name: 'Venom', color: '#6f8f3a', icon: 'vial', line: 'Let it work', a: { tox: 4 }, b: { area: 2, tox: 1 }, c: { tox: 2, lifep: 1 }, d: { skill: 3 },
      named: [['bad', 'Bad blood', 'When a poisoned foe dies, half its poison passes to the nearest foe', { tox: 5 }, 'burst'], ['weak', 'Weak knees', 'Poisoned foes deal 12% less damage', {}, 'hands'], ['slowv', 'Patient venom', 'Poison deals 25% more, over a longer time', {}, 'hour'], 'harvest', 'words'],
      keys: [['allven', 'Slow death', 'Everything you deal goes in as poison, and twice as much of it.', 'Your blows themselves do nothing.', 'vial'],
        ['plague', 'Plague bearer', 'Everyone within 4 paces of you sickens. What a dying foe carried passes on to all beside it.', 'You are sick too. In a fight you lose 1.2% of your life every second.', 'smoke']] },
    { name: 'Knife', color: '#b5403a', icon: 'daggers', line: 'Many quick cuts', a: { dmg: 2 }, b: { crit: 1 }, c: { as: 1 }, d: { critd: 5 },
      named: ['follow', ['spine', 'Twist the knife', 'Hits from behind deal 15% more', {}, 'behind'], 'again', 'stroke', 'hunt'],
      keys: [['ninth', 'The ninth cut', 'Every ninth blow cuts everyone within 3.5 paces for seven times the damage.', 'Being hit starts the count again, and the other blows deal 25% less.', 'passing'],
        ['contract', 'The contract', 'One foe is marked at a time and takes 30% more. Kill it, and your skills, slip and nerve all return at once.', 'Everyone else takes half damage from you.', 'mark']] },
    { name: 'Shadow', color: '#7a4fa6', icon: 'cloak', line: 'Unseen, then gone', a: { ms: 1 }, b: { lifep: 2 }, c: { evcd: 4 }, d: { cdr: 1, res: 2 },
      named: [['soles', 'Soft soles', 'Hiding lasts one second longer', { ms: 2 }, 'boot'], 'gone', ['breathless', 'Stolen breath', 'A strike from hiding gives back 25 nerve and your evade', {}, 'haste'], ['clean', 'One clean cut', 'Strikes from hiding deal another 40%', {}, 'redline'], 'slip'],
      keys: [['unseen', 'Unseen', 'Every kill hides you for 2 seconds.', 'While foes can see you, you take 30% more damage.', 'cloak'],
        ['wayback', 'The way back', 'Your slip leaves a shadow behind for 4 seconds. Slip again to return to it, with the life you had then.', 'Your slip takes twice as long to come back.', 'shadow']] }],
    cross: [['paper', 'Paper body', 'Every 4 seconds one blow passes straight through you, and you vanish for a moment.', 'You have 35% less life.', 'straw', { lifep: -35 }],
      ['facing', 'Never face to face', 'Blows from behind or the side deal twice the damage.', 'Blows from the front deal 35% less.', 'behind']] },
};
export const KEYS = 3;                     // how many keystones can be held at once

// kind: 0 small, 1 named, 2 keystone, 3 start. NODES[id].cls says whose it is, light 0 to 2 where it stands.
export const NODES = {}, EDGES = {}, START = {}, GX = 300;
const bow = r => [.62, .8, .92, 1, 1, 1, 1, 1, 1, .98, .9, .72, .42, 0, 0][r];                      // the outline of a pointed arch
for (const cls in TREES) {
  const T = TREES[cls], E = EDGES[cls] = [], put = (id, x, y, kind, s, o) => { NODES[cls + id] = { id: cls + id, cls, x, y, kind, s, links: [], ...o }; }, link = (a, b) => { a = cls + a; b = cls + b; NODES[a].links.push(b); NODES[b].links.push(a); E.push([a, b]); }, Y = r => -190 - r * 80;
  const named = q => { const [flag, ...n] = Array.isArray(q) ? q : [q, ...N[q]]; return { flag, name: n[0], d: n[1], s: n[2], icon: n[3] }; }, key = q => ({ flag: q[0], name: q[1], g: q[2], t: q[3], icon: q[4], s: q[5] || {}, not: q[6] || [] });
  put('s', 0, 0, 3, {}, { name: 'Where you begin', light: 1, icon: 'bell' }); START[cls] = cls + 's';
  T.lights.forEach((L, i) => {
    const X = (i - 1) * GX, o = { light: i, icon: L.icon, name: L.name }, sm = (id, x, r, k) => put(i + id, X + x, Y(r), 0, L[k], o), twice = s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v * 2])), nm = (id, x, r, n) => { const q = named(L.named[n]); put(i + id, X + x, Y(r), 1, q.s, { ...o, ...q }); }, ks = (id, r, n) => { const q = key(L.keys[n]); put(i + id, X, Y(r), 2, q.s, { ...o, ...q }); };
    put(i + 'g', X, i === 1 ? -84 : -96, 0, twice(L.a), o); sm('m0', 0, 0, 'c');
    for (let r = 1; r < 13; r++) { sm('l' + r, -96 * bow(r), r + (r > 11 ? .35 : 0), r > 8 ? 'd' : 'a'); sm('r' + r, 96 * bow(r), r + (r > 11 ? .35 : 0), r > 8 ? 'd' : 'b'); }
    // the middle: small ones between, the first two named low, a keystone at the heart, more above it
    nm('n0', 0, 2, 0); sm('m3', 0, 3.4, 'c'); nm('n1', 0, 4.7, 1); ks('k0', 6.4, 0); sm('m8', 0, 8, 'c'); nm('n2', 0, 9.2, 2); sm('m10', 0, 10.4, 'c'); nm('n3', 0, 11.8, 3); sm('m13', 0, 12.9, 'd'); ks('k1', 14.2, 1);
    nm('n4', i === 2 ? -48 : 48, 7.2, 4); sm('m1', 0, 1, 'c');
    const l = (a, b) => link(i + a, i + b); l('g', 'm0'); l('m0', 'l1'); l('m0', 'r1'); l('m0', 'm1'); l('m1', 'n0'); for (let r = 1; r < 12; r++) { l('l' + r, 'l' + (r + 1)); l('r' + r, 'r' + (r + 1)); }
    l('l2', 'n0'); l('r2', 'n0'); l('n0', 'm3'); l('l3', 'm3'); l('r4', 'm3'); l('m3', 'n1'); l('l5', 'n1'); l('r5', 'n1'); l('l6', 'k0'); l('r6', 'k0'); const sd = i === 2 ? 'l' : 'r'; l(sd + '7', 'n4'); l('n4', 'm8'); l('l8', 'm8'); l('r8', 'm8'); l('m8', 'n2'); l('l9', 'n2'); l('r9', 'n2'); l('n2', 'm10'); l('l10', 'm10'); l('r10', 'm10'); l('l11', 'n3'); l('r11', 'n3'); l('m10', 'n3'); l('n3', 'm13'); l('l12', 'm13'); l('r12', 'm13'); l('m13', 'k1'); link('s', i + 'g');
  });
  [0, 1].forEach(i => { // between the lights: a sill, a named node that joins two lights low down, and a keystone higher up
    const X = (i - .5) * GX, A = TREES[cls].lights[i], B = TREES[cls].lights[i + 1], mix = {}; for (const s of [A.a, B.a]) for (const k in s) mix[k] = (mix[k] || 0) + s[k]; const q = named(T.low[i]), k = key(T.cross[i]), o = { light: i, pair: 1 };
    put('w' + i, X, -128, 0, mix, { ...o, icon: 'bell', name: A.name + ' and ' + B.name.toLowerCase() }); link('w' + i, i + 'g'); link('w' + i, i + 1 + 'g');
    put('t' + i, X, Y(3.5), 1, q.s, { ...o, ...q }); link('t' + i, i + 'r3'); link('t' + i, i + 1 + 'l3'); put('x' + i, X, Y(8.5), 2, k.s, { ...o, ...k }); link('x' + i, i + 'r8'); link('x' + i, i + 1 + 'l8');
  });
}

// ---- Lasting points -------------------------------------------------------------------------
export const CAP = 75, TREE_V = 2;        // about two thirds of a tree, so every build leaves something behind
export const NEED = l => Math.round(160 * Math.pow(1.06, l));   // experience for lasting level l + 1
export const REFUND = 3;                  // bell bronze per node given back
export const freshTree = () => ({ v: TREE_V, xp: 0, lvl: 0, boss: 0, gift: 0, last: '', got: [], alloc: { warrior: [], ranger: [], mage: [], necro: [], assassin: [] } });
export const points = t => Math.min(CAP, t.lvl + t.boss + t.gift);
export const freePts = (t, cls) => points(t) - t.alloc[cls].length;
export function addXp(t, x) { if (points(t) >= CAP) return 0; let n = 0; t.xp += x; while (t.xp >= NEED(t.lvl) && points(t) < CAP) { t.xp -= NEED(t.lvl); t.lvl++; n++; } return n; }
export function bossPoint(t, seed, floor) { const k = String(seed); if (t.last !== k) { t.last = k; t.got = []; } if (t.got.includes(floor)) return 0; t.got.push(floor); if (points(t) >= CAP) return 0; t.boss++; return 1; }

// ---- Walking a tree ----------------------------------------------------------------------------
export function reach(cls, set) { const s = START[cls], seen = new Set([s]), q = [s]; while (q.length) for (const n of NODES[q.pop()].links) if (set.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } return seen; }
export const keysOf = taken => taken.filter(i => NODES[i] && NODES[i].kind === 2);
export function barred(taken, id) { // why a keystone cannot be taken now: 'full', the name of one it cannot stand beside, or nothing
  const n = NODES[id]; if (!n || n.kind !== 2 || taken.includes(id)) return null; const k = keysOf(taken), c = k.find(i => n.not.includes(NODES[i].flag) || NODES[i].not.includes(n.flag)); return c ? NODES[c].name : k.length >= KEYS ? 'full' : null;
}
export function pathTo(cls, taken, id) { // cheapest chain of new nodes from what you hold to id. Never runs through a keystone.
  const own = reach(cls, new Set(taken)); if (!NODES[id] || NODES[id].cls !== cls || own.has(id) || NODES[id].kind === 3) return []; const prev = {}, q = [...own], seen = new Set(q);
  for (let i = 0; i < q.length; i++) { if (q[i] === id) break; if (NODES[q[i]].kind === 2 && !own.has(q[i])) continue; for (const n of NODES[q[i]].links) if (!seen.has(n)) { seen.add(n); prev[n] = q[i]; q.push(n); } } if (!seen.has(id)) return [];
  const out = []; for (let c = id; c && !own.has(c); c = prev[c]) out.unshift(c); return out;
}
export function cutBy(cls, taken, id) { const s = new Set(taken); s.delete(id); const r = reach(cls, s); return taken.filter(n => !r.has(n)); }   // id and everything it was holding up
export function clean(t) { // repairs a damaged save, and hands every point back when the save is from the old shared web
  if (!t.alloc) t.alloc = {}; if (t.v !== TREE_V) { t.back = Object.values(t.alloc).some(a => a && a.length) ? 1 : 0; t.alloc = {}; t.v = TREE_V; }
  for (const c in START) { const a = [...new Set(t.alloc[c] || [])].filter(n => NODES[n] && NODES[n].cls === c && NODES[n].kind !== 3), ok = []; for (const n of a) if (!barred(ok, n)) ok.push(n); const r = reach(c, new Set(ok)); t.alloc[c] = ok.filter(n => r.has(n)).slice(0, points(t)); const r2 = reach(c, new Set(t.alloc[c])); t.alloc[c] = t.alloc[c].filter(n => r2.has(n)); } return t;
}

const memo = new WeakMap(), NONE = { s: {}, f: { none: 1 } };
export function treeSum(ids) { if (!ids || !ids.length) return NONE; let m = memo.get(ids); if (m && m.n === ids.length) return m; m = { s: {}, f: {}, n: ids.length }; for (const id of ids) { const n = NODES[id]; if (!n) continue; for (const k in n.s) m.s[k] = (m.s[k] || 0) + n.s[k]; if (n.flag) m.f[n.flag] = 1; } memo.set(ids, m); return m; }
export const LINE = { lifep: v => v < 0 ? `${-v}% less life` : `+${v}% life`, ms: v => v < 0 ? `${-v}% slower walk` : `+${v}% move speed`, armorp: v => `+${v}% armour`, lokp: v => `Kills heal ${v}% of your life`, evcd: v => `Evade returns ${v}% sooner`, potion: v => `Flasks heal ${Math.round(v * 100)}% more`, flask: v => `+${v} flask`, gearp: v => `+${v}% to every bonus on your gear`, bronze: v => `+${v}% bell bronze`, redraw: v => `${v} boon redraw per run`, lok: v => `+${v} life per kill`, cdr: v => v < 0 ? `${-v}% slower cooldowns` : `${v}% faster cooldowns` };

// The oldest saves: every upgrade rank becomes a point, and the bronze it cost comes back.
export function convertOld(m, UPS) { const up = m.up || {}; let ranks = 0, bronze = 0; for (const u of UPS) for (let i = 0; i < (up[u.k] || 0); i++) { ranks++; bronze += u.cost[i] || 0; } m.tree = freshTree(); m.tree.gift = ranks; m.bronze = (m.bronze || 0) + bronze; if (ranks) m.moved = { ranks, bronze }; m.up = {}; }
// Autoplay helper: spend n points walking toward named nodes, as a player might. must = a flag, or several, to take first.
export function autoTree(cls, n, rnd = Math.random, must, keys = KEYS) {
  const t = [], mine = Object.values(NODES).filter(q => q.cls === cls), can = q => !(q.kind === 2 && (barred(t, q.id) || keysOf(t).length >= keys)); for (const f of [].concat(must || [])) { const q = mine.find(q => q.flag === f || q.id === f); if (q) t.push(...pathTo(cls, t, q.id)); }
  let g = 0; while (t.length < n && g++ < 400) { const c = mine.filter(q => (q.kind === 1 || q.kind === 2) && can(q)).map(q => [pathTo(cls, t, q.id), q]).filter(q => q[0].length && q[0].length <= n - t.length).map(q => [q[0].length + rnd() * 3 + (q[1].kind === 2 ? 1 : 0), q[0]]).sort((a, b) => a[0] - b[0]); if (c.length) { t.push(...c[0][1]); continue; } const own = reach(cls, new Set(t)), e = [...own].flatMap(i => NODES[i].links).filter(i => !own.has(i) && NODES[i].kind < 2); if (!e.length) break; t.push(e[Math.floor(rnd() * e.length)]); } return t;
}
