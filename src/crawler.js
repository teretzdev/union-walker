import * as THREE from 'three';
import { V, strut, rod, tube, boxMesh } from './geom.js';
import { buildScavenger } from './scavenger.js';
import { buildTown } from './town.js';

/**
 * Union Crawler #77 "Kettle" — a walking settlement.
 * Canon notes (Salvage Union): crawlers are settlement-sized mechs, "mammoth
 * quadrupedal titans" / "bipedal walking cities", housing 100-500 people, built
 * around bays (Command, Mech, Crafting, Cantina, Armament, Med...). They mount
 * a single weapons system and plod across the wastes on legs or tracks.
 */

// How much the chassis is blown up. Modelled at working size, then scaled: the
// hull ends up ~150 m long, the deck 134 m off the ground, the legs 200 m tall.
// The town on the deck is built in metres, so people and houses stay human.
export const SCALE = 7;

export const EYE = V(0, 21.6, 8.6);

// Where you stand in the cantina: inside the hull on the port side, aft of the
// CANTINA bay hatch at z 6.4, at table height.
export const CANTINA_EYE = V(-2.5, 15.15, 1.5);

// Where you stand in the mech bay: at the aft end of the hangar, looking down
// the two mech stalls toward the sealed bay door.
export const MECH_BAY_EYE = V(0.3, 15.05, -8.1);


export function buildCrawler(M, T) {
  const root = new THREE.Group();
  const shell = new THREE.Group(); // everything that ghosts out in cutaway
  root.add(shell);

  const machine = new THREE.Group();
  machine.scale.setScalar(SCALE);
  shell.add(machine);

  const add = (o) => {
    machine.add(o);
    return o;
  };
  const at = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    return mesh;
  };

  /* ---------------- patched-together hull materials ---------------- */
  const rust = new THREE.MeshStandardMaterial({
    map: T.panel,
    bumpMap: T.panel,
    bumpScale: 0.02,
    color: 0x8b6244,
    roughness: 0.95,
    metalness: 0.3,
  });
  const rustDark = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x5f4430, roughness: 0.96, metalness: 0.3 });
  const patch = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x6b7a72, roughness: 0.88, metalness: 0.45 });
  const patchWarm = new THREE.MeshStandardMaterial({ map: T.panel, color: 0xb0673a, roughness: 0.88, metalness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ map: T.panel, color: 0x24292b, roughness: 0.85, metalness: 0.55 });
  const warm = new THREE.MeshStandardMaterial({ color: 0x241a08, emissive: 0xffa552, emissiveIntensity: 1.5, roughness: 0.7 });
  const lamp = new THREE.MeshStandardMaterial({ color: 0x2a2214, emissive: 0xffd7a0, emissiveIntensity: 2.2, roughness: 0.5 });
  const signMat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false });

  /* ---------------- running gear: four walking legs ---------------- */
  // Union Crawler running gear, after the released crawler art (Hamish Frater):
  // a drum hip actuator bolted under the hull, twin exposed thigh pistons under
  // a riveted shin plate, a heavy pinned knee with a ram behind it, twin shin
  // pistons with a livery band, and a wide splayed foot with toes and a heel.
  const rivet = (x, y, z, axis, mat = M.steel) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.1, 6), mat);
    m.position.set(x, y, z);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), axis.clone().normalize());
    add(m);
  };

  function leg(sx, sz) {
    const fz = sz; // the front pair splays forward, the rear pair backward
    const hip = V(9.6 * sx, 13.45, 9.5 * sz);
    const knee = V(10.3 * sx, 8.1, 8.9 * sz);
    const ankle = V(9.95 * sx, 2.7, 10.5 * sz);
    const footZ = 10.9 * sz;

    /* hip: drum actuator under a flanged, bolted mount */
    add(at(boxMesh(2.3, 0.95, 2.9, M.legPlate), hip.x, 13.4, hip.z));
    add(at(boxMesh(1.7, 0.45, 2.5, patch), hip.x + 0.1 * sx, 13.95, hip.z));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      rivet(hip.x + Math.cos(a) * 1.02, hip.y + 0.4, hip.z + Math.sin(a) * 1.18, V(0, 1, 0));
    }

    const hipDrum = new THREE.Mesh(new THREE.CylinderGeometry(1.14, 1.14, 2.6, 20), M.legDark);
    hipDrum.rotation.z = Math.PI / 2;
    hipDrum.position.copy(hip);
    hipDrum.castShadow = true;
    add(hipDrum);

    // livery ring, so the hip reads as the machine's own colour up close
    const hipBand = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.18, 0.5, 20), M.livery);
    hipBand.rotation.z = Math.PI / 2;
    hipBand.position.set(hip.x - 0.34 * sx, hip.y, hip.z);
    add(hipBand);

    for (const dx of [-0.84, 0.84]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.14, 20), M.steel);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(hip.x + dx * sx, hip.y, hip.z);
      add(ring);
    }
    const bearing = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 16), M.legDark);
    bearing.rotation.z = Math.PI / 2;
    bearing.position.set(hip.x + 1.3 * sx, hip.y, hip.z);
    add(bearing);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      rivet(hip.x + 1.46 * sx, hip.y + Math.sin(a) * 0.44, hip.z + Math.cos(a) * 0.44, V(sx, 0, 0), M.livery);
    }

    // hydraulic hoses looping out of the hull into the actuator
    add(tube([
      V(hip.x - 0.5 * sx, 13.85, hip.z - 0.8 * sz),
      V(hip.x - 0.2 * sx, 13.0, hip.z - 1.5 * sz),
      V(hip.x + 0.2 * sx, 12.15, hip.z - 1.05 * sz),
    ], 0.085, M.rubber));
    add(tube([
      V(hip.x + 0.6 * sx, 13.75, hip.z + 0.7 * sz),
      V(hip.x + 1.0 * sx, 12.9, hip.z + 1.1 * sz),
      V(hip.x + 0.7 * sx, 12.3, hip.z + 0.55 * sz),
    ], 0.06, M.rubber));

    /* thigh: twin girders under a bolted armour plate, ram behind */
    const thighA = hip.clone().add(V(0.1 * sx, -0.5, 0));
    const thighB = knee.clone().add(V(0.05 * sx, 0.5, 0));

    for (const dz of [-0.62, 0.62]) {
      add(strut(hip.clone().add(V(0.1 * sx, -0.55, dz)), knee.clone().add(V(0, 0.45, dz)), 0.5, 0.8, M.legDark));
    }
    // armour plate, proud of the girders
    add(strut(thighA, thighB, 1.45, 2.55, M.legPlate));
    // livery band at the top, then three ribs with rivets between them
    add(strut(thighA.clone().lerp(thighB, 0.02), thighA.clone().lerp(thighB, 0.13), 1.52, 2.62, M.livery));
    for (const t of [0.3, 0.55, 0.78]) {
      add(strut(thighA.clone().lerp(thighB, t), thighA.clone().lerp(thighB, t + 0.035), 1.52, 2.62, M.legDark));
      const p = thighA.clone().lerp(thighB, t + 0.13);
      for (const dz of [-0.95, 0.95]) rivet(p.x + 0.74 * sx, p.y, p.z + dz, V(sx, 0, 0));
    }
    // hydraulic ram behind the thigh, with its rusty sleeve
    const ramA = hip.clone().add(V(-0.4 * sx, -0.9, -1.2 * sz));
    const ramB = knee.clone().add(V(-0.25 * sx, 0.7, -1.1 * sz));
    add(rod(ramA, ramB, 0.17, M.steel, 10));
    add(rod(ramA, ramA.clone().lerp(ramB, 0.46), 0.29, rust, 10));
    // valve block and hoses out of the hip, running down the thigh
    add(at(boxMesh(0.55, 0.8, 0.7, M.legDark), hip.x + 0.55 * sx, hip.y - 1.15, hip.z + 0.95 * sz));
    add(tube([
      V(hip.x + 0.55 * sx, hip.y - 1.5, hip.z + 0.95 * sz),
      V(hip.x + 0.7 * sx, hip.y - 2.4, hip.z + 0.45 * sz),
      V(hip.x + 0.5 * sx, hip.y - 3.2, hip.z + 0.1 * sz),
    ], 0.07, M.rubber));

    /* knee: knuckle block, pin with livery caps, cheek plates and a guard */
    add(at(boxMesh(1.7, 1.85, 2.0, M.legDark), knee.x, knee.y, knee.z));
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.5, 18), M.steel);
    pin.rotation.z = Math.PI / 2;
    pin.position.copy(knee);
    pin.castShadow = true;
    add(pin);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 16), M.livery);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(knee.x + s * 1.3 * sx, knee.y, knee.z);
      add(cap);
      add(at(boxMesh(0.32, 1.55, 2.15, M.legPlate), knee.x + s * 0.96 * sx, knee.y, knee.z));
      for (const dz of [-0.8, 0.8]) {
        for (const dy of [-0.55, 0.55]) rivet(knee.x + s * 1.14 * sx, knee.y + dy, knee.z + dz, V(sx, 0, 0));
      }
    }
    add(strut(knee.clone().add(V(0, 0.85, 0.95 * sz)), knee.clone().add(V(0, -0.7, 1.25 * sz)), 1.55, 0.3, M.legPlate));
    add(tube([
      knee.clone().add(V(0.3 * sx, 0.75, 0.3 * sz)),
      knee.clone().add(V(0.75 * sx, 0.35, 0.9 * sz)),
      knee.clone().add(V(0.45 * sx, -0.55, 0.75 * sz)),
    ], 0.06, M.rubber));

    /* shin: five stepped armour sleeves, pistons outside, livery ring */
    add(strut(knee.clone().add(V(0, -0.15, 0)), ankle.clone().add(V(0, 0.25, 0)), 1.3, 1.7, M.legDark));
    for (let i = 0; i < 5; i++) {
      const t = 0.02 + i * 0.192;
      const w = 2.3 - i * 0.13;
      const d = 2.55 - i * 0.12;
      add(strut(knee.clone().lerp(ankle, t), knee.clone().lerp(ankle, t + 0.168), w, d, i < 4 ? M.legPlate : M.legDust));
      const p = knee.clone().lerp(ankle, t + 0.1);
      for (const dz of [-1, 1]) rivet(p.x + 0.1 * sx, p.y, p.z + dz * (d * 0.5 - 0.06), V(0, 0, 1));
    }
    // livery ring and a hazard cuff down by the ankle
    add(strut(knee.clone().lerp(ankle, 0.565), knee.clone().lerp(ankle, 0.63), 2.42, 2.66, M.livery));
    add(strut(knee.clone().lerp(ankle, 0.885), knee.clone().lerp(ankle, 0.945), 2.15, 2.38, M.hazard));
    // outer spine plate with its rivet line
    add(strut(knee.clone().add(V(0.95 * sx, -0.3, 0)), ankle.clone().add(V(0.85 * sx, 0.3, 0)), 0.3, 1.1, M.legPlate));
    for (let i = 0; i < 6; i++) {
      const p = knee.clone().lerp(ankle, 0.1 + i * 0.145).add(V(1.06 * sx, 0, 0));
      rivet(p.x, p.y, p.z, V(sx, 0, 0));
    }
    // pistons riding outside the armour, with rubber boots at each end
    for (const dz of [-1.3, 1.3]) {
      const pA = knee.clone().add(V(0, -0.55, dz * sz));
      const pB = ankle.clone().add(V(0, 0.55, dz * sz));
      add(rod(pA, pB, 0.23, M.steel, 10));
      add(rod(pA, pA.clone().lerp(pB, 0.18), 0.31, M.rubber, 8));
      add(rod(pA.clone().lerp(pB, 0.82), pB, 0.31, M.rubber, 8));
    }
    // cable run down the inner flank
    add(tube([
      knee.clone().add(V(-0.95 * sx, 0.35, 0.2)),
      knee.clone().add(V(-1.15 * sx, -1.1, 0.3)),
      knee.clone().lerp(ankle, 0.55).add(V(-1.18 * sx, 0, 0.3)),
      ankle.clone().add(V(-0.9 * sx, 0.2, 0.2)),
    ], 0.07, M.rubber));

    /* ankle: collar, pin and shock absorbers down into the boot */
    add(at(boxMesh(2.15, 0.9, 2.35, M.legPlate), ankle.x, ankle.y, ankle.z));
    add(at(boxMesh(2.5, 0.34, 2.7, M.legDark), ankle.x, ankle.y - 0.62, ankle.z));
    const anklePin = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 2.3, 16), M.steel);
    anklePin.rotation.z = Math.PI / 2;
    anklePin.position.copy(ankle);
    anklePin.castShadow = true;
    add(anklePin);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), M.legDark);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(ankle.x + s * 1.2 * sx, ankle.y, ankle.z);
      add(cap);
    }
    // ankle boot: a solid block tying the pin down into the foot pad
    add(at(boxMesh(2.0, 1.5, 2.2, M.legPlate), ankle.x, 1.55, ankle.z));
    add(at(boxMesh(2.35, 0.3, 2.5, M.steel), ankle.x, 2.28, ankle.z));
    for (const dz of [-0.78, 0.78]) {
      add(rod(ankle.clone().add(V(0, -0.3, dz)), V(ankle.x, 1.1, footZ + dz * 0.5), 0.16, M.steel, 8));
      add(rod(ankle.clone().add(V(0, -0.2, dz)), ankle.clone().add(V(0, -1.15, dz * 0.8)), 0.28, rust, 8));
    }

    /* foot: splayed pad, three toes, heel spur, cleats and a dust skirt */
    add(at(boxMesh(4.4, 0.85, 5.6, M.legPlate), ankle.x, 1.0, footZ));
    add(at(boxMesh(4.05, 0.42, 5.2, M.rubber), ankle.x, 0.46, footZ));
    // heel block and the knuckle bar across the toes
    add(at(boxMesh(2.5, 1.0, 1.6, M.legPlate), ankle.x, 1.35, footZ - 2.5 * fz));
    add(at(boxMesh(3.6, 0.4, 0.65, M.legDark), ankle.x, 1.05, footZ + 1.9 * fz));
    add(at(boxMesh(1.95, 1.2, 2.2, M.legPlate), ankle.x, 1.2, footZ - 0.2 * fz));
    for (const bx of [-1.7, 1.7]) {
      add(at(boxMesh(0.26, 0.55, 3.8, M.legDark), ankle.x + bx, 1.0, footZ));
    }
    for (const [tx, tr] of [[-1.35, 0.1], [0, 0], [1.35, -0.1]]) {
      const toe = boxMesh(1.2, 0.8, 1.9, M.legPlate);
      toe.position.set(ankle.x + tx, 0.78, footZ + 2.55 * fz);
      toe.rotation.y = tr;
      add(toe);
      add(at(boxMesh(1.15, 0.44, 0.5, M.hazard), ankle.x + tx, 0.62, footZ + 3.45 * fz));
    }
    add(at(boxMesh(2.1, 0.72, 1.2, M.legPlate), ankle.x, 0.74, footZ - 2.95 * fz));
    add(at(boxMesh(1.8, 0.3, 0.42, M.hazard), ankle.x, 0.54, footZ - 3.55 * fz));
    // dust skirt: worn plates hanging over the sole, muddy at the bottom
    add(at(boxMesh(4.5, 0.55, 0.35, M.legDust), ankle.x, 0.8, footZ + 2.95 * fz));
    for (const bx of [-2.2, 2.2]) {
      add(at(boxMesh(0.35, 0.55, 4.6, M.legDust), ankle.x + bx, 0.8, footZ));
    }
    // steel cleats under the sole
    for (const cz of [-2.0, -0.7, 0.7, 2.0]) {
      add(at(boxMesh(3.5, 0.2, 0.5, M.steel), ankle.x, 0.22, footZ + cz * fz));
    }
    for (const bx of [-1.7, 1.7]) {
      for (const bz of [-2.2, 2.2]) rivet(ankle.x + bx, 1.42, footZ + bz * fz, V(0, 1, 0));
    }

    /* heavy running gear: the wide foot skirt and the axle housing that
       carries the whole leg out under the deck edge */
    add(at(boxMesh(5.9, 0.5, 7.3, M.legPlate), ankle.x, 1.62, footZ));
    add(at(boxMesh(6.0, 0.24, 1.0, M.hazard), ankle.x, 1.7, footZ + 0.5 * fz));
    add(at(boxMesh(5.0, 2.2, 3.4, M.legPlate), 7.7 * sx, 13.3, 9.2 * sz));
    add(at(boxMesh(4.2, 0.42, 3.5, patch), 7.7 * sx, 14.45, 9.2 * sz));
    for (let i = 0; i < 3; i++) {
      rivet(5.9 * sx, 14.4, 8.2 * sz + i * 1.0, V(0, 1, 0));
      rivet(9.4 * sx, 14.4, 8.2 * sz + i * 1.0, V(0, 1, 0));
    }
  }

  for (const sz of [1, -1]) {
    for (const sx of [1, -1]) leg(sx, sz);
  }

  /* ---------------- main hull ---------------- */
  add(at(boxMesh(11.6, 5.6, 21.0, M.hull), 0, 16.0, 0));
  add(at(boxMesh(9.4, 1.5, 17.5, dark), 0, 12.7, 0)); // belly
  add(at(boxMesh(12.2, 0.5, 21.6, M.chassis), 0, 18.95, 0)); // deck plate

  // livery bands, patch plates and grime lines on both flanks
  for (const s of [1, -1]) {
    add(at(boxMesh(0.1, 1.0, 21.0, M.livery), 5.83 * s, 17.7, 0));
    add(at(boxMesh(0.1, 0.3, 21.0, M.livery), 5.83 * s, 13.6, 0));
    add(at(boxMesh(0.08, 1.6, 3.2, rust), 5.84 * s, 16.0, -9.2));
    add(at(boxMesh(0.08, 2.2, 2.4, patch), 5.84 * s, 15.4, 9.0));
  }

  /* ---------------- bay pods along the flanks ---------------- */
  function stowedMech(side, z) {
    const g = new THREE.Group();
    g.position.set(6.95 * side, 13.9, z);
    g.rotation.y = side > 0 ? -0.3 : 0.3;

    const hipY = 1.85;
    for (const lx of [-0.6, 0.6]) {
      g.add(at(boxMesh(0.46, 1.15, 0.55, patch), lx, 0.78, 0));
      g.add(at(boxMesh(0.58, 1.0, 0.68, M.chassis), lx, 0.3, 0.05));
    }
    g.add(at(boxMesh(1.7, 1.3, 1.05, patchWarm), 0, hipY + 0.4, 0));
    g.add(at(boxMesh(0.62, 0.5, 0.66, M.chassis), 0, hipY + 1.28, 0.12));
    g.add(at(boxMesh(0.26, 0.18, 0.28, warm), 0, hipY + 1.32, 0.44)); // cockpit glow
    g.add(at(boxMesh(0.5, 1.3, 0.5, M.hull), -1.12, hipY + 0.5, 0.05));
    g.add(at(boxMesh(0.34, 1.0, 0.34, M.chassis), 1.18, hipY + 0.3, 0.14));

    g.traverse((n) => {
      if (n.isMesh) n.castShadow = false;
    });
    return g;
  }

  function bay(side, z, labelKey, leafMat, open, windows) {
    const cx = 6.4 * side;
    const halfW = 2.45;
    add(at(boxMesh(1.2, 0.36, 5.2, M.chassis), cx, 17.35, z));
    add(at(boxMesh(1.2, 0.34, 5.2, M.chassis), cx, 13.7, z));
    add(at(boxMesh(1.2, 4.0, 0.34, M.chassis), cx, 15.52, z - halfW));
    add(at(boxMesh(1.2, 4.0, 0.34, M.chassis), cx, 15.52, z + halfW));
    add(at(boxMesh(0.22, 3.4, 4.8, dark), 5.98 * side, 15.52, z));

    if (open) {
      add(at(boxMesh(0.06, 3.2, 4.6, warm), 6.04 * side, 15.6, z)); // lit bay interior
      add(at(boxMesh(1.1, 0.14, 4.6, M.steel), 6.5 * side, 13.9, z)); // bay floor
      add(stowedMech(side, z));
    } else {
      add(at(boxMesh(0.24, 3.4, 4.7, leafMat), 6.95 * side, 15.5, z));
      // door ribs
      for (let i = -1; i <= 1; i++) {
        add(at(boxMesh(0.28, 3.3, 0.16, M.chassis), 6.98 * side, 15.5, z + i * 1.5));
      }
      add(at(boxMesh(0.28, 0.3, 4.8, M.hazard), 6.99 * side, 14.1, z));
      add(at(boxMesh(0.28, 0.16, 4.6, warm), 7.0 * side, 13.88, z)); // light under the door
      add(at(boxMesh(0.12, 1.5, 0.3, dark), 7.0 * side, 15.6, z + 1.95)); // handle
    }

    if (windows) {
      for (let i = -1; i <= 1; i++) {
        add(at(boxMesh(0.12, 1.0, 1.15, warm), 7.02 * side, 15.95, z + i * 1.5));
        add(at(boxMesh(0.16, 1.14, 0.12, dark), 7.06 * side, 15.95, z + i * 1.5 + 0.62));
      }
    }

    const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.92), signMat(T.signs[labelKey]));
    sign.position.set(7.06 * side, 16.15, z);
    sign.rotation.y = (side * Math.PI) / 2;
    add(sign);
  }

  for (const s of [1, -1]) {
    bay(s, -6.4, 'mech', patch, s > 0, false);
    bay(s, 0, 'craft', rustDark, false, false);
    bay(s, 6.4, 'cantina', rust, false, true);
  }

  /* ---------------- hull greebles ---------------- */
  for (const s of [1, -1]) {
    add(strut(V(5.95 * s, 18.5, -10.0), V(5.95 * s, 18.5, 10.0), 0.2, 0.2, rust));
    add(strut(V(6.06 * s, 13.35, -9.0), V(6.06 * s, 13.35, 9.0), 0.14, 0.14, M.steel));
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.5, 12), patch);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(6.35 * s, 17.1, 9.4);
    drum.castShadow = true;
    add(drum);
    add(strut(V(6.15 * s, 16.2, 4.6), V(6.15 * s, 18.3, 5.6), 0.09, 0.09, M.steel));
  }

  // bow vents below the fleet number
  for (const vx of [-3.4, 3.4]) {
    add(at(boxMesh(1.9, 1.3, 0.3, dark), vx, 13.95, 10.52));
    for (let i = 0; i < 3; i++) {
      add(at(boxMesh(1.8, 0.1, 0.36, M.steel), vx, 13.55 + i * 0.32, 10.56));
    }
  }

  /* ---------------- command bay (bridge) ---------------- */
  // plinth tying the bridge down onto the deck, so it is not a floating box
  add(at(boxMesh(5.9, 0.9, 4.6, M.chassis), 0, 19.55, 8.4));
  add(at(boxMesh(5.9, 2.5, 4.6, M.hull), 0, 21.15, 8.4));
  add(at(boxMesh(6.4, 0.26, 1.4, M.livery), 0, 22.5, 10.15));
  add(at(boxMesh(6.2, 0.3, 4.8, patch), 0, 22.55, 8.3));
  add(at(boxMesh(6.3, 0.34, 0.4, M.livery), 0, 22.58, 10.5));
  // roof clutter, pushed to the edges to leave the roof clear for the main gun
  add(at(boxMesh(1.5, 1.0, 1.5, patch), -2.35, 23.25, 6.35));
  add(at(boxMesh(1.2, 0.85, 1.4, patchWarm), 2.35, 23.15, 6.3));
  add(at(boxMesh(0.34, 0.2, 3.4, lamp), 0, 22.78, 9.9));
  add(at(boxMesh(2.0, 0.5, 0.4, patch), 2.1, 22.92, 5.2));

  /* ---------------- the main gun: a colossal turret on the bridge roof -- */
  // One weapons system, and it is up where everyone can see it: a barbette
  // bolted through the bridge roof, a turret house, and twin barrels long
  // enough to reach most of the way down the bow.
  {
    const gun = new THREE.Group();
    gun.position.set(0, 22.7, 7.9);
    add(gun);

    // barbette ring, bolted through the roof
    gun.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.05, 0.8, 18), M.chassis), 0, 0.4, 0));
    gun.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.78, 1.9, 0.16, 18), M.hazard), 0, 0.86, 0));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      gun.add(at(boxMesh(0.16, 0.12, 0.16, M.steel), Math.cos(a) * 1.86, 0.84, Math.sin(a) * 1.86));
    }

    const yaw = new THREE.Group();
    yaw.position.y = 0.92;
    gun.add(yaw);
    yaw.add(at(boxMesh(3.3, 1.75, 2.9, M.hull), 0, 0.9, 0));
    yaw.add(at(boxMesh(3.42, 0.18, 3.0, M.livery), 0, 1.8, 0));
    // salvaged plates welded over the turret face
    yaw.add(at(boxMesh(1.3, 1.05, 0.16, patchWarm), -1.1, 0.95, 1.47));
    yaw.add(at(boxMesh(0.85, 0.85, 0.16, patch), 1.15, 1.02, 1.47));
    // mantlet, rear counterweight, roof hatch, rangefinder ears
    yaw.add(at(boxMesh(2.5, 1.3, 0.5, M.chassis), 0, 0.95, 1.6));
    yaw.add(at(boxMesh(2.2, 1.0, 0.5, M.chassis), 0, 0.55, -1.5));
    yaw.add(at(boxMesh(0.95, 0.14, 0.95, M.steel), 0.85, 1.9, -0.55));
    for (const s of [1, -1]) {
      yaw.add(at(boxMesh(0.32, 0.44, 0.72, M.steel), s * 1.53, 1.32, 0.6));
    }
    // a mast and a lamp on the turret roof
    yaw.add(rod(V(-1.3, 1.85, -0.9), V(-1.3, 3.4, -0.9), 0.06, M.steel, 6));
    yaw.add(at(boxMesh(0.18, 0.18, 0.18, lamp), -1.3, 3.45, -0.9));

    // twin barrels in their cradle
    const cradle = new THREE.Group();
    cradle.position.set(0, 0.95, 1.6);
    cradle.rotation.x = -0.05;
    yaw.add(cradle);
    cradle.add(at(boxMesh(1.9, 0.5, 1.2, M.chassis), 0, 0, 0.35));
    for (const s of [1, -1]) {
      cradle.add(rod(V(s * 0.55, 0, 0.4), V(s * 0.55, 0, 7.0), 0.2, M.steel, 10));
      cradle.add(rod(V(s * 0.55, 0, 0.5), V(s * 0.55, 0, 2.2), 0.31, M.chassis, 10));
      cradle.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.5, 10), M.chassis), s * 0.55, 0, 6.85));
      cradle.add(at(boxMesh(0.38, 0.09, 0.55, M.hazard), s * 0.55, 0.22, 1.4));
    }
    cradle.add(at(boxMesh(1.8, 0.16, 0.32, M.chassis), 0, -0.06, 3.9));

    gun.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
  }

  // window frame + mullions (the glazing itself lives in the interior module)
  add(at(boxMesh(5.4, 0.16, 0.22, M.chassis), 0, 22.28, 10.68));
  add(at(boxMesh(5.4, 0.16, 0.22, M.chassis), 0, 20.08, 10.68));
  for (const mx of [-2.6, -1.3, 0, 1.3, 2.6]) {
    add(at(boxMesh(0.13, 2.3, 0.22, M.chassis), mx, 21.18, 10.68));
  }
  // side observation windows
  const tinted = new THREE.MeshStandardMaterial({ color: 0x1a232a, roughness: 0.2, metalness: 0.7, transparent: true, opacity: 0.72 });
  for (const s of [1, -1]) {
    add(at(boxMesh(0.1, 0.9, 2.6, tinted), 2.98 * s, 21.5, 8.6));
    add(at(boxMesh(0.18, 0.12, 2.8, M.chassis), 2.99 * s, 20.95, 8.6));
    add(at(boxMesh(0.18, 0.12, 2.8, M.chassis), 2.99 * s, 22.05, 8.6));
  }

  // bow headlamp bar
  add(at(boxMesh(4.6, 0.3, 0.3, M.chassis), 0, 19.6, 10.6));
  for (const lx of [-1.6, -0.5, 0.5, 1.6]) {
    add(at(boxMesh(0.44, 0.26, 0.14, lamp), lx, 19.6, 10.78));
  }

  // fleet decal on the bow
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(7.4, 3.7),
    new THREE.MeshStandardMaterial({ map: T.decal, transparent: true, roughness: 0.8, metalness: 0.2 }),
  );
  decal.position.set(0, 16.2, 10.56);
  add(decal);

  /* ---------------- armament: the main guns ---------------- */
  // Two big twin cannon on the bow forecourt, flanking the bridge. Each
  // traverses on its barbette and elevates in its cradle, so the crawler's
  // one Weapons System reads as a working battery rather than a prop.
  const armament = [];
  for (const s of [1, -1]) {
    const mount = new THREE.Group();
    mount.position.set(s * 4.45, 19.2, 8.0);
    mount.rotation.y = s * (Math.PI / 2 - 0.5);
    add(mount);

    mount.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, 0.9, 14), M.chassis), 0, 0.45, 0));
    mount.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 14), M.hazard), 0, 0.94, 0));

    const yaw = new THREE.Group();
    yaw.position.y = 0.9;
    mount.add(yaw);
    yaw.add(at(boxMesh(2.2, 1.85, 2.9, M.chassis), 0, 0.95, 0));
    yaw.add(at(boxMesh(2.3, 0.26, 3.0, M.hazard), 0, 1.92, 0));
    yaw.add(at(boxMesh(1.9, 1.35, 0.6, patch), 0, 1.0, 1.7));
    yaw.add(at(boxMesh(0.4, 0.4, 0.4, warm), 0.82, 1.2, -1.45));

    const pitch = new THREE.Group();
    pitch.position.set(0, 1.05, 1.6);
    yaw.add(pitch);
    pitch.add(at(boxMesh(1.7, 0.7, 1.2, M.steel), 0, 0, 0.25));
    for (const b of [-0.42, 0.42]) {
      pitch.add(rod(V(b, 0, 0.6), V(b, 0, 4.9), 0.15, M.steel, 7));
      pitch.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.6, 9), M.chassis), b, 0, 4.75));
      pitch.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 9), M.chassis), b, 0, 2.1));
    }

    mount.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    armament.push({
      yaw, pitch, base: 0, speed: 0.13 + (s > 0 ? 0 : 0.05), phase: s > 0 ? 0.9 : 3.6,
      amp: 0.5, pitchBase: -0.05, pitchAmp: 0.09,
    });
  }

  /* ---------------- rear deck crane ---------------- */
  // A working derrick over the market square: it slews, luffs and hoists.
  const hullCrane = new THREE.Group();
  hullCrane.position.set(3.7, 19.2, -9.6);
  add(hullCrane);
  hullCrane.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.7, 12), M.chassis), 0, 0.35, 0));
  const craneSlew = new THREE.Group();
  craneSlew.position.y = 0.7;
  hullCrane.add(craneSlew);
  craneSlew.add(at(boxMesh(1.7, 1.35, 1.9, M.chassis), 0, 0.68, 0));
  craneSlew.add(at(boxMesh(1.8, 0.16, 2.0, M.hazard), 0, 1.38, 0));
  craneSlew.add(at(boxMesh(1.1, 0.85, 0.7, patch), 0, 0.85, 1.25));
  craneSlew.add(at(boxMesh(0.7, 0.5, 0.08, warm), 0, 0.9, 1.62));
  craneSlew.add(rod(V(0, 1.35, 0), V(0, 4.4, 0), 0.12, M.steel, 7));
  craneSlew.add(strut(V(-0.6, 3.9, 0), V(0, 4.9, 0), 0.07, 0.07, M.steel));
  craneSlew.add(strut(V(0.6, 3.9, 0), V(0, 4.9, 0), 0.07, 0.07, M.steel));
  const craneBoom = new THREE.Group();
  craneBoom.position.set(0, 4.7, 0);
  craneSlew.add(craneBoom);
  for (const sx of [-0.32, 0.32]) {
    for (const sy of [-0.2, 0.2]) {
      craneBoom.add(strut(V(sx, sy, 0), V(sx * 0.5, sy * 0.5, 4.6), 0.05, 0.05, M.steel));
    }
  }
  for (let i = 1; i < 5; i++) {
    const k = i / 5;
    craneBoom.add(strut(V(-0.32, 0.2, 4.6 * k), V(0.32, -0.2, 4.6 * k), 0.035, 0.035, M.steel));
  }
  craneBoom.add(at(boxMesh(0.5, 0.5, 0.5, M.chassis), 0, 0, 4.6));
  const craneHook = new THREE.Group();
  craneHook.position.set(0, 0, 4.6);
  craneBoom.add(craneHook);
  const craneCable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 4), M.steel);
  craneCable.position.y = -0.5;
  craneHook.add(craneCable);
  const craneBlock = new THREE.Group();
  craneBlock.add(at(boxMesh(0.34, 0.32, 0.34, M.chassis), 0, 0, 0));
  craneBlock.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.05, 5, 10), M.steel), 0, -0.28, 0));
  craneHook.add(craneBlock);
  craneSlew.add(at(boxMesh(1.1, 0.8, 0.9, dark), 0, 0.7, -1.35));
  hullCrane.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });
  const hullCraneRec = {
    slew: craneSlew, boom: craneBoom, cable: craneCable, block: craneBlock,
    base: 0.7, speed: 0.16, phase: 1.4, amp: 1.25,
    boomBase: -0.12, boomAmp: 0.1, hoistMin: 1.6, hoistMax: 4.6, hoistSpeed: 0.21,
  };

  /* ---------------- masts and blinkers ---------------- */
  // Tall masts at the deck edges, each carrying a rotating sensor pod.
  const mastPods = [];
  for (const [mx, mz, mh, dir] of [[-5.35, 9.6, 22.6, 1], [-5.45, -9.5, 23.1, -1]]) {
    add(rod(V(mx, 19.2, mz), V(mx, mh, mz), 0.16, M.steel, 8));
    for (const a of [0.6, 2.7, 4.8]) {
      add(rod(V(mx, mh - 0.9, mz), V(mx + Math.cos(a) * 1.5, 19.3, mz + Math.sin(a) * 1.5), 0.03, M.steel, 4));
    }
    const pod = new THREE.Group();
    pod.position.set(mx, mh, mz);
    add(pod);
    pod.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.5, 10), M.chassis), 0, 0.25, 0));
    pod.add(at(boxMesh(0.9, 0.7, 1.0, M.chassis), 0, 0.85, 0));
    pod.add(at(boxMesh(0.95, 0.12, 1.05, M.hazard), 0, 1.22, 0));
    for (const b of [-0.22, 0.22]) {
      pod.add(rod(V(b, 0.85, 0.5), V(b, 0.85, 2.1), 0.055, M.steel, 4));
    }
    pod.add(at(boxMesh(0.22, 0.22, 0.22, warm), 0, 0.9, -0.58));
    pod.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    mastPods.push({ pod, base: 0, speed: dir * 0.22 });
  }

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x2a1a08, emissive: 0xffa552, emissiveIntensity: 2.2, roughness: 0.6,
  });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), beaconMat);
  beacon.position.set(-5.35, 22.85, 9.6);
  add(beacon);
  const mastMat = new THREE.MeshStandardMaterial({
    color: 0x2a0e06, emissive: 0xff5a2a, emissiveIntensity: 2.4, roughness: 0.6,
  });
  const mastBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), mastMat);
  mastBox.position.set(-5.45, 23.35, -9.5);
  add(mastBox);

  /* ---------------- stern loading ramp ---------------- */
  add(strut(V(0, 13.1, -10.8), V(0, 2.3, -16.4), 4.8, 0.32, patch));
  // treads and kerbs, so it reads as a ramp and not a hanging plate
  for (let i = 1; i < 13; i++) {
    const k = i / 13;
    add(at(boxMesh(4.5, 0.16, 0.5, M.steel), 0, 13.1 - 10.8 * k + 0.2, -10.8 - 5.6 * k));
  }
  for (const s of [1, -1]) {
    add(strut(V(2.3 * s, 13.35, -10.9), V(2.3 * s, 2.55, -16.3), 0.34, 0.2, M.chassis));
    add(at(boxMesh(0.3, 0.3, 0.3, M.hazard), 2.3 * s, 7.8, -13.55));
  }
  // bearers under the ramp, so the underside is structure rather than a plate
  for (const bx of [-1.5, 0, 1.5]) {
    add(strut(V(bx, 12.85, -10.95), V(bx, 2.15, -16.45), 0.2, 0.2, M.chassis));
  }
  for (let i = 1; i < 7; i++) {
    const k = i / 7;
    add(at(boxMesh(4.6, 0.2, 0.2, M.steel), 0, 13.0 - 10.6 * k - 0.18, -10.95 - 5.5 * k));
  }
  add(strut(V(-2.5, 13.4, -10.8), V(-2.5, 3.0, -16.1), 0.14, 0.14, M.steel));
  add(strut(V(2.5, 13.4, -10.8), V(2.5, 3.0, -16.1), 0.14, 0.14, M.steel));
  add(at(boxMesh(5.0, 0.4, 1.2, M.hazard), 0, 2.1, -16.5));
  // ramp winch
  add(at(boxMesh(0.6, 0.6, 0.6, M.chassis), 0, 14.0, -9.6));

  /* ---------------- the scavenger layers ---------------- */
  const scav = buildScavenger(M, T);
  shell.add(scav.group);

  /* ---------------- the settlement on the deck ---------------- */
  // In metres, on top of the scaled hull: an avenue, two cross streets,
  // service alleys, dozens of houses and a market square at the stern.
  const town = buildTown(M, T, SCALE);
  shell.add(town.group);

  /* ---------------- hotspots ---------------- */
  const hotspots = [
    {
      label: 'COMMAND BAY',
      title: 'Command Bay',
      body: 'The bridge above the bow. Survey gear and a holomap table, and the crew who decide where two hundred and forty people walk next.',
      anchor: V(0, 178, 62),
    },
    {
      label: 'MECH BAY',
      title: 'Mech Bay',
      body: 'Every pilot on board gets a bay with one field-ready mech. Spares and salvaged chassis sleep in the Storage Bay until somebody needs them.',
      anchor: V(47, 112, -45),
    },
    {
      label: 'CANTINA',
      title: 'Cantina',
      body: 'The social hub: food, water purifiers, and the rumours that decide where the next salvage run goes. Everyone on board eats here.',
      anchor: V(-47, 112, 45),
    },
    {
      label: 'ARMAMENT BAY',
      title: 'Armament Bay',
      body: 'A crawler mounts exactly one weapons system, built for the crawler\u2019s tech level. It is the last resort before the wasteland gets inside.',
      anchor: V(0, 148, 33.5),
    },
    {
      label: 'BARRACKS',
      title: 'Barracks',
      body: 'Bunks for two hundred and forty, three shifts to a bed. Stove pipes at each end, washing on the flank, and a roof tank that everyone pretends is not leaking.',
      anchor: V(16, 152, 24),
    },
    {
      label: 'MED BAY',
      title: 'Med Bay',
      body: 'Pilots come here to get patched up. The higher the crawler\u2019s Tech Level, the more it can put back together.',
      anchor: town.anchors.med ?? V(9.5, 150, 8),
    },
    {
      label: 'STORAGE BAY',
      title: 'Storage Bay',
      body: 'Every chassis, system, module and length of scrap the crew is not using. Spare mechs sit here whole until somebody needs one.',
      anchor: town.anchors.storage ?? V(9.5, 148, -47),
    },
    {
      label: 'PILOT BAY',
      title: 'Pilot Bay',
      body: 'Bunks, a stove and a place to argue. Pilots rest and train here between runs, and come back with new abilities.',
      anchor: town.anchors.pilot ?? V(-9.5, 148, 8),
    },
    {
      label: 'RUNNING GEAR',
      title: 'Running Gear',
      body: 'Four legs under armoured axle housings, on rams thick as a person, with pads wide enough not to sink. Crawlers plod \u2014 nothing about a walking town is fast.',
      anchor: V(67, 52, 66.5),
    },
  ];

  return {
    root,
    hull: [shell],
    // room anchors, in world metres (the interiors themselves stay human-sized)
    eyeLocal: EYE.clone().multiplyScalar(SCALE),
    cantinaEye: CANTINA_EYE.clone().multiplyScalar(SCALE),
    mechBayEye: MECH_BAY_EYE.clone().multiplyScalar(SCALE),
    hotspots,
    animated: [...scav.animated, ...town.animated],
    walkers: town.walkers,
    turrets: town.turrets,
    cranes: [...town.cranes, hullCraneRec],
    armament,
    mastPods,
    rotor: null,
    emissive: { beacon, mast: mastBox },
    scale: SCALE,
    machine,
    town: town.group,
    deck: 19.2 * SCALE,
    buildings: town.buildings,
  };
}
