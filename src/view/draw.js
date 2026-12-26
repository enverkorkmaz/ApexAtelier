// A run of the car's solids uses one finish, one set of lights and one camera. Let three.js set
// them up on the first draw. The rest need only their own matrices, winding and vertex array.
import * as THREE from 'three';

export function carDraws(renderer, root) {
  // The rig moves the groups. The packed meshes keep their local transform, including
  // when a group comes away from the car.
  root.traverse((o) => {
    if (o.isMesh && !o.userData.aid) { o.updateMatrix(); o.matrixAutoUpdate = false; }
  });
  const gl = renderer.getContext(), direct = renderer.renderBufferDirect;
  const bind = gl.bindVertexArray.bind(gl), arrays = new WeakMap();
  // Three keeps a vertex array per geometry and program. Remember the ones it builds for us,
  // and put its last binding back before returning control to it.
  let bound = null, borrowed = false;
  gl.bindVertexArray = (vao) => { bound = vao; bind(vao); };
  function restore() {
    if (borrowed) { bind(bound); borrowed = false; }
  }
  const setup = (material) => {
    const program = renderer.properties.get(material).currentProgram;
    let vaos = arrays.get(program);
    if (!vaos) { vaos = new WeakMap(); arrays.set(program, vaos); }
    return { material, program, vaos, uniforms: program.getUniforms().map };
  };

  let last, depth, count, face, eye, frame;
  function draw(camera, scene, geometry, material, object, group) {
    const index = geometry.index, info = renderer.info;
    if (camera !== eye || info.render.frame !== frame) {
      eye = camera; frame = info.render.frame;
      last = depth = count = face = null;
    }
    // The packed solids never change their vertex or index buffers. The gas, floor, contact
    // picture and other shaders still go through three.js in full.
    const stencil = material.stencilWrite;
    const shadow = material.isMeshDepthMaterial;
    const solid = material.isMeshPhysicalMaterial && material.defines.FINISH !== undefined;
    if (!index || group || material.wireframe || geometry.drawRange.count !== Infinity || !(solid || shadow || stencil)) {
      last = depth = count = face = null;
      restore();
      return direct(camera, scene, geometry, material, object, group);
    }

    // A section alternates two programs. The counter uses no textures, so the cap's bindings
    // survive it. All the cut faces in materials.js differ only in colour.
    let run;
    if (stencil) {
      last = depth = null;
      run = solid ? face : count;
    } else {
      count = face = null;
      // Three makes separate depth materials when clipping. The car casts the same opaque
      // shadow through the same plane whatever the paint on the part.
      run = shadow ? depth : last?.material === material ? last : null;
    }
    const vao = run?.vaos.get(geometry);
    if (!vao) {
      restore();
      direct(camera, scene, geometry, material, object, group);
      run = setup(material);
      run.vaos.set(geometry, bound);
      if (stencil) {
        if (solid) face = run; else count = run;
      } else if (shadow) depth = run;
      else last = run;
      return;
    }
    const { state } = renderer, u = run.uniforms, reverse = object.matrixWorld.determinantAffine() < 0;
    if (stencil) {
      state.useProgram(run.program.program);
      state.setMaterial(material, reverse);
      if (solid) u.diffuse.setValue(gl, material.color);
    } else state.setFlipSided((material.side === THREE.BackSide) !== reverse);
    u.modelViewMatrix.setValue(gl, object.modelViewMatrix);
    u.normalMatrix?.setValue(gl, object.normalMatrix);
    u.modelMatrix?.setValue(gl, object.matrixWorld);
    bind(vao); borrowed = true;
    gl.drawElements(gl.TRIANGLES, index.count, index.array.BYTES_PER_ELEMENT === 2 ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 0);
    info.update(index.count, gl.TRIANGLES, 1);
  }

  return (render) => {
    renderer.renderBufferDirect = draw;
    try { render(); }
    finally { restore(); renderer.renderBufferDirect = direct; }
  };
}
