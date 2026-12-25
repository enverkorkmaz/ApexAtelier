// The wind tunnel around the car: a test hall with a moving belt, a rake that lets out white smoke, and the pressure of
// the air as colours on the skin. The flow itself comes ready from tools/tunnel; core/tunnel.js reads and follows it.
import * as THREE from 'three';
import { readFlow, follow, nozzles, AIR } from '../core/tunnel.js';

const FILES = { corner: new URL('../assets/tunnel/corner.bin', import.meta.url), straight: new URL('../assets/tunnel/straight.bin', import.meta.url) };
const STEPS = 340, STEP = 0.028, START = -2.35, THREADS = 7; // points along a thread, metres between them, where the rake stands, threads a nozzle

/** Blue, green, yellow, red: the colours flow pictures usually have. x from 0 to 1. */
const RAINBOW = /* glsl */ `vec3 rainbow(float x){ x = clamp(x, 0., 1.);
  vec3 a = mix(vec3(.03,.07,.42), vec3(.02,.42,.85), smoothstep(0., .25, x)); a = mix(a, vec3(.05,.68,.42), smoothstep(.22, .48, x));
  a = mix(a, vec3(.95,.80,.08), smoothstep(.46, .72, x)); return mix(a, vec3(.82,.07,.03), smoothstep(.70, 1., x)); }`;

async function load(name) {
  const r = await fetch(FILES[name]); if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return readFlow(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

/**
 * root: the car's own frame, in mm. meshes: what the pressure may colour. metre: scene units a metre.
 * The hall's frame is the car's, turned to a right-handed one: x = Y, y = Z, z = -X, in metres.
 */
export function createTunnel({ scene, root, meshes, metre, floor }) {
  const group = new THREE.Group(); group.visible = false;
  group.scale.setScalar(metre); group.position.copy(root.position); group.position.y -= 0.09 * metre; group.position.z += 2.28 * metre;
  scene.add(group);
  const ground = (floor - group.position.y) / metre, flows = {}, u = { uFlow: { value: 0 }, uSpeedy: { value: 0 }, uThin: { value: 1 } };

  // --- the hall. Its walls show from the inside only, so the camera looks in through whichever is nearer.
  const wall = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.55, metalness: 0.2 }), pale = new THREE.MeshStandardMaterial({ color: 0x6d7276, roughness: 0.7 });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.4) }), dark = new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.8 });
  const WIDE = 2.9, HIGH = 2.75, AHEAD = 5.2, BEHIND = 9.4;
  const pane = (w, h, at, turn, material) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material); m.position.set(...at); m.rotation.set(...turn); group.add(m); return m; };
  const long = AHEAD + BEHIND, mid = (AHEAD - BEHIND) / 2, H = Math.PI / 2;
  for (const s of [-1, 1]) {
    pane(long, HIGH, [s * WIDE, ground + HIGH / 2, mid], [0, -s * H, 0], wall);
    pane(long, 0.34, [s * (WIDE - 0.02), ground + 0.17, mid], [0, -s * H, 0], pale); // skirting
    pane(long, 0.028, [s * (WIDE - 0.02), ground + 1.72, mid], [0, -s * H, 0], glow); // light strip
    for (let i = 0; i < 6; i++) pane(0.03, HIGH, [s * (WIDE - 0.015), ground + HIGH / 2, AHEAD - 1.2 - i * 2.4], [0, -s * H, 0], dark); // joints
    pane(0.22, long, [s * 1.1, ground + HIGH - 0.02, mid], [H, 0, 0], glow);
  }
  pane(2 * WIDE, long, [0, ground + HIGH, mid], [H, 0, 0], wall);
  // Ahead the honeycomb that calms the air, behind the mouth of the diffuser with the fan in its depth.
  const comb = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv*vec2(5.8,2.75);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;void main(){vec2 p=v/.075;p.x+=.5*mod(floor(p.y),2.);vec2 q=abs(fract(p)-.5);float w=max(fwidth(p.x),fwidth(p.y));float r=smoothstep(.5,.5-.09-w,max(q.x,q.y));
      gl_FragColor=vec4(mix(vec3(.055,.058,.063),vec3(.008),r*(1.-smoothstep(.3,1.,w))+.6*smoothstep(.3,1.,w)),1.);
      #include <colorspace_fragment>
    }` });
  pane(2 * WIDE, HIGH, [0, ground + HIGH / 2, AHEAD], [0, Math.PI, 0], comb);
  const end = new THREE.Shape([[-WIDE, 0], [WIDE, 0], [WIDE, HIGH], [-WIDE, HIGH]].map((p) => new THREE.Vector2(...p))); end.holes.push(new THREE.Path().absarc(0, 1.35, 1.22, 0, 2 * Math.PI));
  const mouth = new THREE.Mesh(new THREE.ShapeGeometry(end, 48), wall); mouth.position.set(0, ground, -BEHIND); group.add(mouth);
  const throat = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.22, 2.4, 48, 1, true).rotateX(-H), new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.6, side: THREE.BackSide })); throat.position.set(0, ground + 1.35, -BEHIND - 1.2); group.add(throat);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.025, 8, 64), pale); ring.position.set(0, ground + 1.35, -BEHIND + 0.01); group.add(ring);
  const fan = new THREE.Group(); fan.position.set(0, ground + 1.35, -BEHIND - 1.5); group.add(fan);
  const blade = new THREE.BoxGeometry(0.3, 1.05, 0.03), steel = new THREE.MeshStandardMaterial({ color: 0x5c6166, roughness: 0.4, metalness: 0.7 });
  for (let i = 0; i < 9; i++) { const arm = new THREE.Group(), b = new THREE.Mesh(blade, steel); b.position.y = 0.78; b.rotation.y = 0.7; arm.rotation.z = (i / 9) * 2 * Math.PI; arm.add(b); fan.add(arm); }
  fan.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), steel));

  // --- the belt: marks that run with the wheels, over the hall's own floor.
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 8.6).rotateX(-H), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u,
    vertexShader: 'varying vec2 v;void main(){v=vec2(position.x,-position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uFlow;
      float band(float x,float half_){float w=fwidth(x);return 1.-smoothstep(half_-w,half_+w,abs(x));}
      void main(){float along=v.y-uFlow;
        float dash=band(abs(v.x)-1.17,.016)*smoothstep(.02,.0,abs(fract(along/.62)-.5)-.2);
        float edge=band(abs(v.x)-1.235,.012);
        float seam=(1.-smoothstep(.0,.012+fwidth(along),abs(fract(along/2.15)-.5)*2.15))*step(abs(v.x),1.22);
        vec3 c=vec3(.62,.42,.05)*dash+vec3(.22)*edge*(1.-dash); float a=max(dash*.85,edge*.7); a=max(a,seam*.10); c+=vec3(.3)*seam*.10*(1.-dash);
        gl_FragColor=vec4(c/max(a,1e-3),a);
        #include <colorspace_fragment>
      }` }));
  belt.position.set(0, ground + 0.004, -1.35); belt.renderOrder = 1; group.add(belt);

  // --- the rake: an upright or level wing-shaped bar with thin tubes
  const rake = new THREE.Group(), bar = new THREE.CylinderGeometry(1, 1, 1, 16), tube = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8).rotateX(H); group.add(rake);
  const metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 });

  // --- the smoke: ribbons that always face the camera, one for each thread, with their points in a picture.
  const MOST = 45 * THREADS, way = new Float32Array(STEPS * MOST * 4), look = new Float32Array(STEPS * MOST * 4);
  const picture = (data) => { const p = new THREE.DataTexture(data, STEPS, MOST, THREE.RGBAFormat, THREE.FloatType); return p; };
  const ways = picture(way), looks = picture(look), strip = new THREE.InstancedBufferGeometry(), corner = new Float32Array(STEPS * 2 * 3), index = [];
  for (let i = 0; i < STEPS; i++) { corner.set([i, -1, 0, i, 1, 0], i * 6); if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); }
  strip.setAttribute('position', new THREE.BufferAttribute(corner, 3)); strip.setIndex(index); strip.instanceCount = 0;
  const speck = (() => { const n = 128, d = new Uint8Array(n * n), hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    // Soft cloud pattern that repeats at its edges.
    const soft = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), h = (p, q) => hash(((p % m) + m) % m, ((q % m) + m) % m + m); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, k = 0.5; for (const m of [8, 16, 32, 64]) { v += k * soft((x / n) * m, (y / n) * m, m); k /= 2; } d[y * n + x] = 255 * Math.min(1, v); }
    const p = new THREE.DataTexture(d, n, n, THREE.RedFormat); p.wrapS = p.wrapT = THREE.RepeatWrapping; p.magFilter = THREE.LinearFilter; p.minFilter = THREE.LinearMipmapLinearFilter; p.generateMipmaps = true; p.needsUpdate = true; return p; })();
  const smoke = new THREE.Mesh(strip, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...u, uWay: { value: ways }, uLook: { value: looks }, uSpeck: { value: speck } },
    vertexShader: `uniform sampler2D uWay, uLook; uniform float uFlow; varying vec2 vAt; varying vec4 vLook; varying float vTime, vRow, vEnd;
      vec3 point(int i, int row, out float wild, out float time){ vec4 a = texelFetch(uWay, ivec2(i, row), 0); wild = texelFetch(uLook, ivec2(i, row), 0).y; time = a.w;
        vec3 p = vec3(a.y, a.z, -a.x); float s = float(row) * 2.4, t = float(i) * .13 - uFlow * 3.;
        return p + wild * .016 * vec3(sin(t + s) + .5 * sin(t * 2.3 + s * 3.), sin(t * 1.2 + s * 1.7) + .5 * sin(t * 2.7 + s), 0.); }
      void main(){ int i = int(position.x), row = gl_InstanceID; float w, t, q, r;
        vec3 p = point(i, row, w, t); vec3 a = point(max(i - 3, 0), row, q, r), b = point(min(i + 3, ${STEPS - 1}), row, q, r);
        vLook = texelFetch(uLook, ivec2(i, row), 0); vTime = t; vRow = float(row); vEnd = min(float(i) / 6., vLook.w);
        vec3 eye = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz, d = b - a; d = dot(d, d) > 0. ? normalize(d) : vec3(0., 0., -1.);
        vec3 side = cross(d, normalize(eye - p)); float l = length(side); side = l > .001 ? side / l * smoothstep(0., .25, l) : vec3(0.); // a thread seen from its end has no side
        float wide = .015 + .008 * smoothstep(0., 40., float(i)) + .022 * w; wide *= 1. - .75 * smoothstep(.05, .5, distance(p * 2., a + b) / max(distance(a, b), 1e-3)); vAt = vec2(position.y, wide);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p + side * wide * position.y, 1.); }`,
    fragmentShader: `uniform sampler2D uSpeck; uniform float uFlow, uSpeedy, uThin; varying vec2 vAt; varying vec4 vLook; varying float vTime, vRow, vEnd;
      ${RAINBOW}
      void main(){ if (vLook.z < .99) discard;
        float w = vLook.y, body = exp(-3.6 * vAt.x * vAt.x) - .027; float run = vTime - uFlow;
        float cloud = texture2D(uSpeck, vec2(run * .55, vRow * .173 + vAt.x * vAt.y * 2.2)).r, fine = texture2D(uSpeck, vec2(run * 1.7 + .3, vRow * .391 + vAt.x * vAt.y * 6.)).r;
        float puff = mix(.78 + .4 * cloud, .25 + 1.25 * smoothstep(.30, .75, cloud * .6 + fine * .45), smoothstep(.03, .5, w));
        float a = body * puff * clamp(vEnd, 0., 1.) * mix(.40, .24, smoothstep(.0, .8, w)) * uThin;
        vec3 c = mix(vec3(.80, .83, .86) * (.72 + .34 * (cloud * .6 + fine * .4)), rainbow((vLook.x - .35) / 1.15), uSpeedy);
        gl_FragColor = vec4(c, clamp(a, 0., 1.));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  smoke.frustumCulled = false; smoke.renderOrder = 3; group.add(smoke);
  // --- pressure as colours on the skin
  const paint = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0, side: THREE.DoubleSide }), skins = { uSkin: { value: null }, uBox: { value: new THREE.Vector3() }, uFrom: { value: new THREE.Vector3() }, uHome: { value: new THREE.Matrix4() } };
  paint.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, skins);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uHome; varying vec3 vCar, vOut;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 toCar = uHome * modelMatrix; vCar = (toCar * vec4(position, 1.)).xyz; vOut = mat3(toCar) * normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler3D; uniform sampler3D uSkin; uniform vec3 uBox, uFrom; varying vec3 vCar, vOut; ${RAINBOW}
      vec2 press(vec3 p){ vec3 q = (vec3(-p.z, abs(p.x), p.y) - uFrom) / uBox; ivec3 most = textureSize(uSkin, 0); vec3 g = q * vec3(most) - .5; ivec3 b = ivec3(floor(g)); vec3 f = g - vec3(b); vec2 s = vec2(0.);
        for (int i = 0; i < 8; i++) { ivec3 o = ivec3(i & 1, (i >> 1) & 1, i >> 2); float v = texelFetch(uSkin, clamp(b + o, ivec3(0), most - 1), 0).r * 255.; vec3 k = mix(1. - f, f, vec3(o)); if (v > .5) s += vec2((v - 1.) / 63.5 - 3., 1.) * k.x * k.y * k.z; } return s; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 out_ = normalize(vOut) * (gl_FrontFacing ? 1. : -1.); vec2 s = vec2(0.); for (int i = 0; i < 3 && s.y < .3; i++) s += press(vCar + out_ * (.009 + .009 * float(i)));
        diffuseColor.rgb = s.y > .02 ? .62 * rainbow((s.x / s.y + 1.5) / 2.5) : vec3(.12); }`);
  };
  const own = new Map();
  let painted = false;

  const t = {
    group, on: false, name: null, flow: null, kind: 'all', place: 0.5, colour: 'smoke', speed: AIR.usual,
    /** Fetches a car's flow once; the hall shows only when the first one is here. */
    async use(name) { flows[name] ??= load(name); const f = await flows[name]; if (t.name !== name) { t.name = name; t.flow = f; if (f.volume) skins.uSkin.value = f.volume; else skins.uSkin.value = f.volume = bulk(f.skin); skins.uBox.value.fromArray(f.skin.size).multiplyScalar(f.skin.step); skins.uFrom.value.fromArray(f.skin.from); t.trace(); } return f; },
    /** Follows every thread anew after the rake has moved. */
    trace() {
      if (!t.flow) return;
      const list = nozzles(t.kind, t.place); let n = 0;
      for (const [y, z] of list) for (let k = 0; k < THREADS; k++) { const a = k * 2.4, r = 0.011 * Math.sqrt(k / THREADS); follow(t.flow, [START, y + r * Math.cos(a), Math.max(0.004, z + r * Math.sin(a)) - 0.064], { count: STEPS, step: STEP, seed: n * 1.37, ground: -0.064 }, way, look, n * STEPS); n++; }
      ways.needsUpdate = looks.needsUpdate = true; strip.instanceCount = n;
      rake.clear();
      const post = (y, z, high, flat) => { const m = new THREE.Mesh(bar, metal); m.scale.set(0.011, high, 0.045); m.position.set(y, z, -START + 0.12); if (flat) m.rotation.z = H; rake.add(m); };
      const ys = [...new Set(list.map(([y]) => y))], zs = list.map(([, z]) => z), top = Math.max(...zs) + 0.05;
      if (t.kind === 'level') { post(0, ground + zs[0], 2, true); for (const y of [-0.97, 0.97]) post(y, ground + top / 2, top, false); } else for (const y of ys) post(y, ground + top / 2, top, false);
      for (const [y, z] of list) { const m = new THREE.Mesh(tube, metal); m.position.set(y, ground + z, -START + 0.04); rake.add(m); }
    },
    /** colour: 'smoke' white smoke; 'speed' smoke in the colours of its speed; 'press' the pressure on the skin. */
    tint(colour) {
      t.colour = colour; u.uSpeedy.value = colour === 'speed' ? 1 : 0; u.uThin.value = colour === 'press' ? 0.5 : 1;
      const want = t.on && colour === 'press'; if (want === painted) return; painted = want;
      for (const m of meshes()) if (want) { own.set(m, m.material); m.material = paint; } else if (own.has(m)) m.material = own.get(m);
      if (!want) own.clear();
    },
    show(on) { t.on = on; group.visible = on; t.tint(t.colour); },
    /** run: metres the belt and the undisturbed air have gone. */
    frame(run) { u.uFlow.value = run; fan.rotation.z = run * 1.3; skins.uHome.value.copy(group.matrixWorld).invert(); },
    paint,
  };
  return t;
}
/** The pressures as a block picture. */
function bulk({ size, data }) { const p = new THREE.Data3DTexture(data, ...size); p.format = THREE.RedFormat; p.type = THREE.UnsignedByteType; p.unpackAlignment = 1; p.minFilter = p.magFilter = THREE.NearestFilter; p.needsUpdate = true; return p; }
