// What things are made of: shared light and surface code for halls, props and people, plus the pictures it reads.
import * as THREE from '../vendor/three.min.js';

// Materials a part can be made of. The number travels with every corner of the model.
export const MAT = { stone: 0, wood: 1, cloth: 2, metal: 3, bone: 4, skin: 5, leather: 6, wax: 7 };
export const G = { fine: true, lod: 1,  time: { value: 0 }, mats: new Set() };
const blank = (r, g, b) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };
const cache = {}, U = {};
// A picture that starts as one plain colour and fills in when it arrives, so nothing ever waits for the network.
export function picture(name, px = [128, 128, 128], ext = 'jpg', wrap = true, srgb = false) {
  if (U[name]) return U[name]; const u = U[name] = { value: blank(...px) };
  cache[name] = new Promise(res => new THREE.TextureLoader().load(new URL(`../img/${name}.${ext}`, import.meta.url).href, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; const o = u.value; u.value = t; o.dispose(); res(true); }, undefined, () => res(false)));
  return u;
}
export const ready = names => Promise.all(names.map(n => cache[n]));
export function setFine(on) { if (G.fine === on) return; G.fine = on; for (const m of G.mats) { if (on) m.defines.FINE = 1; else delete m.defines.FINE; m.needsUpdate = true; } }
export function track(m) { m.defines = m.defines || {}; if (G.fine) m.defines.FINE = 1; G.mats.add(m); const d = m.dispose.bind(m); m.dispose = () => { G.mats.delete(m); d(); }; return m; }

// Reads the grain picture from the side the surface faces.
const GRAIN = `uniform sampler2D uGrain; vec2 grainUv(vec3 p, vec3 n){ n = abs(n); return n.y > n.x && n.y > n.z ? p.xz : n.x > n.z ? p.zy : p.xy; }
float pickGrain(vec3 g, float m){ return m < .5 || (m > 3.5 && m < 5.5) || m > 6.5 ? g.r : m < 1.5 ? g.g : m < 2.5 ? g.b : m < 3.5 ? mix(.5, g.r, .55) : mix(g.r, g.b, .25); }
float grain(vec2 q, float m){ return pickGrain(texture2D(uGrain, q).rgb, m) - .5; }
vec3 bump(vec3 N, vec3 vp, vec2 q, float h, float m, float k){ const float e = .006; vec2 d = vec2(grain(q + vec2(e, 0.), m) - h, grain(q + vec2(0., e), m) - h) * k / e; vec3 px = dFdx(-vp), py = dFdy(-vp); vec2 ux = dFdx(q), uy = dFdy(q); vec3 a = cross(py, N), b = cross(N, px), T = a * ux.x + b * uy.x, B = a * ux.y + b * uy.y; float l = max(dot(T, T), dot(B, B)); return l > 1e-12 && dot(ux, ux) + dot(uy, uy) < .05 ? normalize(N - (T * d.x + B * d.y) * inversesqrt(l)) : N; }`;
const SPEC = `float glint(vec3 N, vec3 V, vec3 L, float p){ return pow(max(dot(N, normalize(L + V)), 0.), p) * step(0., dot(N, L)); }`;

// ---- People: skinned, lit by the hall's own lights, with cloth, leather, bone and metal told apart ----------
export function charMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.u = { uAmb: { value: new THREE.Color(0, 0, 0) }, uDir: { value: new THREE.Vector3(0, 1, 0) }, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uRim: { value: new THREE.Color(.17, .21, .23) }, uGlow: { value: 1 }, uT: G.time, uGrain: picture('grain', [128, 128, 128], 'webp') };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS; varying vec3 vS, vO, vON; uniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = aS; vO = position; vON = normal; if (aS.z > 0.) { float w = position.y * 5. + position.x * 4.; transformed.z += (sin(uT * 2.3 + w) + .5 * sin(uT * 3.7 - w * 1.7)) * .035 * aS.z; transformed.x += sin(uT * 1.9 + position.y * 4.) * .025 * aS.z; }');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vS, vO, vON; uniform vec3 uAmb, uRim, uDir; uniform vec4 uFlash; uniform float uGlow;\n${GRAIN}\n${SPEC}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat mt = floor(vS.y + .5), me = step(2.5, mt) * step(mt, 3.5); vec2 gq = grainUv(vO, vON) * (mt > 1.5 && mt < 2.5 ? 1.5 : .9); float gr = grain(gq, mt); diffuseColor.rgb = (diffuseColor.rgb * 1.1 + .012) * (1. + gr * (me > .5 ? .8 : 1.15));`)
      .replace('#include <normal_fragment_maps>', `#ifdef FINE\nnormal = bump(normal, vViewPosition, gq, gr, mt, me > .5 ? .004 : .009);\n#endif`)
      .replace('#include <opaque_fragment>', `vec3 V = normalize(vViewPosition), upV = (viewMatrix * vec4(0., 1., 0., 0.)).xyz, dV = (viewMatrix * vec4(uDir, 0.)).xyz; float rim = pow(1. - clamp(dot(normal, V), 0., 1.), 3.), nu = dot(normal, upV);
      vec3 al = diffuseColor.rgb; outgoingLight = outgoingLight * (1. - .45 * me) + al * (uAmb + .07) * (.3 + .25 * nu + .75 * max(dot(normal, dV), 0.)) * (1. - .35 * me);
      #ifdef FINE
        float p = me > .5 ? 34. : mt > 5.5 ? 16. : mt > 3.5 ? 12. : 8., k = me > .5 ? 1. : mt > 5.5 ? .28 : mt > 3.5 ? .14 : .05; vec3 sc = mix(vec3(1.), al * 2.6, me) * k, sp = uAmb * glint(normal, V, dV, p) * 1.1;
        #if NUM_DIR_LIGHTS > 0
          sp += directionalLights[0].color * glint(normal, V, directionalLights[0].direction, p) * .5;
        #endif
        #if NUM_POINT_LIGHTS > 0
          vec3 pl = pointLights[0].position + vViewPosition; sp += pointLights[0].color * glint(normal, V, normalize(pl), p) * .9 / (1. + dot(pl, pl));
        #endif
        vec3 rf = reflect(-V, normal); float eu = dot(rf, upV); sp += me * mix(vec3(.012), uAmb * .55 + vec3(.05, .06, .07), smoothstep(-.25, .75, eu + gr * .5)); outgoingLight += sp * sc;
      #endif
      outgoingLight += uRim * rim * (.6 + uAmb) + al * vS.x * uGlow; outgoingLight = mix(outgoingLight, uFlash.rgb, uFlash.a);
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'char2'; return track(m);
}

// ---- Halls: packed stone pictures, baked torchlight with a direction, and a wet sheen ----------------------------
// kind: 'stone' reads a packed picture, 'prop' is coloured per corner and reads the grain.
export function hallMaterial(kind, pic, th) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true }), stone = kind === 'stone', c = h => ({ value: new THREE.Color(h) });
  m.u = stone ? { uMap: pic, uA: c(th.lit), uB: c(th.shade), uWet: { value: th.wet || .5 } } : { uGrain: picture('grain', [128, 128, 128], 'webp') };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aLight, aDir; varying vec3 vL, vD, vP, vN2; ${stone ? 'attribute vec2 aUv; varying vec2 vQ;' : 'attribute float aM; varying float vM;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvL = aLight; vD = aDir; vP = (modelMatrix * vec4(position, 1.)).xyz; vN2 = normalize(mat3(modelMatrix) * normal); ${stone ? 'vQ = aUv;' : 'vM = aM;'}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vL, vD, vP, vN2; ${SPEC}\n${stone ? 'varying vec2 vQ; uniform sampler2D uMap; uniform vec3 uA, uB; uniform float uWet;' : `varying float vM; ${GRAIN}`}`);
    f = stone ? f.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 tx = texture2D(uMap, vQ).rgb; float lum = tx.r * tx.r * 1.9, damp = texture2D(uMap, vP.xz * .019 + vP.y * .013 + .37).r; diffuseColor.rgb *= mix(uB, uA, smoothstep(.36, .66, damp)) * lum;`)
      .replace('#include <normal_fragment_maps>', `vec3 Ng = normalize(vN2), Nw = Ng;\n#ifdef FINE\nvec2 sl = (tx.gb * 2. - 1.) * .8; float nz = sqrt(max(0., 1. - dot(sl, sl))); vec3 Tu = Ng.y > .5 ? vec3(1., 0., 0.) : vec3(Ng.z, 0., -Ng.x), Tv = Ng.y > .5 ? vec3(0., 0., 1.) : vec3(0., 1., 0.); Nw = normalize(Ng * nz + Tu * sl.x - Tv * sl.y); normal = normalize((viewMatrix * vec4(Nw, 0.)).xyz);\n#endif`)
      : f.replace('#include <color_fragment>', `#include <color_fragment>\nfloat mt = floor(vM + .5), me = step(2.5, mt) * step(mt, 3.5); vec2 gq = grainUv(vP, vN2) * (mt < .5 ? .42 : .8); float gr = grain(gq, mt); diffuseColor.rgb *= 1. + gr * (me > .5 ? 1.1 : 1.5);`)
      .replace('#include <normal_fragment_maps>', `#ifdef FINE\nnormal = bump(normal, vViewPosition, gq, gr, mt, mt < .5 ? .008 : me > .5 ? .006 : .011);\n#endif\nvec3 Ng = normalize(vN2), Nw = normalize((vec4(normal, 0.) * viewMatrix).xyz);`);
    sh.fragmentShader = f.replace('#include <opaque_fragment>', `vec3 al = diffuseColor.rgb;
      #ifdef FINE
        float dl = length(vD); vec3 Ld = vD / max(dl, .001); float rel = mix(1., (max(dot(Nw, Ld), 0.) + .12) / (max(dot(Ng, Ld), .22) + .12), clamp(dl * 1.2, 0., 1.)); outgoingLight += al * vL * min(rel, 2.6);
        vec3 V = normalize(cameraPosition - vP); float wet = ${stone ? 'uWet * (1.25 - smoothstep(.35, .7, damp)) * smoothstep(.02, .3, lum)' : 'mix(.08, .9, me)'}; vec3 sp = vL * glint(Nw, V, Ld, ${stone ? '20.' : '18.'}) * .42;
        #if NUM_POINT_LIGHTS > 0
          vec3 pl = pointLights[0].position + vViewPosition; sp += pointLights[0].color * glint(normal, normalize(vViewPosition), normalize(pl), 22.) * .3 / (1. + dot(pl, pl));
        #endif
        #if NUM_DIR_LIGHTS > 0
          sp += directionalLights[0].color * glint(normal, normalize(vViewPosition), directionalLights[0].direction, 22.) * .1;
        #endif
        ${stone ? '' : 'vec3 rf = reflect(-V, Nw); outgoingLight = mix(outgoingLight, outgoingLight * .62 + al * 2.2 * (vL * .5 + .05) * smoothstep(-.2, .8, rf.y + gr * .6), me);'} outgoingLight += sp * mix(vec3(1.), al * 3., ${stone ? '0.' : 'me'}) * wet;
      #else
        outgoingLight += al * vL;
      #endif
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'hall' + kind; return track(m);
}

// Film-like finish: soft shoulder, deep but not crushed shadow, a little less colour in the mid-tones.
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, `vec3 CustomToneMapping( vec3 color ) { color = ACESFilmicToneMapping(color); float l = dot(color, vec3(.2126, .7152, .0722)); color = mix(vec3(l), color, .86); return saturate(color * mix(vec3(.94, 1., 1.07), vec3(1.04, 1., .95), smoothstep(0., .5, l))); }`);
