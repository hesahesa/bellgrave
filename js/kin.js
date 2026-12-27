// The raised dead: how they rise, pick fights, take blows and fall. The assassin's straw double lives here too, since foes treat it the same way.
import { R, TAU, clamp, lerp, dist, dist2, angDiff } from './util.js';
import { KIN, KIN_OF } from './data.js';
import { C } from './fx.js';
import { makeFoe } from './models.js';
import { play } from './audio.js';
import * as THREE from '../vendor/three.min.js';
const tmp = new THREE.Color(), GREEN = 0x9fd46a, MAX = 14;

export const KinMixin = {
  kinType() { return KIN_OF[this.run.vars[0]] || 'guard'; },
  kinMore() { return this.boon('legion') + (this.has('shroud') ? 1 : 0) + (this.tf('shovel') ? 1 : 0); }, // room for one more, or a bigger giant
  kinCap(t) { if (this.tf('bones') || this.tf('byhand')) return 0; const k = this.tf('horde') ? 2 : 1; return t === 'giant' ? k : (KIN[t].cap + this.kinMore()) * k; },
  kinBig(t) { return t === 'giant' ? 1.3 ** this.kinMore() : 1; },
  kinLife(t) { const s = this.stats, D = KIN[t]; return t === 'straw' ? s.maxLife * D.life : s.maxLife * D.life * (1 + s.mlife / 100) * this.kinBig(t) * (s.tf.pact ? 1.6 : 1); },
  standing(x, z, r) { let n = 0; for (const k of this.kin) if (!k.dead && k.type !== 'straw' && (x === undefined || dist2(k.x, k.z, x, z) < r * r)) n++; return n; },
  // Damage of one blow, as a multiple of weapon damage
  kinPow(k, f) {
    const s = this.stats, H = this.hero; let m = KIN[k.type].mult * this.kinBig(k.type) * (1 + s.min / 100) * (1 + s.skill / 100) * this.rank(1);
    if (s.tf.pact) m *= 1.6; if (s.tf.baton && f) m *= f === H.lastF ? 2 : .5; if (H.buffs.wrath) m *= 1.3; if (this.t - (H.actT || 0) > 5) m *= .5; if (f && f.mark > 0) m *= 1.4; if (f && f.lit > 0 && this.has('watch')) m *= 1.3; return m;
  },
  addKin(type, x, z, o = {}) {
    if (this.kin.length >= MAX) { const i = this.kin.findIndex(k => k.brief); if (i < 0) return null; this.dropOne(this.kin[i]); }
    const H = this.hero, D = KIN[type]; for (let n = 0; n < 8 && !this.free(x, z, Math.min(D.r, .6)); n++) { x = lerp(x, H.x, .25); z = lerp(z, H.z, .25); } if (!this.free(x, z, .4)) { x = H.x; z = H.z; }
    const rig = makeFoe(D.rig), k = { kin: 1, type, D, x, z, vx: 0, vz: 0, r: D.r, yaw: H.yaw, rig, life: 1, max: 1, cd: R.range(.1, .5), act: null, tg: null, th: 0, hp: 0, up: 0, top: type === 'giant' ? 3.1 : 2.1, a: R() * TAU, ...o };
    k.max = this.kinLife(type); k.life = k.max * (o.part || 1); if (type === 'giant') rig.body.scale.multiplyScalar(1 + .06 * this.kinMore()); rig.mat.u.uRim.value.setHex(type === 'straw' ? 0x4a3a1c : 0x3f6a26); rig.group.position.set(x, 0, z); this.scene.add(rig.group); this.kin.push(k);
    this.fx.burst(x, .2, z, 12, 0x6a5f50, { sp: 2.6, up: 5, s: .26, a: -.8, cell: C.square }); this.fx.burst(x, .4, z, 8, GREEN, { sp: 1.6, up: 4, g: -1, life: .8, s: .2 }); return k;
  },
  dropOne(k) { this.scene.remove(k.rig.group); k.rig.dispose(); const i = this.kin.indexOf(k); if (i >= 0) this.kin.splice(i, 1); },
  dropKin() { for (const k of this.kin || []) { this.scene.remove(k.rig.group); k.rig.dispose(); } this.kin = []; this.bodies = []; if (this.shade) { this.scene.remove(this.shade.rig.group); this.shade.rig.dispose(); this.shade = null; } },
  // Raised dead follow through doors and down the stairs, and come back with a saved run.
  keepKin() { return this.kin.filter(k => !k.dead && !k.brief && k.type !== 'straw').map(k => [k.type, +(k.life / k.max).toFixed(3)]); },
  bringKin(list) {
    if (!list || !list.length || this.run.cls !== 'necro') return; const t = this.kinType(), H = this.hero; let l = list.filter(q => KIN[q[0]]).map(q => q[1]); const from = list[0][0];
    if (from !== t) { if (t === 'giant') l = [Math.min(1, l.reduce((a, b) => a + b, 0) / 2)]; else if (from === 'giant') l = [l[0], l[0]]; } // another version was chosen between floors
    l.slice(0, this.kinCap(t)).forEach((p, i, a) => { const y = H.yaw + Math.PI + (i - (a.length - 1) / 2) * .8; this.addKin(t, H.x + Math.sin(y) * 1.4, H.z + Math.cos(y) * 1.4, { part: clamp(p + .4, .5, 1), t: this.tf('horde') ? 15 : undefined }); });
  },
  raise(rk) {
    const H = this.hero, t = this.kinType(), cap = this.kinCap(t), rush = this.tf('horde'); if (this.tf('bones')) return this.bone(); let have = this.kin.filter(k => k.type === t && !k.brief && !k.dead); play('raise');
    this.fx.ring(H.x, H.z, 2.6, GREEN, .5);
    if (have.length >= cap) { // no room: mend the ones who stand, and drive them on
      H.buffs.drive = 4; for (const k of this.kin) if (!k.dead && k.type !== 'straw') { k.life = Math.min(k.max, k.life + k.max * (t === 'giant' ? .5 : .35)); if (k.t !== undefined && !k.brief) k.t = 15; this.fx.burst(k.x, 1, k.z, 6, GREEN, { sp: 1.5, up: 3, g: -1, s: .16 }); }
      if (t === 'giant') { const k = have[0]; k.act = null; k.cd = 0; k.slam = 1; } return;
    }
    for (let n = 0; n < (rush ? 2 : 1) && have.length < cap; n++) {
      const bi = this.bodies.findIndex(b => dist2(b.x, b.z, H.x, H.z) < 36), b = bi >= 0 ? this.bodies.splice(bi, 1)[0] : null, a = H.yaw + (have.length % 2 ? 1.1 : -1.1) + n; // out of a body if one lies close
      const k = this.addKin(t, b ? b.x : H.x + Math.sin(a) * 1.5, b ? b.z : H.z + Math.cos(a) * 1.5, { t: rush ? 15 : undefined }); if (!k) break; have.push(k); if (this.tf('rise')) { this.boom(k.x, k.z, 2.2 * this.stats.areaM, .9 * this.rank(1), { proc: 1, kin: 1, kb: 3, stag: .3 }, GREEN); play('boom', .1); }
    }
  },
  // Takes the blow for the hero. Marks and rings weigh less on them, or a boss would sweep the floor clean every few seconds.
  hurtKin(k, d) {
    if (k.dead || k.up < .35) return; const s = this.stats; d *= (1 - s.red) * (k.type === 'giant' ? .8 : 1); if (this.hero.buffs.deathless) d = Math.min(d, k.life - 1); k.life -= Math.max(0, d); k.hp = 1.6; k.rig.flash = 1; k.rig.mat.u.uFlash.value.set(1, .4, .25, 1); this.fx.burst(k.x, 1, k.z, 4, k.type === 'straw' ? 0xd8b860 : 0xcfc3a4, { sp: 3, a: -1, cell: C.square, s: .12 }); if (k.life <= 0) this.kinFall(k);
  },
  kinArea(test, d) { for (const k of this.kin) if (!k.dead && test(k)) this.hurtKin(k, d * .5); },
  kinFall(k, quiet) {
    if (k.dead) return; k.dead = .001; k.life = 0; k.act = null; const H = this.hero, s = this.stats; play('die', .1); this.fx.burst(k.x, .8, k.z, 12, k.type === 'straw' ? 0xd8b860 : 0xcfc3a4, { sp: 4, up: 4, a: -1, cell: C.square, s: .16, life: .7 });
    if (k.type === 'straw') { const m = this.boon('dusk') ? 2 : 1; this.boom(k.x, k.z, 2.9 * s.areaM, 1.5 * k.rk * m, { skill: 1, toxK: 3, kb: 3 }, 0x8fd04a); this.zone({ kind: 'venom', x: k.x, z: k.z, r: 2.4 * s.areaM, dur: 2.4, dmg: .3 * k.rk * m, own: 1, skill: 1 }); play('boom'); return; }
    if (quiet) return; if (this.has('bonetithe')) { this.boom(k.x, k.z, 2.4, 1.3, { proc: 1, kb: 3 }, 0xe0d4b4); H.life = Math.min(s.maxLife, H.life + s.maxLife * .05); } if (s.tf.last) H.buffs.wrath = 4;
    if (s.tf.horde) { this.boom(k.x, k.z, 2.3 * s.areaM, 1.2 * this.rank(1), { proc: 1, kin: 1, kb: 3 }, GREEN); play('boom', .1); }
  },
  kinTarget(k) { // the hero's own quarry first, then marked foes, then whatever is close
    const H = this.hero, D = k.D; let b = null, bs = 1e9; for (const f of this.foes) { if (f.dead || f.hidden || !f.awake) continue; const dh = dist(f.x, f.z, H.x, H.z); if (dh > 10.5) continue; const d = dist(f.x, f.z, k.x, k.z) - f.r; let v = d + dh * .25; if (f.mark > 0) v -= 7; if (f === H.lastF) v -= this.stats.tf.baton ? 30 : 2; if (f === k.tg) v -= 1.2; if (v < bs && (d < 1.6 || this.clear(k.x, k.z, f.x, f.z, .2, D.reach < 5))) { bs = v; b = f; } } return b;
  },
  kinBlow(k, f) {
    if (this.stats.gemN) this.gemKin(k, f); const H = this.hero, D = k.D, o = { proc: 1, kin: 1, fx: k.x, fz: k.z, kb: .8 };
    if (k.type === 'bow') { play('bow', .1); const y = Math.atan2(f.x - k.x, f.z - k.z); k.yaw = y; this.shot({ x: k.x + Math.sin(y) * .5, z: k.z + Math.cos(y) * .5, yaw: y, v: 17, dmg: this.kinPow(k), r: .28, life: .62, look: 'arrow', small: 1, c: 0xb8e08a, ...o, kinK: k }); return; }
    if (k.type === 'giant') { const big = k.slam, r = D.area * this.stats.areaM * (big ? 1.45 : 1), y = Math.atan2(f.x - k.x, f.z - k.z), x = k.x + Math.sin(y) * 1.3, z = k.z + Math.cos(y) * 1.3; k.slam = 0; this.boom(x, z, r, this.kinPow(k, f) * (big ? 1.7 : 1), { ...o, kb: 4, stag: big ? .5 : .2 }, GREEN); play('slam', .1); this.shake = Math.max(this.shake, big ? .35 : .15); return; }
    this.fx.arc(k.x, k.z, k.yaw, 1.9, 1.7, 0xb8d890, .18, .8); play('swing', .12); if (dist(f.x, f.z, k.x, k.z) - f.r < D.reach + .6) this.hit(f, this.kinPow(k, f), o);
  },
  kinGo(k, tx, tz, sp, dt, follow) {
    let dx = tx - k.x, dz = tz - k.z, l = Math.hypot(dx, dz) || 1; if (follow && l > 1.5 && this.flow && !this.clear(k.x, k.z, tx, tz, .35)) { const W = this.f.W, F = this.flow, i = Math.floor(k.x / 2), j = Math.floor(k.z / 2); let b = F[j * W + i], bx = i, bz = j; if (b < 0) b = 999; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = F[(j + c) * W + i + a]; if (v >= 0 && v < b) { b = v; bx = i + a; bz = j + c; } } dx = (bx + .5) * 2 - k.x; dz = (bz + .5) * 2 - k.z; l = Math.hypot(dx, dz) || 1; }
    dx /= l; dz /= l; for (const q of this.kin) { if (q === k || q.dead) continue; const x = k.x - q.x, z = k.z - q.z, d2 = x * x + z * z, m = k.r + q.r + .3; if (d2 < m * m && d2 > 1e-4) { const d = Math.sqrt(d2), u = (1 - d / m) * 1.6; dx += x / d * u; dz += z / d * u; } }
    const n = Math.hypot(dx, dz); if (n > 1) { dx /= n; dz /= n; } this.move(k, dx * sp * dt, dz * sp * dt); if (n > .05) k.yaw += angDiff(k.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-11 * dt)); return sp;
  },
  callKin(all) { const H = this.hero; let i = 0; for (const k of this.kin) if (!k.dead && k.type !== 'straw' && (all || dist2(k.x, k.z, H.x, H.z) > 169)) { const a = H.yaw + Math.PI + (i++ % 2 ? 1 : -1) * (.5 + i * .3); let x = H.x + Math.sin(a) * 1.5, z = H.z + Math.cos(a) * 1.5; if (!this.free(x, z, .4)) { x = H.x; z = H.z; } k.x = x; k.z = z; k.up = 0; k.tg = k.act = null; this.fx.burst(x, .2, z, 8, 0x6a5f50, { sp: 2, up: 4, s: .22, a: -.8, cell: C.square }); } },
  updateKin(dt) {
    for (const b of this.bodies) b.t -= dt; if (this.bodies.length && this.bodies[0].t <= 0) this.bodies.shift(); if (!this.kin.length) return;
    const H = this.hero, s = this.stats, B = H.buffs, fight = this.combat > 0, playing = this.state === 'play', haste = (B.drive ? 1.35 : 1) * (B.deathless ? 1.5 : 1) * (s.tf.led ? 1.15 : 1) * (1 + s.as / 200) * (B.haste ? 1.25 : 1); let slot = 0; if (playing) this.callKin();
    for (const k of this.kin.slice()) {
      const g = k.rig.group; if (k.dead) { k.dead += dt; k.rig.update(dt, { dead: k.dead }); g.position.y = k.dead > .8 ? -(k.dead - .8) * 1.4 : 0; if (k.dead > 1.5) this.dropOne(k); continue; }
      k.up = Math.min(1, k.up + dt * 2.4); k.hp = Math.max(0, k.hp - dt * .4); k.cd -= dt * haste; if (k.t !== undefined && playing) { k.t -= dt; if (k.t <= 0) { this.kinFall(k, k.brief && k.type !== 'straw'); continue; } }
      const top = this.kinLife(k.type); if (Math.abs(top - k.max) > .5) { k.life *= top / k.max; k.max = top; } k.life = Math.min(k.max, k.life + k.max * dt * ((s.tf.soil ? .03 : 0) + (fight ? 0 : .05)));
      let mv = 0; const D = k.D, A = k.act; if (k.type === 'straw') { k.yaw += Math.sin(this.t * 9) * dt; } else if (k.up >= .7 && playing) {
        if ((k.th -= dt) <= 0) { k.th = .28; k.tg = this.kinTarget(k); } const f = k.tg && !k.tg.dead && !k.tg.hidden ? k.tg : null;
        if (A) { A.t += dt * haste; if (f) k.yaw += angDiff(k.yaw, Math.atan2(f.x - k.x, f.z - k.z)) * (1 - Math.exp(-12 * dt)); if (!A.done && A.t >= A.hit) { A.done = 1; if (f) this.kinBlow(k, f); } if (A.t >= A.dur) k.act = null; }
        else if (f) { const d = dist(f.x, f.z, k.x, k.z) - f.r; if (d < D.reach * (k.type === 'bow' ? .95 : .85)) { if (k.cd <= 0) { k.cd = D.time; k.act = { t: 0, dur: D.time * .62, hit: D.time * (k.type === 'giant' ? .34 : .24), pose: k.type === 'giant' ? 'slam' : k.type === 'bow' ? 'shoot' : 'slashR' }; if (k.type === 'giant') { k.act.dur = 1; k.act.hit = .45; } } else if (k.type === 'bow' && d < 2.2) { const a = Math.atan2(k.x - f.x, k.z - f.z); mv = this.kinGo(k, k.x + Math.sin(a) * 2, k.z + Math.cos(a) * 2, D.spd * .7, dt); } else k.yaw += angDiff(k.yaw, Math.atan2(f.x - k.x, f.z - k.z)) * (1 - Math.exp(-9 * dt)); } else mv = this.kinGo(k, f.x, f.z, D.spd * (B.drive || B.haste ? 1.2 : 1) * (s.tf.baton && f === H.lastF ? 1.5 : 1), dt); }
        else { const i = slot++, row = Math.floor(i / 3), a = H.yaw + Math.PI + ((i % 3) - 1) * .85, r = 1.7 + row * 1.1 + (k.type === 'giant' ? .5 : 0), tx = H.x + Math.sin(a) * r, tz = H.z + Math.cos(a) * r, d = dist(tx, tz, k.x, k.z), h = dist(H.x, H.z, k.x, k.z); if (d > .7 && (h > 2.6 || Math.hypot(H.vx, H.vz) > 1)) mv = this.kinGo(k, h > 5 ? H.x : tx, h > 5 ? H.z : tz, Math.min(s.speed * 1.25, 2.5 + d * 2), dt, 1); }
      }
      g.position.set(k.x, (k.up - 1) * 1.7 * (k.type === 'giant' ? 1.5 : 1), k.z); g.rotation.y = k.yaw; k.rig.light(this.level.light(k.x, k.z, tmp)); if (k.brief || B.deathless) k.rig.mat.u.uAmb.value.add(tmp.setRGB(.12, .3, .1));
      k.rig.update(dt * haste, { mv: mv / 3.2, stance: k.rig.stance, act: k.act && k.act.pose, t: k.act ? clamp(k.act.t / k.act.dur) : 0 });
    }
  },
  // ---- Who foes believe they are fighting ---------------------------------------------------------
  // ghost: where common foes last saw a hidden hero. eye: the same for bosses, who find the hero again every 1.2 seconds and sometimes turn on the dead.
  updateEye(dt) {
    const H = this.hero, E = this.eye, Q = this.ghost, copy = (o, p) => { o.x = p.x; o.z = p.z; o.vx = p.vx || 0; o.vz = p.vz || 0; }; if (!H.buffs.hide) copy(Q, H); else Q.vx = Q.vz = 0;
    if (!this.boss || !this.boss.awake || this.boss.dead) { copy(E, H); return; } const straw = this.kin.find(k => k.type === 'straw' && !k.dead && k.t > k.t0 / 2); if (straw) { copy(E, straw); this.eyeT = .5; return; }
    this.eyeT = (this.eyeT || 0) - dt; if (this.eyeK && (this.eyeK.dead || this.eyeT <= 0)) this.eyeK = null;
    if (!this.eyeK && this.eyeT <= 0 && this.kin.length && !H.buffs.hide) { this.eyeT = 3; const k = this.kin.filter(k => !k.dead && k.up >= 1 && dist2(k.x, k.z, this.boss.x, this.boss.z) < 36).sort((a, b) => dist2(a.x, a.z, this.boss.x, this.boss.z) - dist2(b.x, b.z, this.boss.x, this.boss.z))[0]; if (k && R.chance(k.type === 'giant' ? .55 : .3)) this.eyeK = k; }
    if (this.eyeK) copy(E, this.eyeK); else if (!H.buffs.hide) copy(E, H); else if ((this.seekT = (this.seekT || 0) - dt) <= 0) { this.seekT = 1.2; copy(E, H); E.vx = E.vz = 0; }
  },
  pickFoeTarget(f, dt) { // common foes: the closest of the hero and the dead, slow to change their mind
    const H = this.hero, base = H.buffs.hide ? this.ghost : H; if (!this.kin.length) return base; if (f.tg && f.tg.kin && !f.tg.dead && (f.tt = (f.tt || 0) - dt) > 0) return f.tg; if (f.tg === base && f.tt > 0) { f.tt -= dt; return base; }
    let b = base, bs = dist(f.x, f.z, base.x, base.z) + (f.tg === base ? -1 : 0); for (const k of this.kin) { if (k.dead || k.up < .7) continue; const d = dist(f.x, f.z, k.x, k.z); if (d > 12) continue; const v = d + (k.type === 'straw' ? -30 : k.type === 'giant' ? -4 : k.type === 'bow' ? 1.6 : -.3) - (f.tg === k ? 1 : 0); if (v < bs) { bs = v; b = k; } } f.tt = R.range(.5, .9); return b;
  },
  strikeAt(T, f, dmg) { if (T.kin) return this.hurtKin(T, dmg); const H = this.hero; if (T !== H && dist(f.x, f.z, H.x, H.z) > f.r + H.r + 1.4) return; this.strikeHero(f, dmg); },

  // ---- Hiding, poison and the shadow ---------------------------------------------------------------
  hide(t) { const H = this.hero; H.buffs.hide = Math.max(H.buffs.hide || 0, t + (this.tf('soles') ? 1 : 0)); this.fx.burst(H.x, .9, H.z, 9, 0x2a2434, { sp: 2.4, up: 2, s: .8, a: -.55, cell: C.smoke, g: -1, life: .8 }); },
  ambush() { // true when a strike comes out of hiding, and ends the hiding
    const H = this.hero; if (!H.buffs.hide) return false; delete H.buffs.hide; if (this.set4('guild')) H.buffs.guild = 4; if (this.tf('breathless')) { H.res = Math.min(100, H.res + 25); H.ev = Math.min(this.evMax(), H.ev + 1); } this.fx.burst(H.x, 1, H.z, 8, 0xa47bd0, { sp: 4, s: .16 }); play('blink', .1); return true;
  },
  poison(f, total) { if (f.dead || total <= 0) return; f.pois = (f.pois || 0) + total; },
  toxTotal(d) { const s = this.stats; return d * (s.tf.slowv ? 1.25 : 1); },
  tickPoison(f, dt) {
    if (!(f.pois > 0)) return; f.pk = (f.pk || 0) - dt; if (R() < dt * 7) this.fx.p({ x: f.x + R.range(-.35, .35), y: R.range(.3, 1.5), z: f.z + R.range(-.35, .35), vy: 1, life: .6, s: .16, c: 0x9fe04a, cell: C.ring }); if (f.pk > 0) return; f.pk = .4;
    const tau = (this.tf('slowv') ? 3.4 : 2.4) * (this.set4('sisters') ? .5 : 1), dm = f.pois < this.stats.wd * .1 + .5 ? f.pois : f.pois * (1 - Math.exp(-.4 / tau)); f.pois -= dm; if (f.pois < .5) f.pois = 0; f.life -= dm; this.run.stats.dealt += dm; f.hp = 1.6; f.rig.flash = Math.max(f.rig.flash, .2); if (R.chance(.7)) this.fx.number(f.x, f.top, f.z, Math.max(1, Math.round(dm)), 0x9fe04a, .72);
    if (f.life <= 0) this.kill(f, {}); else if (f.boss) this.ui.boss(f);
  },
  poisonDeath(f) { // what a poisoned body leaves behind
    const p = f.pois || 0; if (!p) return; const q = this.near(f.x, f.z, 5).find(q => q !== f); if (q) { const n = this.set4('sisters') ? 1 : this.tf('bad') ? .5 : 0; if (n) { this.poison(q, p * n); this.fx.bolt(f.x, .8, f.z, q.x, .8, q.z, 0x9fe04a); } } if (this.has('sister')) this.zone({ kind: 'venom', x: f.x, z: f.z, r: 1.9, dur: 2.4, dmg: .22, own: 1 }); f.pois = 0;
  },
  shadowStrike(tg) { // the second shadow repeats a basic attack from the far side of the foe
    const H = this.hero, f = tg || this.target(this.reach() + 1.5); if (!f || f.dead) return; const y = Math.atan2(H.x - f.x, H.z - f.z), keep = [H.x, H.z, H.yaw], rk = H.shadeRk * (this.boon('fulld') ? 1 : .6), d = f.r + 1; let x = f.x - Math.sin(y) * d, z = f.z - Math.cos(y) * d; if (!this.free(x, z, .3)) { x = f.x + Math.cos(y) * d; z = f.z - Math.sin(y) * d; }
    H.x = x; H.z = z; H.yaw = Math.atan2(f.x - x, f.z - z); this.twinK = rk; this.strike(true); this.twinK = 0; const S = this.shade; if (S) { S.x = x; S.z = z; S.yaw = H.yaw; S.a = 0; } [H.x, H.z, H.yaw] = keep;
  },
};
