import * as THREE from 'three';
import { V, strut, boxMesh } from './geom.js';

/**
 * Cantina, built in eye-local space (+Z is forward, the eye sits at the origin).
 * A long, low mess room inside the hull at the cantina bay: serving counter and
 * galley hatch at the far end, two long tables, crew eating and trading rumours.
 * Room is 5.0 x 2.9 x 7.4 m, deck at y = -1.4.
 */
export function buildCantina(M, T) {
  const g = new THREE.Group();

  const at = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    return mesh;
  };
  const add = (o) => {
    g.add(o);
    return o;
  };

  /* ---------------- materials ---------------- */
  const wall = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x3b443e, roughness: 0.92, metalness: 0.35 });
  const trim = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x262c2a, roughness: 0.88, metalness: 0.5 });
  const trimLight = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x55605a, roughness: 0.82, metalness: 0.5 });
  const rust = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x7d5638, roughness: 0.95, metalness: 0.3 });
  const benchMat = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x62452c, roughness: 0.9, metalness: 0.2 });
  const tableMat = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x7b5a36, roughness: 0.85, metalness: 0.3 });
  const gratingMat = new THREE.MeshStandardMaterial({ map: T.grating, roughness: 0.85, metalness: 0.45 });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd9cfb2, roughness: 0.95, metalness: 0 });
  const warmLamp = new THREE.MeshStandardMaterial({ color: 0x2a1f0e, emissive: 0xffd09a, emissiveIntensity: 2.0, roughness: 0.6 });
  const bulb = new THREE.MeshStandardMaterial({ color: 0x2a1f0e, emissive: 0xffe6c2, emissiveIntensity: 1.6, roughness: 0.5 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffb267, toneMapped: false });

  const jacket = (c) => new THREE.MeshStandardMaterial({ map: T.panel, color: c, roughness: 0.92, metalness: 0.08 });

  /* ---------------- shell ---------------- */
  add(at(boxMesh(5.0, 0.12, 7.4, gratingMat), 0, -1.46, 2.9)); // deck
  add(at(boxMesh(5.0, 0.12, 7.4, trim), 0, 1.56, 2.9)); // ceiling
  add(at(boxMesh(0.14, 2.96, 7.4, wall), 2.53, 0.05, 2.9));
  add(at(boxMesh(0.14, 2.96, 7.4, wall), -2.53, 0.05, 2.9));
  add(at(boxMesh(5.0, 2.96, 0.14, wall), 0, 0.05, 6.5));
  add(at(boxMesh(5.0, 2.96, 0.14, wall), 0, 0.05, -0.87));

  // wainscot, ribs and a hazard kerb so the walls are not flat slabs
  for (const s of [1, -1]) {
    add(at(boxMesh(0.12, 0.62, 7.2, rust), 2.45 * s, -1.06, 2.9));
    for (let i = 0; i < 6; i++) {
      add(at(boxMesh(0.16, 2.5, 0.18, trimLight), 2.46 * s, 0.05, 0.1 + i * 1.15));
    }
    add(at(boxMesh(0.14, 0.12, 7.2, M.hazard), 2.44 * s, -1.34, 2.9));
    add(strut(V(2.34 * s, 1.22, 0.0), V(2.34 * s, 1.22, 6.2), 0.16, 0.16, M.steel));
    add(strut(V(2.28 * s, 1.0, 0.2), V(2.28 * s, 1.0, 6.0), 0.09, 0.09, rust));
  }

  // entry hatch behind the eye
  add(at(boxMesh(1.2, 2.1, 0.1, trim), 0.9, -0.35, -0.79));
  for (let i = 0; i < 5; i++) {
    add(at(boxMesh(1.0, 0.05, 0.06, M.steel), 0.9, -1.25 + i * 0.4, -0.72));
  }
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8), M.steel).translateX(-0.3).translateY(-0.4).translateZ(-0.7));

  /* ---------------- serving counter and galley ---------------- */
  add(at(boxMesh(3.6, 0.95, 0.7, trim), 0.1, -0.95, 5.95));
  add(at(boxMesh(3.8, 0.1, 0.82, M.steel), 0.1, -0.44, 5.95));
  add(at(boxMesh(3.6, 0.14, 0.72, M.hazard), 0.1, -1.34, 5.95));

  // back bar shelf and its brackets
  add(at(boxMesh(3.4, 0.1, 0.5, M.steel), 0.1, 0.16, 6.26));
  for (const bx of [-1.4, 0.1, 1.6]) {
    add(strut(V(bx, 0.1, 6.2), V(bx, -0.1, 6.44), 0.06, 0.06, M.steel));
  }

  // pots, kettle and the makings of scrap tea
  const pot = (px, pz, r, h) => {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, h, 14), M.steel), px, -0.44 + h / 2, pz));
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.7, 0.04, 12), warmLamp), px, -0.44 + h + 0.02, pz));
  };
  pot(-1.05, 5.95, 0.28, 0.34);
  pot(-0.42, 5.95, 0.22, 0.26);
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.3, 12), rust), 1.15, -0.29, 5.95));
  add(strut(V(1.15, -0.2, 5.95), V(1.34, -0.36, 5.95), 0.05, 0.05, rust)); // kettle spout

  // jars and mugs on the back shelf
  for (let i = 0; i < 5; i++) {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.24, 8), i % 2 ? rust : trimLight), -0.9 + i * 0.42, 0.33, 6.26));
  }
  for (const mx of [-0.75, 0.35, 1.35]) {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 8), M.hull), mx, -0.34, 5.9));
  }

  // galley hatch: a warm opening in the far wall with a rail under it
  add(at(boxMesh(1.3, 1.15, 0.08, trim), 0.1, 0.62, 6.42));
  add(at(boxMesh(1.18, 1.03, 0.04, glow), 0.1, 0.62, 6.39));
  add(at(boxMesh(1.4, 0.08, 0.14, M.steel), 0.1, 0.03, 6.4));

  // the cantina's own sign, straight off the outside livery
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 0.63),
    new THREE.MeshBasicMaterial({ map: T.signs.cantina, transparent: true, toneMapped: false }),
  );
  sign.position.set(1.55, 1.02, 6.42);
  sign.rotation.y = Math.PI;
  add(sign);

  // menu board with today's three courses
  add(at(boxMesh(1.35, 0.95, 0.06, trim), -1.62, 0.85, 6.43));
  for (let i = 0; i < 4; i++) {
    add(at(boxMesh(1.05 - (i % 2) * 0.25, 0.06, 0.02, paper), -1.62, 1.1 - i * 0.17, 6.39));
  }

  /* ---------------- long tables ---------------- */
  function table(z) {
    add(at(boxMesh(3.4, 0.09, 0.95, tableMat), -0.15, -0.62, z));
    for (const lx of [-1.5, 1.2]) {
      for (const lz of [z - 0.34, z + 0.34]) {
        add(at(boxMesh(0.1, 0.72, 0.1, M.steel), lx, -1.02, lz));
      }
    }
    for (const bz of [z - 0.62, z + 0.62]) {
      add(at(boxMesh(3.2, 0.1, 0.32, benchMat), -0.15, -1.08, bz));
      add(at(boxMesh(3.0, 0.08, 0.08, M.steel), -0.15, -1.3, bz));
    }
  }
  table(2.35);
  table(4.2);

  // trays, bowls, mugs and a bottle or two left on the tables
  const bowl = (x, z) => add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.07, 12), M.steel), x, -0.55, z));
  const mug = (x, z) => add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 8), M.hull), x, -0.52, z));
  add(at(boxMesh(0.42, 0.04, 0.3, trimLight), -1.15, -0.55, 2.2));
  mug(-1.05, 2.18);
  bowl(0.35, 2.45);
  bowl(0.62, 2.2);
  mug(0.9, 2.4);
  add(at(boxMesh(0.36, 0.04, 0.28, trimLight), 0.4, -0.55, 4.1));
  bowl(-0.35, 4.28);
  mug(-0.6, 4.1);
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 8), rust), 1.0, -0.45, 4.26));

  /* ---------------- crew ---------------- */
  const jacketA = jacket(0x415c52);
  const jacketB = jacket(0x7c4b2c);
  const jacketC = jacket(0x3d4a5c);

  function seated(x, z, ry, cloth) {
    const c = new THREE.Group();
    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.3, 9), trim);
    hips.position.y = -1.14;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.56, 9), cloth);
    torso.position.y = -0.79;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), M.hull);
    head.position.y = -0.42;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.075, 10), cloth);
    cap.position.y = -0.33;
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, 0.14), cloth);
    brim.position.set(0, -0.3, 0.1);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.42, 7), cloth);
    arm.position.set(0.21, -0.76, 0.12);
    arm.rotation.x = 0.5;
    for (const o of [hips, torso, head, cap, brim, arm]) {
      o.castShadow = true;
      c.add(o);
    }
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    add(c);
  }

  function standing(x, z, ry, cloth, apron) {
    const c = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.62, 8), trim);
    legs.position.y = -1.08;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.62, 9), cloth);
    torso.position.y = -0.5;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), M.hull);
    head.position.y = -0.09;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.09, 10), apron);
    cap.position.y = 0.03;
    for (const o of [legs, torso, head, cap]) {
      o.castShadow = true;
      c.add(o);
    }
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    add(c);
  }

  seated(-1.0, 2.72, Math.PI + 0.18, jacketA); // far side, facing the eye
  seated(0.55, 2.74, Math.PI - 0.22, jacketC);
  seated(1.12, 2.0, 0.16, jacketB); // near side, back to the eye, off the aisle
  seated(-0.75, 4.58, Math.PI + 0.1, jacketB);
  standing(0.5, 6.14, Math.PI - 0.15, jacketA, rust); // the cook, behind the counter

  /* ---------------- notice board of rumours ---------------- */
  add(at(boxMesh(0.06, 0.95, 1.4, trim), -2.44, 0.15, 3.35));
  const notes = [
    [-2.4, 0.4, 3.0, 0.22, 0.3, 0.1],
    [-2.4, 0.32, 3.5, 0.26, 0.2, -0.15],
    [-2.4, 0.02, 3.15, 0.18, 0.22, 0.05],
    [-2.4, -0.06, 3.72, 0.24, 0.18, 0.2],
    [-2.4, -0.24, 3.3, 0.2, 0.16, -0.1],
  ];
  for (const [nx, ny, nz, nw, nh, nr] of notes) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(nw, nh), paper);
    n.position.set(nx, ny, nz);
    n.rotation.y = Math.PI / 2;
    n.rotation.z = nr;
    add(n);
  }
  add(at(new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 5), M.steel), -2.38, 0.55, 3.02));

  /* ---------------- stove, crates, lockers ---------------- */
  add(at(boxMesh(0.9, 0.9, 0.9, trim), 2.0, -1.0, 4.6));
  add(at(boxMesh(0.94, 0.06, 0.94, M.steel), 2.0, -0.53, 4.6));
  add(at(boxMesh(0.5, 0.3, 0.06, glow), 2.0, -0.82, 4.12)); // firebox slit
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.18, 0.26, 12), rust), 2.0, -0.4, 4.6));
  add(strut(V(2.0, -0.28, 4.6), V(2.12, -0.1, 4.6), 0.055, 0.055, rust));

  const crate = (x, y, z, w, h, d, m) => add(at(boxMesh(w, h, d, m), x, y, z));
  crate(2.05, -1.12, 0.9, 0.8, 0.55, 0.7, rust);
  crate(2.0, -0.55, 0.95, 0.62, 0.48, 0.6, benchMat);
  crate(2.05, -1.12, 0.1, 0.7, 0.55, 0.6, trimLight);
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), rust), -2.05, -0.85, 1.0));
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), trimLight), -2.25, -1.15, 1.3));

  /* ---------------- hanging lamps ---------------- */
  const charms = [];
  for (const [lx, lz, drop] of [
    [-1.05, 2.45, 0.62],
    [-1.05, 3.95, 0.58],
    [-1.05, 5.4, 0.64],
  ]) {
    const c = new THREE.Group();
    c.position.set(lx, 1.55, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, drop, 6), trim);
    cord.position.y = -drop / 2;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.29, 0.24, 12, 1, true), rust);
    shade.position.y = -drop - 0.03;
    shade.castShadow = true;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), warmLamp);
    b.position.y = -drop - 0.09;
    const bulbLight = new THREE.PointLight(0xffbb82, 1.35, 4.0, 2);
    bulbLight.position.y = -drop - 0.2;
    c.add(cord, shade, b, bulbLight);
    add(c);
    charms.push(c);
  }

  /* ---------------- string lights across the ceiling ---------------- */
  add(strut(V(-2.4, 1.3, 0.4), V(2.4, 1.32, 0.9), 0.02, 0.02, trim));
  add(strut(V(2.4, 1.32, 0.9), V(-2.4, 1.3, 1.9), 0.02, 0.02, trim));
  for (let i = 0; i < 7; i++) {
    const sx = -2.2 + i * 0.72;
    const sy = 1.28 - Math.abs(sx) * 0.02;
    add(at(new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), bulb), sx, sy, 0.58 + (sx + 2.2) * 0.08));
  }

  /* ---------------- overhead ducts ---------------- */
  add(strut(V(-2.1, 1.35, -0.4), V(-2.1, 1.35, 5.9), 0.22, 0.22, rust));
  add(strut(V(-1.9, 1.4, -0.4), V(-1.9, 1.4, 5.9), 0.1, 0.1, M.steel));
  add(strut(V(1.9, 1.38, -0.4), V(1.9, 1.38, 3.0), 0.14, 0.14, M.steel));

  /* ---------------- light ---------------- */
  const hatchLight = new THREE.PointLight(0xffb877, 1.5, 4.0, 2);
  hatchLight.position.set(0.1, 0.5, 5.9);
  g.add(hatchLight);

  const stoveLight = new THREE.PointLight(0xff8a3c, 0.9, 3.0, 2);
  stoveLight.position.set(1.8, -0.7, 4.4);
  g.add(stoveLight);

  const fill = new THREE.PointLight(0xffd2a0, 0.5, 6.0, 2);
  fill.position.set(0, 0.6, 2.6);
  g.add(fill);

  return { group: g, charms };
}
