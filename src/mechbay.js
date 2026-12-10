import * as THREE from 'three';
import { V, strut, rod, tube, boxMesh } from './geom.js';

/**
 * Mech Bay, built in eye-local space (+Z is forward, the eye sits at the origin).
 * A tall service hangar in the aft hull: two small-mech stalls under an overhead
 * gantry, a stripped scout and one under a tarp, the pilot bench and lockers,
 * a workbench, and the ready board by the bay door.
 * Room is 8.2 x 4.2 x 8.8 m, deck at y = -1.7.
 */
export function buildMechBay(M, T) {
  const g = new THREE.Group();
  const add = (o) => {
    g.add(o);
    return o;
  };
  const at = (o, x, y, z) => {
    o.position.set(x, y, z);
    return o;
  };

  const DECK = -1.7;
  const CEIL = 2.5;

  /* ---------------- materials ---------------- */
  const wall = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x3a433d, roughness: 0.9, metalness: 0.4 });
  const wallDark = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x242a29, roughness: 0.88, metalness: 0.5 });
  const trim = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x2e3531, roughness: 0.86, metalness: 0.45 });
  const trimLight = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x59635c, roughness: 0.82, metalness: 0.5 });
  const rust = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x7a5539, roughness: 0.95, metalness: 0.3 });
  const floorMat = new THREE.MeshStandardMaterial({ map: T.grating, roughness: 0.9, metalness: 0.42 });
  const steel = M.steel;
  const rubber = M.rubber;
  const livery = M.livery;
  const chassis = M.chassis;

  const bodyGrey = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x747f74, roughness: 0.82, metalness: 0.4 });
  const bodyWarm = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x9a6438, roughness: 0.85, metalness: 0.35 });
  const paint = new THREE.MeshStandardMaterial({ color: 0xb8852c, roughness: 0.8, metalness: 0.2 });
  const canvasMat = new THREE.MeshStandardMaterial({ color: 0x6b5c3f, roughness: 1, metalness: 0.02, side: THREE.DoubleSide });
  const canvasDark = new THREE.MeshStandardMaterial({ color: 0x4f4430, roughness: 1, metalness: 0.02, side: THREE.DoubleSide });
  const paper = new THREE.MeshStandardMaterial({ color: 0xd9cfb2, roughness: 0.95, metalness: 0 });
  const warmLamp = new THREE.MeshStandardMaterial({ color: 0x2a1f0e, emissive: 0xffd09a, emissiveIntensity: 2.1, roughness: 0.6 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffb267, toneMapped: false });
  const cockpitGlow = new THREE.MeshStandardMaterial({ color: 0x0b1a16, emissive: 0x63e0b4, emissiveIntensity: 1.4, roughness: 0.5 });
  const canopyGlass = new THREE.MeshStandardMaterial({ color: 0x16262b, emissive: 0x2f8f9e, emissiveIntensity: 0.5, roughness: 0.22, metalness: 0.7 });
  const green = new THREE.MeshBasicMaterial({ color: 0x74e08a, toneMapped: false });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb43c, toneMapped: false });

  /* ---------------- shell ---------------- */
  add(at(boxMesh(8.2, 0.12, 8.8, floorMat), 0, DECK - 0.06, 2.0)); // deck
  add(at(boxMesh(8.2, 0.12, 8.8, wallDark), 0, CEIL + 0.06, 2.0)); // ceiling
  add(at(boxMesh(0.16, 4.2, 8.8, wall), -4.18, 0.4, 2.0));
  add(at(boxMesh(0.16, 4.2, 8.8, wall), 4.18, 0.4, 2.0));
  add(at(boxMesh(8.2, 4.2, 0.16, wall), 0, 0.4, 6.48));
  add(at(boxMesh(8.2, 4.2, 0.16, wall), 0, 0.4, -2.48));

  // ribs, wainscot and the hazard kerb along both flanks
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      add(at(boxMesh(0.2, 4.0, 0.24, trimLight), 4.04 * s, 0.35, -1.8 + i * 1.6));
    }
    add(at(boxMesh(0.12, 0.62, 8.6, rust), 4.08 * s, DECK + 0.5, 2.0));
    add(at(boxMesh(0.1, 0.16, 8.6, M.hazard), 4.06 * s, DECK + 0.08, 2.0));
    add(strut(V(4.0 * s, 1.92, -2.3), V(4.0 * s, 1.92, 6.3), 0.26, 0.1, trim)); // cable tray
    add(strut(V(3.98 * s, 1.5, -2.3), V(3.98 * s, 1.5, 6.3), 0.11, 0.11, rust)); // conduit
    for (let i = 0; i < 4; i++) {
      add(at(new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 10), steel), 3.96 * s, 1.5, -1.6 + i * 2.1)).rotation.x = Math.PI / 2;
    }
  }

  // overhead ducting down the middle, with hanging brackets
  add(strut(V(-1.4, 2.28, -2.3), V(-1.4, 2.28, 6.2), 0.34, 0.34, rust));
  add(strut(V(1.2, 2.32, -2.3), V(1.2, 2.32, 6.2), 0.18, 0.18, steel));
  for (let i = 0; i < 5; i++) {
    add(at(boxMesh(3.4, 0.06, 0.1, trimLight), 0, 2.46, -1.4 + i * 1.9));
  }

  /* ---------------- bay door and ready board ---------------- */
  add(at(boxMesh(5.24, 3.62, 0.16, trim), 0, -0.08, 6.36));
  for (let i = 0; i < 9; i++) {
    add(at(boxMesh(5.0, 0.3, 0.1, i % 2 ? trimLight : trim), 0, -1.42 + i * 0.36, 6.3));
  }
  add(at(boxMesh(5.0, 0.42, 0.12, M.hazard), 0, DECK + 0.2, 6.29));
  for (const s of [1, -1]) {
    add(at(boxMesh(0.26, 3.9, 0.3, chassis), 2.72 * s, -0.1, 6.32));
    add(at(boxMesh(0.1, 3.4, 0.06, livery), 2.56 * s, -0.1, 6.24));
  }
  // door motor and its chain
  add(at(boxMesh(0.5, 0.5, 0.4, chassis), 0, 1.92, 6.28));
  add(rod(V(0, 1.66, 6.28), V(0, 1.55, 6.28), 0.05, steel, 6));

  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.98),
    new THREE.MeshBasicMaterial({ map: T.signs.mech, transparent: true, toneMapped: false }),
  );
  sign.position.set(0, 2.28, 6.27);
  sign.rotation.y = Math.PI;
  add(sign);

  // pilot ready board: name tags and a lamp per stall
  add(at(boxMesh(1.28, 0.92, 0.07, trim), 3.35, 0.55, 6.34));
  for (let i = 0; i < 4; i++) {
    add(at(boxMesh(0.94, 0.13, 0.02, paper), 3.35, 0.88 - i * 0.2, 6.29));
    add(at(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.04), i === 2 ? amber : green), 2.92, 0.88 - i * 0.2, 6.26));
  }
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), steel), 3.72, 1.05, 6.3));

  /* ---------------- floor markings ---------------- */
  const mark = (x, y, z, w, d, mat = paint) => add(at(boxMesh(w, 0.02, d, mat), x, DECK + 0.01, z));
  function stall(cx, cz, w, d) {
    mark(cx, 0, cz - d / 2, w, 0.09);
    mark(cx, 0, cz + d / 2, w, 0.09);
    mark(cx - w / 2, 0, cz, 0.09, d);
    mark(cx + w / 2, 0, cz, 0.09, d);
    // walkway arrows into the bay
    mark(cx, 0, cz + d / 2 + 0.28, w * 0.42, 0.06, paint);
  }
  stall(-2.2, 3.7, 2.9, 2.7);
  stall(1.95, 4.6, 2.9, 2.7);
  mark(0, 0, 1.0, 1.5, 0.08);
  mark(0, 0, 1.0, 0.08, 2.2);
  // threshold stripes just inside the door
  for (let i = 0; i < 6; i++) {
    const stripe = boxMesh(0.62, 0.02, 0.44, M.hazard);
    stripe.position.set(-1.55 + i * 0.62, DECK + 0.012, 5.95);
    add(stripe);
  }

  /* ---------------- overhead gantry ---------------- */
  for (const s of [1, -1]) {
    add(strut(V(3.1 * s, 2.16, 1.1), V(3.1 * s, 2.16, 6.2), 0.12, 0.12, steel));
    for (let i = 0; i < 3; i++) {
      add(rod(V(3.1 * s, CEIL, 1.4 + i * 2.1), V(3.1 * s, 2.2, 1.4 + i * 2.1), 0.04, trim, 6));
    }
  }
  add(at(boxMesh(6.4, 0.18, 0.2, chassis), 0, 2.24, 3.9));
  add(at(boxMesh(0.36, 0.24, 0.34, trimLight), -1.7, 2.08, 3.9)); // trolley
  for (let i = 0; i < 7; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 5, 8), steel);
    link.position.set(-1.7, 1.94 - i * 0.075, 3.9);
    link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    add(link);
  }
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 6, 12, Math.PI * 1.4), steel);
  hook.position.set(-1.7, 1.32, 3.9);
  hook.rotation.y = Math.PI / 2;
  add(hook);
  add(at(boxMesh(0.5, 0.22, 0.5, trim), 2.4, 1.98, 2.4)); // a toolbox parked up top

  /* ---------------- the mechs ---------------- */
  function mechBody(cfg) {
    const m = new THREE.Group();
    const body = cfg.body;
    const accent = cfg.accent;
    const p = (o) => {
      m.add(o);
      return o;
    };

    for (const s of [-1, 1]) {
      const hip = V(0.4 * s, 2.0, 0);
      const knee = V(0.58 * s, 1.26, 0.1);
      const ankle = V(0.52 * s, 0.44, 0.02);

      // foot: wide pad, toe plate, heel block
      p(at(boxMesh(0.68, 0.22, 1.06, body), 0.52 * s, 0.12, 0.14));
      p(at(boxMesh(0.62, 0.12, 0.3, steel), 0.52 * s, 0.07, 0.64));
      p(at(boxMesh(0.56, 0.14, 0.24, rubber), 0.52 * s, 0.06, -0.28));
      p(at(boxMesh(0.68, 0.05, 0.9, accent), 0.52 * s, 0.22, 0.12));

      const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.66, 10), steel);
      ap.rotation.z = Math.PI / 2;
      ap.position.set(ankle.x, 0.52, ankle.z);
      p(ap);

      // shin, guard and piston
      p(strut(ankle.clone().setY(0.58), knee, 0.3, 0.4, body));
      p(strut(ankle.clone().setY(0.62).add(V(0, 0, 0.2)), knee.clone().add(V(0, -0.12, 0.21)), 0.16, 0.12, accent));
      p(rod(ankle.clone().setY(0.52).add(V(-0.14 * s, 0, -0.16)), knee.clone().add(V(-0.16 * s, 0.1, -0.18)), 0.09, steel, 8));

      // knee pin and guard
      const kp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 12), steel);
      kp.rotation.z = Math.PI / 2;
      kp.position.copy(knee);
      p(kp);
      p(at(boxMesh(0.5, 0.32, 0.32, accent), knee.x, knee.y + 0.2, knee.z + 0.16));

      // thigh
      p(strut(knee.clone().setY(knee.y + 0.12), hip, 0.34, 0.44, body));
      p(rod(hip.clone().add(V(0, -0.1, -0.3)), knee.clone().add(V(0, 0.22, -0.3)), 0.09, steel, 8));
    }

    // hips, waist, torso
    p(at(boxMesh(0.98, 0.36, 0.64, body), 0, 2.06, 0));
    p(at(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.3, 12), steel), 0, 2.28, 0));
    p(at(boxMesh(1.12, 0.9, 0.78, body), 0, 2.68, 0));
    p(at(boxMesh(0.94, 0.52, 0.12, accent), 0, 2.76, 0.42)).rotation.x = -0.12;
    // side livery flashes
    for (const s of [1, -1]) {
      p(at(boxMesh(0.04, 0.4, 0.5, livery), 0.58 * s, 2.72, 0.02));
    }
    // backpack with radiator fins and stubs
    p(at(boxMesh(0.74, 0.64, 0.34, chassis), 0, 2.66, -0.52));
    for (let i = 0; i < 3; i++) {
      p(at(boxMesh(0.6, 0.06, 0.1, steel), 0, 2.8 - i * 0.15, -0.72));
    }
    p(rod(V(0.26, 2.96, -0.62), V(0.3, 3.16, -0.74), 0.06, rust, 6));
    p(rod(V(-0.26, 2.96, -0.62), V(-0.3, 3.16, -0.74), 0.06, rust, 6));

    // shoulders
    for (const s of [1, -1]) {
      p(at(boxMesh(0.34, 0.44, 0.52, accent), 0.74 * s, 2.86, 0));
    }

    const arms = cfg.arms ?? 'both';
    for (const s of [1, -1]) {
      if (arms === 'none' || (arms === 'right' && s < 0)) continue;
      const sh = V(0.78 * s, 2.8, 0);
      const elbow = V(0.99 * s, 2.32, 0.08);
      const wrist = V(0.97 * s, 1.9, 0.14);
      p(strut(sh, elbow, 0.24, 0.3, body));
      const ej = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 10), steel);
      ej.rotation.z = Math.PI / 2;
      ej.position.copy(elbow);
      p(ej);
      p(strut(elbow, wrist, 0.22, 0.26, body));
      p(at(boxMesh(0.26, 0.26, 0.28, chassis), wrist.x, wrist.y - 0.14, wrist.z));
      p(at(boxMesh(0.1, 0.22, 0.2, accent), wrist.x + 0.16 * s, wrist.y - 0.02, wrist.z));
    }

    // cockpit head
    if (cfg.head !== false) {
      p(at(boxMesh(0.62, 0.44, 0.54, body), 0, 3.14, 0.06));
      p(at(boxMesh(0.66, 0.08, 0.58, trim), 0, 3.38, 0.06));
      p(at(boxMesh(0.3, 0.26, 0.06, cockpitGlow), 0, 3.08, 0.3));
      p(rod(V(0.26, 3.3, 0), V(0.36, 3.86, -0.08), 0.02, steel, 5));

      const hinge = new THREE.Group();
      hinge.position.set(0, 3.34, 0.34);
      hinge.rotation.x = cfg.canopyOpen ? -1.05 : 0;
      const glass = boxMesh(0.46, 0.3, 0.05, canopyGlass);
      glass.position.set(0, -0.15, 0);
      hinge.add(glass);
      hinge.add(at(boxMesh(0.5, 0.04, 0.06, trim), 0, -0.3, 0.02));
      p(hinge);
    }

    m.position.set(cfg.x, DECK, cfg.z);
    m.rotation.y = cfg.ry ?? Math.PI;
    m.scale.setScalar(cfg.scale ?? 1);
    add(m);
    return m;
  }

  // stall 01: the scout, canopy up, left arm off, hook over the shoulder
  mechBody({ x: -2.2, z: 3.7, ry: Math.PI + 0.12, body: bodyGrey, accent: livery, arms: 'right', canopyOpen: true });

  // the removed arm, waiting on the workbench
  const spareArm = new THREE.Group();
  spareArm.add(at(boxMesh(0.24, 0.72, 0.3, bodyGrey), 0, 0.36, 0));
  spareArm.add(at(boxMesh(0.22, 0.5, 0.26, bodyGrey), 0.05, -0.24, 0.06));
  spareArm.add(at(boxMesh(0.26, 0.26, 0.28, chassis), 0.06, -0.58, 0.08));
  spareArm.position.set(3.45, -0.86, 2.1);
  spareArm.rotation.z = 0.28;
  spareArm.rotation.y = -0.3;
  add(spareArm);

  // stall 02: a smaller frame under a tarp, legs and feet showing below
  mechBody({ x: 1.95, z: 4.7, ry: Math.PI - 0.22, body: bodyWarm, accent: chassis, scale: 0.72 });

  // the reserve frame wears a dust cover, pulled down over it and tied off
  const cover = new THREE.Mesh(
    new THREE.CylinderGeometry(0.66, 1.58, 2.96, 4, 1, true),
    canvasMat,
  );
  cover.position.set(1.95, DECK + 1.48, 4.7);
  cover.rotation.y = Math.PI / 4;
  cover.castShadow = true;
  cover.receiveShadow = true;
  add(cover);

  const coverSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(1.58, 1.66, 0.3, 4, 1, true),
    canvasDark,
  );
  coverSkirt.position.set(1.95, DECK + 0.18, 4.7);
  coverSkirt.rotation.y = Math.PI / 4;
  add(coverSkirt);

  // the four seams of the cover, so it reads as canvas over a frame
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(rod(
        V(1.95 + sx * 1.12, DECK + 0.02, 4.7 + sz * 1.12),
        V(1.95 + sx * 0.47, DECK + 2.96, 4.7 + sz * 0.47),
        0.028,
        canvasDark,
        5,
      ));
    }
  }

  // a stencilled tag on the front of the cover
  const tag = boxMesh(0.34, 0.24, 0.02, paper);
  tag.position.set(1.88, DECK + 1.5, 3.9);
  tag.rotation.x = -0.34;
  add(tag);

  // corner ties down to the deck
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = 1.95 + sx * 1.0;
      const cz = 4.7 + sz * 1.0;
      add(rod(V(cx, DECK + 0.06, cz), V(cx + sx * 0.36, DECK + 0.03, cz + sz * 0.36), 0.018, canvasDark, 5));
      add(at(boxMesh(0.09, 0.1, 0.09, steel), cx + sx * 0.36, DECK + 0.05, cz + sz * 0.36));
    }
  }

  const charms = [];

  /* ---------------- pilot bench, crates and cards ---------------- */
  const benchSeat = -1.26;
  add(at(boxMesh(0.56, 0.12, 2.5, trim), -3.5, benchSeat, 1.3));
  add(at(boxMesh(0.1, 0.86, 2.5, trim), -3.74, benchSeat + 0.42, 1.3));
  for (const lz of [0.3, 1.3, 2.3]) {
    add(at(boxMesh(0.5, 0.44, 0.1, steel), -3.5, DECK + 0.22, lz));
  }

  const suit = (c) => new THREE.MeshStandardMaterial({ map: T.panel, color: c, roughness: 0.92, metalness: 0.06 });
  const suitA = suit(0x4a5a50);
  const suitB = suit(0x7a4d2c);
  const suitC = suit(0x3e4a5b);

  function helmet(x, y, z, ry, mat) {
    const h = new THREE.Group();
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), mat);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.152, 12, 8, 0, Math.PI * 2, 1.1, 0.8), new THREE.MeshStandardMaterial({ color: 0x141c1e, roughness: 0.2, metalness: 0.8 }));
    visor.rotation.x = 0.4;
    h.add(shell, visor);
    h.position.set(x, y, z);
    h.rotation.y = ry;
    add(h);
  }

  function seatedPilot(x, z, ry, cloth, lean = 0) {
    const c = new THREE.Group();
    const hips = boxMesh(0.36, 0.26, 0.34, trim);
    hips.position.y = 0.44;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.58, 9), cloth);
    torso.position.set(0, 0.82, lean * 0.1);
    torso.rotation.x = lean;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), M.hull);
    head.position.set(0, 1.22, 0.02 + lean * 0.12);
    const thighL = rod(V(-0.12, 0.44, 0.06), V(-0.14, 0.4, 0.46), 0.1, trim, 8);
    const thighR = rod(V(0.12, 0.44, 0.06), V(0.14, 0.4, 0.46), 0.1, trim, 8);
    const shinL = rod(V(-0.14, 0.4, 0.46), V(-0.15, 0.08, 0.5), 0.09, trim, 8);
    const shinR = rod(V(0.14, 0.4, 0.46), V(0.15, 0.08, 0.5), 0.09, trim, 8);
    const bootL = boxMesh(0.18, 0.12, 0.3, rubber);
    bootL.position.set(-0.15, 0.06, 0.58);
    const bootR = boxMesh(0.18, 0.12, 0.3, rubber);
    bootR.position.set(0.15, 0.06, 0.58);
    const armL = rod(V(-0.22, 1.0, 0.02), V(-0.2, 0.56, 0.34), 0.06, cloth, 7);
    const armR = rod(V(0.22, 1.0, 0.02), V(0.24, 0.62, 0.3), 0.06, cloth, 7);
    const chest = boxMesh(0.3, 0.22, 0.1, cloth);
    chest.position.set(0, 0.92, 0.2);
    for (const o of [hips, torso, head, thighL, thighR, shinL, shinR, bootL, bootR, armL, armR, chest]) {
      o.castShadow = true;
      c.add(o);
    }
    c.position.set(x, DECK, z);
    c.rotation.y = ry;
    add(c);
  }

  function standingPilot(x, z, ry, cloth) {
    const c = new THREE.Group();
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.18, 1.36, 8), trim);
    legs.position.y = 0.68;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.64, 9), cloth);
    torso.position.y = 1.62;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), M.hull);
    head.position.y = 2.04;
    const pack = boxMesh(0.3, 0.38, 0.16, rust);
    pack.position.set(0, 1.62, -0.22);
    const arm = rod(V(0.22, 1.86, 0), V(0.26, 1.34, 0.18), 0.06, cloth, 7);
    for (const o of [legs, torso, head, pack, arm]) {
      o.castShadow = true;
      c.add(o);
    }
    c.position.set(x, DECK, z);
    c.rotation.y = ry;
    add(c);
  }

  seatedPilot(-3.42, 0.55, Math.PI / 2, suitA, -0.12);
  seatedPilot(-3.42, 1.35, Math.PI / 2, suitC, 0.05);
  seatedPilot(-3.42, 2.08, Math.PI / 2 - 0.18, suitB, -0.2);
  standingPilot(-2.85, 2.68, -0.9, suitA);

  // and a card game going on out in the bay itself, at the foot of the scout
  add(at(boxMesh(0.8, 0.5, 0.64, rust), -0.98, DECK + 0.25, 2.55));
  add(at(boxMesh(0.84, 0.05, 0.68, trimLight), -0.98, DECK + 0.53, 2.55));
  for (let i = 0; i < 4; i++) {
    const card = boxMesh(0.09, 0.008, 0.14, paper);
    card.position.set(-1.06 + (i % 2) * 0.16, DECK + 0.57, 2.46 + Math.floor(i / 2) * 0.16);
    card.rotation.y = (i % 3) * 0.28 - 0.2;
    add(card);
  }
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 9), M.hull), -0.76, DECK + 0.61, 2.72));
  for (const [px, pz, pm] of [[-1.62, 2.55, rust], [-0.32, 2.62, trim]]) {
    add(at(boxMesh(0.56, 0.46, 0.56, pm), px, DECK + 0.23, pz));
    add(at(boxMesh(0.6, 0.05, 0.6, trimLight), px, DECK + 0.47, pz));
  }
  seatedPilot(-1.62, 2.55, Math.PI / 2, suitB, -0.1);
  seatedPilot(-0.32, 2.62, -Math.PI / 2, suitC, 0.06);
  standingPilot(-1.98, 3.05, Math.PI / 2 + 0.3, suitA);

  helmet(-3.35, -1.02, 0.95, 0.4, suitC);
  helmet(-3.3, -1.02, 1.72, -0.3, suitA);
  helmet(-3.36, -1.0, 2.42, 0.9, suitB);

  // crate table in front of the bench: cards, mugs, a radio
  add(at(boxMesh(0.86, 0.62, 1.5, rust), -2.6, DECK + 0.31, 1.25));
  add(at(boxMesh(0.9, 0.06, 1.54, trimLight), -2.6, DECK + 0.65, 1.25));
  for (let i = 0; i < 5; i++) {
    const card = boxMesh(0.1, 0.008, 0.15, paper);
    card.position.set(-2.62 + (i % 3) * 0.12 - 0.05, DECK + 0.69, 1.1 + Math.floor(i / 3) * 0.17);
    card.rotation.y = (i % 3) * 0.3 - 0.2;
    add(card);
  }
  for (const [mx, mz] of [[-2.35, 0.9], [-2.8, 1.55]]) {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 9), M.hull), mx, DECK + 0.74, mz));
  }
  add(at(boxMesh(0.4, 0.24, 0.16, chassis), -2.55, DECK + 0.79, 2.02));
  for (const sx of [-0.1, 0.1]) {
    const spk = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), trimLight);
    spk.rotation.x = Math.PI / 2;
    spk.position.set(-2.55 + sx, DECK + 0.79, 2.11);
    add(spk);
  }
  add(rod(V(-2.4, DECK + 0.88, 2.02), V(-2.28, DECK + 1.24, 2.0), 0.012, steel, 5));

  /* ---------------- lockers on the port wall ---------------- */
  for (let i = 0; i < 4; i++) {
    const lz = 3.1 + i * 0.66;
    add(at(boxMesh(0.4, 1.92, 0.6, i % 2 ? rust : trim), -3.88, DECK + 0.96, lz));
    add(at(boxMesh(0.03, 0.05, 0.3, paper), -3.67, DECK + 1.58, lz));
    add(at(boxMesh(0.05, 0.16, 0.04, steel), -3.66, DECK + 1.1, lz + 0.2));
    add(at(boxMesh(0.44, 0.06, 0.64, trimLight), -3.88, DECK + 1.94, lz));
  }
  helmet(-3.86, DECK + 2.06, 3.42, 0.7, suitA);
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 10), M.hull), -3.86, DECK + 2.06, 4.4));

  /* ---------------- workbench and tools ---------------- */
  add(at(boxMesh(0.8, 0.1, 2.1, trim), 3.5, DECK + 0.94, 1.9));
  for (const lz of [0.95, 1.9, 2.85]) {
    add(at(boxMesh(0.1, 0.9, 0.1, steel), 3.5, DECK + 0.46, lz));
  }
  add(at(boxMesh(0.8, 0.08, 0.1, chassis), 3.5, DECK + 0.44, 1.9));
  add(at(boxMesh(0.86, 0.06, 2.1, M.hazard), 3.5, DECK + 0.16, 1.9));

  // pegboard with tools
  add(at(boxMesh(0.06, 1.3, 2.2, wallDark), 4.06, 0.5, 1.9));
  for (let i = 0; i < 9; i++) {
    const tool = boxMesh(0.05, 0.42 - (i % 3) * 0.1, 0.07, i % 2 ? steel : M.hull);
    tool.position.set(4.01, 0.78 - (i % 3) * 0.12, 1.0 + i * 0.22);
    add(tool);
  }
  add(at(boxMesh(0.34, 0.2, 0.34, chassis), 3.5, DECK + 1.09, 1.15)); // vice
  add(at(boxMesh(0.16, 0.1, 0.16, steel), 3.5, DECK + 1.09, 1.36));
  for (const [ox, oz] of [[-0.15, 2.4], [0.16, 2.62], [0.02, 2.72]]) {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.18, 8), rust), 3.5 + ox, DECK + 1.05, oz));
  }
  add(at(boxMesh(0.26, 0.5, 0.4, trimLight), 3.32, DECK + 0.3, 3.1)); // tool chest
  add(at(boxMesh(0.24, 0.04, 0.38, steel), 3.34, DECK + 0.42, 3.1));
  add(at(boxMesh(0.36, 0.32, 0.52, rust), 3.7, DECK + 0.16, 3.55));

  // stool and a mug
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10), trim), 2.75, DECK + 0.62, 1.6));
  add(rod(V(2.75, DECK, 1.6), V(2.75, DECK + 0.62, 1.6), 0.06, steel, 6));
  add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 9), M.hull), 3.62, DECK + 1.06, 2.55));

  /* ---------------- spare leg, rack and drums ---------------- */
  // a spare leg on a stands, leaning by the starboard wall
  {
    const sx = 3.2;
    const sz = 5.6;
    add(at(boxMesh(0.36, 2.3, 0.42, bodyGrey), sx, DECK + 1.15, sz));
    add(at(boxMesh(0.42, 0.42, 0.46, chassis), sx, DECK + 2.3, sz));
    add(at(boxMesh(0.5, 0.26, 0.5, chassis), sx, DECK + 0.16, sz));
    add(rod(V(sx - 0.3, DECK, sz - 0.4), V(sx, DECK + 0.6, sz), 0.05, steel, 6));
    add(rod(V(sx + 0.3, DECK, sz - 0.4), V(sx, DECK + 0.6, sz), 0.05, steel, 6));
    add(at(boxMesh(0.4, 0.06, 0.5, livery), sx, DECK + 1.72, sz));
  }
  for (const [dx, dz] of [[-3.5, -1.5], [-3.5, -0.9], [3.4, -1.5]]) {
    add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.92, 12), dx < 0 ? rust : trimLight), dx, DECK + 0.46, dz));
    add(at(new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.03, 5, 14), steel), dx, DECK + 0.7, dz)).rotation.x = Math.PI / 2;
  }
  add(at(boxMesh(0.9, 0.7, 0.9, rust), -3.35, DECK + 0.35, -1.95));
  add(at(boxMesh(0.7, 0.5, 0.7, trimLight), -3.4, DECK + 0.95, -1.85));
  add(at(boxMesh(1.1, 0.8, 1.0, bodyWarm), 3.45, DECK + 0.4, -1.9));

  // cable coil and tyres on the wall
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.34 - i * 0.02, 0.04, 6, 16), rubber);
    coil.position.set(-1.2, DECK + 0.05, -1.55);
    coil.rotation.x = Math.PI / 2;
    coil.rotation.z = i * 0.2;
    add(coil);
  }
  for (const [ty, tz] of [[0.9, 6.2], [0.9, 5.7]]) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.15, 8, 14), rubber);
    tyre.position.set(-3.95, DECK + ty, tz);
    tyre.rotation.y = Math.PI / 2;
    add(tyre);
  }

  // mech-scale rifle racked on the far wall beside the door
  add(at(boxMesh(1.9, 0.14, 0.12, steel), -3.2, 0.62, 6.25));
  add(at(boxMesh(1.2, 0.24, 0.26, chassis), -3.3, 0.86, 6.25));
  add(at(boxMesh(0.5, 0.3, 0.3, chassis), -2.8, 0.9, 6.25));
  add(rod(V(-3.85, 0.62, 6.25), V(-2.3, 0.62, 6.25), 0.06, steel, 8));
  add(at(boxMesh(0.16, 0.4, 0.34, trimLight), -3.55, 0.48, 6.25));
  for (const bx of [-3.7, -2.6]) {
    add(at(boxMesh(0.08, 0.3, 0.3, trim), bx, 0.42, 6.25));
  }

  /* ---------------- signage, rags, notes ---------------- */
  add(at(boxMesh(1.3, 0.86, 0.06, trim), 3.05, 1.5, 6.36));
  for (let i = 0; i < 3; i++) {
    add(at(boxMesh(1.0, 0.1, 0.02, paper), 3.05, 1.72 - i * 0.2, 6.32));
  }
  const rag = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.42), new THREE.MeshStandardMaterial({ color: 0x9a8d6d, roughness: 1, side: THREE.DoubleSide }));
  rag.position.set(2.9, DECK + 1.05, 2.4);
  rag.rotation.y = -Math.PI / 2;
  add(rag);
  add(rod(V(2.9, 1.1, 2.4), V(2.9, DECK + 1.1, 2.4), 0.01, steel, 4));

  // warning pennants strung over the gantry
  add(tube([V(-4.0, 1.9, 0.2), V(0, 1.72, 0.9), V(4.0, 1.86, 1.5)], 0.02, M.rubber, 22));
  for (let i = 0; i < 5; i++) {
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.24), i % 2 ? paper : new THREE.MeshStandardMaterial({ color: 0xb2531f, roughness: 0.95, side: THREE.DoubleSide }));
    const t = 0.12 + i * 0.18;
    flag.position.set(-4.0 + t * 8, 1.83 - Math.abs(t - 0.5) * 0.28 - 0.14, 0.2 + t * 1.3);
    add(flag);
  }

  /* ---------------- hanging lamps ---------------- */
  for (const [lx, lz, drop] of [[-2.55, 0.9, 0.55], [1.9, 2.6, 0.5], [0.5, 5.3, 0.6]]) {
    const c = new THREE.Group();
    c.position.set(lx, CEIL - 0.06, lz);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, drop, 6), trim);
    cord.position.y = -drop / 2;
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.26, 12, 1, true), rust);
    shade.position.y = -drop - 0.03;
    shade.castShadow = true;
    const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), warmLamp);
    bulbMesh.position.y = -drop - 0.1;
    const cage = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 5, 12), steel);
    cage.rotation.x = Math.PI / 2;
    cage.position.y = -drop - 0.2;
    c.add(cord, shade, bulbMesh, cage);
    add(c);
    charms.push(c);
  }

  // ceiling strip lights, so the far corners are not just pools of lamplight
  for (const [sx, sz, sl] of [[-1.9, 2.6, 2.4], [2.3, 4.4, 2.2], [-0.6, 5.6, 1.8]]) {
    add(at(boxMesh(0.24, 0.08, sl, glow), sx, CEIL - 0.12, sz));
    add(at(boxMesh(0.34, 0.12, sl + 0.16, trim), sx, CEIL - 0.06, sz));
  }

  // a work lamp clipped to the gantry, aimed at the stripped mech
  add(rod(V(-1.7, 2.24, 3.9), V(-2.4, 1.95, 3.75), 0.03, steel, 5));
  const workLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 10, 1, true), chassis);
  workLamp.position.set(-2.42, 1.9, 3.75);
  workLamp.rotation.z = 0.7;
  add(workLamp);
  add(at(boxMesh(0.22, 0.14, 0.22, glow), -2.4, 1.86, 3.75));

  const statusLamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), amber);
  statusLamp.position.set(2.2, 1.7, 6.26);
  add(statusLamp);

  /* ---------------- light ---------------- */
  for (const [lx, ly, lz, color, intensity, dist] of [
    [-2.0, 1.95, 1.5, 0xffc08a, 12, 10],
    [2.3, 1.95, 2.4, 0xffc79a, 9, 10],
    [0.4, 1.9, 5.5, 0xffd2a4, 9, 9],
    [-2.6, 0.95, 1.7, 0xffb27a, 7, 6],
    [3.1, 1.3, 1.9, 0xbfe2ff, 5, 5],
  ]) {
    const l = new THREE.PointLight(color, intensity, dist, 2);
    l.position.set(lx, ly, lz);
    g.add(l);
  }

  return { group: g, charms };
}
