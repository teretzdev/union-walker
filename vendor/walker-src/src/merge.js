import * as THREE from 'three';

/**
 * Bake a static group down to a handful of meshes.
 *
 * The town is built the readable way: every railing post, crate, tarp and
 * figure is its own mesh with its own transform, because that is how you place
 * a village. It is not how you draw one — each of those meshes is a separate
 * draw call, and there are thousands of them.
 *
 * Nothing here moves, so the transforms can be baked into the vertices once at
 * build time. Meshes are merged per material, and per cell, so a merged mesh
 * still covers a small patch of deck and the camera can still cull it.
 *
 * Call it after anything that reads per-mesh bounds (the home framing does).
 */
export function mergeStatic(group, { cellSize = 45 } = {}) {
  if (!group) return null;

  group.updateWorldMatrix(true, true);
  const invGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();

  const buckets = new Map();
  const victims = [];
  const rel = new THREE.Matrix4();
  const center = new THREE.Vector3();

  group.traverse((n) => {
    if (!n.isMesh || n.isInstancedMesh || n.isSkinnedMesh) return;
    const mat = n.material;
    if (!mat || Array.isArray(mat)) return;
    // transparent surfaces are sorted per object: leave them alone
    if (mat.transparent || mat.opacity < 1) return;

    const geo = n.geometry;
    if (!geo || !geo.attributes || !geo.attributes.position) return;

    // where this mesh sits in the group's own space, for the cell buckets
    rel.multiplyMatrices(invGroup, n.matrixWorld);
    if (!geo.boundingBox) geo.computeBoundingBox();
    center.copy(geo.boundingBox.getCenter(new THREE.Vector3())).applyMatrix4(rel);
    const cx = Math.floor(center.x / cellSize);
    const cz = Math.floor(center.z / cellSize);
    const key = `${mat.uuid}|${n.castShadow ? 1 : 0}${n.receiveShadow ? 1 : 0}|${cx}|${cz}`;

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { material: mat, castShadow: n.castShadow, receiveShadow: n.receiveShadow, geoms: [] };
      buckets.set(key, bucket);
    }

    const copy = geo.clone();
    copy.applyMatrix4(rel);
    if (!copy.attributes.normal) copy.computeVertexNormals();
    bucket.geoms.push(copy);
    victims.push(n);
  });

  if (!victims.length) return null;

  const merged = new THREE.Group();
  merged.name = 'merged-static';

  for (const bucket of buckets.values()) {
    const geometry = mergeGeometries(bucket.geoms);
    bucket.geoms.forEach((g) => g.dispose());
    if (!geometry) continue;

    const mesh = new THREE.Mesh(geometry, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.matrixAutoUpdate = false; // vertices are already in group space
    merged.add(mesh);
  }

  victims.forEach((m) => m.parent && m.parent.remove(m));
  group.add(merged);

  return { source: victims.length, merged: merged.children.length };
}

/** Concatenate position / normal / uv and an index into one buffer geometry. */
function mergeGeometries(geoms) {
  let vertices = 0;
  let indices = 0;
  for (const g of geoms) {
    vertices += g.attributes.position.count;
    indices += g.index ? g.index.count : g.attributes.position.count;
  }
  if (!vertices) return null;

  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const uv = new Float32Array(vertices * 2);
  const index = vertices > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);

  let vo = 0;
  let io = 0;

  for (const g of geoms) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;

    for (let i = 0; i < p.count; i++) {
      const k = (vo + i) * 3;
      position[k] = p.getX(i);
      position[k + 1] = p.getY(i);
      position[k + 2] = p.getZ(i);
      if (n) {
        normal[k] = n.getX(i);
        normal[k + 1] = n.getY(i);
        normal[k + 2] = n.getZ(i);
      } else {
        normal[k + 1] = 1;
      }
      if (u) {
        uv[(vo + i) * 2] = u.getX(i);
        uv[(vo + i) * 2 + 1] = u.getY(i);
      }
    }

    if (g.index) {
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) index[io + i] = src[i] + vo;
      io += src.length;
    } else {
      for (let i = 0; i < p.count; i++) index[io + i] = vo + i;
      io += p.count;
    }

    vo += p.count;
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(position, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}
