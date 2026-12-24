// Cuts the model with one plane and fills the cut faces. Every closed mesh the plane passes through is
// drawn into the stencil buffer, then a cap in that part's own material is painted where it is solid.
import * as THREE from 'three';
import { MATERIALS as M, cutFace, setClipping } from './materials.js';

const stencil = (side, op) => new THREE.MeshBasicMaterial({
  side, colorWrite: false, depthWrite: false, depthTest: false,
  stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op,
});
// Castings first: whatever sits inside them paints over their cut face.
const BASE = new Set([M.cast, M.castIron, M.cover, M.carbon]);

/** gpu: { clip, toNode, stencil } when the WebGPU renderer clips through a ClippingGroup. */
export function createSection(root, unit, gpu = null) {
  const plane = new THREE.Plane();
  const convert = gpu?.stencil ?? ((m) => m);
  const back = convert(stencil(THREE.BackSide, THREE.IncrementWrapStencilOp));
  const front = convert(stencil(THREE.FrontSide, THREE.DecrementWrapStencilOp));
  back.clippingPlanes = front.clippingPlanes = [plane];
  const quad = new THREE.PlaneGeometry(2400, 2400);
  const holder = new THREE.Group();
  (gpu ? gpu.clip.parent : root.parent).add(holder); // the caps lie on the plane, so they stay outside the clipping
  const items = [], aids = [];
  root.traverse((o) => { if (o.isMesh) (o.userData.aid ? aids : items).push(o); });
  items.sort((a, b) => BASE.has(b.material) - BASE.has(a.material));
  const caps = items.map((mesh, i) => {
    mesh.geometry.computeBoundingSphere();
    return { mesh, order: 10 + i * 3, on: false, made: null, sphere: new THREE.Sphere() };
  });
  const make = (c) => {
    const [a, b] = [back, front].map((m, k) => {
      const s = new THREE.Mesh(c.mesh.geometry, m);
      s.renderOrder = c.order + k; s.raycast = () => {};
      s.userData.aid = true;
      c.mesh.add(s);
      return s;
    });
    const own = c.mesh.userData.metal ?? c.mesh.userData.own ?? c.mesh.material;
    const cap = new THREE.Mesh(quad, gpu ? gpu.toNode(cutFace(own)) : cutFace(own));
    cap.renderOrder = c.order + 2; cap.raycast = () => {};
    holder.add(cap);
    c.made = [a, b, cap];
  };
  let active = false;
  const facingZ = new THREE.Vector3(0, 0, 1);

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
      for (const c of caps) {
        let on = false;
        if (active) {
          let seen = true;
          for (let o = c.mesh; o; o = o.parent) if (!o.visible) { seen = false; break; }
          if (seen) {
            c.sphere.copy(c.mesh.geometry.boundingSphere).applyMatrix4(c.mesh.matrixWorld);
            on = Math.abs(plane.distanceToPoint(c.sphere.center)) < c.sphere.radius;
          }
        }
        if (on && !c.made) make(c);
        if (c.made && c.on !== on) for (const m of c.made) m.visible = on;
        c.on = on;
      }
    },
    active: () => active,
    crossed: () => caps.filter((c) => c.on).length,
  };
}
