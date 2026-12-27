// The rules: the hero, combat, loot on the floor and the shape of a run. foes.js holds the other side.
import * as THREE from '../vendor/three.min.js';
import { fmtN, R, TAU, clamp, lerp, dist, dist2, angDiff, makeRng, damp } from './util.js';
import { DEEP, LAST, below, floorDef, pathOf, temperCap, CLASSES, WEAPONS, RELICS, RARITY, RARE, RELIC, CURSED, SET, SETS, LOAD, view, BOSS_SLOTS, FLOORS, PATHS, SHRINES, KIN_OF, BOONS, GOODS, RELIC_COST, XP_NEED, TOLL, CHAPTERS, FOES, BOSSES } from './data.js';
import { genFloor, T, FLOOR, LOW, PILLAR } from './gen.js';
import { Level, thing } from './level.js';
import { makeHero, heroGeo, STANCE } from './models.js';
import { treeSum, addXp, bossPoint, points } from './tree.js';
import { computeStats, makeItem, rollRarity, starter, compare, salvage, setUid } from './items.js';
import { Fx, C, rgb } from './fx.js';
import { FoeMixin } from './foes.js';
import { SkillMixin } from './skills.js';
import { BossMixin } from './bosses.js';
import { KinMixin } from './kin.js';
import { KeyMixin } from './keys.js';
import { GemMixin, GEMS, gemsOf } from './gems.js';
import { play, buzz, setMood, bell } from './audio.js';
import { saveMeta, saveRun, clearRun } from './save.js';

const BAG = 24, tmpC = new THREE.Color();
export class Game {
  constructor(scene, meta, ui) {
    this.scene = scene; this.meta = LOAD.meta = meta; this.ui = ui; this.fx = new Fx(scene); this.run = null; this.state = 'menu'; this.t = 0; this.shake = 0; this.stop = 0; this.slow = 0;
    this.in = { mx: 0, mz: 0, atk: false, ax: 0, az: 0, aiming: null }; this.foes = []; this.shots = []; this.zones = []; this.tele = []; this.rings = []; this.drops = []; this.things = []; this.wait = []; this.beams = []; this.twins = []; this.kin = []; this.bodies = []; this.stuck = []; this.eye = { x: 0, z: 0, vx: 0, vz: 0, r: .42 }; this.ghost = { x: 0, z: 0, vx: 0, vz: 0, r: .42 };
  }
  get cls() { return view(this.run.cls); }

  // ---- Runs and floors --------------------------------------------------------------
  newRun(cls, toll = 1) {
    const m = this.meta, tree = m.tree.alloc[cls].slice(), ts = treeSum(tree).s, tf = treeSum(tree).f, g = this.buyGoods(cls), rng = makeRng((Math.random() * 1e9) | 0), fl = 3 + (ts.flask || 0) + (g.flask ? 1 : 0), run = { v: 1, tv: 2, cls, toll, seed: (Math.random() * 1e9) | 0, level: 1, xp: 0, gold: g.gold ? 120 : 0, bronze: 0, floor: 0, path: 'quiet', time: 0, kills: 0, equip: {}, bag: [], gems: [], boons: {}, up: {}, tree, flasks: fl, maxFlasks: fl, rerolls: (ts.redraw || 0) + (g.redraw ? 1 : 0), second: tf.second ? 1 : 0, vars: (m.vars[cls] || [0, 0, 0]).slice(), bosses: this.pickBosses(), points: 0, pending: 0, found: 0, best: null, stats: { dealt: 0, taken: 0 } };
    run.equip.weapon = starter(rng, cls, g.weapon ? 2 : 0); if (g.relic) { const it = makeItem(rng, { cls, ilvl: 1, rarity: RELIC, relic: g.relic }); run.equip[it.slot] = it; }
    if (m.heirloom && (m.heirloom.cls === cls || !m.heirloom.cls)) { const h = m.heirloom.item; run.equip[h.slot] = h; m.heirloom = null; }
    if (cls === 'necro' && !tf.bones && !tf.byhand) run.kin = [[KIN_OF[run.vars[0]], 1]]; m.runs++; m.cls = cls; saveMeta(m); this.run = LOAD.run = run; this.enterFloor(0, 'quiet');
  }
  pickBosses() { const m = this.meta, o = {}, last = m.lastB || {}; for (const i in BOSS_SLOTS) o[i] = R.pick(BOSS_SLOTS[i].filter(b => b !== last[i])); m.lastB = o; return o; }
  setVar(i, v) { const r = this.run, H = this.hero; r.vars = r.vars.slice(); r.vars[i] = v; this.meta.vars[r.cls] = r.vars.slice(); saveMeta(this.meta); this.stats = computeStats(r); if (H) H.cd[i + 1] = Math.min(H.cd[i + 1], 1); this.ui.dirty(); }
  buyGoods(cls) { // spends bronze on what was chosen for this run
    const m = this.meta, w = m.goods || {}, o = {}; for (const q of GOODS) if (w[q.k] && m.bronze >= q.cost) { m.bronze -= q.cost; o[q.k] = 1; } const r = w.relic && RELICS[w.relic], c = r && (r.base ? WEAPONS[r.base].cls : r.cls); if (r && m.relics[w.relic] && (!c || c === cls) && m.bronze >= RELIC_COST) { m.bronze -= RELIC_COST; o.relic = w.relic; } m.goods = {}; return o;
  }
  resume(run) { if (run.tv !== 2) { const a = this.meta.tree.alloc[run.cls]; run.tree = a.slice(); if (a.length || !points(this.meta.tree)) run.tv = 2; } if (!run.gems) run.gems = []; if (!run.vars) run.vars = (this.meta.vars[run.cls] || [0, 0, 0]).slice(); this.run = LOAD.run = run; let top = 0; for (const it of [...run.bag, ...Object.values(run.equip)]) if (it) top = Math.max(top, it.id); for (const it of run.stk || []) if (it) top = Math.max(top, it.id); setUid(top + 1);
    if (run.land || (run.won && run.floor === LAST)) { this.clearFloor(); this.stats = computeStats(run); this.hero = this.freshHero(0, 0); this.hero.life = (run.lifeP || 1) * this.stats.maxLife; this.mod = {}; run.land = 1; return this.landing(); } // closed on a landing: open there again
    this.enterFloor(run.floor, run.path, true); }
  freshHero(x, z) { return { x, z, yaw: Math.PI * .75, vx: 0, vz: 0, r: .42, life: this.stats.maxLife, res: this.cls.key === 'warrior' ? 0 : 100, barrier: 0, cd: [0, 0, 0, 0], ev: this.evMax(), evT: 0, inv: 0, buffs: {}, combo: 0, comboT: 0, act: null, hits: 0, bolts: 0, marrow: 0, march: 0, psalm: 0, held: 0, saint: 1, step: 0, orbA: 0, oath: 0 }; }
  enterFloor(i, path, resumed) {
    const run = this.run, m = this.meta; run.floor = i; run.path = path; delete run.land; delete run.stk; delete run.stkg; this.clearFloor(); if (i + 1 > m.best) { m.best = i + 1; m.bestBy = { cls: run.cls, toll: run.toll }; run.rec = 1; } if (i + 1 > (m.deep[run.cls] || 0)) m.deep[run.cls] = i + 1;
    const f = this.f = genFloor(run.seed + i * 977, i, path, floorDef(i, run)); if (f.boss && i <= LAST && run.bosses && BOSSES[run.bosses[i]]) f.boss = run.bosses[i]; this.mod = pathOf(path);
    this.level = new Level(f); this.scene.add(this.level.group); this.theme = this.level.th;
    this.stats = computeStats(run);
    const old = this.hero, H = this.hero = this.freshHero(f.start.x, f.start.z); this.eyeK = null; this.eyeT = 0;
    if (old && !resumed && i > 0) H.life = Math.min(this.stats.maxLife, Math.max(1, (run.lifeP || 1) * this.stats.maxLife)); else if (resumed && run.lifeP) H.life = run.lifeP * this.stats.maxLife;
    if (this.rig) { this.scene.remove(this.rig.group); this.rig.dispose(); } this.rig = makeHero(run.cls, run.equip); if (run.cls === 'assassin') this.rig.mat.transparent = true; this.rig.group.position.set(H.x, 0, H.z); this.rig.group.rotation.y = H.yaw; this.scene.add(this.rig.group);
    for (const u of f.urns) this.addThing('urn', u); for (const c of f.chests) this.addThing('chest', c, c.big); for (const s of f.shrines) this.addThing('shrine', s, SHRINES[s.kind].color, s.kind);
    this.gate = this.addThing('gate', f.exit); this.gate.open = false; if (f.boss) this.gate.obj.visible = false;
    for (const s of f.spawns) this.spawnFoe(s.type, s.x, s.z, { room: s.room, elite: s.elite, guardian: s.guardian });
    if (f.boss) { const r = f.rooms[f.exitRoom]; this.boss = this.spawnBoss(f.boss, (r.x + r.w / 2) * T, (r.y + r.h / 2) * T); }
    this.seen = new Uint8Array(f.W * f.H); this.flow = null; this.flowKey = -1; this.combat = 0; this.room = 0; this.floorT = 0; this.floorKills = 0; this.state = 'play'; this.updateFlow(); this.bringKin(run.kin); this.reveal();
    this.save(); setMood(0, f.ch); this.ui.floorIntro(i, f); this.ui.hud(true);
  }
  clearFloor() {
    for (const e of this.foes) { this.scene.remove(e.rig.group); e.rig.dispose(); } for (const o of this.things) { this.scene.remove(o.obj); o.obj.dispose(); }
    this.foes = []; this.shots = []; this.zones = []; this.tele = []; this.rings = []; this.drops = []; this.things = []; this.wait = []; this.beams = []; this.stuck = []; this.quarry = null; this.dropTwins(); this.dropKin(); this.boss = null; this.fx.clear(); if (this.level) { this.scene.remove(this.level.group); this.level.dispose(); this.level = null; }
  }
  save() { const r = this.run; if (!r) return; saveMeta(this.meta); r.lifeP = this.hero ? this.hero.life / this.stats.maxLife : 1; if (r.cls === 'necro' && this.kin.length) r.kin = this.keepKin(); saveRun(r); }
  addThing(kind, p, extra, sub) { const obj = thing(kind, extra); obj.position.set(p.x, 0, p.z); obj.rotation.y = kind === 'chest' ? .78 + (p.rot || 0) : kind === 'gate' ? .78 : 0; if (kind === 'shrine') obj.lid.position.y = 1.65; if (kind === 'chest') obj.lid.position.set(0, extra ? .7 : .56, extra ? -.44 : -.35); obj.lightUp(this.level.light(p.x, p.z, tmpC)); this.scene.add(obj); const o = { kind, sub, big: extra === true, x: p.x, z: p.z, obj, r: { urn: .4, chest: .6, shrine: .8, gate: 1.4 }[kind], t: 0 }; this.things.push(o); return o; }
  refresh(regear) { // after gear, level or boon changes
    const p = this.hero ? this.hero.life / this.stats.maxLife : 1; this.stats = computeStats(this.run); if (this.hero) { this.hero.life = Math.min(this.stats.maxLife, p * this.stats.maxLife); this.hero.ev = Math.min(this.hero.ev, this.evMax()); } if (regear && this.rig) this.rig.setGeo(heroGeo(this.run.cls, this.run.equip)); this.ui.dirty();
  }
  tf(k) { return !!this.stats.tf[k]; }
  has(k) { return !!this.stats.relics[k]; } boon(k) { return this.run.boons[k] || 0; }
  evMax() { return Math.max(1, (this.cls.evade.charges || 1) + this.boon('third') + this.boon('step') + this.boon('window') + (this.stats.tf.step || 0) - (this.stats.tf.escape || 0)); }

  // ---- Space ------------------------------------------------------------------------------
  tile(x, z) { const { W, H, g } = this.f, i = Math.floor(x / T), j = Math.floor(z / T); return i < 0 || j < 0 || i >= W || j >= H ? 0 : g[j * W + i]; }
  solid(x, z, low = true) { const v = this.tile(x, z); if (v === FLOOR) return false; if (v === PILLAR || v === LOW) { if (v === LOW && !low) return false; const cx = (Math.floor(x / T) + .5) * T, cz = (Math.floor(z / T) + .5) * T, h = v === LOW ? .82 : .72; return Math.abs(x - cx) < h && Math.abs(z - cz) < h; } return true; }
  free(x, z, r) { return !this.solid(x - r, z - r) && !this.solid(x + r, z - r) && !this.solid(x - r, z + r) && !this.solid(x + r, z + r) && !this.solid(x, z) && !this.solid(x + r, z) && !this.solid(x - r, z) && !this.solid(x, z + r) && !this.solid(x, z - r); }
  move(e, dx, dz) { const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / .3) || 1; dx /= n; dz /= n; const r = Math.min(e.r, .8); let hit = false; if (!this.free(e.x, e.z, r)) { const c = this.floorTile(e.x, e.z); if (c) { const X = (c[0] + .5) * T - e.x, Z = (c[1] + .5) * T - e.z, l = Math.hypot(X, Z) || 1, s = Math.min(l, .12); e.x += X / l * s; e.z += Z / l * s; } return true; } for (let i = 0; i < n; i++) { if (this.free(e.x + dx, e.z, r)) e.x += dx; else hit = true; if (this.free(e.x, e.z + dz, r)) e.z += dz; else hit = true; } return hit; }
  clear(x1, z1, x2, z2, r = .3, low = true) { const d = dist(x1, z1, x2, z2), n = Math.ceil(d / .5), px = d ? -(z2 - z1) / d * r : 0, pz = d ? (x2 - x1) / d * r : 0; for (let i = 1; i < n; i++) { const u = i / n, x = lerp(x1, x2, u), z = lerp(z1, z2, u); if (this.solid(x + px, z + pz, low) || this.solid(x - px, z - pz, low)) return false; } return true; }
  reveal() { const { W, H, g } = this.f, i0 = Math.floor(this.hero.x / T), j0 = Math.floor(this.hero.z / T); for (let j = j0 - 5; j <= j0 + 5; j++) for (let i = i0 - 5; i <= i0 + 5; i++) if (i >= 0 && j >= 0 && i < W && j < H && g[j * W + i] && !this.seen[j * W + i] && dist2(i, j, i0, j0) < 27) this.seen[j * W + i] = 1; }
  floorTile(x, z) { // the floor tile a body stands on, or the closest one beside it
    const { W, g } = this.f, i = Math.floor(x / T), j = Math.floor(z / T); if (g[j * W + i] === FLOOR) return [i, j]; let b = null, bd = 9; for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) if (g[(j + c) * W + i + a] === FLOOR) { const d = dist((i + a + .5) * T, (j + c + .5) * T, x, z); if (d < bd) { bd = d; b = [i + a, j + c]; } } return b;
  }
  updateFlow() { // breadth-first distances to the hero, shared by every foe
    const { W, g } = this.f, c0 = this.floorTile(this.hero.x, this.hero.z); if (!c0) return; const k = c0[1] * W + c0[0]; if (k === this.flowKey) return; this.flowKey = k; const F = this.flow || (this.flow = new Int16Array(g.length)); F.fill(-1); F[k] = 0; const q = [k]; for (let h = 0; h < q.length; h++) { const c = q[h], d = F[c]; if (d > 22) break; for (const o of [1, -1, W, -W]) if (F[c + o] < 0 && g[c + o] === FLOOR) { F[c + o] = d + 1; q.push(c + o); } }
  }

  // ---- Frame -----------------------------------------------------------------------------------
  update(dt) {
    this.t += dt; if (this.state !== 'play' && this.state !== 'dying') { this.fx.update(dt); return; }
    if (this.stop > 0) { this.stop -= dt; dt *= .08; } if (this.slow > 0) { this.slow -= dt; dt *= .35; }
    this.run.time += dt; this.floorT += dt; this.shake = Math.max(0, this.shake - dt * 2.6);
    for (const w of this.wait.slice()) { w.t -= dt; if (w.t <= 0 && !w.gone) { w.gone = 1; w.f(); } } this.wait = this.wait.filter(w => !w.gone);
    if (this.state === 'play') this.updateHero(dt); this.updateFlow(); this.updateEye(dt); this.updateKin(dt); this.updateFoes(dt); this.updateShots(dt); this.updateZones(dt); this.updateTele(dt); this.updateDrops(dt); this.updateThings(dt); this.fx.update(dt);
    // Between fights: open waiting boon choices, set the music.
    const near = this.foes.some(f => !f.dead && f.awake && dist2(f.x, f.z, this.hero.x, this.hero.z) < 260); this.combat = near ? 1 : Math.max(0, this.combat - dt * 1.4); setMood(this.boss && this.boss.awake && !this.boss.dead ? 2 : this.combat > .2 ? 1 : 0);
    if (this.state === 'play' && this.run.pending > 0 && this.combat <= 0) this.ui.offerBoons();
  }
  later(t, f) { this.wait.push({ t, f }); }

  updateHero(dt) {
    const H = this.hero, s = this.stats, I = this.in, c = this.cls, haste = (H.buffs.haste ? 1.25 : 1) * this.haste(), ml = Math.hypot(I.mx, I.mz);
    for (const k in H.buffs) { H.buffs[k] -= dt; if (H.buffs[k] <= 0) delete H.buffs[k]; } for (let i = 1; i < 4; i++) H.cd[i] = Math.max(0, H.cd[i] - dt * (1 + s.cdr / 100) * (H.buffs.halt ? 2 : 1));
    if (H.ev < this.evMax()) { H.evT -= dt * (s.tf.wayback ? .5 : 1) * (1 + (s.evcd + s.cdr * .5) / 100); if (H.evT <= 0) { H.ev++; H.evT = c.evade.cd; } } H.inv = Math.max(0, H.inv - dt); H.comboT -= dt; if (H.comboT < 0) H.combo = 0; H.hurtT = Math.max(0, (H.hurtT || 0) - dt);
    const fight = this.combat > 0; H.life = Math.min(s.maxLife, H.life + s.regen * dt * (fight ? 1 : 1.5)); if (s.drain && fight) H.life = Math.max(1, H.life - s.maxLife * .01 * s.drain * dt); if (H.barrier > 0 && !s.tf.glass && !s.tf.bones) H.barrier = Math.max(0, H.barrier - dt * s.maxLife * .03);
    if (c.key === 'warrior') { if (!fight) H.res = Math.max(0, H.res - 9 * dt); } else H.res = Math.min(100, H.res + (c.regen || (c.key === 'ranger' ? 11 : 7.5)) * (1 + s.res / 100) * dt);
    if (I.drink) { I.drink = false; this.drink(); }
    // Skills queue for a moment so a press during a swing still counts
    if (I.skill !== undefined && I.skill !== null) { H.queue = { i: I.skill, ax: I.sax, az: I.saz, t: .45 }; I.skill = null; } if (I.evade) { I.evade = false; H.qe = .3; } if (H.qe > 0) { H.qe -= dt; if (this.evade()) H.qe = 0; }
    if (H.queue) { H.queue.t -= dt; const q = H.queue; if (H.queue.t < 0) H.queue = null; else if (!H.act || H.act.free || (H.act.basic && H.act.t > H.act.hit)) { if (this.cast(q.i, q.ax, q.az)) H.queue = null; } }

    H.stillT = ml > .12 || H.dash ? 0 : (H.stillT || 0) + dt; this.keyTick(dt, fight, ml); if (this.state !== 'play') return; if (s.tf.heart && fight) { H.bellT = (H.bellT === undefined ? 5 : H.bellT) - dt; if (H.bellT <= 0) { H.bellT = 12; play('toll'); this.shake = Math.max(this.shake, .4); this.boom(H.x, H.z, 5.5, 2.6, { proc: 1, kb: 5, stun: 1.1 }, 0x7fe0c4); } }
    let mx = 0, mz = 0, sp = s.speed * haste * (1 + .04 * H.march) * (H.buffs.cloak ? 1.45 : 1), a = H.act;
    if (ml > .12) { mx = I.mx / Math.max(1, ml); mz = I.mz / Math.max(1, ml); }
    const wantAtk = !H.buffs.cloak && (I.atk || (this.meta.set.auto && ml < .12 && !I.aiming));
    if (s.tf.empty) { if (wantAtk && (!a || a.basic) && !H.dash && H.cd[1] <= 0 && !H.queue) this.cast(0, I.ax || 0, I.az || 0); a = H.act; } else if (!a && wantAtk && !H.dash && !(H.thrown > 0) && !(s.tf.runfire && ml < .12)) { const tg = this.target(this.meta.set.auto && !I.atk ? this.reach() : this.reach() + 3); if (tg || I.atk) { H.actT = this.t; H.lastF = tg || H.lastF; this.swing(tg); } a = H.act; }
    if (H.dash) { // dodges and leaps carry the hero
      const d = H.dash; d.t += dt; const u = clamp(d.t / d.dur); if (d.arc) { const px = lerp(d.x0, d.x1, u), pz = lerp(d.z0, d.z1, u); H.x = px; H.z = pz; H.h = Math.sin(u * Math.PI) * d.arc; } else { const hit = this.move(H, d.vx * dt, d.vz * dt); if (d.tick) d.tick(dt); if (hit && d.wall) d.t = d.dur; }
      if (d.t >= d.dur) { H.dash = null; H.h = 0; if (d.end) d.end(); }
    } else {
      if (a && a.root !== undefined && !(a.basic && s.tf.runfire)) { mx *= a.root; mz *= a.root; } if (H.slow > 0) { H.slow -= dt; sp *= .6; }
      const k = 1 - Math.exp(-16 * dt); H.vx += (mx * sp - H.vx) * k; H.vz += (mz * sp - H.vz) * k; this.move(H, H.vx * dt, H.vz * dt);
      if (a && a.face !== undefined) H.yaw += angDiff(H.yaw, a.face) * (1 - Math.exp(-26 * dt)); else if (I.ax || I.az) H.yaw += angDiff(H.yaw, Math.atan2(I.ax, I.az)) * (1 - Math.exp(-20 * dt)); else if (ml > .12) H.yaw += angDiff(H.yaw, Math.atan2(mx, mz)) * (1 - Math.exp(-15 * dt));
      if (a && a.step && a.t < a.hit) this.move(H, Math.sin(H.yaw) * a.step * dt, Math.cos(H.yaw) * a.step * dt);
    }
    if (H.act) { a = H.act; const p = a.t; a.t += dt; if (a.tick) a.tick(dt); if (p < a.hit && a.t >= a.hit && a.f) a.f(); if (a.t >= a.dur) { if (H.act === a) H.act = null; if (a.end) a.end(); } }
    // Relics and boons that work by themselves
    H.step += dt; const every = (k, n) => { H[k] = (H[k] || 0) - dt; if (H[k] <= 0) { H[k] = n; return true; } return false; };
    this.updateBuffs(dt, every);
    if (this.has('footfire') && ml > .2 && every('ff', .28)) this.zone({ kind: 'fire', x: H.x, z: H.z, r: .8, dur: 2.2, dmg: .32, own: 1 });
    if (this.has('oathplate') && H.res > 60 && every('op', .5)) { for (const f of this.near(H.x, H.z, 2.8)) this.hit(f, .35, { proc: 1, el: 'burn' }); this.fx.ring(H.x, H.z, 2.8, 0xff7a30, .45, .5); }
    H.orbA += dt * 2.6; const orbs = this.orbs(); if (orbs.length && every('ob', .3)) for (const o of orbs) { const f = this.near(o.x, o.z, .9)[0]; if (f) { this.hit(f, o.dmg, { proc: 1, el: o.el, skill: o.skill }); this.fx.burst(o.x, 1, o.z, 4, o.c, { sp: 2, s: .16 }); } }
    if (H.tempest > 0) { H.tempest -= dt; if (every('tz', .34)) { const f = R.pick(this.near(H.x, H.z, 6.5).slice(0, 5)); if (f) { this.fx.bolt(H.x + Math.cos(H.orbA) * 1.5, 1.4, H.z + Math.sin(H.orbA) * 1.5, f.x, .9, f.z, 0x9fe0ff); this.hit(f, .85 * this.rank(3), { skill: 1, el: 'zap' }); play('zap', .09); } } }
    if (this.has('crow')) this.updateCrow(dt, every);
    this.reveal();
    // Pose
    let act = null, tt = 0; if (H.dash && H.dash.pose) { act = H.dash.pose; tt = H.dash.t / H.dash.dur; } else if (H.act) { act = H.act.pose; tt = H.act.t / H.act.dur; } else if (H.sip > 0) { H.sip -= dt; act = 'drink'; tt = 1 - H.sip / .5; }
    const rig = this.rig; rig.group.position.set(H.x, H.h || 0, H.z); rig.group.rotation.y = H.act && H.act.whirl ? H.yaw + H.act.t * 17 : H.yaw; rig.body.rotation.x = H.dash && H.dash.roll ? clamp(H.dash.t / H.dash.dur) * TAU : 0; rig.body.position.y = H.dash && H.dash.roll ? .5 * Math.sin(clamp(H.dash.t / H.dash.dur) * Math.PI) : 0; if (H.dash && H.dash.roll) { const u = clamp(H.dash.t / H.dash.dur), h = .85; rig.body.position.y = h - Math.cos(u * TAU) * h + .12 * Math.sin(u * Math.PI); rig.body.position.z = -Math.sin(u * TAU) * h; } else rig.body.position.z = 0;
    rig.update(dt, { mv: Math.hypot(H.vx, H.vz) / 5, stance: STANCE[s.weapon], act, t: tt }); rig.light(this.level.light(H.x, H.z, tmpC)); rig.group.visible = !(H.dash && H.dash.hide) && !H.buffs.cloak; const veil = H.buffs.hide ? 1 : 0; if (veil !== H.veil) { H.veil = veil; rig.mat.opacity = veil ? .38 : 1; rig.mat.depthWrite = !veil; }
  }
  orbs() { const H = this.hero, o = [], add = (n, r, c, dmg, el, sp, skill) => { for (let i = 0; i < n; i++) { const a = H.orbA * sp + i / n * TAU; o.push({ x: H.x + Math.cos(a) * r, z: H.z + Math.sin(a) * r, c, dmg, el, skill }); } }; if (this.has('candles')) add(3, 1.7, 0xffa040, .4, 'burn', 1); if (H.tempest > 0) add(6 + this.boon('orbit') * 3, 1.5, 0x9fe0ff, .3, 'zap', 1.5, 1); else if (this.boon('orbit')) add(1, 1.4, 0x9fe0ff, .5, 'zap', 1.3, 1); return o; }
  updateCrow(dt, every) { const H = this.hero, c = H.crow || (H.crow = { x: H.x, z: H.z, a: 0, t: null, k: 0 }); c.a += dt * 2; if (every('cw', 1.1)) { const f = this.near(H.x, H.z, 9)[0]; if (f) { c.t = f; c.k = 0; } } let tx = H.x + Math.cos(c.a) * 1.6, tz = H.z + Math.sin(c.a) * 1.6; if (c.t && !c.t.dead) { tx = c.t.x; tz = c.t.z; if (dist2(c.x, c.z, tx, tz) < .4) { this.hit(c.t, .9, { proc: 1, el: 'bleed' }); this.fx.burst(tx, 1, tz, 4, 0x202024, { s: .18, a: -1 }); play('crow', .4); c.t = null; } } c.vx = tx - c.x; c.x = damp(c.x, tx, c.t ? 9 : 4, dt); c.z = damp(c.z, tz, c.t ? 9 : 4, dt); }

  // ---- Aiming --------------------------------------------------------------------------------------
  reach() { return this.stats.tf.grip ? 6.5 : { sword: 2.5, maul: 2.7, censer: 2.4, bow: 11, crossbow: 10, knives: 6.2, staff: 9.5, wand: 9, tome: 7.6, skull: 9, scythe: 3, lantern: 4.6, daggers: 1.9, sickles: 2.4, chain: 5.4 }[this.stats.weapon]; }
  near(x, z, r) { const o = []; for (const f of this.foes) if (!f.dead && !f.hidden) { const d = dist(f.x, f.z, x, z) - f.r; if (d < r) o.push([d, f]); } return o.sort((a, b) => a[0] - b[0]).map(a => a[1]); }
  target(range) { // closest foe, favouring the way the thumb points and foes in clear sight
    const H = this.hero, I = this.in; if (I.ax || I.az) return null; let best = null, bs = 1e9; const m = Math.hypot(I.mx, I.mz) > .3, fy = m ? Math.atan2(I.mx, I.mz) : H.yaw;
    for (const f of this.foes) { if (f.dead || f.hidden) continue; const d = dist(f.x, f.z, H.x, H.z) - f.r; if (d > range) continue; let v = d + Math.abs(angDiff(fy, Math.atan2(f.x - H.x, f.z - H.z))) * (m ? 1.1 : .5); if (d > 1.5 && !this.clear(H.x, H.z, f.x, f.z, .1, false)) v += 20; if (v < bs) { bs = v; best = f; } } return bs < 19 + range ? best : null;
  }
  aimYaw(tg) { const H = this.hero, I = this.in; if (I.ax || I.az) return Math.atan2(I.ax, I.az); if (tg) { let x = tg.x, z = tg.z; return Math.atan2(x - H.x, z - H.z); } if (Math.hypot(I.mx, I.mz) > .2) return Math.atan2(I.mx, I.mz); return H.yaw; }

  // ---- Basic attacks: nine weapons, nine shapes ----------------------------------------------------------
  swing(tg) {
    const H = this.hero, s = this.stats, w = s.weapon, haste = (H.buffs.haste ? 1.25 : 1) * (H.buffs.war ? 1.25 : 1) * (1 + .04 * H.march) * this.haste() * (s.tf.runfire ? 1.4 : 1) / (s.tf.greatbow ? 2.3 : 1), dur = Math.max(.13, s.time / haste), face = this.aimYaw(tg), d = tg ? dist(tg.x, tg.z, H.x, H.z) - tg.r : 0;
    const A = { t: 0, dur, hit: dur * .36, face, basic: 1, root: .55, step: 0, f: () => { this.strike(); if (R.chance((this.has('echo') ? .3 : 0) + (this.tf('again') ? .1 : 0))) this.later(.09, () => this.strike(true)); } };
    if (w === 'sword') { H.combo = (H.combo % 3) + 1; H.comboT = dur + .6; A.pose = H.combo === 2 ? 'slashL' : H.combo === 3 ? 'slam' : 'slashR'; if (H.combo === 3) { A.dur = dur * 1.25; A.hit = A.dur * .44; } A.step = d > 1.2 && d < 4 ? 7 : 1.5; A.root = .35; play('swing'); }
    else if (w === 'maul') { A.pose = 'slam'; A.hit = dur * .45; A.root = .3; A.step = d > 1.4 && d < 4.4 ? 5.5 : .8; this.later(A.hit * .5, () => play('heavy')); }
    else if (w === 'censer') { A.pose = 'whirl'; A.spin = 1; A.root = .7; A.step = d > 1.4 && d < 4 ? 5 : 0; play('swing'); }
    else if (w === 'scythe') { H.combo = H.combo === 1 ? 2 : 1; H.comboT = dur + .8; A.pose = H.combo === 2 ? 'slashL' : 'slashR'; A.hit = dur * .4; A.root = .45; A.step = d > 1.5 && d < 3.8 ? 5 : .8; play('heavy'); }
    else if (w === 'daggers') { H.combo = H.combo === 1 ? 2 : 1; H.comboT = dur + .6; A.pose = H.combo === 2 ? 'stabL' : 'stabR'; A.root = .62; A.step = d > .8 && d < 3.4 ? 9 : 1; play('swing', .07); }
    else if (w === 'sickles') { H.combo = H.combo === 1 ? 2 : 1; H.comboT = dur + .7; A.pose = 'cross'; A.root = .6; A.step = d > 1.1 && d < 3.8 ? 7 : 1; play('swing'); }
    else A.pose = { bow: 'shoot', skull: 'wand', lantern: 'lamp', chain: 'throwk', crossbow: 'xbow', knives: 'throwk', staff: 'cast', wand: 'wand', tome: 'tomecast' }[w]; if (w === 'crossbow' || w === 'wand' || w === 'lantern') A.root = .68; if (w === 'bow') A.hit = dur * .34;
    if (s.tf.greatbow) { A.root = 0; A.hit = dur * .5; } if (s.tf.grip) { A.step = 0; A.dur = Math.min(A.dur, .4); A.hit = Math.min(A.hit, .16); A.pose = 'throwk'; }
    H.act = A;
  }
  strike(echo) {
    const H = this.hero, s = this.stats, w = s.weapon, W = s.wt.mult * (s.tf.follow && !echo && (H.third = (H.third || 0) + 1) % 3 === 0 ? 1.35 : 1) * (this.twinK || 1) * this.keyStrike(echo), y = H.yaw, ar = s.areaM, tint = this.run.equip.weapon && this.run.equip.weapon.rar ? RARITY[this.run.equip.weapon.rar].hex : 0xe8e2d4, more = this.boon('split'), sx = H.x + Math.sin(y) * .7, sz = H.z + Math.cos(y) * .7, sure = !this.twinK && this.sureShot(), amb = !this.twinK && H.buffs.hide ? this.ambush() : 0; if (H.buffs.armed) this.armedSwing(); if (H.buffs.war && !echo) this.shot({ x: sx, z: sz, yaw: y, v: 14, dmg: .75 * H.warRk, r: 1, life: .55, pierce: 99, look: 'wave', c: 0x7fe0c4, kb: 3, skill: 1 });
    if (s.gemN && !echo && !this.twinK) this.gemAttack(y); const o = { basic: 1, crit: sure || undefined, kb: 1.6, amb }; if (H.buffs.shadow && !echo && !this.twinK) { const f = H.lastF; this.later(.09, () => this.shadowStrike(f && !f.dead ? f : null)); }
    if (!W) return; if (s.tf.grip) return this.throwArm(W, o); if (w === 'sword') { const third = H.combo === 3, r = (third ? 3.1 : 2.6) * ar, an = third ? 2.9 : 2.15; this.fx.arc(H.x, H.z, y, r, an, tint, third ? .3 : .2, .95, H.combo === 2 ? -1 : 1); this.cone(H.x, H.z, y, r, an, W * (third ? 1.6 : 1), { ...o, kb: third ? 5 : 2, stag: third ? .3 : 0 }); if (third && this.has('wave')) this.shot({ x: sx, z: sz, yaw: y, v: 15, dmg: W * 1.3, r: 1.1, life: .8, pierce: 99, look: 'wave', c: 0xff8448, kb: 4 }); }
    else if (w === 'maul') { const x = H.x + Math.sin(y) * 1.75, z = H.z + Math.cos(y) * 1.75, r = 2.0 * ar; this.boom(x, z, r, W, { ...o, kb: 4, stag: .45 }, 0xd8c8a8); this.shake = Math.max(this.shake, .3); play('slam'); if (this.has('cathedral')) for (let i = 1; i < 4; i++) this.later(i * .1, () => this.boom(H.x + Math.sin(y) * (1.75 + i * 1.7), H.z + Math.cos(y) * (1.75 + i * 1.7), 1.35 * ar, W * .55, { proc: 1, kb: 2 }, 0xff8448)); }
    else if (w === 'censer') { const r = 2.55 * ar; this.fx.arc(H.x, H.z, y + 2, r, TAU * .97, 0xffa050, .3, .95); for (const f of this.near(H.x, H.z, r)) this.hit(f, W, { ...o, el: 'burn', brand: 30 }); if (this.has('smoke')) this.zone({ kind: 'fire', x: H.x, z: H.z, r: r * .95, dur: 1.6, dmg: .28, own: 1, ringy: 1 }); }
    else if (w === 'bow') { play('bow'); for (let i = 0; i <= more; i++) this.shot({ x: sx, z: sz, yaw: y + (i ? (i % 2 ? 1 : -1) * .13 : 0), v: 24, dmg: W, r: .3, life: .62, pierce: 99, look: 'arrow', huge: s.tf.greatbow, c: tint, kb: s.tf.greatbow ? 9 : 2, crit: sure, basic: 1, split: this.has('mourn') }); }
    else if (w === 'crossbow') { play('bolt'); if (!this.gemK) H.bolts++; const ex = !this.gemK && this.has('preacher') && H.bolts % 5 === 0; for (let i = 0; i <= more; i++) this.shot({ x: sx, z: sz, yaw: y + R.range(-.035, .035) + (i ? (i % 2 ? .11 : -.11) : 0), v: 27, dmg: W * (ex ? 1.6 : 1), r: .25, life: .42, look: 'arrow', small: !s.tf.greatbow, pierce: s.tf.greatbow ? 99 : 0, c: ex ? 0xff8448 : tint, kb: s.tf.greatbow ? 7 : 1, crit: sure, basic: 1, boom: ex ? 1.7 : 0 }); }
    else if (w === 'knives') { play('swing'); const n = 3 + more; for (let i = 0; i < n; i++) this.shot({ x: sx, z: sz, yaw: y + (i - (n - 1) / 2) * .19, v: 19, dmg: W, r: .28, life: .36, look: 'knife', c: tint, kb: s.tf.greatbow ? 7 : 1, pierce: s.tf.greatbow ? 99 : 1, crit: sure, basic: 1, back: this.has('magpie') }); }
    else if (w === 'staff') { play('fire'); this.shot({ x: sx, z: sz, yaw: y, v: 15, dmg: W, r: .35, life: .7, look: 'fire', c: 0xff8a30, boom: 1.45 * ar, el: 'burn', kb: 2, basic: 1, pyre: this.has('pyre') }); }
    else if (w === 'wand') { play('ice'); this.shot({ x: sx, z: sz, yaw: y + R.range(-.05, .05), v: 21, dmg: W, r: .28, life: .46, look: 'shard', c: 0xa8e4ff, el: 'cold', brand: 14, kb: .6, basic: 1, pierce: this.has('winter') ? 3 : 0 }); }
    else if (s.wt.cls === 'necro' || s.wt.cls === 'assassin') this.strikeMore(w, W, y, ar, sx, sz, o, tint);
    else if (w === 'tome') { const f = (!this.gemK && this.target(this.reach())) || this.near(H.x + Math.sin(y) * 4, H.z + Math.cos(y) * 4, 3)[0]; play('zap'); if (f) this.chain(f, 3 + (this.has('psalter') ? 4 : 0), W, { basic: 1 }, sx, sz); else this.fx.bolt(sx, 1.2, sz, sx + Math.sin(y) * 4, .8, sz + Math.cos(y) * 4, 0x9ad8ff); }
  }
  strikeMore(w, W, y, ar, sx, sz, o, tint) { // the necromancer's and the assassin's weapons
    const H = this.hero, s = this.stats;
    if (w === 'skull') { play('fire', .06); this.shot({ x: sx, z: sz, yaw: y + R.range(-.12, .12), v: 13.5, dmg: W, r: .36, life: .95, look: 'skull', c: tint === 0xe8e2d4 ? 0x9fd46a : tint, kb: 1, basic: 1, turn: 5.5, boom: this.has('tamsin') ? 1.7 * ar : 0 }); }
    if (w === 'scythe') { const r = 3.4 * ar; this.fx.arc(H.x, H.z, y, r, 3, tint, .28, 1.1, H.combo === 2 ? -1 : 1); const n = this.cone(H.x, H.z, y, r, 3, W, { ...o, kb: 2, reap: 1 }); if (!this.gemK) H.life = Math.min(s.maxLife, H.life + s.maxLife * .015 * Math.min(5, n)); if (n && !this.gemK) for (const k of this.kin) if (!k.dead && k.type !== 'straw') k.life = Math.min(k.max, k.life + k.max * .02 * Math.min(6, n)); }
    if (w === 'lantern') { const r = 5.3 * ar; play('ice', .28); for (let i = 0; i < 3; i++) { const a = y + R.range(-.45, .45), v = R.range(9, 13); this.fx.p({ x: H.x + Math.sin(y) * .8, y: 1.1, z: H.z + Math.cos(y) * .8, vx: Math.sin(a) * v, vz: Math.cos(a) * v, life: r / 12, s: .5, grow: 2, dr: 1, c: 0xc8e88a, a: .6 }); } for (const f of this.near(H.x, H.z, r)) if (Math.abs(angDiff(y, Math.atan2(f.x - H.x, f.z - H.z))) < .56 + f.r / 4) { f.lit = .8; if (this.has('watch')) f.mire = Math.max(f.mire || 0, .5); } this.cone(H.x, H.z, y, r, 1.05, W, { ...o, kb: .3, quiet: 1 }); }
    if (w === 'daggers') { const f = this.near(H.x + Math.sin(y) * .5, H.z + Math.cos(y) * .5, 1.75 * ar).find(f => dist(f.x, f.z, H.x, H.z) < f.r + .8 || Math.abs(angDiff(y, Math.atan2(f.x - H.x, f.z - H.z))) < 1.1); this.fx.arc(H.x, H.z, y, 1.8 * ar, .9, tint, .12, .8, H.combo === 2 ? -1 : 1); if (f) this.hit(f, W, { ...o, kb: .5, stab: 1 }); this.smash(H.x, H.z, 1.8, y, 1.6); if (!this.gemK && this.has('vane') && (H.stabs = (H.stabs || 0) + 1) % 4 === 0) { const r = 2.8 * ar; this.fx.arc(H.x, H.z, y, r, TAU * .97, 0xd0a8ff, .24, .95); play('swing'); for (const q of this.near(H.x, H.z, r)) this.hit(q, W * 1.3, { ...o, kb: 1 }); } }
    if (w === 'sickles') { const r = 2.7 * ar, m = this.has('moons'); this.fx.arc(H.x, H.z, y, r, 4.3, tint, .22, .9, H.combo === 2 ? -1 : 1); if (m) this.drag(H.x + Math.sin(y), H.z + Math.cos(y), 4.6, .2); this.cone(H.x, H.z, y, r, 4.3, W, { ...o, kb: m ? 0 : 1, toxK: m ? 2.4 : 1.6 }); }
    if (w === 'chain') { play('trap', .1); play('swing'); this.shot({ x: sx, z: sz, yaw: y, v: 21, dmg: W, r: .42 * ar, life: .27, look: 'chain', c: tint, kb: 1, pierce: 99, basic: 1, back: 1, amb: o.amb, crit: o.crit, eel: this.has('eel') }); }
  }
  chain(f, n, dmg, o, x, z) { const done = new Set(); let px = x, pz = z, py = 1.2; for (let i = 0; i < n && f; i++) { this.fx.bolt(px, py, pz, f.x, 1, f.z, 0x9ad8ff); done.add(f); px = f.x; pz = f.z; py = 1; this.hit(f, dmg * Math.pow(.88, i), { ...o, el: 'zap', noArc: 1 }); f = this.near(px, pz, 4.6).find(q => !done.has(q)); } }
  cone(x, z, yaw, r, ang, dmg, o) { let n = 0; for (const f of this.near(x, z, r)) { const d = dist(f.x, f.z, x, z); if (d < f.r + .7 || Math.abs(angDiff(yaw, Math.atan2(f.x - x, f.z - z))) < ang / 2 + f.r / Math.max(d, .5)) { this.hit(f, dmg, o); n++; } } this.smash(x, z, r, yaw, ang); return n; }
  boom(x, z, r, dmg, o = {}, c = 0xffa050) { this.fx.ring(x, z, r * 1.05, c, .34); this.fx.burst(x, .3, z, 10, c, { sp: r * 3.2, up: 3, s: .2 }); let n = 0; for (const f of this.near(x, z, r)) { this.hit(f, dmg, { ...o, fx: x, fz: z }); n++; } this.smash(x, z, r); return n; }
  smash(x, z, r, yaw, ang) { for (const o of this.things) if (o.kind === 'urn' && !o.dead && dist(o.x, o.z, x, z) < r + .4 && (yaw === undefined || dist(o.x, o.z, x, z) < 1 || Math.abs(angDiff(yaw, Math.atan2(o.x - x, o.z - z))) < ang / 2 + .3)) this.breakUrn(o); }

  // ---- Skills -------------------------------------------------------------------------------------------------
  rank(i) { return 1 + .25 * this.stats['s' + i]; }
  unlocked(i) { return this.run.level >= this.cls.skills[i].lvl && !this.gone(i); }
  cost(i) { const t = this.stats.tf, c = this.cls.skills[i].cost; if (t.empty || (t.pact && i === 0)) return 0; return Math.round(((t.unend && !c ? 45 : c) - (i === 0 && this.boon('hooks') ? 10 : 0)) * (t.well ? .85 : 1) * (t.trapline && i === 1 ? .5 : 1) * (t.unend ? 1 + .5 * Math.floor(this.hero.heat || 0) : 1)); }
  cast(i, ax, az) {
    const H = this.hero, s = this.stats, k = this.cls.skills[i]; if (!this.unlocked(i) || H.dash || H.buffs.cloak) return false; if (H.cd[i + 1] > 0) { return false; } const psalm = H.buffs.psalm, cost = psalm ? 0 : this.cost(i); if (H.res < cost && !s.tf.unend) { if (!H.noRes || this.t - H.noRes > .8) { H.noRes = this.t; this.ui.noRes(); play('no'); } return true; }
    H.actT = this.t; const aimed = ax || az, tg = aimed ? null : this.target((k.aim || 9) + 2.5), yaw = (this.lastAimed = !!aimed) ? Math.atan2(ax, az) : this.aimYaw(tg), rk = this.rank(i + 1) * (psalm ? 2 : 1) * this.keyRank(i), ar = s.areaM; if (psalm) { delete H.buffs.psalm; this.fx.ring(H.x, H.z, 2.4, 0x9ad8ff, .5); }
    const free = this.has('knot') && R.chance(.3); if (!free) { if (s.tf.spill && R.chance(.2)) this.fx.ring(H.x, H.z, 1.6, 0x9fe0ff, .3); else { if (H.res < cost) { this.lose((cost - H.res) * .0026 * s.maxLife); this.fx.burst(H.x, 1, H.z, 8, 0xff7a28, { sp: 2, up: 3, s: .3, cell: C.flame }); } H.res = Math.max(0, H.res - cost); } H.cd[i + 1] = k.cd; } else { H.cd[i + 1] = .25; this.fx.ring(H.x, H.z, 2, 0xc8a0ff, .4); }
    const spot = max => { let x, z; if (aimed) { const l = Math.min(1, Math.hypot(ax, az)); x = H.x + Math.sin(yaw) * max * l; z = H.z + Math.cos(yaw) * max * l; } else if (tg) { x = tg.x; z = tg.z; const d = dist(x, z, H.x, H.z); if (d > max) { x = H.x + (x - H.x) / d * max; z = H.z + (z - H.z) / d * max; } } else { x = H.x + Math.sin(yaw) * max * .6; z = H.z + Math.cos(yaw) * max * .6; } return [x, z]; };
    this.keyCast(i, yaw, spot); if (i < 2 && this.set4('pilgrim')) H.cd[3] = Math.max(0, H.cd[3] - 2);
    const key = this.run.cls + i + (k.v ? '_' + k.v : ''); if (k.v || this.cls.regen) { this.castAlt(key, { yaw, rk, ar, spot, tg }); this.ui.used(i + 1); return true; }
    if (key === 'warrior0') { const long = this.has('dervish'), dur = long ? 3.2 : 1.6; let tk = 0; play('swing'); H.act = { t: 0, dur, hit: 99, pose: 'whirl', whirl: 1, root: long ? 1 : .85, free: 1, tick: dt => { tk -= dt; if (tk <= 0) { tk = .2 / (1 + s.as / 200); play('swing', .1); const r = 2.75 * ar; this.fx.arc(H.x, H.z, this.t * 17, r, 4.6, 0xf0d8b0, .24, .95); for (const f of this.near(H.x, H.z, r)) { this.hit(f, .62 * rk, { skill: 1, kb: .4 }); } if (this.boon('hooks') || long) for (const f of this.near(H.x, H.z, 5)) if (!f.boss) this.move(f, (H.x - f.x) * .16, (H.z - f.z) * .16); this.smash(H.x, H.z, r); } } }; }
    if (key === 'warrior1') { let [x, z] = spot(6.5); for (let n = 0; n < 12 && !this.free(x, z, H.r); n++) { x = lerp(x, H.x, .12); z = lerp(z, H.z, .12); } if (!this.free(x, z, H.r)) { x = H.x; z = H.z; } H.yaw = yaw; H.act = null; H.inv = .5; play('dash'); const land = (r, m) => { this.boom(H.x, H.z, r * ar, m * rk, { skill: 1, kb: 6, stun: 1.1 }, 0xffc070); this.fx.burst(H.x, .2, H.z, 16, 0x8a7a64, { sp: 6, up: 4, s: .3, a: -.9 }); this.shake = .7; this.stop = .05; play('slam'); buzz(30); }; H.dash = { t: 0, dur: .42, arc: 2.3, x0: H.x, z0: H.z, x1: x, z1: z, pose: 'leap', end: () => { land(3.1, 3.4); if (this.boon('after')) this.later(.5, () => land(4.2, 2)); } }; }
    if (key === 'warrior2') { H.act = { t: 0, dur: .5, hit: .15, pose: 'raise', root: .2, f: () => { H.buffs.oath = 6; H.life = Math.min(s.maxLife, H.life + s.maxLife * .22); this.fx.ring(H.x, H.z, 6, 0x7fe0c4, .6); this.fx.ring(H.x, H.z, 4, 0xffd890, .5); this.shake = .4; play('oath'); for (const f of this.near(H.x, H.z, 6)) this.hit(f, 1 * rk, { skill: 1, kb: 11, stun: .6 }); } }; }
    if (key === 'ranger0') { H.act = { t: 0, dur: .34, hit: .1, face: yaw, pose: 'shoot', root: .4, f: () => { play('bow'); play('swing'); const n = 7 + this.boon('wide') * 5, cr = this.sureShot(); for (let j = 0; j < n; j++) this.shot({ x: H.x + Math.sin(yaw) * .6, z: H.z + Math.cos(yaw) * .6, yaw: yaw + (j - (n - 1) / 2) * .115, v: 22, dmg: .95 * rk, r: .3, life: .5, look: 'arrow', c: 0xf0d890, skill: 1, kb: 2.4, pierce: 1, crit: cr }); } }; }
    if (key === 'ranger1') { const [x, z] = spot(6); H.act = { t: 0, dur: .3, hit: .1, face: yaw, pose: 'throwk', root: .5, f: () => { const n = this.boon('trapper') ? 3 : 1; for (let j = 0; j < n; j++) { const a = yaw + (j - (n - 1) / 2) * 1.2; this.trap(x + (n > 1 ? Math.sin(a) * 1.5 : 0), z + (n > 1 ? Math.cos(a) * 1.5 : 0), rk); } play('dash'); } }; }
    if (key === 'ranger2') { const [x, z] = spot(9), m = this.boon('murder'); H.act = { t: 0, dur: .4, hit: .12, face: yaw, pose: 'raise', root: .4, f: () => { play('crow'); this.zone({ kind: 'crows', x, z, r: (m ? 3.6 : 2.8) * ar, dur: 4 + m * 3, dmg: .62 * rk, tick: .25, own: 1, skill: 1, seek: 3.2 }); } }; }
    if (key === 'mage0') { const [x, z] = spot(9); H.act = { t: 0, dur: .38, hit: .13, face: yaw, pose: 'raise', root: .45, f: () => { play('fire'); this.comet(x, z, 2.5 * ar, 3.3 * rk); if (this.boon('twin')) for (const a of [0, Math.PI]) this.later(.18, () => this.comet(x + Math.cos(a + yaw) * 2, z + Math.sin(a + yaw) * 2, 1.7 * ar, 1.5 * rk)); } }; }
    if (key === 'mage1') { H.act = { t: 0, dur: .36, hit: .1, pose: 'raise', root: .3, f: () => { const r = 4.2 * ar; play('freeze'); this.fx.ring(H.x, H.z, r, 0xa8e8ff, .5); for (let j = 0; j < 26; j++) { const a = j / 26 * TAU; this.fx.p({ x: H.x + Math.cos(a), y: .2, z: H.z + Math.sin(a), vx: Math.cos(a) * r * 2.4, vz: Math.sin(a) * r * 2.4, vy: 1, dr: 2.4, life: .6, s: .4, cell: C.shard, rot: 1.57, c: 0xbdeeff }); } for (const f of this.near(H.x, H.z, r)) { this.hit(f, 1.25 * rk, { skill: 1, el: 'cold', freeze: 1.9, kb: 1 }); } this.smash(H.x, H.z, r); } }; }
    if (key === 'mage2') { H.act = { t: 0, dur: .4, hit: .15, pose: 'raise', root: .4, f: () => { H.tempest = 8; play('shrine'); this.fx.ring(H.x, H.z, 3, 0x9fe0ff, .6); } }; }
    this.ui.used(i + 1); return true;
  }
  trap(x, z, rk) { for (let n = 0; n < 10 && this.solid(x, z); n++) { x = lerp(x, this.hero.x, .15); z = lerp(z, this.hero.z, .15); } this.zones.push({ kind: 'trap', x, z, r: 1.0, t: 0, dur: 14, own: 1, rk }); }
  comet(x, z, r, dmg) { this.zones.push({ kind: 'comet', x, z, r, t: 0, dur: .62, own: 1, dmg }); }
  evade() {
    const H = this.hero, I = this.in, k = this.run.cls, s = this.stats, kv = this.keyEvade(); if (kv !== undefined) return kv; if (H.ev <= 0 || H.dash || (H.act && H.act.whirl && H.act.t < .15)) return false; if (H.ev === this.evMax()) H.evT = this.cls.evade.cd; H.ev--;
    let yaw = Math.hypot(I.mx, I.mz) > .2 ? Math.atan2(I.mx, I.mz) : H.yaw; H.act = null; H.yaw = yaw; this.dodged_(); const sx = Math.sin(yaw), sz = Math.cos(yaw), ox = H.x, oz = H.z; this.ui.used(0);
    if (this.has('drowned')) this.zone({ kind: 'ice', x: ox, z: oz, r: 2.2, dur: 3, dmg: .18, own: 1 }); if (this.has('foxwidow')) this.trap(ox, oz, 1);
    if (k === 'warrior') { const hit = new Set(); play('dash'); H.inv = .34; if (this.boon('bulwark')) H.barrier = Math.max(H.barrier, s.maxLife * .18); H.dash = { t: 0, dur: .3, vx: sx * 16, vz: sz * 16, pose: 'rush', wall: 1, tick: () => { this.fx.p({ x: H.x, y: .7, z: H.z, life: .25, s: .9, c: 0xc8a070, a: .3 }); for (const f of this.near(H.x + sx * .6, H.z + sz * .6, 1)) if (!hit.has(f)) { if (s.tf.headlong && !hit.size) { H.ev = Math.min(this.evMax(), H.ev + 1); H.evT = this.cls.evade.cd; } hit.add(f); this.hit(f, s.tf.headlong ? 3.4 : 1.15, { skill: 1, kb: s.tf.headlong ? 3 : 7, stun: .8 }); play('block'); } this.smash(H.x, H.z, 1); } }; }
    if (k === 'ranger') { play('dash'); H.inv = .36; const fox = this.set4('fox'); H.sure = (fox ? 3 : 1) + (s.tf.two ? 1 : 0); if (fox) { play('bow'); for (let j = 0; j < 6; j++) this.shot({ x: ox, z: oz, yaw: yaw + j / 6 * TAU, v: 20, dmg: .8, r: .3, life: .42, look: 'arrow', c: 0x8fd46a, skill: 1, kb: 2, pierce: 1 }); } H.dash = { t: 0, dur: .36, vx: sx * 13, vz: sz * 13, pose: 'tumble', roll: 1 }; this.fx.burst(ox, .1, oz, 6, 0x6a5f50, { sp: 2, s: .3, a: -.6 }); }
    if (k === 'necro') { play('raise'); H.inv = .42; this.zone({ kind: 'hands', x: ox, z: oz, r: 2 * s.areaM, dur: 1.8, dmg: .22, own: 1, skill: 1, hold: 1, seed: R() * 6 }); this.fx.burst(ox, .2, oz, 14, 0x6a5f50, { sp: 3, up: 4, s: .3, a: -.8, cell: C.square }); H.dash = { t: 0, dur: .36, vx: sx * 14.5, vz: sz * 14.5, hide: 1, tick: () => { if (R.chance(.6)) this.fx.p({ x: H.x + R.range(-.4, .4), y: .15, z: H.z + R.range(-.4, .4), vy: 2.4, g: 9, life: .5, s: .24, c: 0x6a5f50, a: -.8, cell: C.square }); }, end: () => { this.fx.burst(H.x, .2, H.z, 14, 0x6a5f50, { sp: 3, up: 5, s: .3, a: -.8, cell: C.square }); this.callKin(true); } }; }
    if (k === 'assassin') { play('dash'); H.inv = .3; this.hide(1.5); H.dash = { t: 0, dur: .26, vx: sx * 18, vz: sz * 18, pose: 'rush', tick: () => this.fx.p({ x: H.x, y: .9, z: H.z, life: .35, s: 1.1, c: 0x3a2a50, a: -.4, cell: C.smoke }) }; }
    if (k === 'mage') { play('blink'); H.inv = .3; let d = 5.2; while (d > .5 && !this.free(H.x + sx * d, H.z + sz * d, H.r)) d -= .3; if (d < .5) d = 0; const nx = H.x + sx * d, nz = H.z + sz * d; for (let i = 0; i < 9; i++) this.fx.p({ x: lerp(ox, nx, i / 9), y: 1, z: lerp(oz, nz, i / 9), life: .3 + i * .02, s: .5, c: 0x9fd8ff, a: .7 }); H.x = nx; H.z = nz; const tw = this.has('twinsoul') ? 2 : 1, b = (x, z) => { this.boom(x, z, 2.5 * s.areaM, 1.3 * tw, { skill: 1, el: 'zap', kb: 4 }, 0x9fd8ff); play('boom'); }; this.fx.burst(nx, 1, nz, 10, 0x9fd8ff, { sp: 4 }); if (this.set4('regent')) { this.comet(ox, oz, 2.4 * s.areaM, 2.3); H.barrier = Math.max(H.barrier, s.maxLife * .12); } this.zones.push({ kind: 'echo', x: ox, z: oz, r: 1, t: 0, dur: .45, own: 1 }); this.later(s.tf.thunder ? .05 : .45, () => b(ox, oz)); if (s.tf.thunder) for (const [x, z] of [[ox, oz], [nx, nz]]) for (let i = 0; i < 2; i++) this.fx.bolt(x + R.range(-1, 1), 7, z + R.range(-1, 1), x, .3, z, 0xbfe4ff); if (tw > 1 || s.tf.thunder) this.later(.1, () => b(nx, nz)); H.vx = sx * 5; H.vz = sz * 5; }
    return true;
  }
  drink() { const H = this.hero, r = this.run; if (r.flasks <= 0 || (this.tf('glass') ? H.barrier : H.life) >= this.stats.maxLife * .995 || H.sip > 0) { play('no'); return; } r.flasks--; H.sip = .5; const a = Math.round(this.stats.maxLife * (this.tf('glass') ? .33 : .48) * (1 + this.stats.potion)); if (this.tf('glass')) H.barrier = Math.min(this.stats.maxLife, H.barrier + a); H.life = Math.min(this.stats.maxLife, H.life + a); play('potion'); this.fx.number(H.x, 2.2, H.z, '+' + a, 0x8ae08a, 1.1); this.fx.burst(H.x, 1, H.z, 12, 0xff5a5a, { sp: 1.6, up: 3, g: -1, life: .8 }); if (this.boon('wind')) H.buffs.wind = 6; this.ui.dirty(); }

  // ---- Dealing damage ---------------------------------------------------------------------------------------------
  power() { const H = this.hero, s = this.stats; let m = s.mul; if (H.buffs.fury) m *= 1.5; if (H.buffs.oath) m *= 1.4; if (H.buffs.wind) m *= 1.35; if (this.has('widow') && this.hp() < s.maxLife * .4) m *= 1.4; if (this.has('miser')) m *= 1 + Math.min(.5, this.run.gold / 1200); if (this.has('marrowcrown')) m *= 1 + H.marrow; if (this.boon('bloodfury') && H.res > 50) m *= 1.3; const t = s.tf; if (t.stand && H.stillT > .5) m *= 1.12; if (H.buffs.slip) m *= 1.15; if (H.buffs.guild) m *= 1.35; if (H.march) m *= 1 + .04 * H.march; return m * this.keyPower(); }
  hit(f, mult, o = {}) {
    if (f.dead || f.hidden) return 0; const H = this.hero, s = this.stats; if (o.basic && this.twinK) o = this.gemK ? { ...o, basic: 0, proc: 1, gem: 1 } : { ...o, tw: 1 }; this.wake(f);
    let d = s.wd * mult * this.power() * R.range(.88, 1.12); if (o.skill) { d *= 1 + s.skill / 100; if (s.sets.pilgrim >= 4) d *= 1.3; } if (s.sets.wright >= 4 && f.burn && f.burn.t > 0) d *= 1.25; if (s.sets.choir >= 4 && (f.frozen > 0 || f.chill > 0)) d *= 1.25;
    const tf = s.tf, crit = (o.crit || o.amb || (!o.dot && R() * 100 < s.crit)); if (crit) d *= 1 + s.critd / 100; const raw = d; if (o.amb) d *= 1.6 + (tf.clean ? .4 : 0) + this.boon('firstb') * .6; if (tf.vein && f.bleed && f.bleed.t > 0) d *= 1.1; if (tf.far && dist2(f.x, f.z, H.x, H.z) > 30) d *= 1.12; if (this.boon('exec') && f.life < f.max * .35) d *= 1.45;
    if (f.frozen > 0) { if (tf.brittle) d *= 1.18; if (this.boon('deep')) d *= 1.4; if (this.has('winter')) d *= 1.5; } const back = Math.abs(angDiff(f.yaw, Math.atan2(H.x - f.x, H.z - f.z))); if (!o.dot && !o.kin && back > 1.9 && this.run.cls === 'assassin') d *= 1 + (o.stab ? .4 : 0) + (tf.spine ? .15 : 0) + this.boon('spineb') * .25;
    d *= this.keyHit(f, o, back); if (f.rip && !o.dot && !o.proc) { f.rip = 2; d *= .15; } if (f.exposed > 0) d *= 1.25;
    if (f.def.guard && !(f.exposed > 0) && !f.stun && !(f.frozen > 0) && back < 1 && !o.dot && !(f.act && f.act.t > .2)) { d *= .4; if (!o.quiet) { play('block', .12); this.fx.burst(f.x + Math.sin(f.yaw) * .7, 1.2, f.z + Math.cos(f.yaw) * .7, 3, 0xffe0a0, { sp: 3, s: .1 }); } }
    if (f.ward > 0) { const a = Math.min(f.ward, d); f.ward -= a; d -= a * .75; if (f.ward <= 0) this.fx.ring(f.x, f.z, 2, 0x9adfc8, .4); } if (f.armor) d *= f.armor;
    if (tf.allven && !o.kin && !o.dot) { this.poison(f, this.toxTotal(d) * 2); d = 0; } else d = Math.max(1, d); f.life -= d; this.run.stats.dealt += d; if (tf.early && f.life > 0 && f.life < f.max * (f.boss ? .1 : .25)) { f.life = 0; this.fx.arc(f.x, f.z, H.yaw, 2, TAU * .9, 0x9fd46a, .25, 1); play('crit', .05); } if (tf.stroke && crit && !f.boss && f.life > 0 && f.life < f.max * .15) f.life = 0; f.hp = 1.6; f.rig.flash = Math.max(f.rig.flash, o.dot ? .25 : 1);
    const v = Math.round(d); if (v > 0 && (!o.dot || R.chance(.5))) this.fx.number(f.x, f.top, f.z, crit ? fmtN(v) + '!' : fmtN(v), crit ? 0xffd24a : o.el === 'burn' ? 0xffa060 : o.el === 'cold' ? 0xaee6ff : o.el === 'zap' ? 0xa8c8ff : o.el === 'bleed' ? 0xff6a6a : 0xf4eee0, crit ? 1.25 : o.dot || o.proc ? .72 : .92);
    if (!o.dot) {
      play(crit ? 'crit' : 'hit', .05); const c = f.gore || 0xb8aa8a; this.fx.burst(f.x, 1, f.z, crit ? 9 : 5, c, { sp: 4.5, up: 2.6, s: .13, a: -1, cell: C.square, life: .5 }); if (crit) { this.fx.p({ x: f.x, y: 1.1, z: f.z, life: .16, s: 1.5, grow: 5, c: 0xffe8b0, cell: C.glint, rot: R() * 3 }); if (o.basic || o.skill) { this.stop = Math.max(this.stop, .035); this.shake = Math.max(this.shake, .14); } }
      if (o.kb && !f.boss) { const a = o.fx !== undefined ? Math.atan2(f.x - o.fx, f.z - o.fz) : Math.atan2(f.x - H.x, f.z - H.z), k = o.kb / (f.r * 2 + .2); f.kx = (f.kx || 0) + Math.sin(a) * k; f.kz = (f.kz || 0) + Math.cos(a) * k; }
      if (o.stun) f.boss ? f.stag = Math.min(1, (f.stag || 0) + .1) : f.stun = Math.max(f.stun || 0, o.stun * (f.elite ? .6 : 1)); else if (o.stag && !f.boss && !f.elite) f.stun = Math.max(f.stun || 0, o.stag); if ((o.stun || o.stag) && f.act && !f.boss && !f.elite) this.cancel(f);
      if (o.freeze) this.freeze(f, o.freeze);
      // What gear and boons add to each real hit
      const w = o.proc ? .35 : o.skill ? .7 : 1, burn = (s.burn + (o.brand && o.el === 'burn' ? o.brand : 0)) * w; const dk = tf.allven ? raw * .3 : d; if (tf.omen && crit && !o.raven && R.chance(.12)) this.raven(f, .8); if (burn > 0) this.burn(f, dk * burn / 100); if (s.tox > 0 && !o.kin) this.poison(f, this.toxTotal(raw) * s.tox / 100 * w * (o.toxK || 1)); if (o.kin && this.boon('coldh') && R.chance(.3)) { f.chill = (f.chill || 0) + 1; f.chillT = 3; if (f.chill >= 4) { f.chill = 0; this.freeze(f, 1.5); } } if (crit && s.bleed) this.burn(f, dk * s.bleed / 100 * w, 'bleed');
      const ch = (s.chill + (o.el === 'cold' ? o.brand || 10 : 0)) * w; if (ch > 0 && R() * 100 < ch) { f.chill = Math.min(4, (f.chill || 0) + 1); f.chillT = 3; if (f.chill >= (tf.shatter ? 2 : 4)) { f.chill = 0; this.freeze(f, 1.5); } }
      if (!o.noArc && s.shock > 0 && R() * 100 < s.shock * w) { const n = this.near(f.x, f.z, 4.5).filter(q => q !== f).slice(0, tf.conduct ? 4 : 2); if (!n.length) this.fx.burst(f.x, 1, f.z, 5, 0x9ad8ff, { sp: 5 }); for (const q of n) { this.fx.bolt(f.x, 1, f.z, q.x, 1, q.z, 0x9ad8ff); this.later(.05, () => this.hit(q, mult * .5, { el: 'zap', proc: 1, noArc: 1 })); } }
      if (this.run.cls === 'warrior') H.res = Math.min(100, H.res + (o.basic ? 9 : o.skill ? 1.2 : 0) * (1 + s.res / 100)); else if (this.run.cls === 'mage' && o.basic) H.res = Math.min(100, H.res + 4 * (1 + s.res / 100));
      if (s.gemN && o.basic && !o.tw && !o.echoed) this.gemHit(f);
      if (o.basic && H.buffs.feather && !o.echoed) this.raven(f, .5 * H.featherRk); if (crit && !o.raven && s.sets.rookery >= 4 && R.chance(.35)) this.raven(f, .8);
      if (o.basic && s.sets.psalms >= 4 && !H.buffs.psalm && ++H.psalm >= 9) { H.psalm = 0; H.buffs.psalm = 20; play('shrine'); this.fx.ring(H.x, H.z, 2.6, 0x9ad8ff, .5); }
      if (this.has('thirteenth') && !o.proc && ++H.hits % 13 === 0) this.later(.06, () => { this.boom(H.x, H.z, 5, 2.4, { proc: 1, kb: 6 }, 0x7fe0c4); play('bronze'); });
    }
    if (s.leech && !o.dot && !o.kin) H.life = Math.min(s.maxLife, H.life + Math.min(d, f.max) * s.leech / 100 * .35);
    if (f.life <= 0) this.kill(f, o); else if (f.boss) this.ui.boss(f); return d;
  }
  burn(f, total, k = 'burn') { if (k === 'burn' && this.tf('ashes')) { f.ash = Math.min((f.ash || 0) + total, f.max * .5); total = Math.min(1, total); } const b = f[k], T3 = this.tf('slow') ? 5 : 3; if (b && b.t > 0) { b.d = Math.min(b.d + total / 3 * .6, Math.max(b.d, total / 3 * 4)); b.t = T3; } else f[k] = { d: total / 3, t: T3, k: 0 }; }
  freeze(f, t) { if (!(f.brkT > this.t)) f.brk = 1; if (f.boss) { f.chillT = 2.5; f.chill = 3; return; } f.frozen = Math.max(f.frozen || 0, t * (f.elite ? .6 : 1)); this.cancel(f); this.fx.burst(f.x, 1, f.z, 6, 0xbdeeff, { sp: 2.5, cell: C.shard, s: .22 }); play('ice'); }
  kill(f, o = {}) {
    if (f.dead) return; f.dead = .001; f.life = 0; const run = this.run, H = this.hero, s = this.stats; this.cancel(f); this.meta.kills++; run.kills++; this.floorKills++; play('die', .06); buzz(f.elite || f.boss ? 40 : 8); this.fx.burst(f.x, .9, f.z, f.boss ? 60 : 12, f.gore || 0xb8aa8a, { sp: f.boss ? 9 : 5, up: 4, s: .2, a: -1, cell: C.square, life: .8 }); this.fx.burst(f.x, .8, f.z, 5, 0x5fb8a4, { sp: 1, up: 2.4, g: -2, life: 1, s: .22 });
    const heal = s.lok + s.maxLife * s.lokp / 100; if (heal) H.life = Math.min(s.maxLife, H.life + heal); if (this.has('marrowcrown')) H.marrow = Math.min(.45, H.marrow + .03); if (this.boon('longoath')) { if (H.buffs.oath) H.buffs.oath += 1; if (H.buffs.war) H.buffs.war += 1; if (H.buffs.mart) H.buffs.mart += .5; } if (s.sets.march >= 4) { H.march = Math.min(10, H.march + 1); H.buffs.march = 5; }
    if (s.sets.choir >= 4 && (f.frozen > 0 || f.chill > 0)) this.later(.07, () => { this.boom(f.x, f.z, 2.5, 1, { proc: 1, el: 'cold', brand: 60, kb: 2 }, 0xa8e8ff); this.fx.burst(f.x, 1, f.z, 9, 0xbdeeff, { sp: 6, cell: C.shard, s: .3 }); play('ice', .1); });
    const spread = f.burn && f.burn.t > 0; if (this.boon('spread') && spread) for (const q of this.near(f.x, f.z, 3.6).slice(0, 4)) if (q !== f) { this.burn(q, f.burn.d * 3); this.fx.bolt(f.x, .8, f.z, q.x, .8, q.z, 0xff8a30); }
    if (this.has('foundry') && spread) this.later(.08, () => { this.boom(f.x, f.z, 2.4, .9, { proc: 1, el: 'burn', kb: 3 }, 0xff7a24); play('boom', .1); }); else if ((this.has('digger') && R.chance(.35)) || (this.tf('kindle') && spread && R.chance(.35)) || (this.boon('candle') && R.chance(.25))) this.later(.08, () => { this.boom(f.x, f.z, 2.3, 1.1, { proc: 1, kb: 3 }, 0xe8d8b0); play('boom', .1); });
    if (s.gems.carn && o.basic && !o.tw) { const x = f.x, z = f.z; this.later(.06, () => { this.boom(x, z, 2.1 * s.areaM, s.wt.mult * GEMS.carn.v[(s.gems.carn || 1) - 1], { proc: 1, gem: 1, kb: 2 }, GEMS.carn.hex); play('boom', .1); }); }
    this.keyKill(f, o); if (f.pois) this.poisonDeath(f); if (o.amb && this.has('noone')) this.hide(1.5);
    if (run.cls === 'necro') { H.res = Math.min(100, H.res + 3 * (1 + s.res / 100)); if (this.bodies.length > 11) this.bodies.shift(); if (!f.boss) this.bodies.push({ x: f.x, z: f.z, t: 14, rot: R() * 6 }); if (f.mark > 0) { H.life = Math.min(s.maxLife, H.life + s.maxLife * .03); if (this.boon('restless')) { const q = this.near(f.x, f.z, 8).find(q => !(q.mark > 0)); if (q) { q.mark = 6; this.fx.bolt(f.x, 1, f.z, q.x, 1, q.z, 0x9fd46a); } } }
      if (o.kin && this.boon('supper')) { H.life = Math.min(s.maxLife, H.life + s.maxLife * .02); H.res = Math.min(100, H.res + 8); } const few = this.kin.filter(k => k.brief).length < 5; if (!f.boss && few && ((o.reap && this.has('harvest')) || (this.set4('sexton') && R.chance(.25)))) { const x = f.x, z = f.z; this.later(.35, () => { if (this.state === 'play') { play('raise', .2); this.addKin('guard', x, z, { brief: 1, t: o.reap ? 7 : 8 }); } }); } }
    this.foeDied(f); this.gainXp(f.xp); this.loot(f);
    if (f.guardian) { this.openGate(); } if (f.boss) this.bossDied(f);
  }
  gainXp(x) { const r = this.run, dn = below(r.floor), n = addXp(this.meta.tree, dn ? x * DEEP.lasting : x); if (dn) x *= DEEP.xp ** dn; if (n) { r.points = (r.points || 0) + n; this.ui.point(n); } r.xp += x; while (r.xp >= XP_NEED(r.level) && r.level < 40) { r.xp -= XP_NEED(r.level); r.level++; r.pending++; const p = this.hero.life; this.refresh(); this.hero.life = Math.min(this.stats.maxLife, p + this.stats.maxLife * .3); this.fx.ring(this.hero.x, this.hero.z, 4, 0xffe0a0, .7); this.fx.burst(this.hero.x, .5, this.hero.z, 24, 0xffd890, { sp: 3, up: 6, g: 3, life: 1 }); play('level'); this.ui.levelUp(r.level); } }

  // ---- Taking damage ------------------------------------------------------------------------------------------------------
  hurt(d, src, o = {}) {
    const H = this.hero, s = this.stats, run = this.run; if (this.state !== 'play' || (this.boss && this.boss.dead)) return false; if (H.inv > 0 || (H.dash && H.dash.arc)) { if (!o.dot) { this.ui.dodged(); this.narrow(); } return false; }
    if (this.keyShield(d, src, o)) return false; d *= 1 - s.red; const tf = s.tf; d = this.keyTaken(d, src); if (tf.stand && H.stillT > .5) d *= .92; if (tf.line) d *= 1 - .03 * Math.min(5, this.near(H.x, H.z, 2.8).length); if (run.cls === 'warrior' || run.cls === 'assassin' || s.weapon === 'scythe') d *= .8; if (H.buffs.stone) d *= .55; if (this.has('widow') && this.hp() < s.maxLife * .4) d *= .65; if (H.act && H.act.whirl) d *= .8; if (H.buffs.deathless) d *= .7; if (this.kin.length && !o.dot) { const n = Math.min(5, this.standing(H.x, H.z, 5)); if (tf.wall) d *= 1 - .03 * n; if (n && this.set4('pale')) { const part = d * .08; d -= part * n; let c = n; for (const k of this.kin) if (c > 0 && !k.dead && k.type !== 'straw' && dist2(k.x, k.z, H.x, H.z) < 25) { c--; this.hurtKin(k, part); } } } if (H.act && H.act.guard) d *= H.act.guard; if (H.buffs.mart) { H.held += d * .7; d *= .3; }
    let kept = 0; if (H.barrier > 0) { const a = Math.min(H.barrier, d); H.barrier -= a; d -= a; if (tf.glass) { kept = 1; if (H.barrier <= 0) { play('ice'); play('urn'); this.fx.burst(H.x, 1, H.z, 24, 0xe8f4f8, { sp: 8, up: 4, cell: C.shard, s: .36 }); H.inv = .5; this.shake = .8; } } } if (tf.glass) H.glT = 3; if (!o.dot) H.nine = tf.ninth ? 0 : H.nine; d = kept ? 0 : Math.max(o.dot ? 0 : 1, d); if (tf.debt) { if (!(H.debt > 0)) { H.debt = 0; H.debtT = 4; } H.debt += d; H.debtor = src; } else H.life -= d; run.stats.taken += d; if (tf.numb && src && !o.dot && !src.dead) this.freeze(src, 1.5);
    if (!o.dot) { H.inv = Math.max(H.inv, .14); H.hurtT = .35; this.rig.flash = 1; this.rig.mat.u.uFlash.value.set(1, .25, .2, 1); this.shake = Math.max(this.shake, clamp(d / s.maxLife * 3, .15, .8)); play('hurt', .1); buzz(18); this.fx.burst(H.x, 1, H.z, 7, 0xa02020, { sp: 4, a: -1, cell: C.square, s: .12 }); if (H.marrow) H.marrow *= .67; if (run.cls === 'warrior') H.res = Math.min(100, H.res + (tf.fuel ? 20 : 10));
      if (src && s.sets.warden >= 4) H.buffs.armed = 6;
      if (src && !src.dead) { if (s.thorns) { if (tf.barbs) for (const q of this.near(H.x, H.z, 3)) this.rawHit(q, s.thorns); else this.rawHit(src, s.thorns); } if (this.has('spineshroud') && !(H.spT > this.t)) { H.spT = this.t + .7; this.later(.02, () => { this.boom(H.x, H.z, 3.2, 1.2, { proc: 1, kb: 5 }, 0xe0d4b4); }); } } }
    this.ui.hurt(d / s.maxLife);
    if (H.life <= 0) this.fall(src); return true;
  }
  fall(src) { // true when the hero stays down
    const H = this.hero, s = this.stats, run = this.run; H.debt = 0; H.host = 0; if (s.tf.glass && (run.second || (this.has('saintcage') && H.saint))) H.barrier = s.maxLife * .6;
    {
      if (this.has('saintcage') && H.saint) { H.saint = 0; H.life = s.maxLife * .4; this.rescue('Ribs of the saint held'); return false; }
      if (run.second) { run.second = 0; H.life = s.maxLife * .5; this.rescue('The bell calls you back'); return false; } this.die(src); return true;
    }
  }
  rescue(t) { const H = this.hero; H.inv = 2; this.fx.ring(H.x, H.z, 7, 0x7fe0c4, .8); for (const f of this.near(H.x, H.z, 6)) this.hit(f, 1.5, { proc: 1, kb: 12, stun: 1 }); play('toll'); this.shake = 1; this.slow = .5; this.ui.toast(t); }
  rawHit(f, d) { f.life -= d; f.hp = 1.6; this.fx.number(f.x, f.top, f.z, fmtN(d), 0xe0d4b4, .7); if (f.life <= 0) this.kill(f); }
  die(src) { const H = this.hero; H.life = 0; this.state = 'dying'; this.slow = 1.2; play('death'); setMood(0); this.killer = !src ? 'the dark' : src.boss || src.type === 'shade' ? src.def.name : 'a ' + (src.elite ? src.title : src.def.name).toLowerCase(); H.act = H.dash = null; this.deadT = 0; this.ui.dying(); this.dieAt = 2.4; }
  tickDeath(dt) { this.deadT += dt; this.rig.group.position.y = 0; this.rig.body.rotation.x = 0; this.rig.body.position.set(0, 0, 0); this.rig.update(dt, { mv: 0, dead: this.deadT }); if (this.deadT > this.dieAt) this.finish(false); }
  // ---- The end of a run, or not ----------------------------------------------------------------
  bookWin(bronze) { const r = this.run, m = this.meta; if (r.won) return; r.won = 1; r.wonT = r.time; r.bronze += bronze; m.wins++; if (!m.bestTime || r.time < m.bestTime) m.bestTime = Math.round(r.time); m.maxToll = Math.max(m.maxToll, Math.min(10, r.toll + 1)); m.toll = m.maxToll; this.save(); } // the last boss falling is the win, whatever comes after
  payRate() { const r = this.run; return TOLL(r.toll).bronze * (1 + ((r.up && r.up.tithe) || 0) * .15 + this.stats.bronze / 100); }
  bank() { const r = this.run; if (r.banked !== undefined) return; r.banked = Math.round((r.bronze + LAST * 6 + 60) * this.payRate()); r.bronze = 0; this.meta.bronze += r.banked; saveMeta(this.meta); }
  belowPay(done) { const r = this.run; return Math.round((r.bronze + Math.max(0, below(r.floor) - (done ? 0 : 1)) * DEEP.bronze) * this.payRate()); } // bronze found under the bell, plus a little for each floor cleared
  finish(how) { // 'home' under the bell, 'out' from a landing below it, or false for a fall
    const r = this.run, m = this.meta; this.state = 'over'; if (r.won && r.floor === LAST) { this.bank(); how = 'home'; }
    const found = r.won ? this.belowPay(how === 'out') : Math.round((r.bronze + r.floor * 6) * this.payRate()), got = r.won && !how ? Math.round(found * DEEP.half) : found, here = r.floor > LAST || !r.won ? got : 0;
    m.bronze += here; saveMeta(m); clearRun(); LOAD.run = null; this.ui.summary({ how, won: !!r.won, earned: (r.banked || 0) + here, lost: r.won && !how ? found - got : 0, killer: this.killer, rec: !!r.rec, run: r });
  }

  // ---- Missiles, zones, telegraphs ---------------------------------------------------------------------------------------------
  shot(o) { if (o.basic && this.twinK) o = this.gemK ? { ...o, basic: 0, proc: 1, gem: 1, split: false } : { ...o, tw: 1 }; this.shots.push({ y: 1, t: 0, own: 1, hitset: new Set(), pierce: 0, vx: Math.sin(o.yaw) * o.v, vz: Math.cos(o.yaw) * o.v, crgb: rgb(o.c), ...o }); }
  updateShots(dt0) {
    const H = this.hero; for (const p of this.shots.slice()) {
      if (p.gone) continue; const dt = p.own !== 1 && H.buffs.halt ? 0 : dt0; p.t += dt; let dead = p.t > p.life;
      if (p.home && p.own !== 1 && !H.buffs.hide) { const a = Math.atan2(H.x - p.x, H.z - p.z), y = Math.atan2(p.vx, p.vz), ny = y + clamp(angDiff(y, a), -p.home * dt, p.home * dt); p.vx = Math.sin(ny) * p.v; p.vz = Math.cos(ny) * p.v; }
      if (p.turn && !p.ret) { const y = Math.atan2(p.vx, p.vz); let b = null, bd = 60; for (const f of this.foes) { if (f.dead || f.hidden || !f.awake) continue; const q = dist2(f.x, f.z, p.x, p.z); if (q < bd && (p.any || Math.abs(angDiff(y, Math.atan2(f.x - p.x, f.z - p.z))) < 1.5) && !(p.any && f === H.lastF && this.foes.length > 1 && q > .5 && this.near(p.x, p.z, 8).length > 1)) { bd = q; b = f; } } if (b) { const ny = y + clamp(angDiff(y, Math.atan2(b.x - p.x, b.z - p.z)), -p.turn * dt, p.turn * dt); p.vx = Math.sin(ny) * p.v; p.vz = Math.cos(ny) * p.v; } }
      if (p.ret) { const a = Math.atan2(H.x - p.x, H.z - p.z); p.vx = Math.sin(a) * p.v; p.vz = Math.cos(a) * p.v; if (dist2(H.x, H.z, p.x, p.z) < .6) dead = true; }
      p.x += p.vx * dt; p.z += p.vz * dt; const wall = this.solid(p.x, p.z, false) && !p.ret; if (wall) dead = true;
      if (p.sun) this.sunTick(p, dt); else if (p.own === 1) {
        for (const f of this.foes) { if (f.dead || f.hidden || p.hitset.has(f) || dist2(f.x, f.z, p.x, p.z) > (f.r + p.r + .1) ** 2) continue; p.hitset.add(f); if (!p.boom) this.hit(f, p.dmg, p); if (p.basic && this.stats.tf.skip && !p.boom) { p.split = false; if (this.leap(p, f)) break; dead = true; break; } if (p.grow) p.dmg *= 1 + p.grow; if (p.eel) { p.eel = 0; let px = f, seen = [f]; for (let i = 0; i < 3; i++) { const q = this.near(px.x, px.z, 4.6).find(q => !seen.includes(q)); if (!q) break; seen.push(q); this.fx.bolt(px.x, 1, px.z, q.x, 1, q.z, 0xc8a0ff); this.hit(q, p.dmg * .8, { basic: 1, kb: 1, amb: p.amb }); px = q; } }
          if (p.split) { p.split = false; const y = Math.atan2(p.vx, p.vz); for (const a of [-.5, 0, .5]) { const q = { ...p, yaw: y + a, dmg: p.dmg * .6, split: false, t: 0, life: .4 }; delete q.vx; delete q.vz; this.shot(q); this.shots[this.shots.length - 1].hitset = new Set([f]); } dead = true; }
          if (p.pierce-- <= 0 || p.boom) { dead = true; break; } }
        if (!dead || p.boom) for (const o of this.things) if (o.kind === 'urn' && !o.dead && dist2(o.x, o.z, p.x, p.z) < .45) { this.breakUrn(o); if (!p.pierce) dead = true; }
      } else if (dist2(H.x, H.z, p.x, p.z) < (H.r + p.r) ** 2) { if (this.hurt(p.dmg, p.src)) dead = true; else if (H.inv > 0) p.dmg *= 1; } else if (this.kin.length) { const k = this.kin.find(k => !k.dead && k.up > .6 && dist2(k.x, k.z, p.x, p.z) < (k.r + p.r) ** 2); if (k) { this.hurtKin(k, p.dmg); dead = true; } }
      if (dead) { if (p.back && !p.ret && p.own === 1) { p.ret = 1; p.t = 0; p.life = 1.5; p.pierce = 99; p.hitset = new Set(); p.dmg *= .7; p.amb = 0; if (p.hook) p.kb = -8; continue; } p.gone = 1; if (p.own === 1) this.landed(p); if (p.boom) { this.boom(p.x, p.z, p.boom, p.dmg, p, p.c); play('boom', .08); if (p.pyre) this.zone({ kind: 'fire', x: p.x, z: p.z, r: 1.5, dur: 2.4, dmg: .3, own: 1 }); } else this.fx.burst(p.x, p.y, p.z, 4, p.c, { sp: 2.5, s: .12, life: .25 }); }
    }
    this.shots = this.shots.filter(p => !p.gone);
  }
  zone(o) { if (this.zones.length > 60) { const k = this.zones.findIndex(z => z.own && z.kind === 'fire'); if (k >= 0) this.zones.splice(k, 1); } this.zones.push({ t: 0, tick: .4, k: .1, ...o }); }
  updateZones(dt0) {
    const H = this.hero; for (const z of this.zones.slice()) {
      const dt = !z.own && H.buffs.halt ? 0 : dt0; z.t += dt; let end = z.t > z.dur; const alt = this.altZone(z, dt); if (alt !== undefined) { if (alt) z.gone = 1; continue; }
      if (z.kind === 'trap') { if (z.t > .3 && this.near(z.x, z.z, z.r).length) { end = true; this.boom(z.x, z.z, 2.6 * this.stats.areaM, 2.9 * z.rk, { skill: 1, stun: 1.8, kb: 1 }, 0x9ac060); play('trap'); play('boom'); this.fx.burst(z.x, .2, z.z, 14, 0x7a9a4a, { sp: 5, up: 4, cell: C.shard, s: .35, a: -1 }); } }
      else if (z.kind === 'comet') { if (end) { this.boom(z.x, z.z, z.r, z.dmg, { skill: 1, el: 'burn', brand: 40, kb: 5, stag: .4 }, 0xff8a30); this.fx.burst(z.x, .4, z.z, 22, 0xffa040, { sp: 7, up: 5, s: .28 }); this.fx.burst(z.x, .4, z.z, 8, 0x2a2220, { sp: 3, up: 3, s: .8, a: -.5, cell: C.smoke, g: -1, life: 1 }); this.shake = Math.max(this.shake, .5); play('boom'); play('slam', .1); } }
      else if (z.kind !== 'echo') {
        if (z.seek) { const f = this.near(z.x, z.z, 9)[0]; if (f) { const d = dist(f.x, f.z, z.x, z.z) || 1; z.x += (f.x - z.x) / d * Math.min(d, z.seek * dt); z.z += (f.z - z.z) / d * Math.min(d, z.seek * dt); } }
        z.k -= dt; if (z.k <= 0) { z.k = z.tick; if (z.own) { for (const f of this.near(z.x, z.z, z.r)) { this.hit(f, z.dmg, { proc: !z.skill, skill: z.skill, el: z.kind === 'fire' ? 'burn' : z.kind === 'ice' ? 'cold' : 'bleed', brand: z.kind === 'ice' ? 30 : 0, quiet: 1 }); if (z.kind === 'ice') { f.chillT = 1; f.chill = Math.max(f.chill || 0, 1); } if (z.slow) f.mire = .6; if (z.hold) { f.boss ? f.mire = .6 : f.root = Math.max(f.root || 0, f.elite ? .3 : .6); } } if (z.kind === 'crows') play('crow', .5); } else if (dist(H.x, H.z, z.x, z.z) < z.r + .1) this.hurt(z.dmg, z.src, { dot: 1 }); }
      }
      if (end) z.gone = 1;
    }
    this.zones = this.zones.filter(z => !z.gone);
  }
  // Danger marks: circle {r}, cone {r, ang}, lane {w, len}; f runs when they land.
  danger(o) { const t = { t: 0, dur: 1, yaw: 0, c: rgb(o.c || 0xff4a2a), ...o }; t.c = rgb(o.c || 0xff4a2a); this.tele.push(t); return t; }
  inDanger(t, x, z, pad = .3) { const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz); if (t.len) { const s = Math.sin(t.yaw), c = Math.cos(t.yaw), f = dx * s + dz * c, r = dx * c - dz * s; return f > -pad && f < t.len + pad && Math.abs(r) < t.w / 2 + pad; } if (d > t.r + pad) return false; return !t.ang || d < .8 || Math.abs(angDiff(t.yaw, Math.atan2(dx, dz))) < t.ang / 2 + .1; }
  updateTele(dt0) {
    const H = this.hero, halt = H.buffs.halt, E = this.eye, ts = q => halt ? (q.src && q.src.boss ? .35 : 0) * dt0 : dt0; this.updateBeams(dt0 * (halt ? .35 : 1)); for (const t of this.tele.slice()) { if (t.off || (t.src && t.src.dead)) { t.gone = 1; continue; } t.t += ts(t); if (t.follow && t.t < t.dur * t.follow) { t.x = damp(t.x, E.x, 5, ts(t)); t.z = damp(t.z, E.z, 5, ts(t)); } if (t.t >= t.dur) { t.gone = 1; if (t.dmg && this.inDanger(t, H.x, H.z)) { if (this.hurt(t.dmg, t.src || t.by) && t.slow) H.slow = 1.2; } if (t.dmg && this.kin.length) this.kinArea(k => this.inDanger(t, k.x, k.z, .1), t.dmg); if (t.f) t.f(t); } }
    this.tele = this.tele.filter(t => !t.gone); for (const r of this.rings.slice()) { const p = r.r; r.r += r.v * ts(r); const d = dist(H.x, H.z, r.x, r.z); if (!r.done && d >= p - .35 && d < r.r + .35) { const inGap = r.gap && Math.abs(angDiff(r.gapA, Math.atan2(H.x - r.x, H.z - r.z))) < r.gap / 2; if (inGap) { /* safe */ } else if (this.hurt(r.dmg, r.src)) r.done = 1; } if (this.kin.length) { const S = r.seen || (r.seen = new Set()); this.kinArea(k => { if (S.has(k)) return false; const q = dist(k.x, k.z, r.x, r.z); if (q < p - .35 || q > r.r + .35) return false; S.add(k); return !(r.gap && Math.abs(angDiff(r.gapA, Math.atan2(k.x - r.x, k.z - r.z))) < r.gap / 2); }, r.dmg); } if (r.r > r.max || (r.src && r.src.dead)) r.gone = 1; }
    this.rings = this.rings.filter(r => !r.gone);
  }

  // ---- Loot ------------------------------------------------------------------------------------------------------------------------
  luck() { return this.stats.luck + (this.mod.luck || 0) + TOLL(this.run.toll).luck + below(this.run.floor) * DEEP.luck; }
  ilvl() { return this.run.floor + 1 + Math.floor((this.run.toll - 1) * .5); }
  roll(min = 0, slot, bonus = 0) { if (this.tf('eye')) min = Math.max(min, 1); const r = this.run, own = [...r.bag, ...Object.values(r.equip)].filter(i => i && i.relic).map(i => i.relic); let rar = rollRarity(R, this.luck() + bonus, r.floor, min); return this.forged(makeItem(R, { cls: r.cls, ilvl: this.ilvl() + (R.chance(.2) ? 1 : 0), rarity: rar, slot, owned: own, have: this.owned() })); }
  forged(it) { const n = below(this.run.floor); if (n) it.plus = Math.min(temperCap(this.run.floor) - 2, R.int(0, 1 + Math.floor(n / 3))); return it; } // what lies below was tempered long ago
  setPiece() { return this.forged(makeItem(R, { cls: this.run.cls, ilvl: this.ilvl(), rarity: SET, have: this.owned(), steer: .85 })); }
  owned() { const r = this.run; return [...r.bag, ...Object.values(r.equip)].filter(Boolean); }
  drop(x, z, o) { const a = R() * TAU, v = R.range(1.5, 3.4); this.drops.push({ x, z, y: .8, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: R.range(4, 6), t: 0, r: .3, ...o }); }
  dropItem(x, z, it) { this.drop(x, z, { it }); const run = this.run; run.found++; }
  gold(x, z, n) { const k = clamp(Math.round(n / 6), 1, 6); for (let i = 0; i < k; i++) this.drop(x, z, { gold: Math.max(1, Math.round(n / k * (1 + this.stats.gold / 100))) }); }
  loot(f) {
    const fl = this.run.floor, x = f.x, z = f.z; if (f.summoned) { if (R.chance(.3)) this.gold(x, z, 2 + fl); return; }
    if (f.guardian && !this.run.gem1) this.dropGem(x, z, 0); else if (f.elite && R.chance(fl > LAST ? .2 : .32)) this.dropGem(x, z, .08);
    if (R.chance(.42) || f.elite) this.gold(x, z, R.range(3, 7) * (1 + fl * .3) * (f.elite ? 5 : 1));
    if (R.chance(f.elite ? 1 : .22)) this.drop(x, z, { bronze: Math.round((f.elite ? (fl > LAST ? 3 : 4) : 1) * (this.mod.bronze || 1)) });
    if (f.boss) return; if (f.elite) { const min = this.mod.elites ? RARE : f.guardian ? RARE : 1; this.dropItem(x, z, this.roll(min, null, 40)); this.dropItem(x, z, this.roll(0)); if (this.boon('sense')) this.dropItem(x, z, this.roll(1)); if (R.chance(.35)) this.drop(x, z, { flask: 1 }); }
    else if (R.chance(.115)) this.dropItem(x, z, this.roll(0)); else if (R.chance(.022)) this.drop(x, z, { flask: 1 });
  }
  updateDrops(dt) {
    const H = this.hero, run = this.run; for (const d of this.drops.slice()) {
      d.t += dt; if (!d.land) { d.vy -= 16 * dt; d.y += d.vy * dt; this.move(d, d.vx * dt, d.vz * dt); if (d.y < .18) { d.y = .18; d.vy *= -.35; d.vx *= .5; d.vz *= .5; if (Math.abs(d.vy) < .6) { d.land = 1; if (d.it) { play('drop' + d.it.rar, .02); if (d.it.rar >= RELIC) { this.fx.burst(d.x, .3, d.z, 20, RARITY[d.it.rar].hex, { sp: 3, up: 5, life: .9 }); this.shake = Math.max(this.shake, .25); } } } } }
      const q = dist(H.x, H.z, d.x, d.z), mag = d.it || d.gem ? 1.9 : 3.6; if (d.t > .55 && q < mag && this.state === 'play') { const v = (d.pull = (d.pull || 3) + dt * 26); d.x += (H.x - d.x) / (q || 1) * Math.min(q, v * dt); d.z += (H.z - d.z) / (q || 1) * Math.min(q, v * dt); d.land = 1; if (q < .55) { this.drops.splice(this.drops.indexOf(d), 1); if (d.gold) { run.gold += d.gold; play('gold', .07); } else if (d.bronze) { run.bronze += d.bronze; play('bronze', .1); this.fx.number(H.x, 2.1, H.z, '+' + d.bronze, 0x7fe0c4, .8); } else if (d.gem) this.takeGem(d.gem); else if (d.flask) { if (run.flasks < run.maxFlasks) { run.flasks++; play('potion'); } else H.life = Math.min(this.stats.maxLife, H.life + this.stats.maxLife * .2); } else this.take(d.it); this.ui.dirty(); } }
    }
  }
  take(it) { // into the bag; the weakest piece is broken down if there is no room
    const run = this.run, cmp = compare(run, it); if (run.bag.length >= BAG) { const w = run.bag.concat(it).map(i => [compare(run, i).score + (i.relic ? 40 : i.set ? 25 : 0), i]).sort((a, b) => a[0] - b[0])[0][1]; run.gold += salvage(w); this.spill(w); if (w === it) { this.ui.toast('Bag full. ' + it.name + ' broken down for gold.'); return; } run.bag.splice(run.bag.indexOf(w), 1); }
    it.isNew = 1; run.bag.push(it); play('pick'); if (it.relic && !this.meta.relics[it.relic]) { this.meta.relics[it.relic] = 1; saveMeta(this.meta); } if (!run.best || it.rar === RELIC || (it.rar > run.best.rar && run.best.rar !== RELIC && run.best.rar !== SET)) run.best = { name: it.name, rar: it.rar, relic: it.relic }; this.ui.found(it, cmp);
  }
  equip(it) { const run = this.run, i = run.bag.indexOf(it), old = run.equip[it.slot]; if (i < 0) return; this.moveGems(it, old); run.bag.splice(i, 1); if (old) run.bag.splice(i, 0, old); run.equip[it.slot] = it; delete it.isNew; this.refresh(true); if (this.hero.act && this.hero.act.basic) this.hero.act = null; play('equip'); if (this.state === 'play') { this.fx.ring(this.hero.x, this.hero.z, 1.8, RARITY[it.rar].hex, .4); } }
  breakItem(it) { const run = this.run, i = run.bag.indexOf(it); if (i < 0) return 0; run.bag.splice(i, 1); this.spill(it); const g = salvage(it); run.gold += g; return g; }

  // ---- Things in the world -------------------------------------------------------------------------------------------------------------
  breakUrn(o) { o.dead = 1; o.obj.visible = false; play('urn'); this.fx.burst(o.x, .5, o.z, 10, 0x7a5a42, { sp: 4, up: 3, a: -1, cell: C.square, s: .18, life: .6 }); if (R.chance(.7)) this.gold(o.x, o.z, R.range(2, 6) * (1 + this.run.floor * .25)); if (R.chance(.05)) this.drop(o.x, o.z, { flask: 1 }); if (R.chance(.05)) this.dropItem(o.x, o.z, this.roll(0)); }
  updateThings(dt) {
    const H = this.hero; for (const o of this.things) {
      if (o.dead) continue; o.t += dt; const d = dist(H.x, H.z, o.x, o.z);
      if (o.kind === 'shrine') { o.obj.lid.rotation.y += dt * 1.4; o.obj.lid.position.y = 1.65 + Math.sin(this.t * 2) * .08; if (!o.used && d < 1.5 && this.state === 'play') this.useShrine(o); }
      if (o.kind === 'chest') { if (!o.used && d < 1.5 && this.state === 'play' && (!o.big || !this.foes.some(f => !f.dead && f.elite && dist2(f.x, f.z, o.x, o.z) < 90))) { o.used = 1; play('gate'); play('drop2'); this.later(.35, () => { const n = (o.big ? 3 : R.chance(.4) ? 2 : 1) + (this.tf('robber') ? 1 : 0); for (let i = 0; i < n; i++) this.dropItem(o.x, o.z, this.roll(i === 0 ? (o.big ? RARE : 1) : 0, null, o.big ? 60 : 20)); this.gold(o.x, o.z, (o.big ? 40 : 18) * (1 + this.run.floor * .3)); if (R.chance(.3)) this.drop(o.x, o.z, { flask: 1 }); if (R.chance(o.big ? .4 : .1)) this.dropGem(o.x, o.z, .08); this.fx.burst(o.x, .8, o.z, 20, 0xffd890, { sp: 3, up: 5 }); }); } if (o.used) o.obj.lid.rotation.x = damp(o.obj.lid.rotation.x, -1.9, 7, dt); }
      if (o.kind === 'gate') { if (o.open) { o.obj.lid.position.x = damp(o.obj.lid.position.x, 2.7, 2.4, dt); if (d < 1.2 && this.state === 'play' && o.t > 1 && !H.dash) this.descend(); } else if (d < 2.4 && !this.hintGate && !this.f.boss) { this.hintGate = 1; this.ui.toast('Sealed. Its guardian still stands.'); this.later(6, () => this.hintGate = 0); } }
    }
  }
  openGate() { const g = this.gate; g.open = true; g.t = 0; g.obj.visible = true; play('gate'); this.shake = .5; this.ui.toast('The way down is open'); this.ui.arrow = true; }
  useShrine(o) { o.used = 1; o.obj.lid.visible = false; const s = SHRINES[o.sub], H = this.hero; play('shrine'); this.fx.ring(o.x, o.z, 4, s.color, .8); this.fx.burst(o.x, 1.6, o.z, 26, s.color, { sp: 4, up: 4, g: 2, life: 1 }); this.ui.toast(s.name + '. ' + s.d + '.'); if (s.t) H.buffs[o.sub] = s.t; if (o.sub === 'font') { H.life = this.stats.maxLife; this.run.flasks = Math.min(this.run.maxFlasks, this.run.flasks + 1); } if (o.sub === 'cursed') { const n = 6 + Math.floor(this.run.floor * .7); let left = n; const done = () => { if (--left === 0) { this.dropItem(o.x, o.z + 1.2, this.roll(RARE, null, 60)); this.gold(o.x, o.z, 30); this.ui.toast('The altar pays its debt'); } };
      for (let i = 0; i < n; i++) this.later(.5 + i * .14, () => { const a = i / n * TAU; let x = o.x + Math.cos(a) * 3.4, z = o.z + Math.sin(a) * 3.4; if (!this.free(x, z, .5)) { x = o.x + Math.cos(a) * 1.5; z = o.z + Math.sin(a) * 1.5; } if (!this.free(x, z, .5)) return done(); const f = this.spawnFoe(R.weighted(this.f.foes, q => q[1])[0], x, z, { awake: 1, summoned: 1 }); f.xp = Math.round(f.xp * .7); f.onDie = done; this.fx.burst(x, .3, z, 10, s.color, { sp: 2, up: 4 }); }); } this.ui.dirty(); }
  descend() { if (this.leaving) return; this.leaving = 1; this.state = 'between'; this.hero.vx = this.hero.vz = 0; play('toll'); for (const d of this.drops) if (d.gem) { this.pouch().push(d.gem); this.run.gemNew = 1; } this.run.lifeP = this.hero.life / this.stats.maxLife; this.ui.fade(() => { this.leaving = 0; this.run.land = 1; this.landing(); }); }
  landing() { const r = this.run; this.state = 'between'; if (r.won && r.floor === LAST) { this.bank(); this.save(); this.ui.crossroads(); } else { this.save(); this.ui.sanctuary(); } }
  nextPaths() { const rng = makeRng(this.run.seed + this.run.floor * 31 + 5), i = this.run.floor + 1, dn = below(i); if (i === LAST) return ['quiet']; const boss = floorDef(i, this.run).boss, all = Object.keys(PATHS).filter(k => k !== 'quiet' && !(boss && k === 'vault') && (dn || k !== this.run.path)), ks = rng.shuffle(all); return ['quiet', ...(!dn ? ks.slice(0, 2) : dn < 4 ? [ks[0], ks[1] + '+' + ks[2]] : [ks[0] + '+' + ks[1], ks[2] + '+' + ks[3]])]; }
  takePath(p) { const r = this.run; if (pathOf(p).rest) r.lifeP = Math.min(1, (r.lifeP || 1) + .4); r.lifeP = Math.min(1, (r.lifeP || 1) + .15); r.flasks = Math.min(r.maxFlasks, r.flasks + 1); this.enterFloor(r.floor + 1, p); }
  stock() { const s = this.newStock(); s.forEach(i => this.forged(i)); return s; }
  newStock() { const r = this.run, rng = makeRng(r.seed + r.floor * 53 + 11), l = this.luck(), have = this.owned(), began = have.some(i => i.set); return [0, 1, 2, 3].map(i => i === 3 && (began || r.floor > 0) ? makeItem(rng, { cls: r.cls, ilvl: r.floor + 2 + Math.floor((r.toll - 1) * .5), rarity: SET, have, steer: 1 }) : makeItem(rng, { cls: r.cls, ilvl: r.floor + 2 + Math.floor((r.toll - 1) * .5), rarity: rollRarity(rng, l + 50, r.floor, 1), slot: i === 0 ? 'weapon' : undefined, owned: Object.values(r.equip).concat(r.bag).filter(q => q && q.relic).map(q => q.relic) })); }
  boonChoices() { const r = this.run, n = 3 + (r.up.fourth || 0 || +this.tf('fourth')), pool = Object.keys(BOONS).filter(k => { const b = BOONS[k]; return (!b.cls || b.cls === r.cls) && (r.boons[k] || 0) < b.max; }), out = []; const own = pool.filter(k => BOONS[k].cls); if (own.length && R.chance(.75)) out.push(R.pick(own)); while (out.length < Math.min(n, pool.length)) { const k = R.pick(pool); if (!out.includes(k)) out.push(k); } return R.shuffle(out); }
  pickBoon(k) { const r = this.run; r.boons[k] = (r.boons[k] || 0) + 1; r.pending--; this.refresh(); if (k === 'third' || k === 'step' || k === 'window') this.hero.ev++; }
}
Object.assign(Game.prototype, FoeMixin, SkillMixin, BossMixin, KinMixin, GemMixin, KeyMixin);
