// Cuts the model with one plane and fills the cut faces. Every closed mesh the plane passes through is
// drawn into the stencil buffer, then a cap in that part's own material is painted where it is solid.
import * as THREE from 'three';
import { MATERIALS as M, cutFace, setClipping } from './materials.js';

const stencil = (side, op) => new THREE.MeshBasicMaterial({
  side, colorWrite: false, depthWrite: false, depthTest: false,
  stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
});
// Castings first: whatever sits inside them paints over their cut face.
const BASE = new Set([M.cast, M.castIron, M.cover, M.carbon, M.foil, M.rubber, M.hose, M.orange, M.laminated, M.fins, M.livery, M.tyre, M.fabric]);

/** gpu: { clip, toNode, stencil } when the WebGPU renderer clips through a ClippingGroup. */
export function createSection(root, unit, gpu = null) {
  const plane = new THREE.Plane();
  const convert = gpu?.stencil ?? ((m) => m);
  const back = convert(stencil(THREE.BackSide, THREE.IncrementWrapStencilOp));
  const front = convert(stencil(THREE.FrontSide, THREE.DecrementWrapStencilOp));
  back.clippingPlanes = front.clippingPlanes = [plane];
  const quad = new THREE.PlaneGeometry(2, 2);
  const holder = new THREE.Group();
  (gpu ? gpu.clip.parent : root.parent).add(holder); // the caps lie on the plane, so they stay outside the clipping
  const items = [], aids = [];
  root.traverse((o) => { if (o.isMesh) (o.userData.aid ? aids : items).push(o); });
  items.sort((a, b) => BASE.has(b.material) - BASE.has(a.material));
  const caps = items.map((mesh, i) => {
    mesh.geometry.computeBoundingBox();
    const { min, max } = mesh.geometry.boundingBox;
    const box = Array.from({ length: 8 }, (_, k) => new THREE.Vector3(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z));
    return { mesh, order: 10 + i * 3, on: false, made: null, box };
  });
  const make = (c) => {
    const [a, b] = [back, front].map((m, k) => {
      const s = new THREE.Mesh(c.mesh.geometry, m);
      s.renderOrder = c.order + k; s.raycast = () => {};
      s.userData.aid = true;
      c.mesh.add(s);
      s.updateWorldMatrix(false, false);
      return s;
    });
    const own = c.mesh.userData.metal ?? c.mesh.userData.own ?? c.mesh.material;
    const cap = new THREE.Mesh(quad, gpu ? gpu.toNode(cutFace(own)) : cutFace(own));
    cap.renderOrder = c.order + 2; cap.raycast = () => {};
    holder.add(cap);
    c.made = [a, b, cap];
  };
  let active = false;
  const facingZ = new THREE.Vector3(0, 0, 1), toPlane = new THREE.Matrix4(), at = new THREE.Matrix4();
  const corner = Array.from({ length: 8 }, () => new THREE.Vector3());
  const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  /** Where the plane cuts a part's box: [x0, y0, x1, y1] on the plane. null: untouched, false: wholly cut away. */
  const slice = (c) => {
    at.multiplyMatrices(toPlane, c.mesh.matrixWorld);
    let gone = true;
    c.box.forEach((p, i) => { if (corner[i].copy(p).applyMatrix4(at).z >= 0) gone = false; });
    if (gone) return false;
    let r = null;
    for (const [i, j] of EDGES) {
      const p = corner[i], q = corner[j];
      if (p.z < 0 === q.z < 0) continue;
      const t = p.z / (p.z - q.z), x = p.x + (q.x - p.x) * t, y = p.y + (q.y - p.y) * t;
      r = r ? [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)] : [x, y, x, y];
    }
    return r;
  };

  return {
    plane,
    /** normal points to the side that stays. */
    set(normal, constant) {
      active = Boolean(normal);
      if (active) {
        plane.normal.copy(normal).normalize(); plane.constant = constant;
        holder.quaternion.setFromUnitVectors(facingZ, plane.normal);
        holder.position.copy(plane.normal).multiplyScalar(-constant);
        holder.scale.setScalar(unit);
      }
      if (gpu) { gpu.clip.clippingPlanes = [plane]; gpu.clip.enabled = active; }
      else setClipping(active ? [plane] : null);
      // The gas volume clips itself in its shader.
      for (const o of aids) o.material.uniforms.cut.value.set(...(active ? [...plane.normal, plane.constant] : [0, 0, 0, 1]));
    },
    /** Call after posing: only meshes the plane really crosses cost anything. */
    update() {
      let layer = 0;
      if (active) { holder.updateWorldMatrix(true, false); toPlane.copy(holder.matrixWorld).invert(); }
      for (const c of caps) {
        let seen = active;
        for (let o = c.mesh.parent; seen && o; o = o.parent) if (!o.visible) seen = false;
        const cut = seen ? slice(c) : null, on = Boolean(cut);
        c.mesh.visible = cut !== false; // nothing of it is left to draw
        if (on && !c.made) make(c);
        // The cap only has to cover the part's own slice; full-screen caps are what makes a cut slow.
        // Later caps lie a hair in front, so where solids overlap the last one painted wins.
        if (on) {
          const cap = c.made[2], [x0, y0, x1, y1] = cut;
          cap.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.02 * ++layer);
          cap.scale.set((x1 - x0) / 2 + 0.1, (y1 - y0) / 2 + 0.1, 1);
        }
        if (c.made && c.on !== on) for (const m of c.made) m.visible = on;
        c.on = on;
      }
      if (active) holder.updateMatrixWorld();
    },
    active: () => active,
    crossed: () => caps.filter((c) => c.on).length,
  };
}
