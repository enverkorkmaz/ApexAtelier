// The hall the whole car stands in: long lamps, a dark backdrop with a horizon, and a polished concrete floor that
// mirrors the car and darkens under it. Mirror and contact shadow are drawn again only when something moves them,
// so a car that merely runs its engine costs one floor shader.
import * as THREE from 'three';
import { GRAIN } from './materials.js';

/** Drawing layer of everything the floor mirrors: the outside of the car. */
export const MIRRORED = 4;

/** Light that the car's surfaces reflect. Long lamps with hard edges draw the lines along the body. */
export function hall() {
  const s = new THREE.Scene();
  const dome = new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;void main(){
      vec3 up=mix(vec3(.17,.178,.19),vec3(.06,.063,.07),smoothstep(0.,.7,p.y));
      gl_FragColor=vec4(mix(vec3(.02,.02,.022),up,smoothstep(-.12,.06,p.y)),1.);}` });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(24, 32, 16), dome));
  const lamp = (w, h, pos, k, color = 0xffffff, up = [0, 1, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.up.set(...up); m.lookAt(0, 0, 0); s.add(m);
  };
  const ahead = [0, 0, 1];
  for (const [x, k] of [[-5.2, 5], [-1.7, 8], [1.7, 9], [5.2, 6]]) lamp(1.15, 21, [x, 10, 0], k, x > 0 ? 0xfffaf2 : 0xf6f8ff, ahead); // four slim boxes over the car
  lamp(25, 1.5, [15, 4.6, 0], 6, 0xfff6ea); lamp(25, 1.5, [-15, 4.6, 0], 6, 0xe8f0ff); // strips along both flanks
  lamp(9, 3.2, [3, 5, 15], 2.2, 0xffffff); lamp(9, 3.2, [-3, 5.4, -15], 2.4, 0xf2f5ff); // ahead and behind
  return s;
}

const SKY = /* glsl */ `
vec3 sky(vec3 d){
  float h = max(d.y, 0.);
  float glow = exp(-h * h * 26.) * .62 + exp(-h * 2.6) * .38;
  float turn = .80 + .20 * cos(atan(d.x, d.z) * 2. + .5);
  return mix(vec3(.0052,.0055,.0064), vec3(.071,.074,.081), glow * turn);
}`;

/** Turns the plain studio of studio.js into the hall. The meshes to reflect are on layer MIRRORED; `inner` holds none of them. */
export function carHall(renderer, studio, inner) {
  const { scene, camera, floor, key } = studio;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(hall(), 0.006, 0.1, 100, { size: 512 }).texture;
  pm.dispose();
  camera.far = 110;
  key.shadow.radius = 5; key.intensity = 330; key.color.set(0xfff6ec);

  // Backdrop: the view's own direction, so floor and wall meet at a horizon that stays put.
  studio.sweep.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 q=viewMatrix*vec4(position,0.);gl_Position=projectionMatrix*vec4(q.xyz,1.);}',
    fragmentShader: `varying vec3 d;${SKY}
      void main(){
        float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(sky(normalize(d)) + (n - .5) * .0012, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, stencilBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedInt248Type); target.depthTexture.format = THREE.DepthStencilFormat;
  const eye = new THREE.PerspectiveCamera(); eye.layers.set(MIRRORED);
  // The mirror layer has no lamps. Give it its own scene so changing the light count twice
  // doesn't make three.js look up every finish on the car again. Read the same posed objects.
  const reflected = new THREE.Scene();
  reflected.matrixWorldAutoUpdate = false;
  reflected.children = scene.children;
  reflected.environment = scene.environment;
  const project = new THREE.Matrix4(), look = new THREE.Vector3(), at = new THREE.Vector3(), clear = new THREE.Color();

  // Contact shadow: the car seen from below, dark where it is near the floor, then blurred.
  const AREA = [7.2, 15], TALL = 1.5, SIZE = [256, 512];
  const dark = () => new THREE.WebGLRenderTarget(...SIZE, { format: THREE.RGBAFormat, depthBuffer: true });
  const near = dark(), soft = dark(), from = new THREE.OrthographicCamera(-AREA[0] / 2, AREA[0] / 2, AREA[1] / 2, -AREA[1] / 2, 0, TALL);
  from.layers.set(MIRRORED); from.up.set(0, 0, 1);
  const ink = new THREE.ShaderMaterial({ side: THREE.DoubleSide, clipping: true,
    vertexShader: '#include <clipping_planes_pars_vertex>\nvoid main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;\n#include <clipping_planes_vertex>\n}',
    fragmentShader: '#include <clipping_planes_pars_fragment>\nvoid main(){\n#include <clipping_planes_fragment>\nfloat k=1.-gl_FragCoord.z;gl_FragColor=vec4(k*k,k*k*k*k,0.,1.);}' });
  const wipe = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { map: { value: null }, go: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    // Two shadows in one picture: x wide and faint, y narrow and dark.
    fragmentShader: `varying vec2 v;uniform sampler2D map;uniform vec2 go;void main(){
      float a=0.,b=0.,s=0.,t=0.;for(int i=-8;i<=8;i++){float k=float(i),g=exp(-k*k/28.);a+=texture2D(map,v+go*k*2.4).r*g;s+=g;b+=texture2D(map,v+go*k*.6).g*g;t+=g;}
      gl_FragColor=vec4(a/s,b/t,0.,1.);}` });
  const page = new THREE.Scene(); page.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), wipe));
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const shared = { uMirror: { value: target.texture }, uDeep: { value: target.depthTexture }, uProject: { value: project }, uContact: { value: near.texture }, uGrain: { value: GRAIN },
    uRange: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uArea: { value: new THREE.Vector2(...AREA) } };
  const ground = new THREE.MeshStandardMaterial({ color: 0x33353a, roughness: 0.62, metalness: 0, transparent: true, depthWrite: false });
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vAt;
uniform sampler2D uMirror, uDeep, uContact; uniform mat4 uProject; uniform highp sampler3D uGrain; uniform vec2 uRange, uTexel, uArea;
${SKY}
float speck(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(uGrain, vec3(i + f*f*(3.-2.*f) + .5, 7.5) / 64., 0.).r; }
float reach(vec2 uv){ float z = textureLod(uDeep, uv, 0.).r; return uRange.x * uRange.y / (uRange.y - z * (uRange.y - uRange.x)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  float cloud = speck(vAt.xz * .7) * .5 + speck(vAt.xz * 2.3 + 9.) * .3 + speck(vAt.xz * 9.) * .2;
  float fine = 1. - smoothstep(.2, .8, length(fwidth(vAt.xz)) * 40.);
  float pore = fine > 0. ? speck(vAt.xz * 40.) * .5 + speck(vAt.xz * 95.) * .5 : .5;
  diffuseColor.rgb *= .72 + .5 * cloud + (pore - .5) * .35 * fine;`)
      .replace('#include <lights_fragment_maps>', '') // the mirror below stands in for the lamps' reflections
      .replace('#include <opaque_fragment>', `
  float edge = smoothstep(7., 24., length(vAt.xz));
  if (edge < .995) {
    vec3 toEye = cameraPosition - vAt; float far = length(toEye); toEye /= far;
    float facing = clamp(toEye.y, 0., 1.);
    float gloss = mix(.045, .62, pow(1. - facing, 3.2)) * (.72 + .56 * cloud);
    // Nearly sharp where the car touches the floor, softer the higher the mirrored part stands.
    vec4 q = uProject * vec4(vAt, 1.); vec2 uv = q.xy / q.w;
    vec4 seen = vec4(0.);
    if (textureLod(uMirror, uv, 6.).a > .001) { // nothing of the car near this place: nothing to blur
    float high = 1e3;
    for (int i = 0; i < 5; i++) { vec2 o = i == 0 ? vec2(0.) : vec2(i < 3 ? float(i) * 2. - 3. : 0., i < 3 ? 0. : float(i) * 2. - 7.) * uTexel * 5.; high = min(high, max(reach(uv + o) / q.w - 1., 0.) * far); }
    float blur = clamp(high * .75, .06, 1.6) * (9. / far);
    float lod = clamp(log2(max(blur * 5., 1.)), 0., 5.);
    float sum = 0.;
    for (int i = 0; i < 7; i++) {
      float a = float(i) * 2.39996 + cloud * 3., r = sqrt(float(i) / 7.);
      vec2 o = vec2(cos(a), sin(a) * 1.7) * r * blur * uTexel * 9.; float w = 1.2 - r;
      seen += textureLod(uMirror, uv + o, lod) * w; sum += w;
    }
    seen /= sum;
    }
    vec2 c = texture2D(uContact, vec2(.5) + vAt.xz / uArea).rg;
    float shut = (1. - .8 * smoothstep(.02, .85, c.r)) * (1. - .85 * smoothstep(.1, .95, c.g));
    vec3 away = reflect(-toEye, vec3(0., 1., 0.));
    float pool = exp(-dot(vAt.xz * vec2(.16, .10), vAt.xz * vec2(.16, .10)));
    outgoingLight = (outgoingLight + diffuseColor.rgb * (.16 + .55 * pool)) * shut + (seen.rgb + sky(away) * (1. - min(seen.a, 1.)) * shut) * gloss;
    outgoingLight = mix(outgoingLight, sky(vec3(-toEye.x, 0., -toEye.z)), edge);
  } else outgoingLight = sky(vec3(vAt.x - cameraPosition.x, 0., vAt.z - cameraPosition.z));
  #include <opaque_fragment>`);
  };
  floor.geometry.dispose(); floor.geometry = new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2);
  floor.material = ground;

  let moved = true, seenFrom = '', rest = false;
  const drawContact = (planes) => {
    from.position.set(0, floor.position.y, 0); from.lookAt(0, floor.position.y + 1, 0); from.updateMatrixWorld();
    ink.clippingPlanes = planes;
    reflected.overrideMaterial = ink;
    renderer.setRenderTarget(near); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(reflected, from);
    reflected.overrideMaterial = null;
    for (const [a, b, x, y] of [[near, soft, 1, 0], [soft, near, 0, 1], [near, soft, 1, 0], [soft, near, 0, 1]]) {
      wipe.uniforms.map.value = a.texture; wipe.uniforms.go.value.set(x / SIZE[0], (y / SIZE[1]));
      renderer.setRenderTarget(b); renderer.render(page, flat);
    }
  };
  const drawMirror = () => {
    renderer.getDrawingBufferSize(size);
    const w = Math.ceil(size.x * 0.4), h = Math.ceil(size.y * 0.4);
    if (target.width !== w || target.height !== h) target.setSize(w, h);
    const y = floor.position.y;
    eye.position.copy(camera.position); eye.position.y = 2 * y - eye.position.y;
    look.set(0, 0, -1).transformDirection(camera.matrixWorld); at.copy(camera.position).add(look); at.y = 2 * y - at.y;
    eye.up.set(0, 1, 0).transformDirection(camera.matrixWorld); eye.up.y *= -1;
    eye.lookAt(at); eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix); eye.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    project.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    shared.uRange.value.set(camera.near, camera.far); shared.uTexel.value.set(1 / w, 1 / h);
    renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(reflected, eye);
  };
  const size = new THREE.Vector2();
  return {
    /** The car changed its outline: both pictures are old. */
    touch() { moved = true; },
    /** Before each picture. planes: what a section cuts away. */
    prepare(planes = null) {
      camera.updateMatrixWorld();
      const now = `${camera.matrixWorld.elements.map((v) => v.toFixed(4))} ${camera.projectionMatrix.elements.map((v) => v.toFixed(4))} ${renderer.domElement.width} ${renderer.domElement.height}`;
      if (!moved && now === seenFrom) return;
      // The floor looks its picture up by place, so while the camera turns every second one is enough.
      rest = !rest && !moved;
      if (rest) return;
      const { shadowMap } = renderer, was = shadowMap.autoUpdate, wanted = key.shadow.needsUpdate, aside = [floor, studio.sweep, inner], seen = aside.map((o) => o.visible);
      for (const o of aside) o.visible = false;
      renderer.getClearColor(clear); const alpha = renderer.getClearAlpha();
      if (moved) { key.shadow.needsUpdate = false; drawContact(planes); }
      key.shadow.needsUpdate = false; // the lamp's own picture is drawn with the main one
      drawMirror();
      key.shadow.needsUpdate = wanted; shadowMap.autoUpdate = was;
      renderer.setRenderTarget(null); renderer.setClearColor(clear, alpha);
      aside.forEach((o, i) => { o.visible = seen[i]; });
      moved = false; seenFrom = now;
    },
  };
}
