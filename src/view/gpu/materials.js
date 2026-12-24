// The same metals as ../materials.js for the WebGPU renderer: identical numbers, detail rewritten in WGSL.
import * as THREE from 'three/webgpu';
import { uniform, wgslFn, positionGeometry, fwidth, float, vec3, vec4, normalViewGeometry, faceDirection, modelNormalMatrix, cameraViewMatrix, materialColor } from 'three/tsl';

const noise = wgslFn(`
fn vnoise(p: vec3f) -> f32 {
  let i = floor(p); var f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3f(1,0,0)), f.x), mix(h31(i + vec3f(0,1,0)), h31(i + vec3f(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3f(0,0,1)), h31(i + vec3f(1,0,1)), f.x), mix(h31(i + vec3f(0,1,1)), h31(i + vec3f(1,1,1)), f.x), f.y), f.z);
}`, [wgslFn(`
fn h31(q: vec3f) -> f32 { var p = fract(q * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)]);

const PATTERN = [
  'return vnoise(p * 4.);',
  'return vnoise(p * 1.6) * .6 + vnoise(p * 3.7) * .4;',
  'return vnoise(vec3f(p.x * .35, p.y * 7., p.z * .35));',
  'return vnoise(vec3f(p.x * .5, p.y * .5, p.z * 9.));',
  'return vnoise(vec3f(p.x * 5., p.y * .5, p.z * 5.));',
  'let a = atan2(p.z, p.x) * 12.; return .5 + .25 * (sin(p.y * 3.2 + a) + sin(p.y * 3.2 - a));',
  `let w = vec2f(p.x + p.y, p.z) / 4.5; let s = floor(w.x) + floor(w.y); let k = s - 4. * floor(s / 4.);
   if (k < 2.) { return .5 + .5 * sin(fract(w.x) * 3.1416); } return .35 * sin(fract(w.y) * 3.1416);`,
  'return vnoise(p * 4.);',
];
const SURFACE = PATTERN.map((body, finish) => {
  const detail = wgslFn(`fn detail${finish}(p: vec3f) -> f32 { ${body} }`, [noise]);
  // xyz: slope of the detail, w: detail height.
  const slope = wgslFn(`
fn slope${finish}(p: vec3f, keep: f32) -> vec4f {
  let d = detail${finish}(p);
  if (keep <= 0.) { return vec4f(0., 0., 0., d); }
  let e = .06;
  return vec4f((vec3f(detail${finish}(p + vec3f(e,0,0)), detail${finish}(p + vec3f(0,e,0)), detail${finish}(p + vec3f(0,0,e))) - d) / e, d);
}`, [detail]);
  const tint = wgslFn(`
fn tint${finish}(base: vec3f, p: vec3f, d: f32, wear: f32, keep: f32, grime: f32) -> vec3f {
  var c = base * (1. - grime * wear);
  ${finish === 6 ? 'c *= .55 + .9 * d * keep;' : ''}
  ${finish === 7 ? `let heat = vnoise(p * .022 + 3.) * .7 + vnoise(p * .07) * .3;
  c *= mix(mix(vec3f(1.05,.93,.76), vec3f(.92,.70,.52), smoothstep(.3, .5, heat)), vec3f(.55,.62,.86), smoothstep(.52, .72, heat));` : ''}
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
    const keep = float(1).sub(fwidth(p).length().mul(spec.finest).smoothstep(0.12, 0.42)).toVar();
    const s = slope({ p, keep }).toVar(), d = s.w;
    const wear = noise({ p: p.mul(0.09) }).mul(0.65).add(noise({ p: p.mul(0.31) }).mul(0.35)).toVar();
    n.colorNode = vec4(tint({ base: materialColor, p, d, wear, keep, grime }), 1);
    let rough = uniform(m.roughness).add(d.sub(0.5).mul(0.1).mul(keep)).add(wear.sub(0.5).mul(grime).mul(1.6)).clamp(0.06, 1);
    if (spec.finish === 6) rough = rough.add(float(0.5).sub(d).mul(0.25).mul(keep));
    n.roughnessNode = rough;
    n.normalNode = normalViewGeometry.mul(faceDirection).sub(cameraViewMatrix.mul(vec4(modelNormalMatrix.mul(s.xyz), 0)).xyz.mul(bump).mul(keep).mul(0.05)).normalize();
  }
  made.set(m, n);
  return n;
}
