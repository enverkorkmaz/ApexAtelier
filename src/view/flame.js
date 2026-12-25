// The burning gas in one cylinder: a small ray-marched volume, cut by the section plane like the metal.
// A view aid, not a part.
import * as THREE from 'three';
import { SPEC, RAD, roofHeight } from '../core/spec.js';
import { strokeName, crownHeight, wrap } from '../core/kinematics.js';
import { combustion } from '../core/combustion.js';

export const BORE = SPEC.bore / 2 - 0.6, TOP = roofHeight(0) + 0.5;
const R = BORE, LOW = crownHeight(180) - 1;
const FRESH = { intake: [0.16, 0.4, 0.9], compression: [0.2, 0.45, 0.85], power: [0.2, 0.45, 0.85], exhaust: [0.32, 0.25, 0.2] };

const vertexShader = `
varying vec3 vP; varying vec3 vEye;
void main(){
  vP = position;
  vEye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}`;
const fragmentShader = `
varying vec3 vP; varying vec3 vEye;
uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix;
uniform vec4 cut; uniform vec3 fresh;
uniform float crown, radius, heat, spark, haze, seed, gain, through;
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){
  vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ return noise(p) * .55 + noise(p * 2.1 + 7.) * .29 + noise(p * 4.3 + 19.) * .16; }
void main(){
  vec3 o = vEye, d = normalize(vP - vEye);
  // Ray against the bore, the crown, the roof and the section plane.
  float a = dot(d.xz, d.xz), b = dot(o.xz, d.xz), c = dot(o.xz, o.xz) - ${(R * R).toFixed(2)};
  float h = b * b - a * c; if (h < 0.) discard; h = sqrt(h);
  float t0 = max((-b - h) / a, 0.), t1 = (-b + h) / a;
  float ya = (crown - o.y) / d.y, yb = (${TOP.toFixed(2)} - o.y) / d.y;
  t0 = max(t0, min(ya, yb)); t1 = min(t1, max(ya, yb));
  float so = dot(cut.xyz, (modelMatrix * vec4(o, 1.)).xyz) + cut.w, sd = dot(cut.xyz, mat3(modelMatrix) * d);
  if (abs(sd) > 1e-9) { float ts = -so / sd; if (sd > 0.) t0 = max(t0, ts); else t1 = min(t1, ts); }
  else if (so < 0.) discard;
  if (t1 <= t0) discard;
  float stepLen = (t1 - t0) / 26.;
  float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  vec3 light = vec3(0.), plug = vec3(0., ${(TOP - 1.7).toFixed(2)}, 0.);
  float clear = 1.;
  for (int i = 0; i < 26; i++) {
    vec3 p = o + d * (t0 + (float(i) + jitter) * stepLen);
    if (p.y > ${SPEC.deckHeight.toFixed(1)} + (40. - abs(p.x)) * ${Math.tan(SPEC.intake.tilt * RAD).toFixed(4)}) continue;
    float n = fbm(p * .13 + vec3(seed * .6, -seed, seed * .35));
    float m = smoothstep(.3, .68, n);
    // The front spreads sideways; the chamber is flat, so distance along the bore counts less.
    float r = length((p - plug) * vec3(1., .55, 1.));
    float front = radius * (.72 + .56 * n);
    float inside = 1. - smoothstep(front - 5., front, r);
    float edge = exp(-pow((r - front + 2.) / 2.6, 2.)) * step(.5, radius);
    float temp = heat * (.3 + .85 * m);
    vec3 fire = mix(vec3(.9, .1, .012), vec3(1., .42, .07), smoothstep(.22, .55, temp));
    fire = mix(fire, vec3(1., .86, .55), smoothstep(.55, 1.05, temp));
    float dens = inside * (.012 + .055 * m) * smoothstep(0., .25, heat);
    float glow = edge * heat * .05;
    float s = spark * exp(-dot(p - plug, p - plug) / 14.);
    // Seen through closed metal the volume has no hard outline.
    float soft = mix(1., 1. - smoothstep(.25, .98, length(p.xz) / 39.4), through);
    dens *= soft; glow *= soft;
    float mist = haze * (1. - inside) * (.5 + n);
    float k = dens + glow + mist + s;
    vec3 e = (fire * (dens * (.45 + 2.1 * temp * temp) + glow * 1.6) + fresh * mist + vec3(.75, .85, 1.) * s * 5.);
    float keep = exp(-k * stepLen);
    light += clear * e * (1. - keep) / max(k, 1e-5);
    clear *= keep;
  }
  float show = gain;
  gl_FragColor = vec4(light * show, (1. - clear) * show * mix(1., .3, through));
  if (gl_FragColor.a < .002) discard;
  vec4 e = projectionMatrix * modelViewMatrix * vec4(o + d * t0, 1.);
  gl_FragDepth = through > .5 ? 0. : clamp(e.z / e.w * .5 + .5, 0., 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const shape = new THREE.CylinderGeometry(R + 0.3, R + 0.3, TOP - LOW, 48).translate(0, (TOP + LOW) / 2, 0);
const material = new THREE.ShaderMaterial({
  vertexShader, fragmentShader, side: THREE.BackSide, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: {
    cut: { value: new THREE.Vector4(0, 0, 0, 1) }, fresh: { value: new THREE.Color() },
    crown: { value: 0 }, radius: { value: 0 }, heat: { value: 0 }, spark: { value: 0 }, haze: { value: 0 },
    seed: { value: 0 }, gain: { value: 1 }, through: { value: 0 },
  },
});

/** Flames for a whole engine, sharing one light that follows the hottest cylinder. */
export function createFlames(root) {
  const light = new THREE.PointLight(0xff8a3a, 0, 1.1, 2);
  light.userData.aid = true;
  root.add(light);
  const list = [], at = new THREE.Vector3();
  let on = true, gain = 1, through = false, clear = () => 1, best = 0, size = 1;
  return {
    /**
     * shown: draw it. gain 0..1 calms fast playback. through: glow through closed metal, and
     * clear(mesh) says how much of it nothing else hides, 0..1. size: how small the engine is drawn in the scene.
     */
    set(v) { on = v.shown ?? on; gain = v.gain ?? gain; through = v.through ?? through; clear = v.clear ?? clear; if (v.size) { size = v.size; light.distance = 1.1 * size; } },
    begin() { best = 0; light.intensity = 0; },
    add(parent) {
      const mesh = new THREE.Mesh(shape, material.clone());
      mesh.name = 'gas'; mesh.userData.aid = true; mesh.raycast = () => {};
      mesh.renderOrder = 5000; mesh.castShadow = false;
      parent.add(mesh); list.push(mesh);
      return (deg, assembled) => {
        const a = wrap(deg), c = combustion(a), stroke = strokeName(a);
        mesh.visible = on && assembled && !(through && c.heat < 0.02 && c.spark < 0.02);
        if (!mesh.visible) return;
        const u = mesh.material.uniforms; // looked up here because the WebGPU view swaps the material
        u.crown.value = crownHeight(a) + 0.4;
        u.radius.value = c.radius; u.heat.value = c.heat; u.spark.value = c.spark;
        u.haze.value = through ? 0 : 0.0018;
        u.fresh.value.setRGB(...FRESH[stroke]);
        u.seed.value = a * 0.035;
        u.gain.value = gain * (through ? 0.9 * clear(mesh) : 1);
        u.through.value = through ? 1 : 0;
        const power = c.burnt * c.heat;
        if (!through && power > best) {
          best = power;
          light.intensity = 2.6 * power * gain * size * size;
          at.set(0, (u.crown.value + TOP) / 2, 0);
          for (let o = parent; o && o !== root; o = o.parent) { o.updateMatrix(); at.applyMatrix4(o.matrix); }
          light.position.copy(at);
        }
      };
    },
  };
}
