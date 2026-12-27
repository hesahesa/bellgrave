// Every number, name and line of text the game is balanced with lives here.
import { makeRng } from './util.js';

export const RARITY = [
  { key: 'plain', name: 'Plain', color: '#b8b0a0', hex: 0xb8b0a0, affix: [0, 1], salvage: 4 },
  { key: 'fine', name: 'Fine', color: '#7db4e8', hex: 0x5a9fe0, affix: [2, 2], salvage: 10 },
  { key: 'rare', name: 'Rare', color: '#f0cf5a', hex: 0xf0c23a, affix: [3, 4], salvage: 26 },
  { key: 'relic', name: 'Relic', color: '#ff8448', hex: 0xff6a28, affix: [3, 3], salvage: 70 },
  { key: 'cursed', name: 'Cursed', color: '#d873d0', hex: 0xb83cc0, affix: [3, 4], salvage: 34 },
  { key: 'set', name: 'Set', color: '#8fd46a', hex: 0x6fc24a, affix: [3, 3], salvage: 40 },
];
export const PLAIN = 0, FINE = 1, RARE = 2, RELIC = 3, CURSED = 4, SET = 5;

// ---- Stats and affixes -------------------------------------------------
// w = how much one point is worth when two items are compared
export const STATS = {
  dmg: { t: v => `+${v}% damage` },
  as: { t: v => `+${v}% attack speed` },
  crit: { t: v => `+${v}% critical chance` },
  critd: { t: v => `+${v}% critical damage` },
  skill: { t: v => `+${v}% skill damage` },
  area: { t: v => `+${v}% area` },
  life: { t: v => `+${v} life` },
  armor: { t: v => `+${v} armour` },
  regen: { t: v => `+${v} life per second` },
  lok: { t: v => `+${v} life per kill` },
  leech: { t: v => `${v}% of damage heals you` },
  ms: { t: v => `+${v}% move speed` },
  cdr: { t: v => `${v}% faster cooldowns` },
  res: { t: v => `+${v}% resource gained` },
  burn: { t: v => `Hits burn for ${v}% extra` },
  chill: { t: v => `${v}% chance to chill, then freeze` },
  shock: { t: v => `${v}% chance to arc lightning` },
  bleed: { t: v => `Crits bleed for ${v}% extra` },
  thorns: { t: v => `Attackers take ${v} damage` },
  gold: { t: v => `+${v}% gold found` },
  luck: { t: v => `+${v}% loot luck` },
  min: { t: v => `Your dead deal ${v}% more damage` },
  mlife: { t: v => `Your dead have ${v}% more life` },
  tox: { t: v => `Hits poison for ${v}% extra` },
  s1: { t: (v, c) => `+${v} rank to ${c ? c.skills[0].name : 'first skill'}` },
  s2: { t: (v, c) => `+${v} rank to ${c ? c.skills[1].name : 'second skill'}` },
  s3: { t: (v, c) => `+${v} rank to ${c ? c.skills[2].name : 'third skill'}` },
};
// g = growth per item level, on = slots, a = adjective for Fine items
export const AFFIX = [
  { k: 'dmg', lo: 6, hi: 12, g: .16, on: 'weapon ring amulet helm', a: 'Brutal' },
  { k: 'as', lo: 5, hi: 9, g: .09, on: 'weapon ring boots', a: 'Restless' },
  { k: 'crit', lo: 3, hi: 6, g: .08, on: 'weapon ring amulet helm', a: 'Keen' },
  { k: 'critd', lo: 12, hi: 22, g: .12, on: 'weapon ring amulet', a: 'Merciless' },
  { k: 'skill', lo: 8, hi: 15, g: .14, on: 'weapon amulet helm', a: 'Learned' },
  { k: 'area', lo: 6, hi: 11, g: .07, on: 'weapon amulet armor', a: 'Sweeping' },
  { k: 'life', lo: 14, hi: 24, g: .34, on: 'helm armor boots amulet ring', a: 'Hale' },
  { k: 'armor', lo: 6, hi: 11, g: .34, on: 'helm armor boots', a: 'Plated' },
  { k: 'regen', lo: 1, hi: 2, g: .3, on: 'armor amulet helm', a: 'Mending' },
  { k: 'lok', lo: 2, hi: 4, g: .3, on: 'weapon ring boots', a: 'Hungering' },
  { k: 'leech', lo: 1, hi: 2, g: .08, on: 'weapon ring', a: 'Thirsting' },
  { k: 'ms', lo: 4, hi: 8, g: .05, on: 'boots', a: 'Fleet' },
  { k: 'cdr', lo: 5, hi: 9, g: .07, on: 'helm amulet boots', a: 'Wakeful' },
  { k: 'res', lo: 8, hi: 15, g: .08, on: 'helm amulet ring', a: 'Fervent' },
  { k: 'burn', lo: 14, hi: 24, g: .1, on: 'weapon ring amulet', a: 'Smouldering' },
  { k: 'chill', lo: 10, hi: 18, g: .08, on: 'weapon ring amulet', a: 'Rimed' },
  { k: 'shock', lo: 10, hi: 18, g: .08, on: 'weapon ring amulet', a: 'Crackling' },
  { k: 'bleed', lo: 30, hi: 55, g: .1, on: 'weapon ring', a: 'Barbed' },
  { k: 'thorns', lo: 5, hi: 9, g: .45, on: 'armor helm', a: 'Spined' },
  { k: 'gold', lo: 12, hi: 22, g: .06, on: 'boots ring', a: 'Greedy' },
  { k: 'luck', lo: 8, hi: 14, g: .06, on: 'boots ring amulet', a: 'Charmed' },
  { k: 's1', lo: 1, hi: 1, g: .12, on: 'helm amulet armor', a: 'Taught', rare: .35 },
  { k: 's2', lo: 1, hi: 1, g: .12, on: 'helm amulet armor', a: 'Taught', rare: .35 },
  { k: 's3', lo: 1, hi: 1, g: .12, on: 'helm amulet armor', a: 'Taught', rare: .25 },
  { k: 'min', lo: 8, hi: 15, g: .14, on: 'weapon ring amulet helm', a: 'Commanding', cls: 'necro', rare: 1.4 },
  { k: 'mlife', lo: 10, hi: 18, g: .12, on: 'armor boots helm', a: 'Mustering', cls: 'necro' },
  { k: 'tox', lo: 10, hi: 18, g: .1, on: 'weapon ring amulet', a: 'Venomous', cls: 'assassin', rare: 1.4 },
];
export const CURSES = [
  { k: 'life', v: -.16, pct: true, t: 'You have 16% less life' },
  { k: 'armor', v: -.4, pct: true, t: 'You have 40% less armour' },
  { k: 'ms', v: -8, t: 'You move 8% slower' },
  { k: 'potion', v: -.4, t: 'Flasks heal 40% less' },
  { k: 'drain', v: 1, t: 'You lose 1% life each second in a fight' },
];

// ---- Classes, weapons, skills ------------------------------------------
export const SLOTS = ['weapon', 'helm', 'armor', 'boots', 'amulet', 'ring'];
export const SLOT_NAME = { weapon: 'Weapon', helm: 'Helm', armor: 'Armour', boots: 'Boots', amulet: 'Amulet', ring: 'Ring' };

export const CLASSES = {
  warrior: {
    key: 'warrior', name: 'Warrior', line: 'Stand in the middle of it. Every blow you give or take feeds your fury.',
    life: 150, armor: 24, ms: 5.0, crit: 5, res: { name: 'Fury', color: '#c8452e', max: 100 },
    feel: ['Close', 'Tough', 'Fury builds as you fight'],
    evade: { name: 'Shield rush', cd: 3.6, icon: 'shield', d: 'Charge forward behind your shield. Foes in the way are hurt and stunned.' },
    skills: [
      { name: 'Reaping spin', cost: 35, cd: .8, lvl: 1, icon: 'spin', d: 'Whirl for 1.6 seconds, cutting everything around you while you keep moving.',
        alt: [{ name: 'Thrown verdict', cost: 32, cd: .9, icon: 'hurl', aim: 0, d: 'Hurl a spinning blade far across the room. It cuts on the way out and again on the way back.' },
          { name: "Reaper's arc", cost: 38, cd: 1.1, icon: 'arc', aim: 0, d: 'One slow, enormous cut in front of you. Each foe it kills gives back 12 fury.' }] },
      { name: 'Gravebreaker', cost: 40, cd: 5, lvl: 3, icon: 'slam', aim: 6.5, d: 'Leap and bring your weapon down. Heavy damage and a stun where you land.',
        alt: [{ name: 'Fault line', cost: 36, cd: 4.5, icon: 'crack', aim: 0, d: 'Split the floor. A crack runs away from you, stunning everyone along it.' },
          { name: 'Headstone', cost: 40, cd: 7, icon: 'stone', aim: 6, d: 'Drop a gravestone that drags foes in for two seconds, then shatters.' }] },
      { name: 'Bell oath', cost: 0, cd: 24, lvl: 5, icon: 'oath', d: 'Ring your shield. Foes are thrown back, you heal, and hit 40% harder for 6 seconds.',
        alt: [{ name: "Martyr's bell", cost: 0, cd: 22, icon: 'shield', aim: 0, d: 'Take 70% less damage for 5 seconds. Then all you held back bursts out around you.' },
          { name: 'War bell', cost: 0, cd: 24, icon: 'bell', aim: 0, d: 'For 7 seconds you attack 25% faster, and every swing throws a wave of force.' }] },
    ],
  },
  ranger: {
    key: 'ranger', name: 'Ranger', line: 'Never be where they strike. Tumble, and the next shot cannot miss its mark.',
    life: 98, armor: 10, ms: 5.6, crit: 10, res: { name: 'Focus', color: '#d2a640', max: 100 },
    feel: ['Far', 'Quick', 'A shot after a tumble always crits'],
    evade: { name: 'Tumble', cd: 3.2, charges: 2, icon: 'roll', d: 'Roll clear. Two charges. Your next shot is a sure critical.' },
    skills: [
      { name: 'Volley', cost: 34, cd: .7, lvl: 1, icon: 'volley', d: 'Loose a wide fan of seven arrows.',
        alt: [{ name: 'Heartseeker', cost: 32, cd: 1, icon: 'lance', aim: 0, d: 'One great arrow through the whole room. It hits 20% harder for each foe it has already passed.' },
          { name: 'Falling shafts', cost: 36, cd: 1.4, icon: 'hail', aim: 9, d: 'Arrows rain on one spot for two seconds and slow those under them.' }] },
      { name: 'Thorn trap', cost: 28, cd: 4, lvl: 3, icon: 'trap', aim: 6, d: 'Throw a trap that bursts when a foe steps on it, holding them in place.',
        alt: [{ name: 'Caltrops', cost: 26, cd: 5, icon: 'spike', aim: 6, d: 'Scatter spikes for 9 seconds. Foes who cross them bleed and slow down.' },
          { name: 'Powder keg', cost: 30, cd: 5, icon: 'keg', aim: 6, d: 'Throw a keg that explodes after 3 seconds, or at once if you shoot it.' }] },
      { name: 'Raven storm', cost: 0, cd: 22, lvl: 5, icon: 'raven', aim: 9, d: 'Call a flock that tears at an area for 4 seconds and follows your prey.',
        alt: [{ name: 'Black feathers', cost: 0, cd: 22, icon: 'crowf', aim: 0, d: 'For 8 seconds, every basic hit sends a raven after the foe you struck.' },
          { name: 'Raven cloak', cost: 0, cd: 20, icon: 'cloak', aim: 0, d: 'Become a flock for 2.5 seconds. Nothing can touch you and you cut what you pass. Then every shot crits for 4 seconds.' }] },
    ],
  },
  mage: {
    key: 'mage', name: 'Mage', line: 'Fragile, and worth fearing. Hold them still with frost, then drop the sky on them.',
    life: 104, armor: 9, ms: 5.2, crit: 6, res: { name: 'Mana', color: '#4f9fb0', max: 100 },
    feel: ['Far', 'Fragile', 'Fire, frost and storm'],
    evade: { name: 'Blink', cd: 4, icon: 'blink', d: 'Step through the air. The place you left bursts a moment later.' },
    skills: [
      { name: 'Cinder comet', cost: 34, cd: .9, lvl: 1, icon: 'comet', aim: 9, d: 'Call down a comet. It lands after a breath, burning a wide circle.',
        alt: [{ name: 'Ember breath', cost: 34, cd: .9, icon: 'breath', aim: 0, d: 'Pour fire in a wide cone while you keep moving. The flames eat arrows and orbs that fly at you.' },
          { name: 'Slow sun', cost: 32, cd: 1.4, icon: 'sun', aim: 0, d: 'Set a small sun rolling. It burns everything near it, then bursts.' }] },
      { name: 'Rime nova', cost: 30, cd: 6, lvl: 3, icon: 'nova', d: 'Freeze everything near you solid.',
        alt: [{ name: 'Frost heart', cost: 32, cd: 7, icon: 'heartice', aim: 7, d: 'Set down a heart of ice that sprays shards all around it for 3 seconds.' },
          { name: 'Shell of rime', cost: 26, cd: 8, icon: 'shell', aim: 0, d: 'A shell of ice takes blows for you, up to 35% of your life. When it breaks, it freezes those near you.' }] },
      { name: 'Soul tempest', cost: 0, cd: 24, lvl: 5, icon: 'tempest', d: 'Six spirits circle you for 8 seconds and strike whatever comes near.',
        alt: [{ name: 'Stopped hour', cost: 0, cd: 26, icon: 'hour', aim: 0, d: 'Time stops for everyone but you for 3 seconds, and your skills return twice as fast. Bosses only slow.' },
          { name: 'Grave twin', cost: 0, cd: 24, icon: 'twin', aim: 6, d: 'A twin rises beside you for 9 seconds and casts your basic attack at 60% strength.' }] },
    ],
  },
  necro: {
    key: 'necro', name: 'Necromancer', line: 'The dead walk for you and pick their own fights. They strike at half strength when you only stand and watch.',
    life: 128, armor: 15, ms: 5.1, crit: 6, regen: 6.5, res: { name: 'Essence', color: '#86ad4c', max: 100 },
    feel: ['Far', 'Never alone', 'The dead fight for you'],
    evade: { name: 'Grave step', cd: 4.2, icon: 'hands', d: 'Sink into the floor and rise further on, with your dead beside you. Hands hold the foes you left.' },
    skills: [
      { name: 'Raise the fallen', cost: 30, cd: 1, lvl: 1, icon: 'raise', aim: 0, d: 'Raise a skeleton to fight for you, up to four. With four standing, it mends them and drives them on for 4 seconds.',
        alt: [{ name: 'Raise bowmen', cost: 30, cd: 1, icon: 'bonebow', d: 'Raise a bone archer that shoots from afar, up to four. With four standing, it mends them and drives them on for 4 seconds.' },
          { name: 'Stitched giant', cost: 45, cd: 2, icon: 'giant', d: 'Raise one huge body that foes turn on first. Use it again to mend the giant and make it slam the ground.' }] },
      { name: 'Corpse burst', cost: 30, cd: 2, lvl: 3, icon: 'burst', aim: 8, d: 'Up to five bodies near the spot burst. With no bodies there, bones break out of the floor.',
        alt: [{ name: 'Grasping hands', cost: 30, cd: 6, icon: 'hands', aim: 7, d: 'Hands break the floor for 4 seconds. They tear at foes and hold them in place.' },
          { name: 'Black mark', cost: 24, cd: 7, icon: 'mark', aim: 8, d: 'Mark up to six foes for 8 seconds. Your dead go for them first and hit them 40% harder. Each one that dies heals you.' }] },
      { name: 'Open the graves', cost: 0, cd: 24, lvl: 5, icon: 'graves', aim: 0, d: 'Six skeletons climb out and fight beside you for 9 seconds.',
        alt: [{ name: 'Bone storm', cost: 0, cd: 22, icon: 'bstorm', d: 'Bones whirl around you for 7 seconds. They cut whatever comes near and knock arrows and orbs out of the air.' },
          { name: 'Deathless hour', cost: 0, cd: 24, icon: 'deathless', d: 'For 8 seconds your dead cannot fall and strike 50% faster, and you take 30% less damage.' }] },
    ],
  },
  assassin: {
    key: 'assassin', name: 'Assassin', line: 'Strike first, strike from behind, and be gone. What the blade leaves unfinished, the poison ends.',
    life: 160, armor: 26, ms: 5.7, crit: 12, tox: 35, regen: 10, res: { name: 'Nerve', color: '#a47bd0', max: 100 },
    feel: ['Close', 'Quick', 'Every hit poisons'],
    evade: { name: 'Shadow slip', cd: 3, icon: 'cloak', d: 'Slip through foes and out of sight for 1.5 seconds. A strike from hiding always crits and deals 60% more.' },
    skills: [
      { name: 'Fan of knives', cost: 32, cd: .8, lvl: 1, icon: 'fan', d: 'Throw fourteen poisoned knives all around you.',
        alt: [{ name: 'Red line', cost: 30, cd: 1.1, icon: 'redline', aim: 0, d: 'Dash through everyone in your way, cutting and poisoning them. Nothing can hurt you until you stop.' },
          { name: 'Venom flask', cost: 34, cd: 1.6, icon: 'vial', aim: 8, d: 'Break a flask that leaves a cloud for 5 seconds. Poison builds in everyone who stands in it.' }] },
      { name: 'Smoke veil', cost: 26, cd: 9, lvl: 3, icon: 'smoke', d: 'Vanish in smoke for 3.5 seconds. Foes lose you, and those in the smoke slow to a crawl.',
        alt: [{ name: 'Straw double', cost: 26, cd: 9, icon: 'straw', aim: 6, d: 'Leave a double that foes attack for 4 seconds. Then it bursts into poison.' },
          { name: 'Behind you', cost: 28, cd: 5, icon: 'behind', aim: 8, d: 'Appear behind a foe and drive the blade in. It counts as a strike from hiding.' }] },
      { name: 'Death in passing', cost: 0, cd: 22, lvl: 5, icon: 'passing', d: 'Flicker from foe to foe, cutting nine times. Nothing can touch you.',
        alt: [{ name: 'Black bloom', cost: 0, cd: 15, icon: 'bloom', d: 'All the poison in foes near you bursts at once for two and a half times what was left, and splashes those beside them.' },
          { name: 'Second shadow', cost: 0, cd: 24, icon: 'shadow', d: 'For 9 seconds your shadow stands behind every foe you strike and repeats each basic attack at 60% strength.' }] },
    ],
  },
};
export const CLASS_KEYS = ['warrior', 'ranger', 'mage', 'necro', 'assassin'];
export const START_W = { warrior: 'sword', ranger: 'bow', mage: 'staff', necro: 'skull', assassin: 'daggers' }, CLASS_ICON = { warrior: 'shield', ranger: 'bow', mage: 'staff', necro: 'skull', assassin: 'daggers' };
// The raised dead. life = share of the hero's life, mult = weapon damage per blow, time = seconds between blows.
export const KIN = {
  guard: { life: .66, mult: .8, time: 1.05, reach: 1.7, spd: 4.7, r: .42, rig: 'kguard', cap: 4 },
  bow: { life: .44, mult: .76, time: 1.2, reach: 8.6, spd: 4.4, r: .4, rig: 'kbow', cap: 4 },
  giant: { life: 1.8, mult: 1.95, time: 1.7, reach: 2.6, spd: 3.9, r: .8, rig: 'giant', cap: 1, area: 2.4 },
  straw: { life: 9, mult: 0, time: 9, reach: 0, spd: 0, r: .42, rig: 'kstraw', cap: 1 },
}, KIN_OF = ['guard', 'bow', 'giant'];
// Each skill has three versions: the first is written in full above, the others under alt. LOAD says which are chosen;
// view(cls) is the class as it plays right now, and dv(thing) is a boon's or relic's text for the chosen version.
export const LOAD = { meta: null, run: null }; const views = {};
export const varsOf = cls => (LOAD.run && LOAD.run.cls === cls ? LOAD.run.vars : LOAD.meta && LOAD.meta.vars && LOAD.meta.vars[cls]) || [0, 0, 0];
export function view(cls) { const v = varsOf(cls), k = cls + v.join(''); return views[k] || (views[k] = { ...CLASSES[cls], skills: CLASSES[cls].skills.map((s, i) => versions(cls, i)[v[i] || 0]) }); }
export const versions = (cls, i) => { const s = CLASSES[cls].skills[i]; return [{ ...s, v: 0 }, ...s.alt.map((a, j) => ({ ...s, ...a, v: j + 1 }))]; };
export const dv = q => { const v = q.dv && varsOf(q.cls)[q.i]; return v ? q.dv[v - 1] : q.d; };

// Weapon type decides how the basic attack works, not only how hard it hits.
export const WEAPONS = {
  sword: { cls: 'warrior', name: 'Longsword', mult: 1, time: .42, icon: 'sword', d: 'Three-cut combo. The third cut is wide and heavy.' },
  maul: { cls: 'warrior', name: 'Greatmaul', mult: 2.05, time: .78, icon: 'maul', d: 'Slow overhead slams that stagger a whole group.' },
  censer: { cls: 'warrior', name: 'Censer flail', mult: .92, time: .54, icon: 'censer', d: 'Swings all the way around you and sets foes alight.' },
  bow: { cls: 'ranger', name: 'Longbow', mult: 1.35, time: .54, icon: 'bow', d: 'Heavy arrows that pass through every foe in line.' },
  crossbow: { cls: 'ranger', name: 'Crossbow', mult: .66, time: .25, icon: 'crossbow', d: 'A rapid stream of bolts at one target.' },
  knives: { cls: 'ranger', name: 'Throwing knives', mult: .62, time: .42, icon: 'knives', d: 'Three knives in a short fan. Deadly up close.' },
  staff: { cls: 'mage', name: 'Ember staff', mult: 1.15, time: .56, icon: 'staff', d: 'Orbs of fire that burst on impact.' },
  wand: { cls: 'mage', name: 'Frost wand', mult: .6, time: .27, icon: 'wand', d: 'Quick shards of ice that slow, then freeze.' },
  tome: { cls: 'mage', name: 'Storm tome', mult: .84, time: .5, icon: 'tome', d: 'Lightning that leaps between three foes.' },
  skull: { cls: 'necro', name: 'Whispering skull', mult: 1.2, time: .52, icon: 'skull', d: 'Skulls that turn in the air to follow their prey.' },
  scythe: { cls: 'necro', name: 'Gravescythe', mult: 1.55, time: .66, icon: 'scythe', d: 'Wide reaping cuts. Each foe you hit mends you and your dead. Holding it, you take 20% less damage.' },
  lantern: { cls: 'necro', name: 'Soul lantern', mult: .56, time: .3, icon: 'lantern', d: 'A pale light that burns every foe in front of you.' },
  daggers: { cls: 'assassin', name: 'Twin daggers', mult: .68, time: .25, icon: 'daggers', d: 'Fast stabs at one foe. From behind they hit 40% harder.' },
  sickles: { cls: 'assassin', name: 'Hooked sickles', mult: .88, time: .42, icon: 'sickles', d: 'Wide cuts to nearly every side, with more poison on each.' },
  chain: { cls: 'assassin', name: 'Chain knife', mult: 1, time: .5, icon: 'chain', d: 'A blade on a chain that flies through foes and comes back.' },
};
export const BASES = {
  helm: ['Hood', 'Sallet', 'Great helm', 'Mitre'], armor: ['Jerkin', 'Mail', 'Plate', 'Vestment'], boots: ['Boots', 'Greaves', 'Sabatons'],
  amulet: ['Locket', 'Rosary', 'Pendant'], ring: ['Band', 'Signet', 'Loop'],
};
export const NAME_A = ['Gallow', 'Wither', 'Hollow', 'Sorrow', 'Grim', 'Ashen', 'Vesper', 'Carrion', 'Pale', 'Dusk', 'Thorn', 'Black', 'Widow', 'Cold', 'Rook', 'Grave', 'Bitter', 'Tallow'];
export const NAME_B = { weapon: ['fang', 'dirge', 'verdict', 'bite', 'vow', 'hymn', 'wail', 'edge'], helm: ['brow', 'gaze', 'crown', 'vigil', 'veil'], armor: ['shroud', 'husk', 'ward', 'mantle', 'cage'], boots: ['tread', 'stride', 'march', 'trail'], amulet: ['heart', 'tear', 'whisper', 'charm'], ring: ['coil', 'knot', 'oath', 'seal'] };

// ---- Relics: each one changes a rule -----------------------------------
export const RELICS = {
  candles: { slot: 'helm', name: 'Crown of candles', d: 'Three flames circle you and burn what they touch.' },
  marrowcrown: { slot: 'helm', name: 'Marrow crown', d: 'Each kill adds 3% damage, up to 45%. A hit that hurts you takes a third of it away.' },
  saintcage: { slot: 'armor', name: 'Ribs of the saint', d: 'Once per floor, a killing blow leaves you at 40% life instead.' },
  spineshroud: { slot: 'armor', name: 'Spine shroud', d: 'When you are hit, bone spikes burst out all around you.' },
  footfire: { slot: 'boots', name: "Pallbearer's tread", d: 'You leave burning footprints.' },
  drowned: { slot: 'boots', name: 'Drowned walkers', d: 'Your evade leaves a freezing pool behind.' },
  widow: { slot: 'amulet', name: "Widow's locket", d: 'Below 40% life you deal 40% more damage and take 35% less.' },
  foundry: { slot: 'amulet', name: 'Heart of the foundry', d: 'Burning foes explode when they die.' },
  echo: { slot: 'amulet', name: 'Second voice', d: 'Basic attacks have a 30% chance to strike twice.' },
  thirteenth: { slot: 'ring', name: 'The thirteenth toll', d: 'Every 13th hit rings out in a wide shockwave.' },
  digger: { slot: 'ring', name: "Gravedigger's band", d: 'Foes have a 35% chance to burst into shrapnel when they die.' },
  miser: { slot: 'ring', name: "Miser's coil", d: '+1% damage for every 12 gold you carry, up to 50%.' },
  wave: { slot: 'weapon', base: 'sword', name: "Sexton's edge", d: 'The third cut throws a wave of force across the room.' },
  cathedral: { slot: 'weapon', base: 'maul', name: 'Cathedral breaker', d: 'Every slam cracks the floor forward in three bursts.' },
  smoke: { slot: 'weapon', base: 'censer', name: "Saint Orsolo's censer", d: 'Swings leave a ring of burning incense.' },
  dervish: { cls: 'warrior', slot: 'armor', name: 'Dervish plate', d: 'Reaping spin lasts twice as long and pulls foes in.', i: 0, dv: ['Thrown verdict sends two blades that pull foes back with them.', "Reaper's arc drags foes in and cuts a second time, all the way around."] },
  oathplate: { cls: 'warrior', slot: 'helm', name: 'Helm of the last oath', d: 'Above 60 fury, foes near you burn.' },
  mourn: { slot: 'weapon', base: 'bow', name: 'Mournstring', d: 'Arrows split in three at the first foe they strike.' },
  preacher: { slot: 'weapon', base: 'crossbow', name: 'Nail preacher', d: 'Every fifth bolt explodes.' },
  magpie: { slot: 'weapon', base: 'knives', name: 'Magpie set', d: 'Knives fly back to your hand and cut again on the way.' },
  foxwidow: { cls: 'ranger', slot: 'boots', name: 'Foxwidow boots', d: 'Tumbling drops a thorn trap.' },
  crow: { cls: 'ranger', slot: 'amulet', name: 'The crow father', d: 'A crow hunts beside you, always.' },
  pyre: { slot: 'weapon', base: 'staff', name: 'Pyre of Saint Ilse', d: 'Fire orbs leave the ground burning.' },
  winter: { slot: 'weapon', base: 'wand', name: "Winter's finger", d: 'Shards pierce, and frozen foes take 50% more damage.' },
  psalter: { slot: 'weapon', base: 'tome', name: 'Storm psalter', d: 'Lightning leaps to four more foes.' },
  twinsoul: { cls: 'mage', slot: 'armor', name: 'Robe of the twin soul', d: 'Blink bursts at both ends, twice as hard.' },
  knot: { cls: 'mage', slot: 'ring', name: 'Astral knot', d: 'Skills have a 30% chance to be free and ready again at once.' },
  tamsin: { slot: 'weapon', base: 'skull', name: "Old Tamsin's head", d: 'Skulls burst where they bite, hurting everyone around.' },
  harvest: { slot: 'weapon', base: 'scythe', name: 'Harvest home', d: 'Foes killed by its blade stand up and fight for you for 7 seconds.' },
  watch: { slot: 'weapon', base: 'lantern', name: 'Lantern of the last watch', d: 'Foes in its light slow down and take 30% more damage from your dead.' },
  shroud: { cls: 'necro', slot: 'armor', name: 'Shroud of many hands', d: 'One more of your dead can stand at once.', i: 0, dv: ['One more bowman can stand at once.', 'Your giant is 30% stronger and tougher.'] },
  bonetithe: { cls: 'necro', slot: 'ring', name: 'Bone tithe', d: 'When one of your dead falls, it bursts and heals you for 5% of your life.' },
  vane: { slot: 'weapon', base: 'daggers', name: "Saint Vane's pair", d: 'Every fourth stab cuts everyone around you.' },
  moons: { slot: 'weapon', base: 'sickles', name: 'The crooked moons', d: 'Cuts drag foes in, and poison them half as much again.' },
  eel: { slot: 'weapon', base: 'chain', name: 'Eel tongue', d: 'The first foe the knife strikes passes the blow on to three more.' },
  noone: { cls: 'assassin', slot: 'boots', name: 'Shoes of no one', d: 'A kill from hiding hides you again.' },
  sister: { cls: 'assassin', slot: 'amulet', name: 'Vial of the quiet sister', d: 'Poisoned foes move 20% slower, and leave a poison cloud when they die.' },
};

// ---- Sets: any six slots, a bonus at two pieces and a rule change at four ----------
export const SETS = {
  march: { name: 'Funeral march', icon: 'boot', two: '+8% move speed, +8% attack speed', s: { ms: 8, as: 8 }, four: 'Each kill makes you 4% faster and stronger for 5 seconds, up to 10 times.' },
  wright: { name: 'Candlewright', icon: 'flame', two: 'Hits burn for 40% extra', s: { burn: 40 }, four: 'Burning foes take 25% more damage from you, and their fire leaps to a neighbour every second.' },
  choir: { name: 'Drowned choir', icon: 'frost', two: '25% chance to chill, then freeze', s: { chill: 25 }, four: 'Chilled and frozen foes take 25% more damage, and shatter over those near them when they die.' },
  warden: { cls: 'warrior', name: 'Gravewarden', icon: 'shield', two: '+20% life, +20% armour', s: { lifep: 20, armorp: 20 }, four: 'A blow you take arms your next swing: it bursts around you for heavy damage and heals 6% of your life.' },
  pilgrim: { cls: 'warrior', name: 'Red pilgrim', icon: 'axe', two: '+15% skill damage, +20% resource gained', s: { skill: 15, res: 20 }, four: 'Skills hit 30% harder, and each one you use brings your third skill 2 seconds closer.' },
  fox: { cls: 'ranger', name: 'Gallows fox', icon: 'roll', two: 'Evade returns 25% sooner, +15% critical damage', s: { evcd: 25, critd: 15 }, four: 'Tumbling looses six arrows around you, and your next three shots are sure criticals.' },
  rookery: { cls: 'ranger', name: 'Rookery', icon: 'raven', two: '+8% critical chance', s: { crit: 8 }, four: 'Critical hits have a 35% chance to send a raven after the foe.' },
  psalms: { cls: 'mage', name: 'Nine psalms', icon: 'tome', two: '20% chance to arc lightning', s: { shock: 20 }, four: 'Every ninth hit of your basic attack makes your next skill free and twice as strong.' },
  regent: { cls: 'mage', name: 'Ashen regent', icon: 'comet', two: '+20% skill damage', s: { skill: 20 }, four: 'Blink calls a comet down where you stood and gives a barrier worth 12% of your life.' },
  sexton: { cls: 'necro', name: "Sexton's company", icon: 'raise', two: 'Your dead deal 25% more damage', s: { min: 25 }, four: 'Foes have a 25% chance to stand up on your side for 8 seconds when they die.' },
  pale: { cls: 'necro', name: 'Pale court', icon: 'graves', two: '+15% life, +15% skill damage', s: { lifep: 15, skill: 15 }, four: 'Each of your dead near you takes 8% of every blow meant for you, up to five of them.' },
  guild: { cls: 'assassin', name: 'Night guild', icon: 'smoke', two: 'Evade returns 25% sooner, +8% critical chance', s: { evcd: 25, crit: 8 }, four: 'Striking from hiding gives 35% more damage for 4 seconds.' },
  sisters: { cls: 'assassin', name: 'Quiet sisters', icon: 'vial', two: 'Hits poison for 35% extra', s: { tox: 35 }, four: 'Your poison works twice as fast, and passes to a neighbour when its victim dies.' },
};
export const setsFor = cls => Object.keys(SETS).filter(k => !SETS[k].cls || SETS[k].cls === cls);

// ---- Boons: chosen at each level ---------------------------------------
export const BOONS = {
  edge: { name: 'Keen edge', max: 5, icon: 'sword', d: '+14% damage', s: { dmg: 14 } },
  hands: { name: 'Quick hands', max: 4, icon: 'haste', d: '+12% attack speed', s: { as: 12 } },
  cruel: { name: 'Cruelty', max: 4, icon: 'eye', d: '+7% critical chance, +20% critical damage', s: { crit: 7, critd: 20 } },
  blood: { name: 'Iron blood', max: 4, icon: 'heart', d: '+15% life', s: { lifep: 15 } },
  hide: { name: 'Thick hide', max: 3, icon: 'shield', d: '+25% armour and +15 armour', s: { armor: 15, armorp: 25 } },
  hunger: { name: 'Grave hunger', max: 3, icon: 'skull', d: 'Each kill heals 2% of your life', s: { lokp: 2 } },
  fleet: { name: 'Fleet of foot', max: 3, icon: 'boot', d: '+8% move speed, evade returns 15% sooner', s: { ms: 8, evcd: 15 } },
  ember: { name: 'Ember brand', max: 3, icon: 'flame', d: 'Hits burn for 25% extra', s: { burn: 25 } },
  rime: { name: 'Rime brand', max: 3, icon: 'frost', d: '18% chance to chill, then freeze', s: { chill: 18 } },
  storm: { name: 'Storm brand', max: 3, icon: 'bolt', d: '18% chance to arc lightning to two foes', s: { shock: 18 } },
  scav: { name: 'Scavenger', max: 3, icon: 'coin', d: '+25% loot luck, +25% gold', s: { luck: 25, gold: 25 } },
  mind: { name: 'Clear mind', max: 3, icon: 'nova', d: '12% faster cooldowns, +15% resource', s: { cdr: 12, res: 15 } },
  adept: { name: 'Dark study', max: 4, icon: 'book', d: '+20% skill damage', s: { skill: 20 } },
  reach: { name: 'Long shadow', max: 3, icon: 'area', d: '+14% area', s: { area: 14 } },
  exec: { name: 'Executioner', max: 1, icon: 'axe', d: '+45% damage to foes below 35% life' },
  candle: { name: 'Corpse candle', max: 1, icon: 'flame', d: 'Foes have a 25% chance to explode on death' },
  wind: { name: 'Second wind', max: 1, icon: 'flask', d: 'Drinking a flask also gives +35% damage for 6 seconds' },
  sense: { name: 'Relic sense', max: 1, icon: 'chest', d: 'Elites and guardians drop one more item' },
  glass: { name: 'Glass vow', max: 1, icon: 'cracked', d: '+40% damage, but 20% less life', s: { dmg: 40, lifep: -20 } },
  // Warrior
  hooks: { cls: 'warrior', name: 'Hooked chains', max: 1, icon: 'spin', d: 'Reaping spin drags foes toward you and costs 10 less fury', i: 0, dv: ['Thrown verdict drags foes back with it and costs 10 less fury', "Reaper's arc drags foes in first and costs 10 less fury"] },
  after: { cls: 'warrior', name: 'Aftershock', max: 1, icon: 'slam', d: 'Gravebreaker strikes the ground a second time', i: 1, dv: ['Fault line cracks a second time', 'Headstone shatters twice'] },
  bulwark: { cls: 'warrior', name: 'Bulwark', max: 1, icon: 'shield', d: 'Shield rush grants a barrier worth 18% of your life' },
  bloodfury: { cls: 'warrior', name: 'Red mist', max: 1, icon: 'heart', d: '+30% damage while fury is above half' },
  longoath: { cls: 'warrior', name: 'Long oath', max: 1, icon: 'oath', d: 'Kills during Bell oath add a second to it', i: 2, dv: ["Kills during Martyr's bell add half a second to it", 'Kills during War bell add a second to it'] },
  // Ranger
  split: { cls: 'ranger', name: 'Split shaft', max: 2, icon: 'volley', d: 'Basic attacks fire one more missile' },
  third: { cls: 'ranger', name: 'Third step', max: 1, icon: 'roll', d: 'One more tumble charge' },
  trapper: { cls: 'ranger', name: 'Trapper', max: 1, icon: 'trap', d: 'Throw three traps at once', i: 1, dv: ['Caltrops cover twice the ground', 'Throw three kegs at once'] },
  wide: { cls: 'ranger', name: 'Iron rain', max: 1, icon: 'volley', d: 'Volley fires five more arrows', i: 0, dv: ['Two lighter arrows fly beside Heartseeker', 'Falling shafts cover more ground and last a second longer'] },
  murder: { cls: 'ranger', name: 'Murder of crows', max: 1, icon: 'raven', d: 'Raven storm is larger and lasts 3 seconds longer', i: 2, dv: ['Black feathers lasts 4 seconds longer', 'Raven cloak lasts 1.2 seconds longer'] },
  // Mage
  twin: { cls: 'mage', name: 'Falling sisters', max: 1, icon: 'comet', d: 'Two smaller comets follow Cinder comet', i: 0, dv: ['Ember breath ends with a small comet', 'Two smaller suns roll beside Slow sun'] },
  deep: { cls: 'mage', name: 'Deep winter', max: 1, icon: 'frost', d: 'Frozen foes take 40% more damage' },
  step: { cls: 'mage', name: 'Echoing step', max: 1, icon: 'blink', d: 'Blink has two charges' },
  spread: { cls: 'mage', name: 'Wildfire', max: 1, icon: 'flame', d: 'Burning foes spread their fire when they die' },
  orbit: { cls: 'mage', name: 'Kept spirit', max: 1, icon: 'tempest', d: 'One spirit always circles you, and Soul tempest calls three more', i: 2, dv: ['One spirit always circles you, and Stopped hour lasts 1.5 seconds longer', 'One spirit always circles you, and Grave twin raises two'] },
  // Necromancer
  legion: { cls: 'necro', name: 'Deep graves', max: 1, icon: 'raise', d: 'One more of your dead can stand at once', i: 0, dv: ['One more bowman can stand at once', 'Your giant is 30% stronger and tougher'] },
  orders: { cls: 'necro', name: 'Cruel orders', max: 3, icon: 'skull', d: 'Your dead deal 30% more damage', s: { min: 30 } },
  coldh: { cls: 'necro', name: 'Cold hands', max: 1, icon: 'frost', d: 'Blows from your dead chill, then freeze' },
  supper: { cls: 'necro', name: 'Shared supper', max: 1, icon: 'heart', d: 'Each kill by your dead heals you 2% and gives 8 essence' },
  restless: { cls: 'necro', name: 'Restless bones', max: 1, icon: 'burst', d: 'Corpse burst strikes a second time', i: 1, dv: ['Grasping hands reach wider and last 2 seconds longer', 'Black mark passes to another foe when a marked one dies'] },
  night: { cls: 'necro', name: 'Long night', max: 1, icon: 'graves', d: 'Open the graves raises three more', i: 2, dv: ['Bone storm lasts 3 seconds longer', 'Deathless hour lasts 3 seconds longer'] },
  // Assassin
  dose: { cls: 'assassin', name: 'Double dose', max: 3, icon: 'vial', d: 'Hits poison for 30% extra', s: { tox: 30 } },
  firstb: { cls: 'assassin', name: 'First blood', max: 1, icon: 'daggers', d: 'Strikes from hiding deal another 60%' },
  spineb: { cls: 'assassin', name: 'Cold spine', max: 1, icon: 'behind', d: 'Hits from behind deal 25% more' },
  window: { cls: 'assassin', name: 'Open window', max: 1, icon: 'smoke', d: 'Shadow slip has two charges' },
  morek: { cls: 'assassin', name: 'Deep pockets', max: 1, icon: 'fan', d: 'Fan of knives throws a second ring', i: 0, dv: ['Red line can be drawn twice before it rests', 'Venom flask breaks into two clouds'] },
  dusk: { cls: 'assassin', name: 'Long dusk', max: 1, icon: 'moon', d: 'Smoke veil lasts 2 seconds longer', i: 1, dv: ['Straw double lasts 2 seconds longer and bursts twice as hard', 'Behind you hides you again for 1.5 seconds'] },
  fulld: { cls: 'assassin', name: 'Full dark', max: 1, icon: 'passing', d: 'Death in passing cuts five more times', i: 2, dv: ['Black bloom bursts for four times what was left', 'Second shadow strikes at full strength'] },
};

// ---- What bell bronze buys: help for the next run. (UPGRADES is the first version's list, kept to convert old saves.)
export const GOODS = [
  { k: 'flask', name: 'A full skin', icon: 'flask', cost: 12, d: 'One more flask' },
  { k: 'gold', name: 'Burial purse', icon: 'coin', cost: 10, d: 'Start with 120 gold' },
  { k: 'redraw', name: 'Blank page', icon: 'die', cost: 12, d: 'Redraw your boon choices once' },
  { k: 'weapon', name: 'Old armoury', icon: 'axe', cost: 25, d: 'Start with a Rare weapon' },
];
export const RELIC_COST = 80, HEIR_COST = 40;
export const UPGRADES = [
  { k: 'vigor', name: 'Vigour', icon: 'heart', cost: [15, 30, 55, 90, 140], d: '+8% life per rank' },
  { k: 'might', name: 'Might', icon: 'sword', cost: [15, 30, 55, 90, 140], d: '+7% damage per rank' },
  { k: 'plate', name: 'Tempered skin', icon: 'shield', cost: [20, 45, 80], d: '+12 armour per rank' },
  { k: 'flask', name: 'Deeper flask', icon: 'flask', cost: [40, 110], d: '+1 flask per rank' },
  { k: 'fortune', name: 'Fortune', icon: 'chest', cost: [25, 50, 85, 130], d: '+12% loot luck per rank' },
  { k: 'purse', name: 'Burial purse', icon: 'coin', cost: [15, 35, 60], d: 'Start with 60 more gold per rank' },
  { k: 'armory', name: 'Old armoury', icon: 'axe', cost: [30, 90], d: 'Start with a Fine weapon, then a Rare one' },
  { k: 'insight', name: 'Insight', icon: 'eye', cost: [25, 60, 110], d: 'Redraw your boon choices once more per run, per rank' },
  { k: 'fourth', name: 'Fourth path', icon: 'book', cost: [120], d: 'Choose from four boons instead of three' },
  { k: 'tithe', name: 'Tithe', icon: 'bell', cost: [30, 70, 120], d: '+15% bell bronze per rank' },
  { k: 'heirloom', name: 'Heirloom', icon: 'ring', cost: [80], d: 'When a run ends, keep one item for the next' },
  { k: 'second', name: 'Second toll', icon: 'skull', cost: [180], d: 'Once per run, rise again with half your life' },
];

// ---- Foes ----------------------------------------------------------------
export const FOES = {
  // Ossuary
  bones: { name: 'Risen', hp: 30, dmg: 9, spd: 2.7, r: .45, xp: 5, ai: 'melee', range: 1.5, wind: .5, cd: 1.1 },
  archer: { name: 'Bone archer', hp: 22, dmg: 9, spd: 2.4, r: .42, xp: 6, ai: 'ranged', range: 8.5, wind: .65, cd: 1.7, shot: 'bone' },
  hound: { name: 'Carrion hound', hp: 20, dmg: 8, spd: 4.3, r: .45, xp: 5, ai: 'lunge', range: 3.6, wind: .42, cd: 1.5 },
  bloat: { name: 'Bloat', hp: 40, dmg: 20, spd: 1.9, r: .62, xp: 8, ai: 'bomb', range: 1.5, wind: .75, cd: 9, boom: 2.6 },
  // Nave
  monk: { name: 'Drowned monk', hp: 36, dmg: 11, spd: 2.6, r: .46, xp: 7, ai: 'melee', range: 1.6, wind: .52, cd: 1.1 },
  cantor: { name: 'Cantor', hp: 28, dmg: 11, spd: 2.2, r: .45, xp: 9, ai: 'caster', range: 8, wind: .8, cd: 2.4, shot: 'orb' },
  knight: { name: 'Pale knight', hp: 66, dmg: 15, spd: 2.1, r: .55, xp: 12, ai: 'melee', range: 1.8, wind: .62, cd: 1.3, guard: true },
  leech: { name: 'Font leech', hp: 16, dmg: 7, spd: 4.0, r: .38, xp: 4, ai: 'lunge', range: 3.2, wind: .36, cd: 1.3 },
  // Foundry
  imp: { name: 'Cinder imp', hp: 22, dmg: 11, spd: 3.8, r: .38, xp: 7, ai: 'ranged', range: 7, wind: .5, cd: 1.6, shot: 'fire' },
  smith: { name: 'Chained smith', hp: 46, dmg: 15, spd: 2.7, r: .5, xp: 10, ai: 'melee', range: 1.8, wind: .56, cd: 1.1 },
  golem: { name: 'Slag golem', hp: 120, dmg: 26, spd: 1.7, r: .8, xp: 20, ai: 'slam', range: 2.4, wind: .95, cd: 2.2, boom: 2.5 },
  shade: { name: 'Vesper\'s shade', hp: 34, dmg: 10, spd: 2.6, r: .6, xp: 0, ai: 'shade', range: 6, wind: .95, cd: 1.6 },
  thrall: { name: 'Bell thrall', hp: 48, dmg: 13, spd: 2.0, r: .5, xp: 13, ai: 'pulse', range: 4, wind: 1.0, cd: 3, boom: 4.2 },
};
export const BOSSES = {
  mother: { name: 'Mother Marrow', title: 'She gathers what is left', hp: 5200, dmg: 12.5, spd: 2.3, r: 1.1, xp: 60, boss: true, bronze: 14 },
  jaw: { name: 'Old Hollowjaw', title: 'Nobody fed the kennel', hp: 4700, dmg: 12, spd: 4.2, r: 1.15, xp: 60, boss: true, bronze: 14 },
  wax: { name: 'The Wax Martyr', title: 'Still burning for you', hp: 4600, dmg: 11.5, spd: 1.3, r: 1.0, xp: 60, boss: true, bronze: 14 },
  abbot: { name: 'The Drowned Abbot', title: 'Still preaching to the water', hp: 19000, dmg: 14, spd: 2.2, r: .9, xp: 90, boss: true, bronze: 24 },
  marshal: { name: 'The Pale Marshal', title: 'He never left his post', hp: 16500, dmg: 14, spd: 3.0, r: .95, xp: 90, boss: true, bronze: 24, guard: true },
  wyrm: { name: 'The Thing in the Font', title: 'It has learned to pray', hp: 18500, dmg: 14, spd: 2.6, r: 1.2, xp: 90, boss: true, bronze: 24 },
  ringer: { name: 'The Last Ringer', title: 'One more toll', hp: 59000, dmg: 15, spd: 2.6, r: 1.15, xp: 0, boss: true, bronze: 60, last: 1 },
  founder: { name: 'Cast-Father Orrin', title: 'He poured the first bell', hp: 66000, dmg: 15, spd: 2.2, r: 1.25, xp: 0, boss: true, bronze: 60, last: 1 },
  queen: { name: 'Queen Vesper, unburied', title: 'She hears it too', hp: 54000, dmg: 12.5, spd: 3.0, r: .85, xp: 0, boss: true, bronze: 60, last: 1 },
};
// Who can wait on each boss floor. A run picks one per floor, and never the same as last time.
export const BOSS_SLOTS = { 1: ['mother', 'jaw', 'wax'], 3: ['abbot', 'marshal', 'wyrm'], 6: ['ringer', 'founder', 'queen'] };
export const ELITE = {
  swift: { name: 'Swift', color: 0xe8d060 }, molten: { name: 'Molten', color: 0xff6a28 }, frost: { name: 'Frostbound', color: 0x70c8ff },
  vampire: { name: 'Thirsting', color: 0xd02840 }, warded: { name: 'Warded', color: 0x9adfc8 }, split: { name: 'Teeming', color: 0xb060d8 },
};

// ---- The descent -----------------------------------------------------------
export const CHAPTERS = [
  { key: 'ossuary', name: 'The Ossuary', foes: [['bones', 10], ['archer', 4], ['hound', 4], ['bloat', 2]] },
  { key: 'nave', name: 'The Drowned Nave', foes: [['monk', 9], ['cantor', 4], ['leech', 5], ['knight', 3]] },
  { key: 'foundry', name: 'The Bell Foundry', foes: [['smith', 8], ['imp', 6], ['thrall', 3], ['golem', 2]] },
  { key: 'belfry', name: 'The Belfry Below', foes: [['bones', 5], ['thrall', 2]] },
];
export const FLOORS = [
  { ch: 0, rooms: 6, name: 'First steps down' }, { ch: 0, rooms: 5, boss: 'mother', name: 'Her cradle' },
  { ch: 1, rooms: 7, name: 'Below the waterline' }, { ch: 1, rooms: 5, boss: 'abbot', name: 'The flooded altar' },
  { ch: 2, rooms: 7, name: 'The casting halls' }, { ch: 2, rooms: 7, name: 'The long furnace' },
  { ch: 3, rooms: 1, boss: 'ringer', name: 'Where it hangs' },
];
export const PATHS = {
  quiet: { name: 'The quiet stair', icon: 'heart', good: 'Heal 40% of your life', bad: 'Nothing waits in ambush, nothing extra to win', rest: 1 },
  moon: { name: 'Blood moon', icon: 'moon', good: '+80% loot luck', bad: 'Foes have 25% more life and damage', luck: 80, foe: 1.25 },
  vault: { name: 'The sealed vault', icon: 'chest', good: 'A treasure room with two chests', bad: 'Two elites guard it', vault: 1 },
  shrine: { name: 'Pilgrim road', icon: 'shrine', good: 'Two extra shrines', bad: 'Foes move 12% faster', shrines: 2, haste: 1.12 },
  swarm: { name: 'The crowded grave', icon: 'skull', good: 'More foes, more experience and drops', bad: '45% more foes', count: 1.45 },
  hunt: { name: 'Wanted dead', icon: 'axe', good: 'Elites always drop Rare or better', bad: 'Three more elites', elites: 3 },
  bronze: { name: 'Bronze vein', icon: 'bell', good: 'Twice the bell bronze', bad: 'Foes hit 20% harder', bronze: 2, foeDmg: 1.2 },
};
export const SHRINES = {
  fury: { name: 'Shrine of wrath', d: '+50% damage for 40 seconds', color: 0xff4a30, t: 40 },
  stone: { name: 'Shrine of stone', d: 'Take 45% less damage for 40 seconds', color: 0xb8c0c8, t: 40 },
  haste: { name: 'Shrine of wind', d: 'Attack and move 25% faster for 40 seconds', color: 0x7fe0c0, t: 40 },
  font: { name: 'Healing font', d: 'Life and one flask restored', color: 0xe05070 },
  cursed: { name: 'Cursed altar', d: 'They come for what you took', color: 0xb83cc0 },
};
export const BUFFS = {
  fury: { name: 'Wrath', icon: 'axe' }, stone: { name: 'Stone', icon: 'shield' }, haste: { name: 'Wind', icon: 'haste' }, oath: { name: 'Bell oath', icon: 'oath' }, wind: { name: 'Second wind', icon: 'flask' }, slip: { name: 'Slipstream', icon: 'boot' }, marrow: { name: 'Marrow crown', icon: 'skull' },
  mart: { name: "Martyr's bell", icon: 'shield' }, war: { name: 'War bell', icon: 'bell' }, feather: { name: 'Black feathers', icon: 'crowf' }, cloak: { name: 'Raven cloak', icon: 'cloak' }, sure: { name: 'Sure shot', icon: 'eye' }, shell: { name: 'Shell of rime', icon: 'shell' }, halt: { name: 'Stopped hour', icon: 'hour' }, march: { name: 'Funeral march', icon: 'boot' }, armed: { name: 'Gravewarden', icon: 'axe' }, psalm: { name: 'Nine psalms', icon: 'tome' },
  hide: { name: 'Hidden', icon: 'smoke' }, guild: { name: 'Night guild', icon: 'daggers' }, shadow: { name: 'Second shadow', icon: 'shadow' }, bstorm: { name: 'Bone storm', icon: 'bstorm' }, deathless: { name: 'Deathless hour', icon: 'deathless' }, drive: { name: 'Driven on', icon: 'raise' }, wrath: { name: 'Last order', icon: 'skull' },
};
export const DEATH_LINES = ['The bell tolls. You will hear it again.', 'Cold stone, then the sound of bronze.', 'Not the first grave you have climbed out of.', 'Below, something keeps ringing.'];
export const XP_NEED = l => Math.round(34 * Math.pow(1.36, l - 1));

// Difficulty per floor. Tuned with the autoplay test in /test.
export const HP_MUL = [1.5, 2.93, 5.8, 10.1, 16.7, 25.5, 34.4];
export const DMG_MUL = [1.8, 2.85, 4.55, 6.5, 9.2, 12.2, 13.8];
export const TOLL = t => ({ hp: 1 + (t - 1) * .34 + (t - 1) ** 2 * .055, dmg: 1 + (t - 1) * .16 + (t - 1) ** 2 * .034, luck: (t - 1) * 18, bronze: 1 + (t - 1) * .35 });

// ---- Below the bell: floors without end -------------------------------------------------
export const LAST = FLOORS.length - 1;                                 // index of the floor where the bell hangs
export const below = i => Math.max(0, i - LAST);                       // how many floors under it
export const DEEP = { hp: 1.44, dmg: 1.2, arm: 1.27, xp: 1.27, lasting: .4, luck: 12, bronze: 6, half: .5, boss: 49000, bossDmg: 14 };
export const hpMul = i => HP_MUL[Math.min(i, LAST)] * DEEP.hp ** below(i);
export const dmgMul = i => DMG_MUL[Math.min(i, LAST)] * DEEP.dmg ** below(i);
export const temperCap = i => 5 + Math.min(5, Math.floor(below(i) / 3));   // smiths can go further with what comes from below
export const DEEP_CH = ['The Ashen Ossuary', 'The White Nave', 'The Cold Foundry', "The Bell's Shadow"];
const DEEP_NAMES = ['The stair nobody cut', 'Where the ringing went', 'A second dark', 'The unlit choir', 'Room for more', 'Older than the church', 'The patient halls', 'Under the roots', 'The house of no doors', 'What the bell held down', 'Cold hearths', 'The long forgetting', 'Their names worn off', 'The last of the candles', 'Deeper than graves', 'Where bronze will not ring'];
// How far each chapter's foes are raised so that they belong this far down.
export const DEEP_UP = {}; [[1.45, 1.45], [1.25, 1.2], [1, 1]].forEach((v, c) => { for (const [k] of CHAPTERS[c].foes) DEEP_UP[k] = v; }); DEEP_UP.shade = [1.3, 1.35];
// The plan of any floor. Below the bell it comes from the run's seed, so a run that is closed and opened again finds the same floors.
export function floorDef(i, run) {
  if (i <= LAST) return FLOORS[i];
  const rng = makeRng(run.seed * 3 + 4177), names = rng.shuffle(DEEP_NAMES), all = Object.keys(BOSSES), met = [run.bosses ? run.bosses[LAST] : 'ringer']; let ch = 2, d = null;
  for (let j = LAST + 1; j <= i; j++) {
    const n = j - LAST, isBoss = n % 3 === 0, boss = isBoss ? rng.pick(all.filter(b => !met.slice(-5).includes(b))) : undefined; if (boss) met.push(boss);
    ch = rng.pick([0, 1, 2].filter(c => c !== ch)); const melee = rng.shuffle(['bones', 'monk', 'smith', 'knight']), far = rng.shuffle(['archer', 'cantor', 'imp']), odd = rng.shuffle(['hound', 'leech', 'bloat', 'thrall', 'golem', 'shade']), rare = { bloat: 2, golem: 2, thrall: 3 };
    const foes = [[melee[0], 8], [melee[1], 4], [far[0], n > 5 ? 5 : 4], [odd[0], rare[odd[0]] || 4], [odd[1], rare[odd[1]] || 3]]; if (n > 3) foes.push([far[1], 2]);
    d = { ch: boss && BOSSES[boss].last ? 3 : ch, rooms: isBoss ? 5 : rng.int(6, 7), boss, name: names[(n - 1) % names.length], foes, deep: n };
  } return d;
}
// Paths below the bell can join two in one: 'moon+hunt'.
export const pathOf = k => { const a = (k || 'quiet').split('+').map(q => PATHS[q] || PATHS.quiet); return a.length < 2 ? a[0] : Object.assign({}, ...a, { name: a[0].name + ' and ' + a[1].name[0].toLowerCase() + a[1].name.slice(1), icon: a[0].icon, good: a.map(q => q.good).join('. '), bad: a.map(q => q.bad).join('. ') }); };
