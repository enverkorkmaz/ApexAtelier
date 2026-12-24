// The burning gas of ../flame.js for WebGPU. Same march, same numbers.
import * as THREE from 'three/webgpu';
import { Fn, mrt, uniform, wgslFn, vec4, positionGeometry, cameraPosition, modelWorldMatrix, modelWorldMatrixInverse, modelViewMatrix, cameraProjectionMatrix, screenCoordinate } from 'three/tsl';
import { SPEC, RAD } from '../../core/spec.js';
import { BORE, TOP } from '../flame.js';

const enter = wgslFn(`
fn gasEnter(o: vec3f, d: vec3f, crown: f32, so: f32, sd: f32) -> vec2f {
  let a = dot(d.xz, d.xz); let b = dot(o.xz, d.xz); let c = dot(o.xz, o.xz) - ${(BORE * BORE).toFixed(2)};
  let q = b * b - a * c; if (q < 0.) { return vec2f(1., 0.); }
  let h = sqrt(q);
  let ya = (crown - o.y) / d.y; let yb = (${TOP.toFixed(2)} - o.y) / d.y;
  var t0 = max(max((-b - h) / a, 0.), min(ya, yb)); var t1 = min((-b + h) / a, max(ya, yb));
  if (abs(sd) > 1e-9) { let ts = -so / sd; if (sd > 0.) { t0 = max(t0, ts); } else { t1 = min(t1, ts); } }
  else if (so < 0.) { return vec2f(1., 0.); }
  return vec2f(t0, t1);
}`);
const fbm = wgslFn(`
fn gasFbm(p: vec3f) -> f32 { return gasNoise(p) * .55 + gasNoise(p * 2.1 + 7.) * .29 + gasNoise(p * 4.3 + 19.) * .16; }`, [wgslFn(`
fn gasNoise(x: vec3f) -> f32 {
  let i = floor(x); var f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(gasHash(i), gasHash(i + vec3f(1,0,0)), f.x), mix(gasHash(i + vec3f(0,1,0)), gasHash(i + vec3f(1,1,0)), f.x), f.y),
             mix(mix(gasHash(i + vec3f(0,0,1)), gasHash(i + vec3f(1,0,1)), f.x), mix(gasHash(i + vec3f(0,1,1)), gasHash(i + vec3f(1,1,1)), f.x), f.y), f.z);
}`, [wgslFn(`
fn gasHash(q: vec3f) -> f32 { var p = fract(q * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }`)])]);
const burn = wgslFn(`
fn gasBurn(o: vec3f, d: vec3f, t: vec2f, pixel: vec2f, fresh: vec3f, radius: f32, heat: f32, spark: f32, haze: f32, seed: f32, through: f32) -> vec4f {
  let stepLen = (t.y - t.x) / 26.;
  let jitter = fract(sin(dot(pixel, vec2f(12.9898, 78.233))) * 43758.5453);
  var light = vec3f(0.); let plug = vec3f(0., ${(TOP - 1.7).toFixed(2)}, 0.); var clear = 1.;
  for (var i = 0; i < 26; i++) {
    let p = o + d * (t.x + (f32(i) + jitter) * stepLen);
    if (p.y > ${SPEC.deckHeight.toFixed(1)} + (40. - abs(p.x)) * ${Math.tan(SPEC.intake.tilt * RAD).toFixed(4)}) { continue; }
    let n = gasFbm(p * .13 + vec3f(seed * .6, -seed, seed * .35));
    let m = smoothstep(.3, .68, n);
    let r = length((p - plug) * vec3f(1., .55, 1.));
    let front = radius * (.72 + .56 * n);
    let inside = 1. - smoothstep(front - 5., front, r);
    let x = (r - front + 2.) / 2.6;
    let edge = exp(-x * x) * step(.5, radius);
    let temp = heat * (.3 + .85 * m);
    var fire = mix(vec3f(.9, .1, .012), vec3f(1., .42, .07), smoothstep(.22, .55, temp));
    fire = mix(fire, vec3f(1., .86, .55), smoothstep(.55, 1.05, temp));
    let soft = mix(1., 1. - smoothstep(.25, .98, length(p.xz) / 39.4), through);
    let dens = inside * (.012 + .055 * m) * smoothstep(0., .25, heat) * soft;
    let glow = edge * heat * .05 * soft;
    let s = spark * exp(-dot(p - plug, p - plug) / 14.);
    let mist = haze * (1. - inside) * (.5 + n);
    let k = dens + glow + mist + s;
    let e = fire * (dens * (.45 + 2.1 * temp * temp) + glow * 1.6) + fresh * mist + vec3f(.75, .85, 1.) * s * 5.;
    let keep = exp(-k * stepLen);
    light += clear * e * (1. - keep) / max(k, 1e-5);
    clear *= keep;
  }
  return vec4f(light, (1. - clear) * mix(1., .3, through));
}`, [fbm]);

/** Blended with zero alpha: keeps the normals and motion already written behind a transparent layer. */
export const UNTOUCHED = mrt({ surface: vec4(0), velocity: vec4(0) });

/** Same `uniforms` as the WebGL material, so ../flame.js drives both. */
export function flameMaterial() {
  const m = new THREE.NodeMaterial();
  Object.assign(m, { side: THREE.BackSide, transparent: true, depthWrite: false, lights: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const u = m.uniforms = {
    cut: uniform(new THREE.Vector4(0, 0, 0, 1)), fresh: uniform(new THREE.Color()),
    crown: uniform(0), radius: uniform(0), heat: uniform(0), spark: uniform(0), haze: uniform(0), seed: uniform(0), gain: uniform(1), through: uniform(0),
  };
  const o = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz.toVar();
  const d = positionGeometry.sub(o).normalize().toVar();
  const so = u.cut.xyz.dot(modelWorldMatrix.mul(vec4(o, 1)).xyz).add(u.cut.w), sd = u.cut.xyz.dot(modelWorldMatrix.mul(vec4(d, 0)).xyz);
  const t = enter({ o, d, crown: u.crown, so, sd }).toVar();
  m.outputNode = Fn(() => {
    t.y.lessThanEqual(t.x).discard();
    return burn({ o, d, t, pixel: screenCoordinate.xy, fresh: u.fresh, radius: u.radius, heat: u.heat, spark: u.spark, haze: u.haze, seed: u.seed, through: u.through }).mul(u.gain);
  })();
  m.mrtNode = UNTOUCHED;
  const e = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(o.add(d.mul(t.x)), 1));
  m.depthNode = u.through.greaterThan(0.5).select(0, e.z.div(e.w).clamp(0, 1));
  return m;
}
