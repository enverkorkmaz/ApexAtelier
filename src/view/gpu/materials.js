// The same metals as ../materials.js for the WebGPU renderer: identical numbers, detail rewritten in WGSL.
import * as THREE from 'three/webgpu';
import { LIVERY, GRAIN } from '../materials.js';
import { uniform, wgslFn, texture3D, sampler, positionGeometry, fwidth, float, vec3, vec4, normalViewGeometry, positionView, uv, faceDirection, modelNormalMatrix, cameraViewMatrix, materialColor, max, mix } from 'three/tsl';

// WGSL functions cannot see a texture by themselves, so each one that needs the grain is handed it: GRAIN_IN, GRAIN_ON.
const GRAIN_IN = 'grain: texture_3d<f32>, blend: sampler', GRAIN_ON = 'grain, blend';
const grainMap = texture3D(GRAIN), grains = { grain: grainMap, blend: sampler(grainMap) };
const noise = wgslFn(`
fn vnoise(p: vec3f, ${GRAIN_IN}) -> f32 {
  let i = floor(p); let f = p - i;
  return textureSampleLevel(grain, blend, (i + f * f * (3. - 2. * f) + .5) / 64., 0.).r;
}`);

const PATTERN = [
  'return vnoise(p * 4., grain, blend);',
  'return vnoise(p * 1.6, grain, blend) * .6 + vnoise(p * 3.7, grain, blend) * .4;',
  'return vnoise(vec3f(p.x * .35, p.y * 7., p.z * .35), grain, blend);',
  'return vnoise(vec3f(p.x * .5, p.y * .5, p.z * 9.), grain, blend);',
  'return vnoise(vec3f(p.x * 5., p.y * .5, p.z * 5.), grain, blend);',
  'let a = atan2(p.z, p.x) * 12.; return .5 + .25 * (sin(p.y * 3.2 + a) + sin(p.y * 3.2 - a));',
  `let w = vec2f(p.x + p.y, p.z) / 4.5; let s = floor(w.x) + floor(w.y); let k = s - 4. * floor(s / 4.);
   if (k < 2.) { return .5 + .5 * sin(fract(w.x) * 3.1416); } return .35 * sin(fract(w.y) * 3.1416);`,
  'return vnoise(p * 4., grain, blend);',
  'return vnoise(p * .16, grain, blend) * .7 + vnoise(p * .4, grain, blend) * .3;',
  `let w = vec2f(p.x + p.y, p.z) / 5.; let s = floor(w.x) + floor(w.y); let k = s - 4. * floor(s / 4.);
   if (k < 2.) { return .55 + .45 * sin(fract(w.x) * 3.1416); } return .4 * sin(fract(w.y) * 3.1416);`,
  'return smoothstep(.45, .8, abs(fract(p.x / 1.7) - .5) * 2.);',
  `let w = vec2f(p.x + p.y, p.z) / 6.; let s = floor(w.x) + floor(w.y); let k = s - 4. * floor(s / 4.);
   if (k < 2.) { return .5 + .3 * sin(fract(w.x) * 3.1416); } return .4 * sin(fract(w.y) * 3.1416);`,
];
/** Paint on the bodywork: x orange, y white. */
const livery = wgslFn(`
fn livery(p: vec3f) -> vec2f {
  ${LIVERY.map(([k, v]) => `let ${k} = ${v};`).join('\n  ')}
  let d = vec2f(orange, white);
  return clamp(d / max(fwidth(d), vec2f(1e-4)) + .5, vec2f(0.), vec2f(1.));
}`);
const coat = wgslFn(`
fn coat(base: vec3f, d: f32, keep: f32, paint: vec2f) -> vec3f {
  let c = mix(base * (1. + 1.1 * (d - .4) * keep), vec3f(.8, .115, .006), paint.x);
  return mix(c, vec3f(.62, .63, .64), paint.y);
}`);
// Embossed foil, see ../materials.js. s is mm along and around the pipe.
const dimple = wgslFn(`
fn dimple(q: vec2f) -> f32 {
  let s = q / 4.2; let row = floor(s.y); let c = vec2f(fract(s.x + .5 * (row - 2. * floor(row / 2.))), fract(s.y)) - .5;
  return smoothstep(.5, .08, length(c));
}`);
const foilTint = wgslFn(`
fn foilTint(base: vec3f, p: vec3f, s: vec2f, keep: f32, ${GRAIN_IN}) -> vec3f {
  return base * mix(vec3f(1.), vec3f(1.,.94,.82), smoothstep(.35, .7, vnoise(p * .014 + 7., grain, blend))) * (1. - .22 * dimple(s) * keep);
}`, [noise, dimple]);
const foilNormal = wgslFn(`
fn foilNormal(n: vec3f, bent: vec3f, s: vec2f, sx: vec2f, sy: vec2f, qx: vec3f, qy: vec3f, bump: f32, face: f32) -> vec3f {
  let slope = (vec2f(dimple(s + vec2f(.1, 0.)), dimple(s + vec2f(0., .1))) - dimple(s)) / .1 * bump;
  let a = cross(qy, n); let b = cross(n, qx);
  let T = a * sx.x + b * sy.x; let B = a * sx.y + b * sy.y;
  let big = max(dot(T, T), dot(B, B));
  if (big <= 0.) { return n; }
  return normalize(n - bent - (T * slope.x + B * slope.y) * inverseSqrt(big) * face);
}`, [dimple]);
const SURFACE = PATTERN.map((body, finish) => {
  const detail = wgslFn(`fn detail${finish}(p: vec3f, ${GRAIN_IN}) -> f32 { ${body} }`, [noise]);
  // xyz: slope of the detail, w: detail height.
  const slope = wgslFn(`
fn slope${finish}(p: vec3f, keep: f32, ${GRAIN_IN}) -> vec4f {
  let d = detail${finish}(p, ${GRAIN_ON});
  if (keep <= 0.) { return vec4f(0., 0., 0., d); }
  let e = ${finish === 8 ? '.3' : '.06'};
  return vec4f((vec3f(detail${finish}(p + vec3f(e,0,0), ${GRAIN_ON}), detail${finish}(p + vec3f(0,e,0), ${GRAIN_ON}), detail${finish}(p + vec3f(0,0,e), ${GRAIN_ON})) - d) / e, d);
}`, [detail]);
  const tint = wgslFn(`
fn tint${finish}(base: vec3f, p: vec3f, d: f32, wear: f32, keep: f32, grime: f32, ${GRAIN_IN}) -> vec3f {
  var c = base * (1. - grime * wear);
  ${finish === 6 ? 'c *= .55 + .9 * d * keep;' : ''}
  ${finish === 9 ? 'c *= 1. + 1.25 * (d - .5) * keep;' : ''}
  ${finish === 10 ? 'c *= mix(.36, .07 + .9 * d, keep);' : ''}
  ${finish === 7 ? `c *= mix(vec3f(1.04,1.,.95), vec3f(.88,.91,.97), smoothstep(.3, .7, vnoise(p * .012 + 3., grain, blend)));` : ''}
  return c;
}`, [noise]);
  return { slope, tint };
});

const made = new Map();
/** Node version of a metal from ../materials.js. */
export function toNode(m) {
  if (made.has(m)) return made.get(m);
  const spec = m.userData.metal;
  const Type = m.clearcoat > 0 ? THREE.MeshPhysicalNodeMaterial : THREE.MeshStandardNodeMaterial;
  const n = new Type();
  for (const k of ['side', 'metalness', 'roughness', 'envMapIntensity', 'emissiveIntensity', 'stencilWrite', 'stencilRef', 'stencilFunc', 'stencilFail', 'stencilZFail', 'stencilZPass']) n[k] = m[k];
  if (m.clearcoat > 0) { n.clearcoat = m.clearcoat; n.clearcoatRoughness = m.clearcoatRoughness; }
  n.color.copy(m.color); n.emissive.copy(m.emissive);
  if (spec) {
    const { slope, tint } = SURFACE[spec.finish];
    const p = positionGeometry, bump = uniform(spec.bump), grime = uniform(spec.grime);
    const keep = spec.finish === 8 ? float(1) : float(1).sub(fwidth(p).length().mul(spec.finest).smoothstep(0.12, 0.42)).toVar();
    const s = slope({ p, keep, ...grains }).toVar(), d = s.w;
    const wear = noise({ p: p.mul(0.09), ...grains }).mul(0.65).add(noise({ p: p.mul(0.31), ...grains }).mul(0.35)).toVar();
    n.colorNode = vec4(tint({ base: materialColor, p, d, wear, keep, grime, ...grains }), 1);
    let rough = uniform(m.roughness).add(d.sub(0.5).mul(0.1).mul(keep)).add(wear.sub(0.5).mul(grime).mul(1.6)).clamp(0.06, 1);
    if (spec.finish === 6) rough = rough.add(float(0.5).sub(d).mul(0.25).mul(keep));
    if (spec.finish === 9) rough = rough.add(float(0.5).sub(d).mul(0.3).mul(keep));
    if (spec.finish === 11) {
      const paint = livery({ p }).toVar(), bare = float(1).sub(max(paint.x, paint.y));
      n.colorNode = vec4(coat({ base: tint({ base: materialColor, p, d, wear, keep, grime, ...grains }), d, keep, paint }), 1);
      n.metalnessNode = uniform(m.metalness).mul(bare);
      rough = mix(float(0.34), rough.add(float(0.5).sub(d).mul(0.2).mul(keep)), bare);
    }
    n.roughnessNode = rough;
    if (spec.finish === 8) {
      const at = uv().toVar(), near = float(1).sub(fwidth(at).length().mul(spec.finest).smoothstep(0.2, 0.5)).toVar();
      n.colorNode = vec4(foilTint({ base: materialColor.mul(float(1).sub(grime.mul(wear))), p, s: at, keep: near, ...grains }), 1);
      n.roughnessNode = rough.add(float(1).sub(near).mul(0.12));
      n.normalNode = foilNormal({ n: normalViewGeometry.mul(faceDirection), bent: cameraViewMatrix.mul(vec4(modelNormalMatrix.mul(s.xyz), 0)).xyz.mul(0.01),
        s: at, sx: at.dFdx(), sy: at.dFdy(), qx: positionView.dFdx(), qy: positionView.dFdy(), bump: bump.mul(near), face: faceDirection });
    } else n.normalNode = normalViewGeometry.mul(faceDirection).sub(cameraViewMatrix.mul(vec4(modelNormalMatrix.mul(s.xyz), 0)).xyz.mul(bump).mul(keep).mul(0.05)).normalize();
  }
  made.set(m, n);
  return n;
}
