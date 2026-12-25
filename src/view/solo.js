// Shows one part by itself: everything else leaves the picture while the part goes on working in its place.
// The part moves to a drawing layer of its own, and camera, lamp and section are fitted to its size.
import * as THREE from 'three';
import { ALONE } from './materials.js';

/** Drawing layer of the part that stands alone, its cut faces and the floor under it. */
export const SOLO = 5;

const signature = (meshes) => meshes.map((m) => m.name).sort().join();
const boxOf = (meshes, box = new THREE.Box3()) => { for (const m of meshes) box.expandByObject(m); return box; };

/**
 * Sorts a part's groups into the pieces a person would count: four tyres, six pistons, but one gear train.
 * Groups that all look the same are pieces by themselves; otherwise what touches belongs together.
 */
export function pieces(groups) {
  const list = groups.map((g) => { const meshes = []; g.traverse((o) => { if (o.isMesh && !o.userData.aid) meshes.push(o); }); return { meshes, box: boxOf(meshes) }; }).filter((p) => p.meshes.length);
  // Not alike: what sits inside another, such as a shaft in its sleeve.
  const middle = new THREE.Vector3(), inside = (p, l) => { p.box.getCenter(middle); return l.some((q) => q !== p && q.box.containsPoint(middle)); };
  const alike = (l) => l.length > 1 && l.every((p) => signature(p.meshes) === signature(l[0].meshes) && !inside(p, l));
  if (alike(list)) return list.map((p) => p.meshes);
  const sets = [];
  for (const p of list) {
    const near = sets.filter((s) => s.some((q) => q.box.intersectsBox(p.box)));
    for (const s of near) sets.splice(sets.indexOf(s), 1);
    sets.push([...near.flat(), p]);
  }
  const joined = sets.map((s) => { const m = s.flatMap((p) => p.meshes); return { meshes: m, box: boxOf(m) }; });
  return alike(joined) ? joined.map((p) => p.meshes) : [list.flatMap((p) => p.meshes)];
}

/** Parts whose telling side faces backwards. */
const BACKWARDS = ['steeringWheel', 'mirrors', 'rearWing', 'crashStructure', 'exhaustTail', 'tailpipe', 'turbineHousing', 'turbineWheel', 'bearingHousing', 'wastegates', 'finalDrive'];

/** groupsOf(id): the part's groups. sweepPose(): calls back once for each of several moments of the engine's cycle. */
export function createSolo({ renderer, scene, camera, controls, key, sweep, root, section, groupsOf, sweepPose, plain, clean }) {
  const s = { on: false, id: null, count: 1, all: false, placed: false };
  const stand = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.5 }));
  stand.receiveShadow = true; stand.visible = false; stand.layers.set(SOLO);
  scene.add(stand);
  scene.traverse((o) => { if (o.isLight) o.layers.enable(SOLO); });
  sweep.layers.enable(SOLO);
  // The rest of the model as thin outlines, to show where the part belongs.
  const ghost = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec3 n, v;void main(){float k=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4(vec3(.36,.42,.50)*(.016+.30*k*k*k),1.);}',
  });
  let before = null, meshes = [], list = [], box = new THREE.Box3(), masks = new Map(), points = [];
  const corners = (b) => Array.from({ length: 8 }, (_, k) => new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z));

  /** Puts the camera where the whole box fits between the list, the card and the controls. dir: from the box to the camera. */
  function frame(b, dir, within = points) {
    const c = b.getCenter(new THREE.Vector3()), z = dir.clone().normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    const half = innerWidth / 2, wide = clean || innerWidth < 820 ? 0.86 : THREE.MathUtils.clamp((half - 330) / half, 0.45, 0.8), high = clean ? 0.82 : 0.6;
    const v = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), h = v * camera.aspect;
    let far = 0;
    const p = new THREE.Vector3();
    for (const q of within) { p.copy(q).sub(c); far = Math.max(far, p.dot(z) + Math.max(Math.abs(p.dot(x)) / (h * wide), Math.abs(p.dot(y)) / (v * high))); }
    controls.target.copy(c); camera.position.copy(c).addScaledVector(z, far);
    const r = b.getSize(new THREE.Vector3()).length() / 2;
    controls.minDistance = r * 0.35; controls.maxDistance = Math.max(far * 4, before.maxDistance);
    camera.near = Math.min(before.near, r * 0.05); camera.updateProjectionMatrix();
  }
  /** The lamp keeps its place; its shadow picture covers only the part, so small parts get sharp shadows too. */
  function light(dir) {
    const c = box.getCenter(new THREE.Vector3()), r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 0.01), far = before.lampFrom.distanceTo(before.lamp);
    // From above, over the shoulder of whoever looks.
    const turn = Math.atan2(dir.x, dir.z) + 0.75;
    key.position.set(Math.sin(turn) * 0.62, 0.78, Math.cos(turn) * 0.62).normalize().multiplyScalar(far).add(c); key.updateMatrixWorld();
    key.target.position.copy(c); key.target.updateMatrixWorld();
    key.angle = Math.min(1.2, Math.asin(Math.min(0.9, (r * 1.7) / far))); key.penumbra = 0.15;
    key.shadow.camera.near = Math.max(0.5, far - r * 1.7); key.shadow.camera.far = far + r * 4;
    key.shadow.normalBias = before.normalBias * Math.min(1, r / 1.2); key.shadow.bias = -0.0006;
    stand.position.set(c.x, box.min.y - r * 0.12, c.z); stand.scale.setScalar(r * 5);
  }
  /** A direction that shows depth: the one the user already looks from, but never flat or straight down. */
  const seenFrom = () => { const d = camera.position.clone().sub(controls.target).normalize(), flat = Math.hypot(d.x, d.z) || 1, up = THREE.MathUtils.clamp(d.y, 0.28, 0.62); const q = Math.sqrt(1 - up * up) / flat; return flat < 0.05 ? new THREE.Vector3(0.6, 0.4, 0.7) : new THREE.Vector3(d.x * q, up, d.z * q); };

  /** Where a part is first seen from: ahead or behind, and from its own side of the car. */
  const bestSide = (id) => { const x = (box.min.x + box.max.x) / 2 - root.position.x, wide = box.max.x - box.min.x; return new THREE.Vector3(Math.abs(x) > wide * 0.25 ? Math.sign(x) * 0.75 : 0.65, 0.42, BACKWARDS.includes(id) ? -0.75 : 0.75); };

  function put(next) {
    for (const [m, mask] of masks) m.layers.mask = mask;
    masks = new Map(); meshes = next;
    for (const m of meshes) { masks.set(m, m.layers.mask); m.layers.set(SOLO); }
    section?.only(new Set(meshes));
    box = new THREE.Box3();
    points = [];
    // Several moments, because a piston needs room for its stroke. A few hundred corners of each mesh are enough to fit it.
    sweepPose(() => {
      boxOf(meshes, box);
      for (const m of meshes) { const a = m.geometry.attributes.position, many = Math.min(a.count, 240); for (let i = 0; i < many; i++) points.push(new THREE.Vector3().fromBufferAttribute(a, Math.floor(((i * 0.618034) % 1) * a.count)).applyMatrix4(m.matrixWorld)); }
    });
  }
  return Object.assign(s, {
    /** group: the piece the user clicked, if any. */
    enter(id, group = null) {
      if (!s.on) {
        before = { position: camera.position.clone(), target: controls.target.clone(), layers: camera.layers.mask, shadowLayers: key.shadow.camera.layers.mask, near: camera.near, minDistance: controls.minDistance, maxDistance: controls.maxDistance, polar: controls.maxPolarAngle,
          lampFrom: key.position.clone(), lamp: key.target.position.clone(), light: scene.environmentIntensity, around: scene.environment, paper: sweep.material, angle: key.angle, penumbra: key.penumbra, from: key.shadow.camera.near, to: key.shadow.camera.far, normalBias: key.shadow.normalBias, bias: key.shadow.bias };
        camera.layers.set(SOLO); key.shadow.camera.layers.set(SOLO); key.shadow.camera.layers.enable(2);
        controls.maxPolarAngle = Math.PI * 0.94; stand.visible = true;
        ALONE.value = 1; scene.environmentIntensity = before.light * 1.3; scene.environment = plain.light; sweep.material = plain.paper;
      }
      Object.assign(s, { on: true, id, all: false, placed: false });
      list = pieces(groupsOf(id)); s.count = list.length;
      put(list.find((l) => group && l.some((m) => { for (let o = m; o; o = o.parent) if (o === group) return true; return false; })) ?? list[0]);
      stand.visible = true; light(bestSide(id)); frame(box, bestSide(id));
    },
    /** All pieces of the part, or one. */
    showAll(on) { const dir = seenFrom(); s.all = on; put(on ? list.flat() : list[0]); light(dir); if (!s.placed) frame(box, dir); },
    /** With the rest of the model around it as outlines. */
    place(on) { const dir = seenFrom(); s.placed = on; stand.visible = !on; const all = on && boxOf([root]); if (on) frame(all, dir, corners(all)); else frame(box, dir); },
    leave() {
      if (!s.on) return;
      put([]); section?.only(null);
      camera.position.copy(before.position); controls.target.copy(before.target); camera.layers.mask = before.layers; camera.near = before.near; camera.updateProjectionMatrix();
      Object.assign(controls, { minDistance: before.minDistance, maxDistance: before.maxDistance, maxPolarAngle: before.polar });
      ALONE.value = 0; scene.environmentIntensity = before.light; scene.environment = before.around; sweep.material = before.paper;
      key.position.copy(before.lampFrom); key.updateMatrixWorld(); key.target.position.copy(before.lamp); key.target.updateMatrixWorld(); key.angle = before.angle; key.penumbra = before.penumbra;
      key.shadow.camera.layers.mask = before.shadowLayers; key.shadow.camera.near = before.from; key.shadow.camera.far = before.to; key.shadow.normalBias = before.normalBias; key.shadow.bias = before.bias;
      stand.visible = false;
      Object.assign(s, { on: false, id: null, count: 1, all: false, placed: false });
    },
    has: (mesh) => masks.has(mesh),
    meshes: () => meshes,
    /** How far a section with this normal can travel through the part, in the model's millimetres. */
    range(normal) {
      const n = new THREE.Vector3(...normal), d = corners(box).map((p) => -n.dot(root.worldToLocal(p)));
      return { from: Math.min(...d), to: Math.max(...d) };
    },
    /** Turns the camera to the side that a section with this normal opens. */
    face(normal) {
      const n = new THREE.Vector3(...normal).negate(), side = Math.abs(n.y) > 0.9 ? new THREE.Vector3(0.45, 0, 0.6) : new THREE.Vector3(0, 0.38, 0).addScaledVector(new THREE.Vector3(0, 1, 0).cross(n), 0.45);
      frame(box, n.add(side));
    },
    /** After the main picture: the outlines of the rest. */
    outline() {
      if (!s.on || !s.placed) return;
      const mask = camera.layers.mask, clear = renderer.autoClear, seen = sweep.visible;
      camera.layers.set(0); scene.overrideMaterial = ghost; renderer.autoClear = false; sweep.visible = false;
      const aside = scene.children.filter((o) => o.isMesh && o.visible); for (const o of aside) o.visible = false;
      renderer.render(scene, camera);
      for (const o of aside) o.visible = true;
      camera.layers.mask = mask; scene.overrideMaterial = null; renderer.autoClear = clear; sweep.visible = seen;
    },
  });
}
