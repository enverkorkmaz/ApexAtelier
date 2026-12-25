// Physically based metals with procedural surface detail computed in object space (mm), so every part
// shows machining marks or casting grain without textures or UVs.
import * as THREE from 'three';

// Finest detail per finish, cycles per mm. Detail fades out before a pixel can no longer resolve it.
const FINEST = [4, 3.7, 7, 9, 5, 3, 0.35, 4, 0.2, 0.2, 0.6, 0.2, 0.2, 0.7];
/**
 * Where the bodywork is painted, in car millimetres: X back, Y out, Z up. Positive is inside. Both renderers read
 * these lines, so they may only use what GLSL and WGSL write the same way.
 */
export const LIVERY = [
  ['X', '2280. - p.z'], ['Y', 'abs(p.x)'], ['Z', 'p.y + 90.'],
  // Ivory lies above one line that rises along the nose and falls along the sidepod.
  ['line', '120. + .2 * clamp(X + 1240., 0., 1240.) + .08 * clamp(X, 0., 900.) - .1 * max(X - 900., 0.)'],
  // Towards the tail it breaks up into slanted slats that get thinner.
  ['late', 'X + .9 * Z - 2290.'], ['slat', '46. - .08 * late - abs(fract(late / 90. + .5) - .5) * 90.'],
  ['onBody', 'min(max(175. - Y, X), 3300. - X)'],
  ['nose', '1.6 * Y - 1120. - X'], ['onNose', 'min(min(150. - Y, Z - 127.), -600. - X)'],
  ['fin', 'Z - 905. + .24 * (X - 1790.)'], ['onFin', 'min(180. - Y, min(X - 1800., 3330. - X))'],
  ['edge', 'min(min(min(line - 11. - Z, Z - line + 34.), 575. - late), min(onBody, X + 1100.))'],
  ['tail', 'min(X - 3985. + .35 * (Z - 600.), min(Y - 340., X - 3700.))'],
  ['tailSlat', 'min(min(5. + .05 * (X - 3700.), 160.) - abs(fract((X + .35 * Z - 4180.) / 62. + .5) - .5) * 62., min(min(X + .35 * Z - 3965., 4160. - X - .35 * Z), min(min(Y - 340., X - 3700.), max(Y - 540., 740. - Z))))'],
  ['front', 'min(X + 560. + .3 * (Z - 200.), min(min(Y - 652., 680. - Y), -350. - X))'],
  ['frontSlat', 'min(9. - abs(X + 592. + .3 * (Z - 200.)), min(min(Y - 652., 680. - Y), -350. - X))'],
  ['mirror', 'min(min(Y - 470., 690. - Y), min(Z - 640., 90. - abs(X - 960.)))'],
  ['orange', 'max(max(max(min(nose, onNose), min(fin, onFin)), max(edge, tail)), max(front, mirror))'],
  ['white', 'max(min(min(min(Z - line, slat), onBody), min(min(-20. - nose, -16. - fin), -8. - mirror)), max(frontSlat, tailSlat))'],
];
/**
 * Joints between the panels and the quarter-turn screws that hold them, in the same coordinates; WebGL only. A seam is
 * [distance across it, where it runs (positive inside)], a row of screws [across, along, spacing, where].
 */
const SEAMS = [
  ['box(vec2(X - 318., Y), vec2(272., 92.), 16.)', 'Z - 560.'], // hatch over the front suspension
  ['X - 1742. - .22 * (Z - 470.)', 'min(min(Y - 250., Z - 60.), 600. - Z)'], // front and rear half of the sidepod
  ['Z - 452. + .085 * (X - 1742.)', 'min(min(X - 1742. - .22 * (Z - 470.), 3060. - X), Y - 262. + .11 * (X - 1742.))'], // lid over the coolers
  ['X - 2640.', 'min(min(Z - 60., Y - 14.), 820. - Z)'], // tail of the cover
  ['Z - 618. + .02 * (X - 1000.)', 'min(min(X - 1492., 1786. - X), Y - 170.)'], // foot of the roll structure
];
const SCREWS = [
  ['box(vec2(X - 318., Y), vec2(272., 92.), 16.) + 13.', 'abs(X - 318.) > 251. ? Y + 34. : X + 6.', '68.', 'Z - 560.'],
  ['X - 1724. - .22 * (Z - 470.)', 'Z', '92.', 'min(min(Y - 250., Z - 90.), 560. - Z)'],
  ['Z - 438. + .085 * (X - 1742.)', 'X', '104.', 'min(min(X - 1790., 2990. - X), Y - 262. + .11 * (X - 1742.))'],
  ['X - 2624.', 'Z', '88.', 'min(min(Z - 90., Y - 20.), 780. - Z)'],
  ['X + 166.', 'Z', '104.', 'min(Y - 60., min(X + 200., 0. - X - 120.))'], // the nose's bolts
  ['Z - 792.', 'X', '74.', 'min(min(X - 3600., 3990. - X), Y - 540.)'], // rear wing on its endplates
  ['Z - 128. - .1 * (X + 1000.)', 'X', '66.', 'min(min(X + 990., -800. - X), min(Y - 646., 688. - Y))'], // front wing on its endplates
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
/**
 * Lettering for the bodywork, drawn by our own strokes: the project's name above, the season's number below.
 * Each sign is a list of lines in a box 0.62 wide and 1 high.
 */
const LETTERS = {
  A: [[[0, 1], [0.31, 0], [0.62, 1]], [[0.14, 0.68], [0.48, 0.68]]], P: [[[0, 1], [0, 0], [0.6, 0], [0.6, 0.56], [0, 0.56]]], E: [[[0.6, 0], [0, 0], [0, 1], [0.6, 1]], [[0, 0.5], [0.5, 0.5]]],
  X: [[[0, 0], [0.62, 1]], [[0.62, 0], [0, 1]]], T: [[[0, 0], [0.64, 0]], [[0.32, 0], [0.32, 1]]], L: [[[0, 0], [0, 1], [0.56, 1]]], I: [[[0.1, 0], [0.1, 1]]], R: [[[0, 1], [0, 0], [0.6, 0], [0.6, 0.54], [0, 0.54]], [[0.26, 0.54], [0.62, 1]]],
  2: [[[0, 0], [0.62, 0], [0.62, 0.5], [0, 0.5], [0, 1], [0.62, 1]]], 6: [[[0.6, 0], [0, 0], [0, 1], [0.62, 1], [0.62, 0.5], [0, 0.5]]],
};
const DECALS = (() => {
  if (typeof document === 'undefined') return new THREE.DataTexture(new Uint8Array(4), 1, 1); // the tests build shapes without a page
  const c = Object.assign(document.createElement('canvas'), { width: 2048, height: 512 }), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 512); g.strokeStyle = '#fff'; g.lineJoin = 'miter'; g.miterLimit = 3; g.lineCap = 'butt';
  const line = (text, x, y, high, wide, step) => {
    g.lineWidth = wide;
    for (const sign of text) { for (const l of LETTERS[sign] ?? []) { g.beginPath(); l.forEach(([u, v], i) => { const px = x + u * high + (0.5 - v) * high * 0.2, py = y + v * high; if (i) g.lineTo(px, py); else g.moveTo(px, py); }); g.stroke(); } x += (sign === 'I' ? 0.42 : sign === ' ' ? 0.5 : 0.92) * step * high; }
  };
  line('APEX ATELIER', 60, 48, 150, 30, 1.24);
  line('26', 60, 300, 164, 44, 1.02);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.flipY = false;
  return t;
})();
const NOISE = /* glsl */ `
varying vec3 vObj;
#if FINISH > 10
varying vec3 vFace;
#endif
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
#elif FINISH == 11 || FINISH == 12
  return .5;                                                      // woven carbon under lacquer: see weave()
#elif FINISH == 13
  return vnoise(p*.7);                                            // rubber
#else
  return vnoise(p*4.);                                            // shot-peened
#endif
}
#if FINISH == 11 || FINISH == 12
/**
 * Woven carbon. Each tow is a bundle of fibres that shines across its own direction, so the two directions of the
 * weave light up in turn as you walk around the car. x: this tow runs along the first axis; y: its rounding; z: how much
 * of the pattern the pixel can still show. A second, wide weave carries the look to where the fine one is too small.
 */
vec3 weave(vec2 s, float tow, float px){
  vec2 w = s / tow; vec2 c = floor(w), f = w - c;
  float along = step(mod(c.x + c.y, 4.), 1.5), across = mix(f.x, f.y, along), far_ = abs(2. * across - 1.);
  float see = 1. - smoothstep(.34, .95, px / tow);
  return vec3(along, 1. - far_ * far_ * far_ * .75, see);
}
#endif
#if FINISH == 11
float box(vec2 p, vec2 half_, float r){ vec2 q = abs(p) - half_ + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
/** x: dark joints, y: heads of the screws, z: their slots. */
vec3 joints(vec3 p, float px){
  float X = 2280. - p.z, Y = abs(p.x), Z = p.y + 90., seam = 0., head = 0., slot = 0.;
  float wide = max(1.1, px * .55), thin = min(1., 1.7 / wide);
  ${SEAMS.map(([d, on]) => `if (${on} > 0.) seam = max(seam, 1. - smoothstep(.35 * wide, wide, abs(${d})));`).join('\n  ')}
  if (px < 5.) {
  float a, b, r; float soft = max(px, .25);
  ${SCREWS.map(([d, t, gap, on]) => `if (${on} > 0.) { a = ${d}; b = mod(${t}, ${gap}) - ${gap} * .5; r = length(vec2(a, b)); head = max(head, 1. - smoothstep(6.5 - soft, 6.5 + soft, r)); slot = max(slot, (1. - smoothstep(.7, .7 + soft, abs(a + b) * .707)) * (1. - smoothstep(3.6, 3.6 + soft, r)) + (smoothstep(5.4 - soft, 6., r) * (1. - smoothstep(6.9, 6.9 + soft, r)))); }`).join('\n  ')}
  head *= 1. - smoothstep(3., 5., px); slot *= 1. - smoothstep(1.2, 3., px);
  }
  return vec3(seam * thin, head, slot);
}
uniform sampler2D uDecals;
/** One piece of the lettering: at, a place on it in mm from its upper left corner; size in mm; part, its place in the picture. */
float decal(vec2 at, vec2 size, vec4 part){
  vec2 q = at / size; if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 0.;
  vec2 k = part.zw / size;
  return textureGrad(uDecals, part.xy + q * part.zw, dFdx(at) * k, dFdy(at) * k).r;
}
/** x: dark number on the nose, y: light lettering on fin and sidepod. */
vec2 lettering(vec3 p){
  float X = 2280. - p.z, Y = abs(p.x), Z = p.y + 90., s = p.x > 0. ? -1. : 1.;
  float number = X < -430. && X > -760. && Y < 140. && vFace.y > .2 ? decal(vec2(p.x + 105., -528. - X), vec2(210., 172.), vec4(.012, .555, .17, .40)) : 0.;
  float light = 0.;
  // One side reads from the tail to the nose, the other from the nose to the tail.
  if (X > 1300. && abs(vFace.x) > .3) {
    vec2 fin_ = s > 0. ? vec2(2670. - X, 892. - Z) : vec2(X - 2410., 892. - Z);
    vec2 pod_ = s > 0. ? vec2(2370. - X, 318. - Z) : vec2(X - 1550., 318. - Z);
    if (Y < 60.) light = decal(fin_, vec2(260., 138.), vec4(.012, .555, .21, .43));
    else if (Y > 480. && X < 2700.) light = decal(pod_, vec2(820., 82.), vec4(.02, .05, .93, .38));
  }
  return vec2(number, light);
}
// Paint on the bodywork: x orange, y ivory. Places are in the car: across, up, forward from the engine.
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

/** 1 while a part stands alone: then nothing around it takes its light away. */
export const ALONE = { value: 0 };
/** Places the lamps hardly reach: the cockpit, the inside of a wheel, the skin's inner face. They would shine like the outside otherwise. */
const HOLLOW = /* glsl */ `
#ifdef HOLLOW
{
  float open_ = 1.;
#if HOLLOW == 1
  { float Z = vObj.y + 90., X = 2280. - vObj.z; // bodywork and what stands in the cockpit
    float inner = step(vFace.x * vObj.x, -.5) * step(abs(vObj.x), 330.) * smoothstep(-120., -60., X) * (1. - smoothstep(1740., 1790., X));
    open_ = mix(1., mix(.10, .8, smoothstep(380., 660., Z)), inner);
    open_ *= mix(1., .35, smoothstep(-.2, -.9, vFace.y) * (1. - smoothstep(180., 420., Z))); }
#elif HOLLOW == 2
  open_ = mix(.07, 1., smoothstep(120., 330., abs(vObj.x))); // rim: open to the outside only
#elif HOLLOW == 3
  open_ = .32;
#endif
#if NUM_CLIPPING_PLANES > 0
  open_ = mix(open_, 1., .7); // cut open: light falls in
#endif
  open_ = mix(open_, 1., .85 * uAlone);
  reflectedLight.indirectDiffuse *= open_; reflectedLight.indirectSpecular *= open_; reflectedLight.directDiffuse *= mix(1., open_, .6); reflectedLight.directSpecular *= mix(1., open_, .8);
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= open_; clearcoatSpecularDirect *= mix(1., open_, .8);
#endif
}
#endif
#if FINISH == 11 && defined(USE_CLEARCOAT)
  clearcoatSpecularIndirect *= (1. - .45 * film) * (1. - .85 * dusty);
  clearcoatSpecularIndirect *= 1. - .9 * joint.x; clearcoatSpecularDirect *= 1. - .9 * joint.x;
#endif`;

/** plain: the finish the shelved view in gpu/ draws instead, where it lacks this one. */
function metal({ color, rough, metalness = 1, finish = 0, plain = finish, bump = 0.05, grime = 0.12, hollow = null, ...rest }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness, ...rest });
  m.userData.metal = { finish: plain, bump, grime, finest: FINEST[plain] }; // read by gpu/materials.js
  m.defines = { ...m.defines, FINISH: finish, FINEST: FINEST[finish].toFixed(1), ...(hollow && { HOLLOW: hollow }) };
  m.onBeforeCompile = (s) => {
    s.uniforms.uBump = { value: bump };
    s.uniforms.uGrime = { value: grime };
    if (hollow) s.uniforms.uAlone = ALONE;
    s.uniforms.uGrain = { value: GRAIN };
    if (finish === 11) s.uniforms.uDecals = { value: DECALS };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\n#if FINISH == 8\nvarying vec2 vFoil;\n#endif\n#if FINISH > 10\nvarying vec3 vFace;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\n#if FINISH == 8\nvFoil = uv;\n#endif\n#if FINISH > 10\nvFace = normal;\n#endif');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uBump, uGrime;\n#ifdef HOLLOW\nuniform float uAlone;\n#endif\nuniform mat3 normalMatrix;\n#if FINISH == 8\nvarying vec2 vFoil;\n#endif\n${NOISE}`)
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
#if FINISH == 11 || FINISH == 12
        float wear = .5; // lacquer is even; what lies on it is drawn below
#else
        float wear = vnoise(vObj * .09) * .65 + vnoise(vObj * .31) * .35;
#endif
        roughnessFactor = clamp(roughnessFactor + (d0 - .5) * .10 * keep + (wear - .5) * uGrime * 1.6, .06, 1.);
        diffuseColor.rgb *= 1. - uGrime * wear;
#if FINISH == 6
        diffuseColor.rgb *= .55 + .9*d0*keep; roughnessFactor += (.5-d0)*.25*keep;
#elif FINISH == 9
        diffuseColor.rgb *= 1. + 1.25*(d0-.5)*keep; roughnessFactor += (.5-d0)*.3*keep;
#elif FINISH == 10
        diffuseColor.rgb *= mix(.36, .07 + .9*d0, keep);
#elif FINISH == 11 || FINISH == 12
        float bare = 1.;
#if FINISH == 11
        // The panels' inner faces stay bare; low flat plates carry dust, so they do not mirror the lamps.
        float Xed = 2280. - vObj.z, side_ = abs(vObj.x);
        float within = max(step(vFace.x * vObj.x, -.5) * (Xed > 1690. && Xed < 1800. && vObj.y > 620. ? 0. : 1.), step(vFace.y, -.8) * step(side_ < 250. ? 130. : side_ < 340. ? 5000. : 470., vObj.y + 90.)) * step(side_ < 330. ? -900. : 1250., Xed) * step(Xed, 3300.) * step(side_, 720.);
        float dusty = smoothstep(.9, .99, abs(vFace.y)) * (1. - smoothstep(180., 340., vObj.y + 90.));
        vec2 paint = livery(vObj) * (1. - within);
        vec2 letters = lettering(vObj) * (1. - within);
        paint.y *= 1. - letters.x; paint.y = max(paint.y, letters.y); paint.x *= 1. - paint.y;
        bare = 1. - max(paint.x, paint.y);
#endif
        if (bare > .004) { // no cloth to draw under opaque paint
        vec3 fold = abs(vFace);
        // The cloth lies on the side that faces the viewer most: from above, from the side or from ahead.
        vec3 T1 = fold.y > max(fold.x, fold.z) ? vec3(1,0,0) : fold.x > fold.z ? vec3(0,1,0) : vec3(1,0,0);
        vec3 T2 = fold.y > max(fold.x, fold.z) ? vec3(0,0,1) : fold.x > fold.z ? vec3(0,0,1) : vec3(0,1,0);
        vec2 cloth = vec2(dot(vObj, T1), dot(vObj, T2));
        vec3 fine = weave(cloth, 3.6, px), broad = weave(cloth, 13., px);
        {
          // Fibres shine where the light from above meets them side on.
          vec3 V = normalize(vViewPosition), L = normalize((viewMatrix * vec4(.12, 1., .16, 0.)).xyz), H = normalize(L + V);
          float a = dot(normalize(normalMatrix * T1), H), b = dot(normalize(normalMatrix * T2), H);
          vec2 k = max(vec2(0.), 1. - vec2(a * a, b * b)), k2 = k * k, k4 = k2 * k2; float s1 = k4.x * k4.x * k.x, s2 = k4.y * k4.y * k.y; // to the ninth
          float mean = (s1 + s2) * .5, near = mix(s2, s1, fine.x) * fine.y * 1.25, wide = mix(s2, s1, broad.x) * broad.y * 1.2;
          float shine = mix(mix(mean, wide, broad.z * .4), near, fine.z);
          float grain_ = mix(mix(1., .84 + .28 * broad.y * mix(.8, 1.2, broad.x), broad.z * .5), .5 + .9 * fine.y * mix(.62, 1.2, fine.x), fine.z);
          diffuseColor.rgb = diffuseColor.rgb * grain_ + vec3(.034,.036,.040) * shine;
        }
        }
#if FINISH == 11
        vec3 joint = joints(vObj, px);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78,.105,.004) * (1. + .10 * (vnoise(vObj * 2.1) - .5)), paint.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60,.575,.52), paint.y);
        roughnessFactor = mix(.42, roughnessFactor, bare);
        // Used, not new: road film low down and behind the front wheels, faint wipe marks in the lacquer.
        float Zed = vObj.y + 90., film = (1. - smoothstep(90., 430., Zed)) * smoothstep(-900., 900., 2280. - vObj.z) * 1.;
        if (film > .02) film *= .35 + .65 * vnoise(vec3(vObj.x * .02, vObj.y * .035, vObj.z * .006));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075,.070,.063), film * .34); roughnessFactor += film * .15 + dusty * .3;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33,.33,.32), joint.y * .85);
        diffuseColor.rgb *= (1. - .93 * joint.x) * (1. - .8 * joint.z);
#endif
#elif FINISH == 13
        // Rubber: a dull tread with fine wear around the wheel, smoother walls with moulded rings.
        float round_ = length(vObj.yz), wall = smoothstep(.45, .85, abs(vFace.x));
        float band = vnoise(vec3(vObj.x * .55, round_ * .1, 3.)) * .6 + vnoise(vec3(vObj.x * 1.9, round_ * .1, 9.)) * .4;
        diffuseColor.rgb *= mix(.86 + .3 * band, 1., wall) * (.93 + .14 * vnoise(vObj * .02));
        roughnessFactor = mix(.60 + .16 * (band - .5), .47, wall) + .05 * (d0 - .5) * keep;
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
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n#if FINISH == 11\nmetalnessFactor *= bare; metalnessFactor = mix(metalnessFactor, .9, joint.y * .85);\n#endif')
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
#if FINISH == 13
        {
          float ribs = smoothstep(.6, .95, sin(round_ * 1.05)) * wall * (1. - smoothstep(.5, 1.6, px));
          vec3 up_ = normalize(normalMatrix * vec3(0., vObj.yz / round_));
          normal = normalize(normal + up_ * ribs * .10);
        }
#endif
        if (keep > 0.) {
          float e = .06;
          vec3 g = vec3(detail(vObj+vec3(e,0,0)), detail(vObj+vec3(0,e,0)), detail(vObj+vec3(0,0,e))) - d0;
          normal = normalize(normal - normalMatrix * g / e * uBump * keep * .05);
        }
#endif`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <aomap_fragment>', HOLLOW);
  };
  m.customProgramCacheKey = () => `metal${finish}${hollow ?? ''}`;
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
  livery: metal({ color: 0x15171a, rough: 0.42, metalness: 0.25, finish: 11, bump: 0, grime: 0.015, hollow: 1, clearcoat: 1, clearcoatRoughness: 0.03 }),
  skin: metal({ color: 0x17191c, rough: 0.34, metalness: 0.25, finish: 12, plain: 9, bump: 0, grime: 0.02, hollow: 1 }),
  tyre: metal({ color: 0x1b1c1e, rough: 0.6, metalness: 0, finish: 13, plain: 0, bump: 0.01, grime: 0.02 }),
  rim: metal({ color: 0x2b2d31, rough: 0.3, metalness: 0.9, finish: 0, bump: 0.008, grime: 0.06, hollow: 2 }),
  drum: metal({ color: 0x17191c, rough: 0.42, metalness: 0.25, finish: 12, plain: 9, bump: 0, grime: 0.02, hollow: 3 }),
  grille: metal({ color: 0x3c3f43, rough: 0.5, metalness: 0.6, finish: 10, bump: 0, grime: 0.1, hollow: 3 }),
  mirror: metal({ color: 0xdfe3e8, rough: 0.03, metalness: 1, finish: 0, bump: 0, grime: 0.01 }),
  dimSteel: metal({ color: 0x6d7176, rough: 0.34, finish: 2, bump: 0.02, hollow: 3 }), // pipes inside the closed car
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
  [MATERIALS.livery, 0x4a4e55], [MATERIALS.skin, 0x33363b], [MATERIALS.dimSteel, 0x7d8791], [MATERIALS.drum, 0x33363b], [MATERIALS.grille, 0x45494e], [MATERIALS.tyre, 0x26272a], [MATERIALS.fabric, 0x35373c], [MATERIALS.rim, 0x8f959c],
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
