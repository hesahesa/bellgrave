// Six more bosses. Each brain is a generator that yields how long to wait before its next thought.
import { R, TAU, clamp, lerp, dist, angDiff } from './util.js';
import { T } from './gen.js';
import { play } from './audio.js';
import { C } from './fx.js';

const wallAt = (G, f, yaw, max) => { let L = 0; while (L < max && G.free(f.x + Math.sin(yaw) * (L + .4), f.z + Math.cos(yaw) * (L + .4), Math.min(f.r, .8))) L += .4; return L; };
const spotIn = (G, H, r, min, max) => { const q = G.f.rooms[G.f.exitRoom]; for (let i = 0; i < 24; i++) { const x = (q.x + 1.5 + R() * (q.w - 3)) * T, z = (q.y + 1.5 + R() * (q.h - 3)) * T, d = dist(x, z, H.x, H.z); if (d > min && d < max && G.free(x, z, r)) return [x, z]; } return null; };
const phased = (G, f, called, dur, fn) => { if (f.life >= f.max * called.v * .68) return false; called.v -= .34; f.phase++; f.mode = 'hold'; f.act = null; f.armor = .4; G.pose(f, 'wCast', 'rCast', dur, () => { play('roar'); G.shake = .8; fn(); }); G.later(dur + .6, () => { f.armor = 0; }); return true; };

export const MORE_BRAINS = {
  // A great dead hound: circles, charges, and dazes itself on the walls.
  *jaw(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z), yawH = () => Math.atan2(H.x - f.x, H.z - f.z);
    for (;;) {
      f.mode = 'prowl'; yield R.range(.7, 1.2) / f.phase ** .25;
      if (phased(G, f, called, .9, () => { G.ui.toast('The kennel wakes'); G.summon('hound', 2 + f.phase, f.x, f.z, 4); G.rings.push({ x: f.x, z: f.z, r: 1, v: 6.5, max: 11, dmg: f.dmg * .8, src: f, c: 0xffc080 }); })) { yield 1.7; continue; }
      const k = near() < 3.4 && R.chance(.6) ? 'bite' : R.pick(['charge', 'charge', 'pounce']); f.mode = 'hold';
      if (k === 'bite') { for (let i = 0; i < 1 + f.phase; i++) { const y = f.yaw = yawH(), t = i ? .42 : .6; G.danger({ x: f.x, z: f.z, r: 4, ang: 1.7, yaw: y, dur: t, dmg: f.dmg, src: f }); G.pose(f, 'wLunge', 'rLunge', t, () => { play('heavy'); G.fx.arc(f.x, f.z, y, 4, 1.7, 0xffd0a0, .25, 1); }); yield t + .16; } yield .7; }
      if (k === 'charge') {
        for (let i = 0; i < 1 + f.phase; i++) {
          const y = f.yaw = yawH(), wall = wallAt(G, f, y, 18), L = Math.min(wall, near() + 5), t = i ? .5 : .75; G.danger({ x: f.x, z: f.z, yaw: y, w: 2.5, len: L + 1, dur: t, dmg: 0, src: f }); G.pose(f, 'wLunge', 'rLunge', t); yield t;
          f.dx = Math.sin(y) * 21; f.dz = Math.cos(y) * 21; f.hitD = 0; f.mode = 'dash'; play('dash'); yield L / 21; f.mode = 'hold';
          if (L >= wall - .1) { G.shake = Math.max(G.shake, .7); play('slam'); G.fx.burst(f.x, .6, f.z, 18, 0x8a8076, { sp: 5, up: 4, a: -1, cell: C.square }); f.exposed = 1.9; G.ui.hintBoss('Dazed. Strike now'); yield 1.9; break; } yield .18;
        } yield .45;
      }
      if (k === 'pounce') for (let i = 0; i < (f.phase > 1 ? 2 : 1); i++) { const x = H.x, z = H.z; f.yaw = yawH(); G.danger({ x, z, r: 2.8, dur: .95, dmg: f.dmg * 1.35, src: f, f: t => { G.blast(t, 2.8, 0xe0d0a8); play('slam'); if (f.phase > 1) G.rings.push({ x: t.x, z: t.z, r: 1.5, v: 7, max: 7.5, dmg: f.dmg * .7, src: f, c: 0xffc080 }); } }); G.pose(f, 'wLunge', 'rLunge', .5); yield .5; f.leap = { x0: f.x, z0: f.z, x1: x, z1: z, t: 0, dur: .45 }; f.mode = 'leap'; play('dash'); yield .45; f.mode = 'hold'; yield .5; }
    }
  },
  // Stands at the heart of the room and turns beams of candle fire around itself.
  *wax(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z); let last = '';
    const drip = (n, wide) => { for (let j = 0; j < n; j++) G.later(j * .14, () => { if (f.dead) return; G.danger({ x: H.x + R.range(-1, 1) * (j ? wide : .3), z: H.z + R.range(-1, 1) * (j ? wide : .3), r: 1.45, dur: .95, dmg: f.dmg * .85, src: f, c: 0xffa040, f: t => { G.blast(t, 1.45, 0xffa040); G.zones.push({ kind: 'fire', x: t.x, z: t.z, r: 1.2, t: 0, dur: 2.6, tick: .4, k: .4, dmg: f.dmg * .2, src: f }); } }); }); };
    for (;;) {
      f.mode = 'chase'; yield .8;
      if (phased(G, f, called, 1, () => { G.summon('bones', 3 + f.phase, f.home.x, f.home.z, 4.5); drip(5, 4); })) { yield 1.8; continue; }
      const k = near() < 3 && R.chance(.6) ? 'burst' : R.pick(['beams', 'drip', 'rings'].filter(q => q !== last)); last = k; f.mode = 'hold';
      if (k === 'burst') { G.danger({ x: f.x, z: f.z, r: 3.5, dur: .85, dmg: f.dmg * 1.2, src: f, c: 0xffa040, f: t => { G.blast(t, 3.5, 0xffa040); if (f.phase > 1) for (let i = 0; i < 10; i++) G.eshot(f, i / 10 * TAU, 6.5, f.dmg * .7, { look: 'fire', c: 0xffa040, life: 2 }); } }); G.pose(f, 'wCast', 'rCast', .85); yield 1.7; }
      if (k === 'beams') { const n = 1 + f.phase, a = Math.atan2(H.x - f.x, H.z - f.z) + Math.PI / n, sp = R.chance(.5) ? 1 : -1, dur = 5 + f.phase * .5; G.pose(f, 'wCast', 'wCast', 1); play('warn'); for (let i = 0; i < n; i++) G.beams.push({ src: f, yaw: a + i / n * TAU, spin: sp * (.42 + f.phase * .07), w: 1.1, len: 15, t: -1, dur, dmg: f.dmg * .7 }); f.act = { t: 0, dur: dur + 1, pose: 'wCast' }; yield 1.6; for (let i = 0; i < 3 + f.phase; i++) { drip(1, 1); yield (dur - .8) / (3 + f.phase); } yield .4; f.exposed = 1.4; G.ui.hintBoss('Burnt low. Strike now'); yield 1.4; }
      if (k === 'drip') { G.pose(f, 'wCast', 'rCast', .8); drip(5 + f.phase * 2, 3.6); yield 1.9 + f.phase * .25; }
      if (k === 'rings') { G.pose(f, 'wCast', 'rCast', .7); yield .7; for (let i = 0; i < f.phase + 1; i++) { play('bronze'); G.rings.push({ x: f.x, z: f.z, r: 1, v: 5.4, max: 14, dmg: f.dmg * .9, src: f, c: 0xffb060, gap: 1.5, gapA: Math.atan2(H.x - f.x, H.z - f.z) + R.range(-1.2, 1.2) }); yield .85; } yield .6; }
    }
  },
  // A duellist behind a shield. Blows from the front glance off until he commits.
  *marshal(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z), yawH = () => Math.atan2(H.x - f.x, H.z - f.z); let last = '';
    for (;;) {
      f.mode = 'chase'; for (let i = 0; i < 5 && near() > 3.4; i++) yield .2; yield .12;
      if (phased(G, f, called, 1, () => { G.ui.toast('To the last post'); G.summon('monk', 2 + f.phase, f.home.x, f.home.z, 4.5); })) { yield 1.7; continue; }
      const k = R.pick((near() > 5 ? ['bash', 'bash', 'lances'] : ['cuts', 'cuts', 'riposte', 'lances', 'bash']).filter(q => q !== last && (q !== 'lances' || f.phase > 1))) || 'bash'; last = k; f.mode = 'hold';
      if (k === 'cuts') { for (let i = 0; i < 3; i++) { const y = f.yaw = yawH(), t = i ? .44 : .66; G.danger({ x: f.x, z: f.z, r: i === 2 ? 5 : 4.3, ang: i === 2 ? 2.4 : 1.7, yaw: y, dur: t, dmg: f.dmg * (i === 2 ? 1.3 : 1), src: f, c: 0x8fd6e4 }); G.pose(f, 'wSweep', 'rSweep', t, () => { play('heavy'); G.fx.arc(f.x, f.z, y, i === 2 ? 5 : 4.3, 2, 0xc8f0ff, .25, 1.1, i % 2 ? -1 : 1); }); yield t + .14; f.mode = 'chase'; yield .1; f.mode = 'hold'; } f.exposed = 1.2; yield 1.25; }
      if (k === 'bash') { const n = f.phase > 2 ? 2 : 1; for (let i = 0; i < n; i++) { const y = f.yaw = yawH(), L = Math.min(wallAt(G, f, y, 15), near() + 3); G.danger({ x: f.x, z: f.z, yaw: y, w: 2.3, len: L + .8, dur: .65, dmg: 0, src: f, c: 0x8fd6e4 }); G.pose(f, 'wLunge', 'rush', .65); yield .65; f.dx = Math.sin(y) * L / .34; f.dz = Math.cos(y) * L / .34; f.hitD = 0; f.mode = 'dash'; f.act = { t: 0, dur: .36, pose: 'rush' }; play('block'); play('dash'); yield .34; f.mode = 'hold'; yield .15; } const y = f.yaw = yawH(); G.danger({ x: f.x, z: f.z, r: 4.3, ang: 2.2, yaw: y, dur: .5, dmg: f.dmg * 1.1, src: f, c: 0x8fd6e4 }); G.pose(f, 'wStrike', 'rStrike', .5, () => { play('heavy'); G.fx.arc(f.x, f.z, y, 4.3, 2.2, 0xc8f0ff, .25, 1.1); }); yield .6; f.exposed = 1.1; yield 1.1; }
      if (k === 'riposte') { f.mode = 'face'; f.rip = 1; f.act = { t: 0, dur: 1.5, pose: 'wStrike' }; play('warn'); G.fx.ring(f.x, f.z, 2.6, 0xffd24a, .5); G.ui.hintBoss('He waits for your blow. Hold back'); for (let i = 0; i < 14 && f.rip === 1; i++) yield .1; if (f.rip === 2) { f.mode = 'hold'; const y = f.yaw = yawH(); G.danger({ x: f.x, z: f.z, r: 5.2, dur: .42, dmg: f.dmg * 1.35, src: f, c: 0xffd24a, f: t => G.blast(t, 5.2, 0xffe08a) }); G.pose(f, 'wSweep', 'rSweep', .42, () => play('heavy')); f.rip = 0; yield 1.3; } else { f.rip = 0; f.act = null; f.exposed = 1.8; yield 1.8; } }
      if (k === 'lances') { G.pose(f, 'wCast', 'rCast', .7); const a = R() * TAU, sx = Math.sin(a), sz = Math.cos(a), c = f.home; for (let w = 0; w < f.phase; w++) { play('warn'); for (let i = -3; i <= 3; i++) { const o = i * 3.6 + (w % 2 ? 1.8 : 0) + ((H.x - c.x) * sz - (H.z - c.z) * sx) % 3.6; G.danger({ x: c.x + sz * o - sx * 11, z: c.z - sx * o - sz * 11, yaw: a, w: 1.7, len: 22, dur: 1.05, dmg: f.dmg, src: f, c: 0x8fd6e4, f: t => { if (i % 2) play('ice', .1); for (let j = 1; j < 11; j++) G.fx.p({ x: t.x + sx * j * 2, y: .5, z: t.z + sz * j * 2, vy: 2.5, life: .45, s: 1.2, cell: C.shard, rot: 1.57, c: 0xc8f0ff }); } }); } yield 1.05; } yield .7; }
    }
  },
  // Swims under the floor and comes up where you stand.
  *wyrm(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z), yawH = () => Math.atan2(H.x - f.x, H.z - f.z), orb = (y, v = 5) => G.eshot(f, y, v, f.dmg * .75, { look: 'orb', c: 0x6fe8d0, r: .3, life: 3.4 }); let n = 0;
    for (;;) {
      f.mode = 'face'; yield .35;
      if (phased(G, f, called, .9, () => { G.summon('leech', 4 + f.phase, f.x, f.z, 3.6); for (let i = 0; i < 14; i++) orb(i / 14 * TAU, 4.6); })) { yield 1.6; continue; }
      const k = n++ % 2 ? (near() < 3.6 ? 'whip' : R.pick(['spit', 'flood'])) : 'dive'; f.mode = 'hold';
      if (k === 'dive') { play('blink'); G.fx.burst(f.x, .4, f.z, 26, 0x6fe8d0, { sp: 5, up: 5 }); f.hidden = true; for (let i = 0; i < f.phase; i++) { const t = i ? 1.05 : 1.35; let mark; mark = G.danger({ x: lerp(f.x, H.x, .4), z: lerp(f.z, H.z, .4), r: 2.9, dur: t, follow: .62, dmg: f.dmg * 1.4, src: f, c: 0x40c8b0, slow: 1, f: q => { const c = G.floorTile(q.x, q.z); if (G.free(q.x, q.z, .8)) { f.x = q.x; f.z = q.z; } else if (c) { f.x = (c[0] + .5) * T; f.z = (c[1] + .5) * T; } G.blast(q, 2.9, 0x6fe8d0); play('slam'); } }); play('warn', .2); yield t + .02; f.hidden = false; f.yaw = yawH(); f.act = { t: 0, dur: .5, pose: 'rLunge' }; const m = 8 + f.phase * 2, o = R(); for (let j = 0; j < m; j++) orb((j + o) / m * TAU, 5.4); if (i < f.phase - 1) { yield .55; f.hidden = true; G.fx.burst(f.x, .4, f.z, 20, 0x6fe8d0, { sp: 5, up: 5 }); } } f.exposed = 1.5; yield 1.5; }
      if (k === 'whip') { G.danger({ x: f.x, z: f.z, r: 4, dur: .75, dmg: f.dmg * 1.1, src: f, c: 0x40c8b0, slow: 1, f: t => { G.blast(t, 4, 0x6fe8d0); G.fx.arc(f.x, f.z, f.yaw, 4, TAU * .97, 0x9ff0e0, .3, 1); } }); G.pose(f, 'wLunge', 'rLunge', .75); yield 1.5; }
      if (k === 'spit') { for (let j = 0; j < 2 + f.phase; j++) { f.mode = 'face'; G.pose(f, 'wLunge', 'rLunge', .45, () => { play('fire'); const c = 5 + (j % 2), y = yawH(); for (let i = 0; i < c; i++) orb(y + (i - (c - 1) / 2) * .27, 6.4); }); yield .78; } yield .4; }
      if (k === 'flood') { G.pose(f, 'wLunge', 'rLunge', .7); for (let j = 0; j < 4 + f.phase * 2; j++) { const x = H.x + R.range(-1, 1) * (j ? 4.4 : .3), z = H.z + R.range(-1, 1) * (j ? 4.4 : .3); G.danger({ x, z, r: 1.7, dur: 1, dmg: f.dmg * .7, src: f, c: 0x40c8b0, slow: 1, f: () => { G.zones.push({ kind: 'pool', x, z, r: 1.7, t: 0, dur: 4.5, tick: .4, k: .3, dmg: f.dmg * .2, src: f }); play('ice', .1); } }); yield .13; } yield 1; }
    }
  },
  // The smith who cast the bell. He pours metal over half the room at a time.
  *founder(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z), yawH = () => Math.atan2(H.x - f.x, H.z - f.z); let last = '';
    const fire = (x, z, r, dur = 3) => G.zones.push({ kind: 'fire', x, z, r, t: 0, dur, tick: .4, k: .4, dmg: f.dmg * .2, src: f });
    for (;;) {
      f.mode = 'chase'; for (let i = 0; i < 5 && near() > 3.8; i++) yield .25; yield .15;
      if (phased(G, f, called, 1.1, () => { G.ui.toast(f.phase === 2 ? 'The crucible tips' : 'The floor begins to run'); G.summon(f.phase === 2 ? 'imp' : 'smith', 1 + f.phase, f.home.x, f.home.z, 5.5); })) { yield 1.9; continue; }
      const k = R.pick((near() > 5 ? ['hammer', 'hammer', 'pour', 'sparks'] : ['swing', 'swing', 'pour', 'hammer', 'sparks']).filter(q => q !== last)); last = k; f.mode = 'hold';
      if (k === 'swing') { for (let i = 0; i < 1 + (f.phase > 1 ? 1 : 0); i++) { const y = f.yaw = yawH(), t = i ? .6 : .85; G.danger({ x: f.x, z: f.z, r: 5, ang: 2.4, yaw: y, dur: t, dmg: f.dmg * 1.15, src: f }); G.pose(f, 'wSweep', 'rSweep', t, () => { play('heavy'); G.fx.arc(f.x, f.z, y, 5, 2.4, 0xffb070, .3, 1.2, i ? -1 : 1); for (let j = -1; j < 2; j++) fire(f.x + Math.sin(y + j * .7) * 3.6, f.z + Math.cos(y + j * .7) * 3.6, 1.1, 2.4); }); yield t + .25; } yield .85; }
      if (k === 'hammer') { const n = f.phase > 2 ? 2 : 1; for (let i = 0; i < n; i++) { const x = H.x + H.vx * .25, z = H.z + H.vz * .25; f.yaw = yawH(); G.danger({ x, z, r: 3.1, dur: 1, dmg: f.dmg * 1.45, src: f, f: q => { G.blast(q, 3.1, 0xff8a40); play('slam'); fire(q.x, q.z, 2, 3.5); const a0 = R() * 1.57; for (let j = 0; j < 4; j++) { const a = a0 + j * Math.PI / 2; G.danger({ x: q.x, z: q.z, yaw: a, w: 1.3, len: 8.5, dur: .6, dmg: f.dmg * .8, src: f, f: p => { play('boom', .1); for (let m = 2; m < 9; m++) G.fx.p({ x: p.x + Math.sin(a) * m, y: .4, z: p.z + Math.cos(a) * m, vy: 3, life: .5, s: 1, cell: C.flame, c: 0xff8a30 }); } }); } } }); G.pose(f, 'wStrike', 'rStrike', .4, () => { play('swing'); for (let q = 0; q < 8; q++) G.fx.p({ x: lerp(f.x, x, q / 8), y: 1.5 + Math.sin(q / 8 * Math.PI) * 4, z: lerp(f.z, z, q / 8), life: .2 + q * .06, s: 1, c: 0xff8a40 }); }); yield 1.1; } f.exposed = 1.4; G.ui.hintBoss('His hands are empty. Strike now'); yield 1.4; }
      if (k === 'pour') { const a = Math.round(R() * 4) * Math.PI / 2 + Math.PI / 4 * (f.phase > 1 ? R.int(0, 1) : 0), sx = Math.sin(a), sz = Math.cos(a), c = f.home; let s = R.chance(.5) ? 1 : -1; G.pose(f, 'wCast', 'rCast', 1.3); G.ui.hintBoss('The metal pours. Cross to the dark side'); for (let i = 0; i < 1 + f.phase; i++) { const t = i ? 1.25 : 1.5; play('warn'); G.danger({ x: c.x + sz * 8 * s - sx * 16, z: c.z - sx * 8 * s - sz * 16, yaw: a, w: 15.4, len: 32, dur: t, dmg: f.dmg * 1.3, src: f, c: 0xff6a20, f: () => { play('boom'); play('fire'); G.shake = Math.max(G.shake, .6); for (let j = 0; j < 34; j++) { const u = R.range(-12, 12), v = R.range(.6, 12) * s; G.fx.p({ x: c.x + sx * u + sz * v, y: .3, z: c.z + sz * u - sx * v, vy: R.range(2, 5), life: .8, s: 1.3, cell: C.flame, c: 0xff7a24 }); } } }); s = -s; yield t + .1; } yield .7; }
      if (k === 'sparks') { G.pose(f, 'wSlam', 'rSlam', .8, () => play('slam')); for (let j = 0; j < 3 + (f.phase > 1 ? 1 : 0); j++) { const r = 2.6 + j * 2.7, n = Math.round(r * 1.9), o = R(); for (let i = 0; i < n; i++) if (i % 5) { const q = (i + o) / n * TAU; G.danger({ x: f.x + Math.sin(q) * r, z: f.z + Math.cos(q) * r, r: 1.35, dur: .85, dmg: f.dmg * .95, src: f, f: t => { G.fx.burst(t.x, .3, t.z, 6, 0xff8a30, { sp: 3, up: 5, cell: C.flame, s: .5 }); if (i % 2) play('boom', .15); } }); } yield .42; } yield 1.1; }
    }
  },
  // Never where she was. Her shades fight beside her until you put them down.
  *queen(G, f) {
    const H = G.eye, called = { v: 1 }, near = () => dist(f.x, f.z, H.x, H.z), yawH = () => Math.atan2(H.x - f.x, H.z - f.z); let last = '';
    const blink = (min, max) => { const p = spotIn(G, H, f.r, min, max); if (!p) return; G.fx.burst(f.x, 1, f.z, 22, 0xb8a0ff, { sp: 4, up: 4 }); f.x = p[0]; f.z = p[1]; f.yaw = yawH(); G.fx.burst(f.x, 1, f.z, 22, 0xb8a0ff, { sp: 4, up: 4 }); play('blink', .1); };
    const shades = n => { const have = G.foes.filter(q => q.type === 'shade' && !q.dead).length; G.summon('shade', Math.max(0, Math.min(n, 4 - have)), H.x, H.z, 5.5); };
    for (;;) {
      f.mode = 'keep'; yield R.range(.5, .9);
      if (phased(G, f, called, 1, () => { G.ui.toast(f.phase === 2 ? 'Her court rises' : 'All of them kneel'); shades(1 + f.phase); G.rings.push({ x: f.x, z: f.z, r: 1, v: 6, max: 13, dmg: f.dmg * .9, src: f, c: 0xc8b0ff }); })) { yield 1.6; continue; }
      const k = R.pick((near() < 3 ? ['dance', 'dance', 'waves'] : ['waves', 'waves', 'graves', 'dance', 'bells', 'court']).filter(q => q !== last && (q !== 'court' || f.phase > 1))); last = k;
      if (k === 'waves') { for (let j = 0; j < 2 + f.phase; j++) { f.mode = 'face'; G.pose(f, 'wSweep', 'rSweep', j ? .42 : .62, () => { play('heavy'); const y = yawH(), n = j % 2 ? 2 : 3; for (let i = 0; i < n; i++) { const a = y + (i - (n - 1) / 2) * .5; G.eshot(f, a, 10, f.dmg * .95, { look: 'wave', c: 0xb8a0ff, r: .85, life: 1.7 }); } }); yield (j ? .42 : .62) + .22; } yield .5; }
      if (k === 'dance') { for (let i = 0; i < 2 + f.phase; i++) { f.mode = 'hold'; blink(3.5, 7.5); const y = f.yaw = yawH(), L = Math.min(wallAt(G, f, y, 14), near() + 3.5), t = i ? .52 : .72; G.danger({ x: f.x, z: f.z, yaw: y, w: 2.1, len: L + .8, dur: t, dmg: 0, src: f, c: 0xb8a0ff }); G.pose(f, 'wSweep', 'rSweep', t); yield t; f.dx = Math.sin(y) * L / .28; f.dz = Math.cos(y) * L / .28; f.hitD = 0; f.mode = 'dash'; play('dash'); G.fx.arc(f.x, f.z, y, 3, 3, 0xd8c8ff, .25, 1); yield .28; f.mode = 'hold'; yield .1; } f.exposed = 1.7; G.ui.hintBoss('She is out of breath. Strike now'); yield 1.7; }
      if (k === 'graves') { f.mode = 'keep'; G.pose(f, 'wCast', 'rCast', .7); for (let j = 0; j < 4 + f.phase; j++) { G.danger({ x: H.x + R.range(-2.5, 2.5), z: H.z + R.range(-2.5, 2.5), r: 1.7, dur: 1.25, follow: .55, dmg: f.dmg, src: f, c: 0xb8a0ff, slow: 1, f: t => { G.fx.burst(t.x, .3, t.z, 9, 0xd8d0e8, { sp: 2, up: 6, cell: C.bone, s: .45, a: -1 }); play('hit', .06); } }); yield .42; } yield .6; }
      if (k === 'bells') { blink(6, 12); f.mode = 'hold'; const s = R.chance(.5) ? 1 : -1, a = yawH(); G.pose(f, 'wCast', 'rCast', .7); yield .7; for (let i = 0; i < 3 + f.phase; i++) { play('bronze'); G.rings.push({ x: f.x, z: f.z, r: 1, v: 6.2, max: 19, dmg: f.dmg * .95, src: f, c: 0xc8b0ff, gap: 1.45, gapA: a + s * i * .55 }); yield .62; } yield 1; }
      if (k === 'court') { f.mode = 'keep'; G.pose(f, 'wCast', 'rCast', .8, () => { play('roar'); shades(2); }); yield 1.5; }
    }
  },
};

export const BossMixin = {
  // Turning beams: t below zero is the warning.
  updateBeams(dt) {
    const H = this.hero; for (const b of this.beams) { b.t += dt; if (b.src.dead) { b.gone = 1; continue; } b.x = b.src.x; b.z = b.src.z; if (b.t < 0) continue; b.yaw += b.spin * dt; if (b.t > b.dur) b.gone = 1; if (b.t > (b.next || 0) && this.inBeam(b, H.x, H.z, H.r * .5) && this.hurt(b.dmg, b.src)) b.next = b.t + .45; }
    this.beams = this.beams.filter(b => !b.gone);
  },
  inBeam(b, x, z, pad) { const dx = x - b.x, dz = z - b.z, s = Math.sin(b.yaw), c = Math.cos(b.yaw), f = dx * s + dz * c; return f > .5 && f < b.len && Math.abs(dx * c - dz * s) < b.w / 2 + pad; },
};
