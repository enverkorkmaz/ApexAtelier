// Physically based metals with procedural surface detail computed in object space (mm), so every part
// shows machining marks or casting grain without textures or UVs.
import * as THREE from 'three';

// Finest detail per finish, cycles per mm. Detail fades out before a pixel can no longer resolve it.
const FINEST = [4, 3.7, 7, 9, 5, 3, 0.35, 4];
const NOISE = /* glsl */ `
varying vec3 vObj;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);
}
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
#else
  return vnoise(p*4.);                                            // shot-peened
#endif
}`;

function metal({ color, rough, metalness = 1, finish = 0, bump = 0.05, grime = 0.12, ...rest }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness, ...rest });
  m.userData.metal = { finish, bump, grime, finest: FINEST[finish] }; // read by gpu/materials.js
  m.defines = { ...m.defines, FINISH: finish, FINEST: FINEST[finish].toFixed(1) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uBump = { value: bump };
    s.uniforms.uGrime = { value: grime };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uBump, uGrime;\nuniform mat3 normalMatrix;\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float px = length(fwidth(vObj));
        float keep = 1. - smoothstep(.12, .42, px * FINEST);
        float d0 = detail(vObj);
        float wear = vnoise(vObj * .09) * .65 + vnoise(vObj * .31) * .35;
        roughnessFactor = clamp(roughnessFactor + (d0 - .5) * .10 * keep + (wear - .5) * uGrime * 1.6, .06, 1.);
        diffuseColor.rgb *= 1. - uGrime * wear;
#if FINISH == 6
        diffuseColor.rgb *= .55 + .9*d0*keep; roughnessFactor += (.5-d0)*.25*keep;
#elif FINISH == 7
        // Heat tint of a used exhaust: straw, bronze and blue in broad bands.
        float heat = vnoise(vObj*.022 + 3.)*.7 + vnoise(vObj*.07)*.3;
        diffuseColor.rgb *= mix(mix(vec3(1.05,.93,.76), vec3(.92,.70,.52), smoothstep(.3,.5,heat)), vec3(.55,.62,.86), smoothstep(.52,.72,heat));
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (keep > 0.) {
          float e = .06;
          vec3 g = vec3(detail(vObj+vec3(e,0,0)), detail(vObj+vec3(0,e,0)), detail(vObj+vec3(0,0,e))) - d0;
          normal = normalize(normal - normalMatrix * g / e * uBump * keep * .05);
        }`);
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
  valveEx: metal({ color: 0x8f7b66, rough: 0.28, finish: 0, bump: 0.012, grime: 0.35 }),
  cam: metal({ color: 0xb9bbbf, rough: 0.15, finish: 3, bump: 0.008, grime: 0.08 }),
  dlc: metal({ color: 0x1f2023, rough: 0.2, metalness: 0.7, finish: 0, bump: 0.006, grime: 0.08 }),
  cast: metal({ color: 0x96989a, rough: 0.56, finish: 1, bump: 0.075, grime: 0.22 }),
  cut: metal({ color: 0xb9bcbf, rough: 0.3, finish: 4, bump: 0.012, grime: 0.06 }),
  liner: metal({ color: 0x9fa3a8, rough: 0.2, finish: 5, bump: 0.012, grime: 0.1 }),
  port: metal({ color: 0x77797b, rough: 0.5, finish: 1, bump: 0.05, side: THREE.DoubleSide }),
  seat: metal({ color: 0xa8794a, rough: 0.26, finish: 0, bump: 0.01 }),
  ceramic: metal({ color: 0xe9e6de, rough: 0.22, metalness: 0, finish: 0, bump: 0.004, grime: 0.05, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
  carbon: metal({ color: 0x2b2d31, rough: 0.42, metalness: 0.3, finish: 6, bump: 0.0, grime: 0.02, clearcoat: 1, clearcoatRoughness: 0.06 }),
  inconel: metal({ color: 0xa79c90, rough: 0.3, finish: 7, bump: 0.02, grime: 0.12 }),
  weld: metal({ color: 0x8f8a84, rough: 0.36, finish: 0, bump: 0.05 }),
  castIron: metal({ color: 0x6f6660, rough: 0.6, finish: 1, bump: 0.09, grime: 0.3 }),
  cover: metal({ color: 0x25272b, rough: 0.55, metalness: 0.45, finish: 1, bump: 0.09, grime: 0.1 }),
  billet: metal({ color: 0xc4c7ca, rough: 0.2, finish: 0, bump: 0.008, grime: 0.05 }),
  wheelHot: metal({ color: 0x7d746c, rough: 0.38, finish: 0, bump: 0.03, grime: 0.25 }),
  steel: metal({ color: 0xa9adb1, rough: 0.26, finish: 2, bump: 0.02 }),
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
  [MATERIALS.steel, 0x7d8791], [MATERIALS.castIron, 0x7a5f4e], [MATERIALS.cover, 0x4a4e55], [MATERIALS.carbon, 0x33363b],
  [MATERIALS.billet, 0x98a6b3], [MATERIALS.wheelHot, 0xa5764f], [MATERIALS.pin, 0x3c434c],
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
