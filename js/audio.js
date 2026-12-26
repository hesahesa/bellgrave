// All sound is synthesised. Nothing plays until the first tap.
let ac, master, sfx, mus, noiseBuf, verb, set = { sound: 1, music: 1 };
const last = {};
export function initAudio(s) {
  set = s; if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    sfx = ac.createGain(); mus = ac.createGain(); sfx.connect(master); mus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    verb = ac.createConvolver(); const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < len; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); } verb.buffer = ir;
    const vg = ac.createGain(); vg.gain.value = .5; verb.connect(vg); vg.connect(master);
    applyAudio(set); ac.resume().catch(() => {}); music();
  } catch { ac = null; }
}
export function applyAudio(s) { set = s; if (!ac) return; sfx.gain.value = s.sound ? .85 : 0; mus.gain.value = s.music ? .5 : 0; }
export const pauseAudio = on => { if (ac) (on ? ac.suspend() : ac.resume()).catch(() => {}); };

function tone(f, t, { type = 'sine', to = f, v = .2, at = 0, a = .004, out = sfx, wet = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, n); if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), n + t);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0001, n + t); o.connect(g); g.connect(out); if (wet) { const w = ac.createGain(); w.gain.value = wet * (out === mus ? mus.gain.value : sfx.gain.value); g.connect(w); w.connect(verb); } o.start(n); o.stop(n + t + .05);
}
function noise(t, { f = 1200, to = f, q = 1, v = .2, at = 0, type = 'bandpass', a = .003, wet = 0 } = {}) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), n = ac.currentTime + at; s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, n); b.frequency.exponentialRampToValueAtTime(Math.max(30, to), n + t);
  g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0001, n + t); s.connect(b); b.connect(g); g.connect(sfx); if (wet) { const w = ac.createGain(); w.gain.value = wet * sfx.gain.value; g.connect(w); w.connect(verb); } s.start(n, Math.random()); s.stop(n + t + .05);
}
export function bell(f = 110, v = .3, t = 5, at = 0, out = sfx) { if (!ac) return; [[.5, .5, 1], [1, .7, .9], [1.19, .35, .7], [1.5, .25, .6], [2, .4, .5], [2.74, .2, .35], [3.76, .12, .22]].forEach(([m, a, d]) => tone(f * m, t * d, { v: v * a, at, a: .006, out, wet: .6 })); }

export const SOUNDS = {
  swing: () => noise(.16, { f: 700, to: 2200, v: .16, q: .8 }), heavy: () => noise(.28, { f: 260, to: 1100, v: .24, q: .7 }),
  hit: () => { noise(.09, { f: 1900, to: 500, v: .26, q: .7 }); tone(150, .1, { to: 60, v: .25, type: 'triangle' }); },
  crit: () => { noise(.14, { f: 2800, to: 500, v: .34, q: .6 }); tone(210, .18, { to: 50, v: .35, type: 'triangle' }); tone(1300, .1, { to: 700, v: .06, type: 'square' }); },
  slam: () => { tone(95, .5, { to: 30, v: .6 }); noise(.4, { f: 500, to: 80, v: .45, type: 'lowpass', wet: .3 }); },
  bow: () => { tone(320, .09, { to: 130, v: .16, type: 'triangle' }); noise(.1, { f: 2600, to: 900, v: .1 }); }, bolt: () => { noise(.05, { f: 1500, to: 700, v: .16 }); tone(240, .05, { to: 120, v: .12, type: 'square' }); },
  fire: () => { noise(.3, { f: 380, to: 1300, v: .2, q: .6 }); tone(190, .22, { to: 90, v: .12, type: 'sawtooth' }); }, ice: () => { tone(1900, .12, { to: 2700, v: .06, type: 'triangle' }); noise(.08, { f: 5200, v: .08, q: 2 }); },
  zap: () => { noise(.13, { f: 3600, to: 1200, v: .2, q: .5 }); tone(800, .1, { to: 90, v: .12, type: 'sawtooth' }); }, boom: () => { tone(80, .5, { to: 28, v: .5 }); noise(.5, { f: 900, to: 90, v: .4, type: 'lowpass', wet: .25 }); },
  freeze: () => { [1200, 1700, 2300, 3100].forEach((f, i) => tone(f, .5, { to: f * 1.2, v: .05, at: i * .03, type: 'triangle', wet: .4 })); noise(.4, { f: 6000, to: 2500, v: .12, q: 1.4 }); },
  dash: () => noise(.22, { f: 500, to: 1700, v: .2, q: .7 }), blink: () => { tone(320, .25, { to: 1300, v: .1, wet: .4 }); noise(.2, { f: 2200, to: 5000, v: .08 }); },
  hurt: () => { tone(120, .22, { to: 50, v: .4, type: 'sawtooth' }); noise(.16, { f: 700, to: 200, v: .28 }); }, block: () => { tone(620, .18, { to: 560, v: .12, type: 'square' }); noise(.08, { f: 3000, v: .2 }); },
  die: () => { noise(.35, { f: 900, to: 150, v: .22, type: 'lowpass' }); tone(170, .3, { to: 45, v: .18, type: 'triangle' }); }, urn: () => { noise(.22, { f: 3200, to: 900, v: .26, q: .5 }); tone(700, .06, { to: 300, v: .08, type: 'triangle' }); },
  gold: () => { tone(1900, .1, { v: .06, type: 'triangle' }); tone(2500, .14, { v: .06, at: .05, type: 'triangle' }); }, bronze: () => bell(620, .1, 1.2), potion: () => { [300, 420, 560].forEach((f, i) => tone(f, .16, { to: f * 1.4, v: .13, at: i * .07 })); },
  drop0: () => tone(420, .12, { to: 340, v: .08, type: 'triangle' }), drop1: () => { tone(620, .2, { v: .09, type: 'triangle', wet: .3 }); tone(930, .25, { v: .07, at: .07, type: 'triangle', wet: .3 }); },
  drop2: () => [523, 659, 988].forEach((f, i) => tone(f, .5, { v: .1, at: i * .08, type: 'triangle', wet: .5 })), drop3: () => { bell(330, .26, 3); [659, 831, 988, 1319].forEach((f, i) => tone(f, .9, { v: .09, at: .1 + i * .09, type: 'triangle', wet: .7 })); },
  drop5: () => { bell(294, .2, 2.4); [587, 740, 880, 1175].forEach((f, i) => tone(f, .7, { v: .08, at: i * .07, type: 'triangle', wet: .6 })); }, drop4: () => { bell(233, .24, 3); [466, 554, 659].forEach((f, i) => tone(f, .9, { v: .07, at: i * .1, type: 'sawtooth', wet: .5 })); }, equip: () => { noise(.1, { f: 2400, to: 1200, v: .16 }); tone(300, .12, { to: 420, v: .12, type: 'triangle', at: .04 }); },
  level: () => { [392, 494, 587, 784].forEach((f, i) => tone(f, .8, { v: .12, at: i * .09, type: 'triangle', wet: .6 })); bell(196, .2, 3); }, pick: () => { tone(520, .1, { v: .1, type: 'triangle' }); tone(780, .16, { v: .1, at: .06, type: 'triangle' }); },
  tap: () => tone(420, .05, { v: .07, type: 'triangle' }), no: () => tone(150, .14, { to: 110, v: .14, type: 'square' }), shrine: () => { bell(440, .16, 3); tone(880, 1.2, { v: .05, wet: .8 }); }, gate: () => { noise(1.1, { f: 160, to: 90, v: .4, type: 'lowpass', wet: .3 }); bell(147, .3, 5); },
  gem: () => { [1320, 1760, 2640].forEach((f, i) => tone(f, .35, { v: .07, at: i * .05, type: 'triangle', wet: .5 })); }, raise: () => { tone(70, .5, { to: 140, v: .3, type: 'sawtooth', wet: .3 }); noise(.45, { f: 300, to: 900, v: .22, q: .8 }); [0, .07, .13].forEach(at => noise(.05, { f: 2200, v: .16, at })); }, curse: () => { tone(220, .6, { to: 110, v: .16, type: 'sawtooth', wet: .5 }); tone(233, .6, { to: 104, v: .12, type: 'triangle', wet: .5 }); }, smoke: () => { noise(.5, { f: 1600, to: 300, v: .24, q: .5, wet: .2 }); tone(180, .3, { to: 90, v: .1 }); },
  roar: () => { tone(90, .9, { to: 45, v: .4, type: 'sawtooth', wet: .4 }); noise(.9, { f: 400, to: 120, v: .35, q: .5, wet: .4 }); }, toll: () => bell(98, .5, 6), death: () => { bell(82, .55, 8); tone(60, 2, { to: 30, v: .4 }); }, win: () => { [196, 247, 294, 392, 494].forEach((f, i) => bell(f, .18, 5, i * .22)); },
  oath: () => { bell(262, .3, 3); noise(.4, { f: 300, to: 900, v: .2 }); }, trap: () => { noise(.06, { f: 1800, v: .22 }); tone(500, .07, { to: 200, v: .12, type: 'square' }); }, crow: () => { tone(900, .13, { to: 520, v: .07, type: 'sawtooth' }); tone(820, .12, { to: 480, v: .06, at: .12, type: 'sawtooth' }); }, warn: () => tone(660, .12, { to: 640, v: .05, type: 'square' }),
};
export function play(k, gap = .045) { if (!ac || !set.sound || ac.state !== 'running') return; const n = ac.currentTime; if (last[k] && n - last[k] < gap) return; last[k] = n; try { SOUNDS[k](); } catch { /* sound is never worth a crash */ } }

// Slow, low, generative score: a drone, a wandering minor line, a distant bell. Mood follows the fight.
let mood = 0, chapter = 0; export const setMood = (m, c = chapter) => { mood = m; chapter = c; };
function music() {
  const scales = [[0, 2, 3, 5, 7, 8, 10], [0, 1, 3, 5, 7, 8, 10], [0, 1, 4, 5, 7, 8, 11], [0, 1, 3, 6, 7, 8, 11]]; let step = 0, deg = 0;
  const tick = () => {
    if (!ac) return; if (ac.state === 'running' && set.music) {
      const root = [55, 49, 46.25, 41.2][chapter], sc = scales[chapter], f = n => root * Math.pow(2, (sc[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7)) / 12);
      if (step % 8 === 0) { const c = [0, 5, 3, 4][(step / 8) % 4]; [0, 7, c === 0 ? 9 : c + 7].forEach((n, i) => tone(f(n), 7.2, { type: i ? 'triangle' : 'sawtooth', v: i ? .05 : .035, a: 2, out: mus, wet: .5 })); }
      if (step % 2 === 0 && Math.random() < .62) { deg += [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)]; deg = Math.max(-3, Math.min(7, deg)); tone(f(deg + 21), 2.6, { type: 'triangle', v: .045, a: .05, out: mus, wet: 1 }); }
      if (step % 32 === 12) bell(root * 2, .07, 7, 0, mus);
      if (mood > 0) { tone(root * 1.5, .22, { to: root * .7, v: .22, out: mus }); if (step % 2) tone(root * 1.5, .16, { to: root * .7, v: .13, out: mus, at: .22 }); if (mood > 1) { tone(f(14 + [0, 2, 1, 4][step % 4]), .42, { type: 'sawtooth', v: .035, out: mus, wet: .4 }); tone(f(14 + [0, 2, 1, 3][(step + 1) % 4]), .3, { type: 'sawtooth', v: .025, out: mus, at: .3 }); } }
      step++;
    }
    setTimeout(tick, mood > 1 ? 600 : 900);
  }; tick();
}
export const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch { /* not available in every frame */ } };
