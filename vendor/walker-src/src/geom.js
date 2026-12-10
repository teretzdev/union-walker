import * as THREE from 'three';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const UP = new THREE.Vector3(0, 1, 0);

// Place and orient an object so its local +Y axis runs from a to b.
export function alignBetween(obj, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  obj.position.copy(a).addScaledVector(dir, 0.5);
  obj.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return dir.length();
}

// A box beam spanning two points.
export function strut(a, b, w, d, mat) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, d), mat);
  alignBetween(m, a, b);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// A cylinder spanning two points.
export function rod(a, b, r, mat, seg = 12) {
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  alignBetween(m, a, b);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// A flexible hose / cable following a smooth curve through the given points.
export function tube(points, radius, mat, seg = 40) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, seg, radius, 6, false);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function boxMesh(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
