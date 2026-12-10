import * as THREE from 'three';
import { V, strut, rod, boxMesh } from './geom.js';

/**
 * Command Bay interior, built in eye-local space (+Z is forward).
 * Room is 5.7 x 4.5 x 2.6 m sitting inside the crawler's bridge shell.
 */
export function buildInterior(M, T) {
  const g = new THREE.Group();

  const at = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    return mesh;
  };
  const add = (o) => {
    g.add(o);
    return o;
  };

  const dark = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x242a2b, roughness: 0.85, metalness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x39433f, roughness: 0.85, metalness: 0.5 });
  const trimLight = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x59655f, roughness: 0.8, metalness: 0.5 });
  const rust = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x7d5638, roughness: 0.95, metalness: 0.3 });
  const warmLamp = new THREE.MeshStandardMaterial({ color: 0x2a1f0e, emissive: 0xffd7a6, emissiveIntensity: 2.4, roughness: 0.6 });
  const holoMat = new THREE.MeshBasicMaterial({
    map: T.holomap,
    transparent: true,
    toneMapped: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const holoLine = new THREE.MeshStandardMaterial({ color: 0x0a2318, emissive: 0x35d98c, emissiveIntensity: 0.75, roughness: 0.6 });
  const gratingMat = new THREE.MeshStandardMaterial({ map: T.grating, roughness: 0.85, metalness: 0.45 });
  const screenMat = (i) => new THREE.MeshBasicMaterial({ map: T.screens[i].texture, toneMapped: false });

  /* ---------------- shell ---------------- */
  add(at(boxMesh(5.7, 0.12, 4.5, gratingMat), 0, -1.78, 0)); // deck
  add(at(boxMesh(5.7, 0.12, 4.5, dark), 0, 0.86, 0)); // ceiling
  add(at(boxMesh(0.14, 2.7, 4.5, trim), 2.86, -0.46, 0));
  add(at(boxMesh(0.14, 2.7, 4.5, trim), -2.86, -0.46, 0));
  add(at(boxMesh(5.7, 2.7, 0.14, trim), 0, -0.46, -2.3));

  // wainscot, ribs and fittings so the walls are not blank slabs
  for (const s of [1, -1]) {
    add(at(boxMesh(0.16, 0.55, 4.4, rust), 2.82 * s, -1.32, 0));
    for (let i = 0; i < 4; i++) {
      add(at(boxMesh(0.18, 2.0, 0.16, trimLight), 2.8 * s, -0.2, -1.8 + i * 1.2));
    }
    add(at(boxMesh(0.1, 0.16, 3.6, M.steel), 2.78 * s, 0.3, 0));
  }

  // wall map board and a fire extinguisher
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.1),
    new THREE.MeshBasicMaterial({ map: T.holomap, transparent: true, toneMapped: false }),
  );
  board.position.set(-2.77, 0.05, -0.4);
  board.rotation.y = Math.PI / 2;
  add(board);
  add(at(boxMesh(1.65, 1.25, 0.06, dark), -2.83, 0.05, -0.4));

  const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.5, 10), new THREE.MeshStandardMaterial({ color: 0x7d2a1e, roughness: 0.7, metalness: 0.4 }));
  ext.position.set(2.72, -1.15, 1.5);
  add(ext);

  // ceiling lamps
  for (const lz of [0.4, -1.1]) {
    add(at(boxMesh(2.4, 0.05, 0.26, warmLamp), 0, 0.78, lz));
    add(at(boxMesh(2.6, 0.14, 0.36, dark), 0, 0.8, lz));
  }

  // ducts and pipes overhead
  add(strut(V(-2.7, 0.66, -2.2), V(-2.7, 0.66, 2.1), 0.24, 0.24, rust));
  add(strut(V(2.55, 0.7, -2.2), V(2.55, 0.7, 2.1), 0.12, 0.12, M.steel));
  add(strut(V(2.2, 0.74, -2.2), V(2.2, 0.74, 2.1), 0.08, 0.08, rust));

  /* ---------------- forward glazing ---------------- */
  add(at(boxMesh(5.6, 0.36, 0.62, trim), 0, -1.16, 1.95)); // sill
  add(at(boxMesh(5.6, 0.34, 0.5, dark), 0, 0.7, 1.97)); // header

  // the glazing panels are left out on purpose: from the inside the frame
  // alone keeps the wasteland readable instead of a milky reflection
  for (const mx of [-2.66, -1.33, 0, 1.33, 2.66]) {
    add(at(boxMesh(0.08, 1.8, 0.12, M.chassis), mx, -0.22, 2.02));
  }
  add(at(boxMesh(5.42, 0.07, 0.12, M.chassis), 0, -0.62, 2.02));
  // wiper arms parked at the base of the glass
  for (const wx of [-1.6, 1.2]) {
    add(strut(V(wx, -1.02, 1.98), V(wx + 0.55, -0.62, 1.94), 0.05, 0.05, M.steel));
  }

  /* ---------------- holomap table ---------------- */
  const TZ = 0.78;
  const TOP = -0.86;

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.5, 0.88, 12), M.steel);
  pedestal.position.set(0, -1.31, TZ);
  pedestal.castShadow = true;
  add(pedestal);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 24), dark);
  rim.position.set(0, TOP, TZ);
  add(rim);
  const rimLip = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.04, 8, 28), M.steel);
  rimLip.rotation.x = Math.PI / 2;
  rimLip.position.set(0, TOP + 0.07, TZ);
  add(rimLip);

  const holo = new THREE.Mesh(new THREE.CircleGeometry(0.82, 32), holoMat);
  holo.rotation.x = -Math.PI / 2;
  holo.position.set(0, TOP + 0.08, TZ);
  add(holo);

  // raised terrain blocks on the map
  const spires = [
    [-0.3, 0.14, 0.15, 0.16],
    [0.16, -0.2, 0.12, 0.12],
    [-0.06, 0.3, 0.1, 0.1],
    [0.34, 0.26, 0.09, 0.14],
    [0.04, -0.34, 0.11, 0.09],
  ];
  for (const [sx, sz, s, h] of spires) {
    add(at(boxMesh(s, h, s, holoLine), sx, TOP + 0.08 + h / 2, TZ + sz));
  }

  // rail in front of the table
  for (const rx of [-1.3, 0, 1.3]) {
    add(at(boxMesh(0.07, 0.95, 0.07, M.steel), rx, -1.22, TZ + 0.92));
  }
  add(at(boxMesh(2.7, 0.07, 0.07, M.steel), 0, -0.77, TZ + 0.92));
  add(at(boxMesh(2.7, 0.05, 0.05, M.steel), 0, -1.17, TZ + 0.92));

  // mug left on the rim
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 10), M.hull), 0.58, TOP + 0.09, TZ + 0.36));

  /* ---------------- consoles ---------------- */
  function console(side, screenIdx) {
    const cx = 2.35 * side;
    add(at(boxMesh(0.9, 0.1, 1.55, trim), cx, -1.06, 0.1));
    add(at(boxMesh(0.78, 1.05, 1.4, dark), cx, -1.58, 0.1));
    // angled screen on the outboard face, turned toward the room
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.55), screenMat(screenIdx));
    scr.position.set(cx - 0.28 * side, -0.62, 0.1);
    scr.rotation.y = (-Math.PI / 2) * side;
    scr.rotation.x = -0.18;
    add(scr);
    add(at(boxMesh(0.12, 0.62, 1.0, dark), cx - 0.4 * side, -0.6, 0.1));
    // keyboard
    add(at(boxMesh(0.34, 0.05, 0.72, dark), cx - 0.15 * side, -1.0, 0.1));
  }
  console(1, 1);
  console(-1, 2);

  /* ---------------- chairs ---------------- */
  function chair(x, z, ry) {
    const c = new THREE.Group();
    c.add(at(boxMesh(0.55, 0.12, 0.55, dark), 0, -0.98, 0));
    c.add(at(boxMesh(0.55, 0.6, 0.12, dark), 0, -0.66, -0.24));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.62, 8), M.steel);
    post.position.set(0, -1.35, 0);
    c.add(post);
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    add(c);
  }
  chair(1.55, -0.55, -0.5);
  chair(-1.6, -0.4, 0.5);

  /* ---------------- crew ---------------- */
  function crew(x, z, ry, jacket) {
    const c = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.68, 8), dark);
    legs.position.y = -1.42;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.62, 9), jacket);
    torso.position.y = -0.78;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), M.hull);
    head.position.y = -0.36;
    const pack = boxMesh(0.28, 0.34, 0.16, rust);
    pack.position.set(0, -0.76, -0.2);
    for (const o of [legs, torso, head, pack]) {
      o.castShadow = true;
      c.add(o);
    }
    c.position.set(x, 0, z);
    c.rotation.y = ry;
    add(c);
  }
  const jacketA = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x3f5a52, roughness: 0.9, metalness: 0.1 });
  const jacketB = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x7a4a2c, roughness: 0.9, metalness: 0.1 });
  crew(1.02, 0.95, -2.5, jacketA);
  crew(-1.95, 0.1, Math.PI / 2, jacketB);
  crew(-1.5, 1.55, -0.15, jacketA);

  /* ---------------- back wall: banner, hatch, stencils ---------------- */
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.95),
    new THREE.MeshBasicMaterial({ map: T.decal, transparent: true, toneMapped: false }),
  );
  banner.position.set(0.9, -0.35, -2.21);
  add(banner);
  add(strut(V(-0.05, 0.14, -2.2), V(1.85, 0.14, -2.2), 0.05, 0.05, M.steel));

  add(at(boxMesh(1.0, 1.7, 0.1, dark), -1.95, -0.95, -2.2));
  for (let i = 0; i < 6; i++) {
    add(at(boxMesh(0.8, 0.045, 0.06, M.steel), -1.95, -1.7 + i * 0.28, -2.14));
  }

  // cable run along the back wall
  add(strut(V(-2.7, 0.55, -2.22), V(2.7, 0.55, -2.22), 0.09, 0.09, rust));

  /* ---------------- hanging work lamp (sways) ---------------- */
  const charm = new THREE.Group();
  charm.position.set(0.1, 0.8, -0.9);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), dark);
  cord.position.y = -0.275;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.2, 12, 1, true), rust);
  shade.position.y = -0.58;
  shade.castShadow = true;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), warmLamp);
  bulb.position.y = -0.64;
  charm.add(cord, shade, bulb);
  add(charm);

  /* ---------------- light ---------------- */
  const holoLight = new THREE.PointLight(0x76ffc0, 1.6, 3.0, 2);
  holoLight.position.set(0, -0.2, 0.3);
  g.add(holoLight);

  const lampLight = new THREE.PointLight(0xffc58c, 1.1, 4.2, 2);
  lampLight.position.set(0.1, 0.35, -0.9);
  g.add(lampLight);

  const screenLight = new THREE.PointLight(0x9fd8ff, 0.8, 3.0, 2);
  screenLight.position.set(1.5, -0.6, 0.4);
  g.add(screenLight);

  const bowFill = new THREE.PointLight(0xffd9b0, 0.35, 3.4, 2);
  bowFill.position.set(0, -0.9, 1.5);
  g.add(bowFill);

  return { group: g, charm };
}
