// Boot, camera, light, quality and the frame loop.
import * as THREE from '../vendor/three.min.js';
import { damp, clamp, lerp, TAU } from './util.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { drawGame } from './draw.js';
import { genFloor, T } from './gen.js';
import { Level, THEMES, thing } from './level.js';
import { G, setFine, picture, ready } from './surface.js';
import { makeHero, makeFoe, STANCE } from './models.js';
import { loadMeta, hotLoad, hotState } from './save.js';
import { pauseAudio, setMood } from './audio.js';
import { C, rgb } from './fx.js';
import { START_W } from './data.js';

const canvas = document.getElementById('view'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: (devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); } catch (e) { document.getElementById('boot').textContent = 'This browser cannot draw 3D (WebGL is off).'; throw e; }
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.62; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x07080a); scene.fog = new THREE.Fog(0x07080a, 24, 44);
const cam = new THREE.PerspectiveCamera(46, 1, .5, 90), hemi = new THREE.HemisphereLight(0x6f8a8a, 0x2a211c, 1), moon = new THREE.DirectionalLight(0x8fb4b8, 1), lamp = new THREE.PointLight(0xffc890, 26, 13, 1.45); scene.add(hemi, moon, moon.target, lamp);
moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 }); moon.shadow.bias = -.0025; moon.shadow.normalBias = .03;

function start(hot) {
  hotLoad(hot && hot.s); const meta = loadMeta(); let airT = THEMES[3], input, menuSet = null, view = 'title', tq = { x: 0, y: 1, z: 0, d: 20, pitch: .95, yaw: Math.PI / 4, off: 0 }, cur = null, q = 2, acc = 0, frames = 0, warm = 0;
  const app = {
    onMenu(name) { if (name && input) input.reset(); view = name; document.body.classList.toggle('inmenu', !!name); if (['title', 'class', 'tree', 'goods', 'skills', 'relics', 'settings', 'move', 'cont'].includes(name)) stage(); },
    preview(k) { stage(); if (menuSet.k !== k) { menuSet.k = k; scene.remove(menuSet.rig.group); menuSet.rig.dispose(); menuSet.rig = makeHero(k, {}); scene.add(menuSet.rig.group); menuSet.act = .9; } }, setQuality, settled() { const i = game.theme && !menuSet ? THEMES.findIndex(t => t.key === game.theme.key) : 3; return Promise.race([ready(['floor' + i, 'wall' + i, 'grain']), new Promise(r => setTimeout(r, 2600))]); }, get input() { return input; },
  };
  const ui = new UI(meta, app), game = new Game(scene, meta, ui); ui.bind(game);
  // The title and class screens stand in the last hall, under the bell.
  function stage() {
    if (menuSet || game.level) return; const f = genFloor(4, 6), r = f.rooms[f.exitRoom]; f.props = f.props.filter(p => p.t !== 'pillar'); const L = new Level(f); scene.add(L.group); L.bell.position.set((r.x + 2.6) * T, 3.4, (r.y + 2.6) * T); L.bell.scale.setScalar(1.15); const x = (r.x + 5.6) * T, z = (r.y + 5.6) * T, k = meta.cls; menuSet = { f, L, k, rig: makeHero(k, {}), x, z, act: 0 }; scene.add(menuSet.rig.group); theme(THEMES[3]);
  }
  function unstage() { if (!menuSet) return; scene.remove(menuSet.L.group, menuSet.rig.group); menuSet.L.dispose(); menuSet.rig.dispose(); menuSet = null; }
  function theme(th) { scene.fog.color.setHex(th.fog); scene.background.setHex(th.fog); hemi.color.setHex(th.sky); hemi.groundColor.setHex(th.ground); hemi.intensity = th.hemi * 3.5; moon.color.setHex(th.moon); moon.intensity = th.moonI * 1.5; airT = th; }
  const enter = game.enterFloor.bind(game); game.enterFloor = (...a) => { unstage(); enter(...a); theme(game.theme); cur = null; warm = 0; renderer.compile(scene, cam); const nx = Math.min(3, THEMES.findIndex(t => t.key === game.theme.key) + 1); setTimeout(() => fetchHall(nx), 4000); };
  // A hall's pictures: the next chapter's are fetched while you fight, and the dark holds a moment longer if this one's are still on the way.
  function fetchHall(i) { for (const n of ['floor', 'wall']) picture(n + i, [120, 128, 128]); if (i) picture('glass' + i, [0, 0, 0], 'jpg', false); }

  let W = 0, HH = 0, lastVo = 0; function size() { W = innerWidth; HH = innerHeight; const dpr = Math.min(devicePixelRatio || 1, [.85, 1.15, 1.6, 2][q]); renderer.setPixelRatio(dpr); renderer.setSize(W, HH, false); cam.aspect = W / HH; cam.fov = W < HH ? 46 : 34; lastVo = 0; cam.clearViewOffset(); cam.updateProjectionMatrix(); if (ui.web && ui.open === 'tree') ui.web.size(); if (ui.hole) ui.hole(); }
  function level(n) { q = n; setFine(q > 1); G.lod = q > 1 ? 1 : 0; const sh = q > 0; if (moon.castShadow !== sh) moon.castShadow = sh; moon.shadow.mapSize.set(q > 2 ? 2048 : 1024, q > 2 ? 2048 : 1024); game.softShadow = !sh; game.fx.cap = [220, 380, 520, 520][q]; size(); }
  // Automatic starts high, and after a phone has struggled it starts lower for the next few visits, then tries again.
  delete meta.felt; let felt = meta.pace && meta.pace.n > 0 ? meta.pace : null, slow = 0, tried = null, settledQ = false; if (felt) felt.n--; else delete meta.pace;
  function setQuality() { const s = meta.set.quality; level(s === 'low' ? 0 : s === 'high' ? 3 : felt ? felt.q : 2); acc = frames = 0; }
  addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 200)); if (window.visualViewport) visualViewport.addEventListener('resize', size); setQuality();

  const ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hitP = new THREE.Vector3(), ndc = new THREE.Vector2(); const unproject = (x, y) => { ndc.set(x / W * 2 - 1, 1 - y / HH * 2); ray.setFromCamera(ndc, cam); return ray.ray.intersectPlane(ground, hitP) ? [hitP.x, hitP.z] : null; };
  input = new Input(game, ui, unproject);
  document.addEventListener('visibilitychange', () => { pauseAudio(document.hidden); if (document.hidden) { input.reset(); if (game.state === 'play' && !ui.open) ui.pause(); if (game.run && game.state === 'play') game.save(); } });
  document.addEventListener('touchmove', e => { if (!e.target.closest || !e.target.closest('.scroll')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', e => e.preventDefault()); document.addEventListener('dblclick', e => e.preventDefault());

  const look = new THREE.Vector3(), v = new THREE.Vector3();

  function camera(dt, t) {
    const asp = W / HH, port = asp < 1; let sh = 0, n; const H = game.hero;
    if (menuSet) { const m = menuSet, cl = view === 'class'; n = cl ? { x: m.x, y: 1.05, z: m.z, d: port ? 9.6 : 7.5, pitch: .17, vy: port ? .305 : 0, yaw: .785 + Math.sin(t * .25) * .12, fov: port ? 46 : 34, sx: port ? 0 : .26 } : { x: m.x - 1.5, y: port ? 1.15 : 2, z: m.z - 1.5, d: port ? 14 : 13, pitch: .1, yaw: .785 + Math.sin(t * .13) * .07, fov: port ? 56 : 42, sx: port ? 0 : .22 }; }
    else if (!H) return; else if (view === 'bag') { const r = ui.heroSpot() || { left: 0, top: 0, width: W, height: HH }, fov = port ? 46 : 34, u = Math.min(r.height * .8, r.width * 1.15); n = { x: H.x, y: 1.02, z: H.z, d: clamp(2.15 * HH / (u * 2 * Math.tan(fov * Math.PI / 360)), 5, 24), pitch: .5, vx: .5 - (r.left + r.width / 2) / W, vy: .5 - (r.top + r.height / 2) / HH, yaw: .785, fov, sx: 0 }; }
    else { const span = port ? 11.2 : Math.max(17, 9.2 * asp), fov = port ? 46 : 34, d = span / 2 / Math.tan(fov * Math.PI / 360) / asp, bz = game.boss && game.boss.awake && !game.boss.dead ? 1.12 : 1; n = { x: H.x + (port ? 1.45 : .3), y: .6, z: H.z + (port ? 1.45 : .3), d: Math.min(d, 34) * bz, pitch: .93, yaw: .785, fov, sx: 0 }; if (game.boss && bz > 1) { n.x = lerp(n.x, game.boss.x, .16); n.z = lerp(n.z, game.boss.z, .16); } sh = meta.set.shake ? game.shake * game.shake : 0; }
    if (!cur) cur = { ...n }; const far = Math.abs(cur.d - n.d) > .5, k = menuSet ? 2.6 : far ? 6 : 11; n.vy = n.vy || 0; n.vx = n.vx || 0; for (const a of ['x', 'y', 'z', 'd', 'pitch', 'yaw', 'fov', 'sx', 'vx', 'vy']) cur[a] = damp(cur[a] || 0, n[a], k, dt); const vo = Math.round(cur.vy * HH), vh = Math.round(cur.vx * W), key = vo * 1e4 + vh; if (key !== lastVo) { lastVo = key; if (vo || vh) cam.setViewOffset(W, HH, vh, vo, W, HH); else cam.clearViewOffset(); }
    const c = cur; if (Math.abs(cam.fov - c.fov) > .01) { cam.fov = c.fov; cam.updateProjectionMatrix(); } const cp = Math.cos(c.pitch); look.set(c.x, c.y, c.z); cam.position.set(c.x + Math.sin(c.yaw) * cp * c.d, c.y + Math.sin(c.pitch) * c.d, c.z + Math.cos(c.yaw) * cp * c.d); if (c.sx) { v.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw)).multiplyScalar(c.sx * c.d * .6); cam.position.add(v); look.add(v); }
    if (sh) { cam.position.x += Math.sin(t * 71) * sh * .5; cam.position.y += Math.sin(t * 83) * sh * .5; } cam.lookAt(look); cam.updateMatrixWorld(); game.fx.right.setFromMatrixColumn(cam.matrixWorld, 0); game.fx.up.setFromMatrixColumn(cam.matrixWorld, 1); scene.fog.near = menuSet ? 14 : c.d + 7; scene.fog.far = menuSet ? 38 : c.d + (view === 'bag' ? 20 : 22);
  }
  const amb = new THREE.Color();
  function lights(t) { const o = menuSet || game.hero; if (!o) return; lamp.position.set(o.x + 1, 3.1, o.z + 1); lamp.intensity = (menuSet ? 26 : 24) * (1 + Math.sin(t * 9) * .03 + Math.sin(t * 5.3) * .03); moon.position.set(o.x - 7, 15, o.z + 5); moon.target.position.set(o.x, 0, o.z); }

  // The air itself: slow mist along the floor, and dust, ash or embers hanging in the light. Worked out from the clock, so it costs no memory.
  function air(ox, oz) {
    const fx = game.fx, th = airT, k = th.key, n = [10, 22, 46, 60][q], mote = rgb(k === 'foundry' ? th.torch : k === 'nave' ? 0x9fc8c0 : 0xd8ccb4), hot = k === 'foundry', w = (a, m) => ((a % m) + m) % m - m / 2;
    for (let i = 0; i < n; i++) { const a = i * 12.9898, s1 = Math.sin(a) * 43.7, s2 = Math.cos(a * 1.7) * 31.3, sp = .12 + (i % 5) * .05, x = ox + w(s1 * 7 + t * sp + Math.sin(t * .5 + a) * .5 - ox, 20), z = oz + w(s2 * 7 - t * sp * .7 - oz, 20), y = .2 + ((s1 * 3 + (hot ? t * .5 : -t * .16)) % 4 + 4) % 4, e = Math.min(1, y) * Math.min(1, (4.2 - y) * 1.5), tw = .55 + .45 * Math.sin(t * (hot ? 5 : 1.1) + a * 3);
      if (i % 4 === 3 && !hot) fx.spr(x, y, z, .11, .05 + .05 * Math.abs(Math.sin(t * 1.3 + a)), t * .7 + a, C.shard, ASH, -.55 * e); else fx.spr(x, y, z, hot ? .06 : .045, hot ? .06 : .045, 0, C.dot, mote, e * tw * (hot ? .95 : .5)); }
    if (q > 1) { const c = rgb(th.air); for (let i = 0; i < 7; i++) { const a = i * 2.399, x = ox + w(Math.sin(a * 5) * 40 + t * .22 - ox, 22), z = oz + w(Math.cos(a * 3) * 40 + t * .1 - oz, 22), e = 1 - Math.min(1, Math.hypot(x - ox, z - oz) / 11); fx.spr(x, .55, z, 6.4, 2.6, Math.sin(a + t * .05) * .2, C.smoke, c, .1 * e); } }
  } const ASH = [.3, .27, .25];

  let t = 0, prev = 0; const step = dt => { t += dt; if (!ui.open || game.state === 'dying') { let n = Math.ceil(dt / .034); for (let i = 0; i < n; i++) game.update(dt / n); if (game.state === 'dying') game.tickDeath(dt); } else if (view === 'bag' && game.rig) { const H = game.hero; game.rig.group.rotation.y = H.yaw += (Math.PI / 4 + Math.sin(t * .5) * .5 - H.yaw) * Math.min(1, dt * 5); game.rig.update(dt, { mv: 0, stance: STANCE[game.stats.weapon] }); game.fx.update(dt); } else game.fx.update(dt); };
  const draw = dt => {
    camera(dt, t); lights(t); G.time.value = t; const fx = game.fx; fx.begin(); { const o = menuSet || game.hero; if (o) air(o.x, o.z); }
    if (menuSet) { const m = menuSet; m.rig.group.position.set(m.x, 0, m.z); m.rig.group.rotation.y = view === 'class' ? .785 + Math.sin(t * .6) * .35 : .785 + Math.PI * .86; if (m.act > 0) m.act -= dt; const w = START_W[m.k]; m.rig.update(dt, { mv: 0, stance: STANCE[w], act: m.act > 0 ? 'raise' : null, t: 1 - m.act / .9 }); m.rig.light(m.L.light(m.x, m.z, amb)); m.L.update(t, dt, m.x, m.z); fx.dec(0, m.x, m.z, 1.6, 1.6, 0, 0, rgb(0), .5); for (const l of m.L.flames) { const c = rgb(l.c), f = Math.sin(t * 13 + l.x * 7) * .1; fx.spr(l.x, l.y + .12 * l.s, l.z, .5 * l.s, (.85 + f) * l.s, 0, C.flame, c, .95); fx.spr(l.x, l.y, l.z, 2.8 * l.s, 2.8 * l.s, 0, C.dot, c, .3); } fx.update(dt); }
    else if (game.level) { game.level.update(t, dt, game.hero.x, game.hero.z); drawGame(game, dt); } fx.emit(); renderer.render(scene, cam); ui.frame(dt);
  };
  function loop(now) {
    requestAnimationFrame(loop); if (app.manual) return; const raw = (now - prev) / 1000; prev = now; const dt = clamp(raw, .001, .1); if (view === 'tree' && ui.web) { ui.web.frame(dt); return; } step(dt); draw(dt);
    // Drop detail when the phone cannot keep up: two slow stretches in a row, not one hiccup. If a step down brings nothing, the limit
    // lies elsewhere (a battery saver, say), so the detail comes back and stays.
    if (meta.set.quality === 'auto' && !settledQ && raw < .25 && game.state === 'play' && !ui.open && ++warm > 60) { acc += raw; frames++; if (acc > 2.5) { const fps = frames / acc; acc = frames = 0;
      if (tried) { const t0 = tried; tried = null; if (fps < 46 && fps < t0.fps * 1.12) { settledQ = true; delete meta.pace; level(t0.q); warm = 0; return; } }
      if (fps >= 46) slow = 0; else if (q > 0 && ++slow > 1) { tried = { q, fps }; slow = 0; level(q - 1); warm = 0; meta.pace = { q, n: 5 }; } } }
  }
  const go = () => { ui.title(); setTimeout(() => fetchHall(0), 700); step(.016); draw(.016); renderer.compile(scene, cam); document.getElementById('boot').textContent = ''; app.settled().then(() => setTimeout(() => document.getElementById('fade').classList.remove('on'), 80)); requestAnimationFrame(n => { prev = n; loop(n); }); };
  const fonts = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('800 58px "Alegreya Sans"'), document.fonts.load('600 40px "Grenze Gotisch"'), document.fonts.load('400 30px "IM Fell English SC"')]), new Promise(r => setTimeout(r, 1800))]) : Promise.resolve(); fonts.catch(() => {}).then(go);
  window.G = game; game.app = app; game.uiRef = ui; app.step = step; app.draw = draw; app.meta = meta; app.renderer = renderer; app.q = () => q;
}
const H0 = window.claude && window.claude.hot; if (H0 && H0.snapshot) H0.snapshot(() => ({ s: hotState() })); if (H0 && H0.ready) H0.ready(start); else start(H0 && H0.data);
