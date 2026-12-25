// Renderer, softbox lighting and camera.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function softboxes(dome) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), dome));
  const box = (w, h, pos, k, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); s.add(m);
  };
  box(9, 5, [2, 11, 5], 9, 0xfff6ea);       // overhead key
  box(2.6, 12, [-11, 2, 4], 7, 0xdfeaff);   // cool strip, left
  box(1.6, 11, [11, 1, 5], 11, 0xfff0dd);   // warm strip, right
  box(7, 3, [5, 3, -11], 5, 0xffe2c2);      // back rim
  box(12, 7, [-2, 3, 14], 1.5, 0xf4f6ff);    // broad front fill
  return s;
}

/** Everything both renderers share: backdrop, environment, lamps, floor, camera. */
export function fillStudio(renderer, canvas, { environment, paper }) {
  const scene = new THREE.Scene();
  const sweep = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), paper);
  sweep.frustumCulled = false; sweep.renderOrder = -1;
  scene.add(sweep);
  scene.environment = environment;

  const key = new THREE.SpotLight(0xfff2e2, 260, 0, 0.42, 0.7, 2);
  key.position.set(4.5, 8.5, 6);
  key.target.position.set(0, 1.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 4; key.shadow.camera.far = 18;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.006; key.shadow.radius = 3;
  scene.add(key, key.target);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 96).rotateX(-Math.PI / 2),
    new THREE.ShadowMaterial({ opacity: 0.62 }));
  floor.position.y = -0.74;
  floor.receiveShadow = true;
  scene.add(floor);

  const camera = new THREE.PerspectiveCamera(27, 1, 0.1, 60);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 0.7;
  controls.maxDistance = 26;
  controls.maxPolarAngle = 1.62;

  /** More room for the whole car: a wider lamp further away, and a camera that may come close to a small part. */
  const stage = () => {
    key.position.set(5.5, 12, 6.5); key.target.position.set(0, 0.6, 0);
    key.angle = 0.62; key.penumbra = 0.6; key.intensity = 460;
    key.shadow.camera.far = 24; key.shadow.normalBias = 0.004;
    camera.near = 0.05; controls.minDistance = 0.25;
    camera.updateProjectionMatrix();
  };
  return { renderer, scene, camera, controls, floor, key, sweep, stage };
}

export function frameCamera({ renderer, camera }, footer) {
  const resize = () => {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the engine clear of the control bar at the bottom.
    if (footer) camera.setViewOffset(w, h, 0, footer / 2, w, h);
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
}

/** Lets one draw count a solid's back faces up and its front faces down in the stencil buffer, for section.js. */
function countFaces(gl) {
  const both = gl.stencilOp.bind(gl);
  gl.stencilOp = (a, b, c) => {
    if (c !== gl.INCR_WRAP) { both(a, b, c); return; }
    gl.stencilOpSeparate(gl.BACK, gl.INCR_WRAP, gl.INCR_WRAP, gl.INCR_WRAP);
    gl.stencilOpSeparate(gl.FRONT, gl.DECR_WRAP, gl.DECR_WRAP, gl.DECR_WRAP);
  };
}

export function buildStudio(canvas, { still = false, footer = 0 } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: still });
  countFaces(renderer.getContext());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Backdrop: a paper sweep with a pool of light behind the engine.
  const paper = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec4 c;void main(){c=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=c;}',
    fragmentShader: `varying vec4 c;void main(){vec2 p=c.xy/c.w-vec2(0.,.18);
      float g=exp(-dot(p*vec2(.95,.85),p*vec2(.95,.85))*1.5);
      vec3 col=mix(vec3(.0085,.009,.0105),vec3(.105,.108,.116),g);
      float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
      gl_FragColor=vec4(col+(n-.5)*.0016,1.);
      #include <colorspace_fragment>
    }` });
  const dome = new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;void main(){float u=p.y*.5+.5;gl_FragColor=vec4(mix(vec3(.12,.116,.11),vec3(.26,.28,.31),u*u),1.);}' });
  const pm = new THREE.PMREMGenerator(renderer);
  const environment = pm.fromScene(softboxes(dome), 0.012, 0.1, 100, { size: 512 }).texture;
  pm.dispose();
  const studio = fillStudio(renderer, canvas, { environment, paper });
  frameCamera(studio, footer);
  return { ...studio, render: () => renderer.render(studio.scene, studio.camera) };
}
