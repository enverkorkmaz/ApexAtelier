// Physically based metals with procedural surface detail computed in object space (mm), so every part
// shows machining marks or casting grain without textures or UVs.
import * as THREE from 'three';

// Finest detail per finish, cycles per mm. Detail fades out before a pixel can no longer resolve it.
const FINEST = [4, 3.7, 7, 9, 5, 3, 0.35, 4, 0.2, 0.2, 0.6, 0.2];
/**
 * Where the bodywork is painted, in car millimetres: X back, Y out, Z up. Positive is inside. Both renderers read
 * these lines, so they may only use what GLSL and WGSL write the same way.
 */
export const LIVERY = [
  ['X', '2280. - p.z'], ['Y', 'abs(p.x)'], ['Z', 'p.y + 90.'],
  ['nose', '1.6 * Y - 1120. - X'], ['onNose', 'min(min(150. - Y, Z - 127.), -600. - X)'],
  ['fin', 'Z - 905. + .24 * (X - 1790.)'], ['onFin', 'min(180. - Y, min(X - 1800., 3330. - X))'],
  ['pod', '26. * (1. - (X - 1000.) / 1700.) - abs(Z - 505. + .075 * (X - 1100.))'], ['onPod', 'min(min(Y - 345. - clamp(2. * (1440. - X), 0., 135.), 712. - Y), min(X - 1000., 2650. - X))'],
  ['tail', 'min(X - 3985. + .35 * (Z - 600.), min(Y - 340., X - 3700.))'],
  ['front', 'min(X + 560. + .3 * (Z - 200.), min(min(Y - 652., 680. - Y), -350. - X))'],
  ['mirror', 'min(min(Y - 470., 690. - Y), min(Z - 640., 90. - abs(X - 960.)))'],
  ['orange', 'max(max(max(min(nose, onNose), min(fin, onFin)), max(min(pod, onPod), tail)), max(front, mirror))'],
  ['white', 'max(min(min(nose + 30., -16. - nose), onNose), max(min(min(fin + 30., -16. - fin), onFin), min(min(pod + 16., -9. - pod), onPod)))'],
];
/** Random values on a grid that repeats every 64 steps. The chip blends between them far faster than a shader could work them out. */
export const GRAIN = (() => {
  const n = 64, data = new Uint8Array(n ** 3);
  let a = 20260;
  for (let i = 0; i < data.length; i++) { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; data[i] = (t ^ (t >>> 14)) >>> 24; }
  const g = new THREE.Data3DTexture(data, n, n, n);
  g.format = THREE.RedFormat; g.unpackAlignment = 1; g.minFilter = g.magFilter = THREE.LinearFilter;
  g.wrapS = g.wrapT = g.wrapR = THREE.RepeatWrapping; g.needsUpdate = true;
  return g;
})();
const NOISE = /* glsl */ `
varying vec3 vObj;
uniform sampler3D uGrain;
float vnoise(vec3 p){ vec3 i = floor(p), f = p - i; return textureLod(uGrain, (i + f*f*(3.-2.*f) + .5) / 64., 0.).r; }
float detail(vec3 p){
#if FINISH == 1
  return vnoise(p*1.6)*.6 + vnoise(p*3.7)*.4;                     // cast
#elif FINISH == 2
  return vnoise(vec3(p.x*.35, p.y*7., p.z*.35));                  // turned, rings around Y
#elif FINISH == 3
  return vnoise(vec3(p.x*.5, p.y*.5, p.z*9.));                    // turned or ground, rings around Z
#elif FINISH == 4
  return vnoise(vec3(p.x*5., p.y*.5, p.z*5.));                    // milled along Y
#elif FINISH == 5
  float a = atan(p.z, p.x)*12.; return .5+.25*(sin(p.y*3.2+a)+sin(p.y*3.2-a)); // cross-hatched bore
#elif FINISH == 6
  vec2 w = vec2(p.x + p.y, p.z)/4.5; float k = mod(floor(w.x)+floor(w.y), 4.); // carbon twill
  return k < 2. ? .5+.5*sin(fract(w.x)*3.1416) : .35*sin(fract(w.y)*3.1416);
#elif FINISH == 9
  vec2 w = vec2(p.x + p.y, p.z)/5.; float k = mod(floor(w.x)+floor(w.y), 4.); // carbon with wide tows
  return k < 2. ? .55+.45*sin(fract(w.x)*3.1416) : .4*sin(fract(w.y)*3.1416);
#elif FINISH == 10
  return smoothstep(.45, .8, abs(fract(p.x/1.7) - .5)*2.);        // edges of a cooler's fins, dark air between them
#elif FINISH == 8
  return vnoise(p*.16)*.7 + vnoise(p*.4)*.3;                      // creases in hand-fitted foil
#elif FINISH == 11
  vec2 w = vec2(p.x + p.y, p.z)/6.; float k = mod(floor(w.x)+floor(w.y), 4.); // bodywork: lacquered carbon
  return k < 2. ? .5+.3*sin(fract(w.x)*3.1416) : .4*sin(fract(w.y)*3.1416);
#else
  return vnoise(p*4.);                                            // shot-peened
#endif
}
#if FINISH == 11
// Paint on the bodywork: x orange, y white pinstripe. Places are in the car: across, up, forward from the engine.
float inside(float d){ return clamp(d / max(fwidth(d), 1e-4) + .5, 0., 1.); }
vec2 livery(vec3 p){
  ${LIVERY.map(([k, v]) => `float ${k} = ${v};`).join('\n  ')}
  return vec2(inside(orange), inside(white));
}
#endif
#if FINISH == 8
// Embossed foil: rows of round dimples, every second row shifted by half. s is mm along and around the pipe.
float dimple(vec2 s){
  s /= 4.2; float row = floor(s.y); vec2 c = vec2(fract(s.x + .5*mod(row,2.)), fract(s.y)) - .5;
  return smoothstep(.5, .08, length(c));
}
#endif`;

function metal({ color, rough, metalness = 1, finish = 0, bump = 0.05, grime = 0.12, ...rest }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness, ...rest });
  m.userData.metal = { finish, bump, grime, finest: FINEST[finish] }; // read by gpu/materials.js
  m.defines = { ...m.defines, FINISH: finish, FINEST: FINEST[finish].toFixed(1) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uBump = { value: bump };
    s.uniforms.uGrime = { value: grime };
    s.uniforms.uGrain = { value: GRAIN };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\n#if FINISH == 8\nvarying vec2 vFoil;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\n#if FINISH == 8\nvFoil = uv;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uBump, uGrime;\nuniform mat3 normalMatrix;\n#if FINISH == 8\nvarying vec2 vFoil;\n#endif\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float px = length(fwidth(vObj));
        float keep = 1. - smoothstep(.12, .42, px * FINEST);
#if FINISH == 8
        keep = 1. - smoothstep(.2, .5, length(fwidth(vFoil)) * FINEST);
#endif
#if FINISH == 8
        float d0 = detail(vObj);
#else
        float d0 = keep > 0. ? detail(vObj) : .5; // too fine to see from here: do not compute it
#endif
        float wear = vnoise(vObj * .09) * .65 + vnoise(vObj * .31) * .35;
        roughnessFactor = clamp(roughnessFactor + (d0 - .5) * .10 * keep + (wear - .5) * uGrime * 1.6, .06, 1.);
        diffuseColor.rgb *= 1. - uGrime * wear;
#if FINISH == 6
        diffuseColor.rgb *= .55 + .9*d0*keep; roughnessFactor += (.5-d0)*.25*keep;
#elif FINISH == 9
        diffuseColor.rgb *= 1. + 1.25*(d0-.5)*keep; roughnessFactor += (.5-d0)*.3*keep;
#elif FINISH == 10
        diffuseColor.rgb *= mix(.36, .07 + .9*d0, keep);
#elif FINISH == 11
        vec2 paint = livery(vObj);
        float bare = 1. - max(paint.x, paint.y);
        {
          diffuseColor.rgb *= 1. + 1.1*(d0-.4)*keep;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8,.115,.006), paint.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.63,.64), paint.y);
          roughnessFactor = mix(.34, roughnessFactor + (.5-d0)*.2*keep, bare);
        }
#elif FINISH == 7
        // Nickel alloy does not rust. Heat leaves a dark grey oxide with only a hint of straw and blue.
        float heat = smoothstep(.3, .7, vnoise(vObj*.012 + 3.));
        diffuseColor.rgb *= mix(vec3(1.04,1.,.95), vec3(.88,.91,.97), heat);
#elif FINISH == 8
        // Silver foil that turns pale gold where it runs hot. Dimples too small to draw make it duller instead.
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.,.94,.82), smoothstep(.35, .7, vnoise(vObj*.014 + 7.)));
        diffuseColor.rgb *= 1. - .22*dimple(vFoil)*keep;
        roughnessFactor += .12*(1. - keep);
#endif`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#if FINISH == 11\nmetalnessFactor *= bare;\n#endif')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#if FINISH == 8
        {
          float e = .3;
          vec3 g = (vec3(detail(vObj+vec3(e,0,0)), detail(vObj+vec3(0,e,0)), detail(vObj+vec3(0,0,e))) - d0) / e;
          vec3 bent = normalMatrix * g * .01;
          float h = dimple(vFoil);
          vec2 slope = (vec2(dimple(vFoil+vec2(.1,0)), dimple(vFoil+vec2(0,.1))) - h) / .1 * uBump * keep;
          vec3 qx = dFdx(-vViewPosition), qy = dFdy(-vViewPosition), px1 = cross(qy, normal), px0 = cross(normal, qx);
          vec2 sx = dFdx(vFoil), sy = dFdy(vFoil);
          vec3 T = px1*sx.x + px0*sy.x, B = px1*sx.y + px0*sy.y;
          float big = max(dot(T,T), dot(B,B));
          if (big > 0.) normal = normalize(normal - bent - (T*slope.x + B*slope.y) * inversesqrt(big) * faceDirection);
        }
#else
        if (keep > 0.) {
          float e = .06;
          vec3 g = vec3(detail(vObj+vec3(e,0,0)), detail(vObj+vec3(0,e,0)), detail(vObj+vec3(0,0,e))) - d0;
          normal = normalize(normal - normalMatrix * g / e * uBump * keep * .05);
        }
#endif`);
  };
  m.customProgramCacheKey = () => `metal${finish}`;
  return m;
}

export const MATERIALS = {
  pistonCrown: metal({ color: 0x8d8781, rough: 0.36, finish: 0, bump: 0.02, grime: 0.3 }),
  piston: metal({ color: 0xa6a5a3, rough: 0.27, finish: 2, bump: 0.018 }),
  skirt: metal({ color: 0x1b1c1e, rough: 0.5, metalness: 0.35, finish: 2, bump: 0.03 }),
  ring: metal({ color: 0x3d4046, rough: 0.2, finish: 2, bump: 0.01 }),
  pin: metal({ color: 0x17181b, rough: 0.13, metalness: 0.75, finish: 3, bump: 0.004, grime: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.12 }),
  titanium: metal({ color: 0x9b948b, rough: 0.34, finish: 0, bump: 0.03 }),
  crank: metal({ color: 0x74777c, rough: 0.33, finish: 0, bump: 0.025, grime: 0.18 }),
  journal: metal({ color: 0xc9cbce, rough: 0.12, finish: 3, bump: 0.006, grime: 0.05 }),
  bearing: metal({ color: 0xb07a4b, rough: 0.3, finish: 3, bump: 0.01 }),
  bolt: metal({ color: 0x2a2b2e, rough: 0.34, finish: 0, bump: 0.02 }),
  valveIn: metal({ color: 0xb5b3af, rough: 0.2, finish: 0, bump: 0.008 }),
  valveEx: metal({ color: 0x86837f, rough: 0.28, finish: 0, bump: 0.012, grime: 0.2 }),
  cam: metal({ color: 0xb9bbbf, rough: 0.15, finish: 3, bump: 0.008, grime: 0.08 }),
  dlc: metal({ color: 0x1f2023, rough: 0.2, metalness: 0.7, finish: 0, bump: 0.006, grime: 0.08 }),
  cast: metal({ color: 0xa2a4a7, rough: 0.5, finish: 1, bump: 0.065, grime: 0.1 }),
  cut: metal({ color: 0xb9bcbf, rough: 0.3, finish: 4, bump: 0.012, grime: 0.06 }),
  liner: metal({ color: 0x9fa3a8, rough: 0.2, finish: 5, bump: 0.012, grime: 0.1 }),
  port: metal({ color: 0x77797b, rough: 0.5, finish: 1, bump: 0.05, side: THREE.DoubleSide }),
  seat: metal({ color: 0xa8794a, rough: 0.26, finish: 0, bump: 0.01 }),
  ceramic: metal({ color: 0xe9e6de, rough: 0.22, metalness: 0, finish: 0, bump: 0.004, grime: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
  carbon: metal({ color: 0x3a3c40, rough: 0.4, metalness: 0.6, finish: 9, bump: 0.0, grime: 0.02, clearcoat: 0.7, clearcoatRoughness: 0.09 }),
  inconel: metal({ color: 0x6b6b6c, rough: 0.31, finish: 7, bump: 0.012, grime: 0.05 }),
  castIron: metal({ color: 0x5a5b5e, rough: 0.5, finish: 1, bump: 0.07, grime: 0.1 }),
  cover: metal({ color: 0xb4b7ba, rough: 0.4, finish: 0, bump: 0.02, grime: 0.03 }),
  frame: metal({ color: 0xd3d5d8, rough: 0.24, finish: 0, bump: 0.012, grime: 0.05 }),
  foil: metal({ color: 0xd2d0ca, rough: 0.23, finish: 8, bump: 0.55, grime: 0.06 }),
  billet: metal({ color: 0xc4c7ca, rough: 0.2, finish: 0, bump: 0.008, grime: 0.05 }),
  wheelHot: metal({ color: 0x77777a, rough: 0.34, finish: 0, bump: 0.02, grime: 0.1 }),
  hose: metal({ color: 0x3a3c40, rough: 0.6, metalness: 0.15, finish: 6, bump: 0, grime: 0.05 }),
  rubber: metal({ color: 0x1c1d1f, rough: 0.62, metalness: 0, finish: 0, bump: 0.02, grime: 0.08 }),
  sleeve: metal({ color: 0x8f9296, rough: 0.55, metalness: 0.2, finish: 6, bump: 0, grime: 0.05 }),
  fitting: metal({ color: 0x2456a6, rough: 0.27, finish: 0, bump: 0.008, grime: 0.05 }),
  steel: metal({ color: 0xa9adb1, rough: 0.26, finish: 2, bump: 0.02 }),
  orange: metal({ color: 0xd44205, rough: 0.42, metalness: 0, finish: 0, bump: 0.02, grime: 0.1 }),
  copper: metal({ color: 0xc87345, rough: 0.27, finish: 0, bump: 0.01, grime: 0.12 }),
  laminated: metal({ color: 0x9297a0, rough: 0.42, finish: 3, bump: 0.06, grime: 0.06 }),
  magnet: metal({ color: 0x55585f, rough: 0.32, finish: 0, bump: 0.01, grime: 0.08 }),
  board: metal({ color: 0x0c3d29, rough: 0.42, metalness: 0.15, finish: 0, bump: 0.006, grime: 0.08 }),
  pouch: metal({ color: 0xaeb2b8, rough: 0.4, metalness: 0.75, finish: 0, bump: 0.03, grime: 0.08 }),
  plastic: metal({ color: 0xcfc6a8, rough: 0.5, metalness: 0, finish: 0, bump: 0.01, grime: 0.06 }),
  seal: metal({ color: 0xa8231a, rough: 0.6, metalness: 0, finish: 0, bump: 0.02, grime: 0.1 }),
  fins: metal({ color: 0xa7abaf, rough: 0.42, finish: 10, bump: 0.01, grime: 0.1 }),
  livery: metal({ color: 0x2e3136, rough: 0.36, metalness: 0.45, finish: 11, bump: 0, grime: 0.015, clearcoat: 1, clearcoatRoughness: 0.05 }),
  tyre: metal({ color: 0x141416, rough: 0.78, metalness: 0, finish: 0, bump: 0.02, grime: 0.12 }),
  rim: metal({ color: 0x3a3c40, rough: 0.36, metalness: 0.9, finish: 0, bump: 0.012, grime: 0.08 }),
  shade: metal({ color: 0x202226, rough: 0.42, metalness: 0.3, finish: 0, bump: 0.004, grime: 0.05 }),
  brake: metal({ color: 0x2f3033, rough: 0.55, metalness: 0.25, finish: 1, bump: 0.02, grime: 0.12 }),
  fabric: metal({ color: 0x232529, rough: 0.85, metalness: 0, finish: 1, bump: 0.05, grime: 0.08 }),
  screen: metal({ color: 0x05070a, rough: 0.1, metalness: 0, finish: 0, bump: 0, grime: 0, emissive: 0x123a52, emissiveIntensity: 0.6, clearcoat: 1, clearcoatRoughness: 0.03 }),
  wood: metal({ color: 0x2c2320, rough: 0.6, metalness: 0, finish: 3, bump: 0.02, grime: 0.2 }),
  lamp: metal({ color: 0xc01010, rough: 0.25, metalness: 0, finish: 0, bump: 0, grime: 0.02, emissive: 0x9a0000, emissiveIntensity: 0.7, clearcoat: 1, clearcoatRoughness: 0.1 }),
  sign: metal({ color: 0xf0b800, rough: 0.45, metalness: 0, finish: 0, bump: 0, grime: 0.02 }),
};

const FACTORY = new Map();
/** Same material with a glow, for the selected part. */
export const highlighted = (m) => {
  if (!FACTORY.has(m)) {
    const c = m.clone();
    c.onBeforeCompile = m.onBeforeCompile;
    c.customProgramCacheKey = m.customProgramCacheKey;
    c.defines = { ...m.defines };
    c.emissive = new THREE.Color(0xff5a1f);
    c.emissiveIntensity = 0.05;
    c.clippingPlanes = m.clippingPlanes;
    FACTORY.set(m, c);
  }
  return FACTORY.get(m);
};

// Section colours are chosen to tell neighbours apart: light castings, blue-grey steel, warm titanium.
const CUT_TINT = new Map([
  [MATERIALS.cast, 0xb9b7b0], [MATERIALS.liner, 0x6d7f90], [MATERIALS.crank, 0x5f6b78], [MATERIALS.journal, 0x5f6b78],
  [MATERIALS.piston, 0x7f8c99], [MATERIALS.pistonCrown, 0x7f8c99], [MATERIALS.titanium, 0xa08a68], [MATERIALS.cam, 0x6f7c8a],
  [MATERIALS.steel, 0x7d8791], [MATERIALS.castIron, 0x5d5f66], [MATERIALS.cover, 0x8d9299], [MATERIALS.frame, 0xc9ccd0], [MATERIALS.foil, 0xc4b48e], [MATERIALS.carbon, 0x33363b],
  [MATERIALS.billet, 0x98a6b3], [MATERIALS.wheelHot, 0x8f9098], [MATERIALS.pin, 0x3c434c],
  [MATERIALS.laminated, 0x7f8894], [MATERIALS.copper, 0xc07a4c], [MATERIALS.fins, 0x45494e],
  [MATERIALS.livery, 0x4a4e55], [MATERIALS.tyre, 0x26272a], [MATERIALS.fabric, 0x35373c], [MATERIALS.rim, 0x8f959c],
]);
const CAPS = new Map();
/** Freshly cut face of a material, for section views. */
export const cutFace = (m) => {
  if (!CAPS.has(m)) {
    const c = metal({ color: CUT_TINT.get(m) ?? m.color.clone().multiplyScalar(0.8), rough: 0.5, metalness: 0.55, finish: 3, bump: 0, grime: 0.03, side: THREE.DoubleSide, envMapIntensity: 0.75 });
    Object.assign(c, {
      stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc,
      stencilFail: THREE.ZeroStencilOp, stencilZFail: THREE.ZeroStencilOp, stencilZPass: THREE.ZeroStencilOp,
    });
    CAPS.set(m, c);
  }
  return CAPS.get(m);
};
export const setClipping = (planes) => {
  for (const m of [...Object.values(MATERIALS), ...FACTORY.values()]) { m.clippingPlanes = planes; m.clipShadows = true; }
};
