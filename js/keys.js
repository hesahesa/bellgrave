// The keystones: forty rules that change how a class is played. Each gives something big and takes something away.
// game.js calls in here at fixed moments: every frame, before a blow lands either way, on a kill, on an evade, on a skill.
import { R, TAU, clamp, lerp, dist, dist2, angDiff, fmtN } from './util.js';
import { C } from './fx.js';
import { play, buzz } from './audio.js';
import * as THREE from '../vendor/three.min.js';
const tint = new THREE.Color(0x4a4e52);

export const KeyMixin = {
  hp() { return this.tf('glass') ? this.hero.barrier : this.hero.life; },
  // A skill that a keystone has taken away.
  gone(i) { const t = this.stats.tf; return (i === 2 && !!t.flock) || (i === 0 && !!t.byhand); },
  // Life lost to one's own bargain never kills by itself.
  lose(d) { const H = this.hero; if (this.tf('glass')) H.barrier = Math.max(1, H.barrier - d); else H.life = Math.max(1, H.life - d); H.hurtT = .2; },
  shellMax() { return this.stats.maxLife * (this.tf('glass') ? 1 : this.tf('bones') ? .64 : 9); },
  locked() { if (!this.tf('pact')) return 0; let n = 0; for (const k of this.kin) if (!k.dead && !k.brief && k.type !== 'straw') n += k.type === 'giant' ? .2 : .08; return Math.min(.8, n); },
  haste() { const H = this.hero, t = this.stats.tf; return (t.spree ? (H.winded > 0 ? .6 : 1 + .04 * (H.spree || 0)) : 1); },

  keyTick(dt, fight, ml) {
    const H = this.hero, s = this.stats, t = s.tf; if (t.none) return;
    if (H.surgeT > 0) H.surgeT -= dt;
    if (t.debt && H.debt > 0) { H.debtT -= dt; if (H.debtT <= 0) { const d = H.debt * 1.3; H.debt = 0; H.life -= d; this.rig.flash = 1; this.rig.mat.u.uFlash.value.set(1, .2, .1, 1); this.shake = Math.max(this.shake, .6); play('hurt'); play('toll'); this.fx.number(H.x, 2.2, H.z, fmtN(Math.round(d)), 0xff5a48, 1.3); this.ui.hurt(d / s.maxLife); if (H.life <= 0 && this.fall(H.debtor)) return; } }
    if (t.statue) { const n = Math.min(8, Math.floor(H.stillT / .5)); if (n !== (H.stone || 0)) { if (n > (H.stone || 0)) { this.fx.burst(H.x, .2, H.z, 5, 0xb8c0c4, { sp: 1.4, up: 3, s: .16, a: -1, cell: C.square }); if (n === 8) { play('block'); this.fx.ring(H.x, H.z, 2, 0xd8e0e4, .4); } } else { this.fx.burst(H.x, .9, H.z, 12, 0x9aa2a6, { sp: 4, up: 3, s: .2, a: -1, cell: C.square }); play('urn', .1); } H.stone = n; this.rig.mat.color.setHex(0xffffff).lerp(tint, n * .09); } }
    if (t.spree) { if (H.winded > 0) H.winded -= dt; if (H.spree > 0 && (H.spreeT -= dt) <= 0) { if (H.spree > 4) { H.winded = 2; this.ui.toast('Out of breath', 1300); play('no'); } H.spree = 0; } }
    if (t.grip && H.thrown > 0) H.thrown -= dt;
    if (t.flock) { H.flT = (H.flT || 0) - dt; if (H.flT <= 0) { const L = this.near(H.x, H.z, 8).filter(f => f.awake); if (L.length) { this.raven(R.pick(L.slice(0, 5)), .8 * this.rank(3) * (1 + s.skill / 100)); H.flT = .42; } else H.flT = .2; } }
    if (t.charge) { const m = dist(H.x, H.z, H.cx === undefined ? H.x : H.cx, H.cz === undefined ? H.z : H.cz); H.cx = H.x; H.cz = H.z; if (m < 2 && (H.sparks || 0) < 6) { H.walk = (H.walk || 0) + m; if (H.walk > 2.1) { H.walk = 0; H.sparks = (H.sparks || 0) + 1; play('zap', .5); } } }
    if (t.unend && H.heat > 0) H.heat = Math.max(0, H.heat - dt * 1.2);
    if (t.glass) { H.glT = (H.glT || 0) - dt; const cap = s.maxLife; if (H.glT <= 0 && H.barrier < cap) { if (H.barrier <= 0) { play('shrine'); this.fx.ring(H.x, H.z, 2.2, 0xe8f4f8, .5); } H.barrier = Math.min(cap, H.barrier + cap * dt * 1.1); } H.life = Math.min(H.life, 1); }
    if (t.feast) { if (fight) this.lose(s.maxLife * .015 * dt); for (const b of this.bodies) if (dist2(b.x, b.z, H.x, H.z) < 1.2) { b.t = 0; b.eaten = 1; H.life = Math.min(s.maxLife, H.life + s.maxLife * .04); H.fed = Math.min(12, (H.buffs.fed ? H.fed : 0) + 1); H.buffs.fed = 10; play('potion', .1); this.fx.burst(b.x, .3, b.z, 9, 0xb03a30, { sp: 2, up: 4, s: .2, g: 2 }); } if (this.bodies.some(b => b.eaten)) this.bodies = this.bodies.filter(b => !b.eaten); }
    if (t.plague) { if (fight) this.lose(s.maxLife * .012 * dt); H.plT = (H.plT || 0) - dt; if (H.plT <= 0) { H.plT = .4; for (const f of this.near(H.x, H.z, 4)) if (f.awake) this.poison(f, this.toxTotal(s.wd * .34 * this.power() * (1 + s.tox / 200))); } }
    if (t.ghost) { const n = this.standing(); if (n) { H.host = 1; H.fade = 0; } else if (H.host) { if (!H.fade) { H.fade = 3; play('toll'); this.ui.toast('Raise another. 3 seconds', 1600); } H.fade -= dt; if (H.fade <= 0) { H.host = 0; H.fade = 0; H.life = 0; if (this.fall(null)) return; } } }
    if (t.bones) { const n = H.barrier > 0 ? Math.min(4, Math.ceil(H.barrier / (s.maxLife * .16) - .02)) : 0; if (n < (H.layers || 0)) { this.boom(H.x, H.z, 2.8 * s.areaM, 1.1 * this.rank(1), { proc: 1, kb: 4 }, 0xe0d6b8); this.fx.burst(H.x, 1, H.z, 12, 0xe0d6b8, { sp: 6, up: 4, a: -1, cell: C.bone, s: .4 }); play('urn'); } H.layers = n; }
    if (t.pact) H.life = Math.min(H.life, s.maxLife * (1 - this.locked()));
    if (t.wayback && H.back && (H.back.t -= dt) <= 0) H.back = null;
  },
  // ---- What the thumb sees: small counters beside the buffs
  keyHud() {
    const H = this.hero, t = this.stats.tf, o = [], add = (i, v, hot) => o.push([i, v, hot ? 1 : 0]); if (t.none) return o;
    if (t.debt && H.debt > 0) add('hour', Math.max(1, Math.ceil(H.debtT)), 1); if (t.statue && H.stone) add('stone', H.stone, H.stone > 7); if (t.spree && (H.spree || H.winded > 0)) add('haste', H.winded > 0 ? '−' : H.spree, H.winded > 0); if (t.toll4) add('oath', 4 - (H.nine || 0) % 4); if (t.ninth) add('passing', 9 - (H.nine || 0) % 9, (H.nine || 0) % 9 === 8);
    if (t.recall && this.stuck.length) add('pull', this.stuck.length, this.stuck.length > 14); if (t.unend && H.heat > .5) add('flame', '×' + (1 + .5 * Math.floor(H.heat)), H.heat > 3); if (t.charge && H.sparks) add('bolt', H.sparks, H.sparks > 5); if (t.twice && H.lastS) add(this.cls.skills[H.lastS - 1].icon, '✓'); if (t.feast && H.buffs.fed) add('hands', H.fed); if (t.bones && H.layers) add('bstorm', H.layers, H.layers > 3); if (t.ghost && H.fade > 0) add('skull', Math.ceil(H.fade), 1); if (t.paper && !(H.papT > this.t)) add('straw', '✓'); if (t.wayback && H.back) add('shadow', Math.ceil(H.back.t), 1); return o;
  },

  // ---- Blows that come in. True when a keystone swallows one whole.
  keyShield(d, src, o) {
    const H = this.hero, t = this.stats.tf; if (o.dot || t.none) return false;
    if (t.paper && !(H.papT > this.t)) { H.papT = this.t + 4; H.inv = .3; this.hide(1); this.fx.burst(H.x, 1, H.z, 9, 0xe8dcc0, { sp: 4, up: 3, s: .22, a: -1, cell: C.square }); play('blink', .1); return true; }
    if (t.ghost) { const k = this.kin.filter(k => !k.dead && k.type !== 'straw').sort((a, b) => dist2(a.x, a.z, H.x, H.z) - dist2(b.x, b.z, H.x, H.z))[0]; if (k) { H.inv = .3; k.up = Math.max(k.up, .4); this.fx.bolt(H.x, 1, H.z, k.x, 1, k.z, 0x9fd46a); this.hurtKin(k, d * .8); return true; } }
    return false;
  },
  keyTaken(d, src) { // share of a blow that gets through
    const H = this.hero, s = this.stats, t = s.tf; if (t.none) return d; if (t.statue) d *= 1 - .06 * (H.stone || 0); if (t.unseen && !H.buffs.hide) d *= 1.3; if (t.low && H.life < s.maxLife * .35 && !t.glass) d *= .75; if (t.weak && src && src.pois > 0) d *= .88; return d;
  },

  // ---- Blows that go out
  keyPower() { const H = this.hero, s = this.stats, t = s.tf; let m = 1; if (t.statue) m *= 1 + .07 * (H.stone || 0); if (t.high && this.hp() > s.maxLife * .8) m *= 1.15; if (t.feast && H.buffs.fed) m *= 1 + .05 * H.fed; if (t.bones) m *= 1 + .25 * (H.layers || 0); if (t.field && this.bodies.length) { let n = 0; for (const b of this.bodies) if (dist2(b.x, b.z, H.x, H.z) < 49) n++; m *= 1 + .03 * Math.min(5, n); } return m; },
  keyHit(f, o, back) {
    const t = this.stats.tf; let m = 1; if (t.none || o.dot) return 1;
    if (t.hunt && (f.elite || f.boss)) m *= 1.15; if (t.stund && f.stun > 0) m *= 1.2; if (t.snare && (f.mire > 0 || f.root > 0 || f.stun > 0 || f.frozen > 0)) m *= 1.15;
    if (t.early && f.life > f.max * .5) m *= .75; if (o.kin) return m;
    if (t.prime) { const first = !(f.prT > this.t); if (!o.proc || first) f.prT = this.t + 5; m *= first ? 3 : .8; if (first) this.fx.p({ x: f.x, y: 1.2, z: f.z, life: .22, s: 2, grow: 5, c: 0xff5a48, cell: C.glint }); }
    if (t.shatter) { if (f.brk && !o.proc) { m *= 4; f.brk = 0; f.brkT = this.t + 3; f.frozen = 0; const x = f.x, z = f.z; this.later(.05, () => { for (const q of this.near(x, z, 3.4)) if (q !== f) this.hit(q, 1.1, { proc: 1, el: 'cold', brand: 25 }); }); this.fx.burst(x, 1, z, 22, 0xbdeeff, { sp: 8, up: 4, cell: C.shard, s: .36 }); this.fx.ring(x, z, 3.2, 0xbdeeff, .35); play('ice'); play('crit', .05); this.shake = Math.max(this.shake, .25); } else if (!(f.frozen > 0)) m *= .75; }
    if (t.contract) { if (!this.quarry || this.quarry.dead || (this.quarry !== f && dist2(this.quarry.x, this.quarry.z, this.hero.x, this.hero.z) > 200)) { this.quarry = f.boss ? f : this.near(this.hero.x, this.hero.z, 7).find(q => q.elite || q.boss) || f; play('curse', .2); } m *= this.quarry === f ? 1.3 : .5; }
    if (t.facing) m *= back > 1.35 ? 2 : .65; return m;
  },
  keyStrike(echo) { // a basic attack as it goes off: how much stronger or weaker, and what goes with it
    const H = this.hero, s = this.stats, t = s.tf; let m = 1; if (t.none || this.twinK || echo) return m * (t.headlong || t.trapline ? .6 : 1);
    if (t.headlong || t.trapline) m *= .6; if (t.recall) m *= .65; if (t.skip) m *= .75; if (t.greatbow) m *= 3.3; if (t.surge && H.surgeT > 0) { H.surgeT = 0; m *= 1.6; }
    if (t.toll4) { H.nine = (H.nine || 0) + 1; if (H.nine % 4 === 0) { play('toll'); play('slam', .1); this.shake = Math.max(this.shake, .35); this.fx.ring(H.x, H.z, 4 * s.areaM, 0xffd890, .45); const w = s.wt.mult; this.later(.02, () => this.boom(H.x, H.z, 4 * s.areaM, w * 3, { proc: 1, kb: 5, stun: .9 }, 0xffd890)); m = 0; } else m *= .5; }
    if (t.ninth) { H.nine = (H.nine || 0) + 1; if (H.nine % 9 === 0) { const r = 3.5 * s.areaM; this.fx.arc(H.x, H.z, H.yaw, r, TAU * .98, 0xff5a6a, .3, 1.2); play('crit'); play('swing'); this.shake = Math.max(this.shake, .3); this.stop = Math.max(this.stop, .05); for (const f of this.near(H.x, H.z, r)) this.hit(f, s.wt.mult * 7, { skill: 0, kb: 2 }); m = 0; } else m *= .75; }
    if (t.charge) { const n = H.sparks || 0; H.sparks = 0; if (n) { const L = this.near(H.x, H.z, 9).filter(f => f.awake); for (let i = 0; i < n && L.length; i++) this.later(i * .04, () => { const f = L[i % L.length]; if (f.dead) return; this.fx.bolt(f.x + R.range(-.6, .6), 6, f.z + R.range(-.6, .6), f.x, .8, f.z, 0xbfe4ff); this.hit(f, .85, { skill: 1, el: 'zap', kb: .5 }); play('zap', .06); }); } else m *= .65; }
    return m;
  },
  throwArm(W, o) { // Loose grip: the weapon itself leaves the hand
    const H = this.hero, s = this.stats, y = H.yaw, v = 17 * (1 + s.as / 150) * (H.buffs.war || H.buffs.haste ? 1.2 : 1); H.thrown = 1.7; play('heavy'); play('swing');
    this.shot({ x: H.x + Math.sin(y) * .7, z: H.z + Math.cos(y) * .7, yaw: y, v, dmg: W * .92 / s.wt.time, r: .8 * s.areaM, life: 8 / v, pierce: 99, look: 'blade', c: s.weapon === 'censer' ? 0xffa050 : 0xf0d8b0, ...o, kb: 2, back: 1, grip: 1, el: s.weapon === 'censer' ? 'burn' : undefined, brand: s.weapon === 'censer' ? 30 : 0 });
  },
  landed(p) { // one of the hero's missiles has stopped
    const H = this.hero, t = this.stats.tf; if (p.grip) H.thrown = Math.min(H.thrown || 0, .03); if (!t.recall || p.recall || p.kin || p.back || p.own !== 1 || p.tw || p.look !== 'arrow' && p.look !== 'knife') return; if (this.stuck.length > 39) this.stuck.shift(); this.stuck.push({ x: p.x, z: p.z, a: Math.atan2(p.vx, p.vz), dmg: p.dmg * (p.basic ? 1.25 : .7), look: p.look, t: 14 });
  },
  callBack() { const H = this.hero, L = this.stuck; if (!L.length) return; this.stuck = []; play('bow'); play('swing'); for (const q of L) this.shot({ x: q.x, z: q.z, yaw: Math.atan2(H.x - q.x, H.z - q.z), v: 20 + R() * 5, dmg: q.dmg, r: .34, life: 1.6, look: q.look, small: 1, c: 0xffe6a0, pierce: 99, ret: 1, recall: 1, skill: 0, kb: .6 }); },
  leap(p, f) { // Skipping arrows: on to the next foe, or the end of it
    p.leaps = (p.leaps || 0) + 1; if (p.leaps > 4) return false; const q = this.near(f.x, f.z, 7).find(q => !p.hitset.has(q) && q.awake && this.clear(f.x, f.z, q.x, q.z, .1, false)); if (!q) return false; const a = Math.atan2(q.x - f.x, q.z - f.z); p.x = f.x; p.z = f.z; p.vx = Math.sin(a) * p.v; p.vz = Math.cos(a) * p.v; p.t = 0; p.life = .5; this.fx.burst(f.x, 1, f.z, 3, 0xffe6a0, { sp: 4, s: .12 }); return true;
  },

  // ---- Skills
  keyCast(i, yaw, spot, paid) {
    const H = this.hero, s = this.stats, t = s.tf; if (t.none) return; if (t.veil) H.barrier = Math.min(this.shellMax(), Math.max(H.barrier, H.barrier + s.maxLife * .05)); if (t.surge) H.surgeT = 3;
    if (t.unend) { H.heat = Math.min(8, (H.heat || 0) + 1); H.cd[i + 1] = .22; } if (t.trapline && i === 1) { H.cd[2] = .35; const L = this.zones.filter(z => z.own && ['trap', 'keg', 'spikes'].includes(z.kind)); if (L.length > 7) L[0].gone = 1; } if (t.empty) H.cd[i + 1] *= .67;
    if (t.bells) { const f = this.target(9) || this.near(H.x, H.z, 9)[0], [x, z] = f ? [f.x, f.z] : spot(5), r = 2.7 * s.areaM; this.later(.12, () => { play('gate', .2); this.danger({ x, z, r, dur: .95, own: 1, bell: 1, c: 0xe6bf62, f: () => { play('toll'); play('slam'); this.shake = Math.max(this.shake, .7); buzz(25); this.fx.burst(x, .3, z, 20, 0xe6bf62, { sp: 8, up: 5, s: .24 }); this.boom(x, z, r, 3 * this.rank(i + 1), { skill: 1, stun: 1.1, kb: 5 }, 0xe6bf62); if (dist(H.x, H.z, x, z) < r && H.inv <= 0 && !(H.dash && H.dash.arc)) { this.lose(s.maxLife * .2); this.rig.flash = 1; this.ui.hurt(.2); play('hurt'); } } }); }); }
  },
  keyRank(i) { const H = this.hero, t = this.stats.tf; if (!t.twice) return 1; const m = !H.lastS ? 1 : H.lastS === i + 1 ? .5 : 1.8; H.lastS = i + 1; if (m > 1) this.fx.ring(H.x, H.z, 1.8, 0xd8c8ff, .3); return m; },
  bone() { // Worn bones: the raise skill as armour
    const H = this.hero, s = this.stats, one = s.maxLife * .16; H.barrier = Math.min(one * 4, Math.max(0, H.barrier) + one * (this.kinType() === 'giant' ? 1.5 : 1)); play('raise'); play('urn'); this.fx.ring(H.x, H.z, 2, 0xe0d6b8, .4); this.fx.burst(H.x, .3, H.z, 12, 0xe0d6b8, { sp: 2, up: 5, g: 3, a: -1, cell: C.bone, s: .4, life: .7 });
  },

  // ---- Evades. keyEvade may take the whole move over (true), refuse it (false), or let it go on (undefined).
  keyEvade() {
    const H = this.hero, s = this.stats, t = s.tf; if (t.none) return undefined;
    if (t.wayback && H.back && H.back.t < 3.75 && !H.dash) { const b = H.back; H.back = null; this.fx.burst(H.x, 1, H.z, 12, 0x2a2434, { sp: 3, up: 2, s: .9, a: -.5, cell: C.smoke, g: -1 }); H.x = b.x; H.z = b.z; H.vx = H.vz = 0; H.act = null; H.life = Math.max(H.life, Math.min(s.maxLife, b.life)); H.inv = Math.max(H.inv, .4); this.hide(1); play('blink'); this.fx.ring(H.x, H.z, 2.4, 0xa47bd0, .5); return true; }
    if (t.thunder) { if (H.thT > this.t || H.res < (t.empty ? 0 : 22) || H.dash) { if (H.res < 22 && !(H.noRes > this.t - .8)) { H.noRes = this.t; this.ui.noRes(); play('no'); } return false; } H.thT = this.t + .32; if (!t.empty) H.res -= 22; H.ev = Math.max(1, H.ev) + 1; }
    if (t.come) {
      if (H.ev <= 0 || H.dash) return false; if (H.ev === this.evMax()) H.evT = this.cls.evade.cd; H.ev--; H.act = null; play('trap'); play('heavy'); buzz(20); this.shake = Math.max(this.shake, .4); this.fx.ring(H.x, H.z, 8, 0xc8b48a, .4); const L = this.near(H.x, H.z, 8).filter(f => this.clear(H.x, H.z, f.x, f.z, .1, false));
      for (const f of L) { this.wake(f); if (!f.boss) { const n = 9, d = dist(f.x, f.z, H.x, H.z) - H.r - f.r - .5; if (d > 0) for (let i = 0; i < n; i++) this.later(i * .022, () => { if (!f.dead) { const a = Math.atan2(H.x - f.x, H.z - f.z); this.move(f, Math.sin(a) * d / n, Math.cos(a) * d / n); } }); this.fx.bolt(H.x, 1, H.z, f.x, 1, f.z, 0xd8c8a0); } this.hit(f, .9, { skill: 1, stun: 1.2 }); } this.dodged_(); this.ui.used(0); return true;
    }
    return undefined;
  },
  dodged_() { // what every evade sets off
    const H = this.hero, s = this.stats, t = s.tf; if (t.slip) H.buffs.slip = 3.3; if (t.breathe) H.res = Math.min(100, H.res + 15); if (t.guard1) H.barrier = Math.max(H.barrier, s.maxLife * .1);
    if (t.recall) this.callBack(); if (t.wayback) H.back = { x: H.x, z: H.z, life: H.life, t: 4 };
    if (t.ashes) { const L = this.foes.filter(f => !f.dead && f.ash > 0 && dist2(f.x, f.z, H.x, H.z) < 170); if (L.length) { play('boom'); play('fire'); this.shake = Math.max(this.shake, .5); L.forEach((f, i) => this.later(.05 + Math.min(i, 8) * .03, () => { const d = f.ash * 3; f.ash = 0; f.burn = null; if (f.dead) return; this.fx.burst(f.x, .8, f.z, 14, 0xff8a30, { sp: 6, up: 5, s: .3 }); this.fx.ring(f.x, f.z, 2.2, 0xff8a30, .35); this.bloom(f, d, 0xffa040); for (const q of this.near(f.x, f.z, 2.2)) if (q !== f) this.bloom(q, d * .25, 0xffa040); })); } }
  },
  narrow() { const H = this.hero; if (!this.tf('escape') || !H.dash || H.buffs.halt > 0 || H.escT > this.t) return; H.escT = this.t + 1; H.buffs.halt = 2; play('freeze'); play('toll'); this.fx.ring(H.x, H.z, 12, 0xc8d8ff, .8, .6); this.ui.toast('Narrow escape', 1100); },

  // ---- Kills
  keyKill(f, o) {
    const H = this.hero, s = this.stats, t = s.tf; if (t.none) return;
    if (t.debt && H.debt > 0) { H.debt = 0; this.fx.ring(H.x, H.z, 1.8, 0x7fe0c4, .3); play('shrine', .3); } if (t.spree && !(H.winded > 0)) { H.spree = Math.min(25, (H.spree || 0) + 1); H.spreeT = 3; }
    if (t.toll3) H.cd[3] = Math.max(0, H.cd[3] - .5); if (t.gone && H.ev < this.evMax()) H.evT -= .5; if (t.sup && o.kin) H.life = Math.min(s.maxLife, H.life + s.maxLife * .01); if (t.unseen) this.hide(2);
    if (t.contract && f === this.quarry) { this.quarry = null; H.cd = [0, 0, 0, 0]; H.ev = this.evMax(); H.res = 100; play('level', .2); this.fx.ring(H.x, H.z, 3, 0xff5a6a, .5); this.ui.toast('Paid', 900); }
    if (t.plague && f.pois > 0) { const p = f.pois; for (const q of this.near(f.x, f.z, 3.6)) if (q !== f) { this.poison(q, p); this.fx.bolt(f.x, .8, f.z, q.x, .8, q.z, 0x9fe04a); } }
    if (t.byhand && !o.kin && !f.boss && !f.summoned && this.kin.filter(k => !k.dead).length < 8) { const x = f.x, z = f.z; this.later(.4, () => { if (this.state === 'play') { play('raise', .2); this.addKin(this.kinType() === 'giant' ? 'guard' : this.kinType(), x, z, { brief: 1, t: 12 }); } }); }
  },
};
