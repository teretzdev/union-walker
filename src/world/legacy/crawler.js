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


export function buildCrawler(M, T, opts = {}) {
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

  const legs = [];

  function leg(sx, sz) {
    const first = machine.children.length; // the parts this leg adds
    const fz = sz; // the front pair splays forward, the rear pair backward
    // Moveen-style running gear: a two-knee leg that swings out of the hull,
    // bends at a high knee, then angles back in to a small splayed foot. The
    // sections are thin box links on pinned hubs, so the leg reads as a frame
    // with joints, not as a column of armour.
    const hip = V(8.4 * sx, 13.4, 9.0 * sz);
    const knee = V(12.0 * sx, 10.6, 8.4 * sz);
    const shin = V(12.6 * sx, 6.2, 9.8 * sz);
    const ankle = V(11.6 * sx, 2.6, 11.0 * sz);
    const footZ = 11.2 * sz;

    /* hip: a yoke out of the hull on a pinned bearing hub */
    add(at(boxMesh(3.8, 1.0, 2.3, M.legPlate), 7.4 * sx, 13.35, 9.0 * sz));
    add(at(boxMesh(3.0, 0.36, 1.9, patch), 7.4 * sx, 13.9, 9.0 * sz));
    for (let i = 0; i < 3; i++) {
      rivet(5.9 * sx, 14.02, 8.2 * sz + i * 0.8, V(0, 1, 0));
      rivet(9.0 * sx, 14.02, 8.2 * sz + i * 0.8, V(0, 1, 0));
    }

    const hipHub = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 1.9, 18), M.legDark);
    hipHub.rotation.z = Math.PI / 2;
    hipHub.position.copy(hip);
    hipHub.castShadow = true;
    add(hipHub);

    const hipBand = new THREE.Mesh(new THREE.CylinderGeometry(0.96, 0.96, 0.4, 18), M.livery);
    hipBand.rotation.z = Math.PI / 2;
    hipBand.position.set(hip.x - 0.38 * sx, hip.y, hip.z);
    add(hipBand);

    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.24, 14), M.legDark);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(hip.x + s * 1.0 * sx, hip.y, hip.z);
      add(cap);
      const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10), M.steel);
      bolt.rotation.z = Math.PI / 2;
      bolt.position.set(hip.x + s * 1.1 * sx, hip.y, hip.z);
      add(bolt);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        rivet(hip.x + s * 1.14 * sx, hip.y + Math.sin(a) * 0.28, hip.z + Math.cos(a) * 0.28, V(sx, 0, 0));
      }
    }

    // hoses from the hull into the hip actuator
    add(tube([
      V(7.2 * sx, 13.85, 8.2 * sz),
      V(7.9 * sx, 13.2, 7.8 * sz),
      V(8.3 * sx, 12.6, 8.3 * sz),
    ], 0.07, M.rubber));

    /* thigh: one box link, cheek plates, a livery stripe and a ram over it */
    add(strut(hip, knee, 1.0, 1.3, M.legPlate));
    for (const dz of [-0.72, 0.72]) {
      add(strut(hip.clone().lerp(knee, 0.08).add(V(0, 0, dz * sz)), hip.clone().lerp(knee, 0.92).add(V(0, 0, dz * sz)), 1.18, 0.18, M.legDark));
      add(strut(hip.clone().lerp(knee, 0.2).add(V(0, 0, dz * 1.02 * sz)), hip.clone().lerp(knee, 0.34).add(V(0, 0, dz * 1.02 * sz)), 1.2, 0.1, M.steel));
    }
    add(strut(hip.clone().lerp(knee, 0.16), hip.clone().lerp(knee, 0.26), 1.1, 1.42, M.livery));

    const ramA = hip.clone().add(V(0, 0.72, 0.5 * sz));
    const ramB = knee.clone().add(V(0, 0.8, 0.5 * sz));
    add(rod(ramA, ramB, 0.15, M.steel, 10));
    add(rod(ramA, ramA.clone().lerp(ramB, 0.42), 0.26, rust, 10));

    for (const t of [0.42, 0.62, 0.82]) {
      const p = hip.clone().lerp(knee, t);
      for (const dz of [-0.76, 0.76]) rivet(p.x, p.y, p.z + dz * sz, V(0, 0, 1));
    }

    /* knee: the high joint, pinned through a guard block */
    add(at(boxMesh(1.2, 1.35, 1.5, M.legDark), knee.x, knee.y, knee.z));
    const kneePin = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 2.0, 16), M.steel);
    kneePin.rotation.z = Math.PI / 2;
    kneePin.position.copy(knee);
    kneePin.castShadow = true;
    add(kneePin);
    for (const s of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), M.livery);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(knee.x + s * 1.02 * sx, knee.y, knee.z);
      add(cap);
    }
    add(strut(knee.clone().add(V(0, 0.5, 0.8 * sz)), knee.clone().add(V(0, -0.55, 1.0 * sz)), 1.05, 0.24, M.legPlate));
    add(rod(knee.clone().add(V(0, -0.3, -0.85 * sz)), shin.clone().add(V(0, 0.4, -0.7 * sz)), 0.13, M.steel, 8));

    /* shin: two linked sections with a mid hinge, pistons outside */
    add(strut(knee, shin, 0.85, 1.1, M.legPlate));
    add(strut(knee.clone().lerp(shin, 0.04), knee.clone().lerp(shin, 0.16), 0.95, 1.2, M.legDark));
    for (const dz of [-0.68, 0.68]) {
      const pA = knee.clone().add(V(0.35 * sx, -0.35, dz * sz));
      const pB = shin.clone().add(V(0.3 * sx, 0.35, dz * sz));
      add(rod(pA, pB, 0.12, M.steel, 8));
      add(rod(pA, pA.clone().lerp(pB, 0.32), 0.19, rust, 8));
    }
    add(strut(shin.clone().lerp(knee, 0.09), shin.clone().lerp(knee, 0.02), 0.95, 1.2, M.hazard));

    const midPin = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.55, 14), M.legDark);
    midPin.rotation.z = Math.PI / 2;
    midPin.position.copy(shin);
    midPin.castShadow = true;
    add(midPin);
    const midBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.7, 10), M.steel);
    midBolt.rotation.z = Math.PI / 2;
    midBolt.position.copy(shin);
    add(midBolt);
    add(at(boxMesh(1.0, 1.0, 1.2, M.legDark), shin.x, shin.y, shin.z));

    /* lower shin: a slimmer link into the ankle, with a dusty collar */
    add(strut(shin, ankle, 0.7, 0.9, M.legPlate));
    add(strut(shin.clone().lerp(ankle, 0.7), ankle.clone().lerp(shin, 0.04), 0.8, 1.0, M.legDust));
    add(tube([
      knee.clone().add(V(-0.5 * sx, -0.2, -0.35 * sz)),
      shin.clone().add(V(-0.55 * sx, 0, -0.45 * sz)),
      ankle.clone().add(V(-0.4 * sx, 0.35, -0.35 * sz)),
    ], 0.06, M.rubber));

    /* ankle: a small hinge, then a compact splayed foot */
    add(at(boxMesh(0.95, 0.95, 1.05, M.legDark), ankle.x, ankle.y, ankle.z));
    const anklePin = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.35, 14), M.legDark);
    anklePin.rotation.z = Math.PI / 2;
    anklePin.position.copy(ankle);
    add(anklePin);
    const ankleBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.5, 10), M.steel);
    ankleBolt.rotation.z = Math.PI / 2;
    ankleBolt.position.copy(ankle);
    add(ankleBolt);
    add(at(boxMesh(1.0, 0.9, 1.1, M.legPlate), ankle.x, 1.7, ankle.z));

    add(at(boxMesh(2.35, 0.55, 3.1, M.legPlate), ankle.x, 0.75, footZ));
    add(at(boxMesh(2.15, 0.32, 2.9, M.rubber), ankle.x, 0.36, footZ));
    for (const [tx, tr] of [[-0.72, 0.08], [0, 0], [0.72, -0.08]]) {
      const toe = boxMesh(0.66, 0.45, 1.1, M.legPlate);
      toe.position.set(ankle.x + tx, 0.62, footZ + 1.95 * fz);
      toe.rotation.y = tr;
      add(toe);
      add(at(boxMesh(0.6, 0.24, 0.3, M.hazard), ankle.x + tx, 0.5, footZ + 2.55 * fz));
    }
    add(at(boxMesh(1.35, 0.45, 0.8, M.legPlate), ankle.x, 0.68, footZ - 1.8 * fz));
    add(at(boxMesh(1.2, 0.22, 0.3, M.hazard), ankle.x, 0.52, footZ - 2.25 * fz));
    for (const cz of [-1.0, 1.0]) {
      add(at(boxMesh(1.9, 0.16, 0.32, M.steel), ankle.x, 0.2, footZ + cz * fz));
    }
    for (const bx of [-0.95, 0.95]) {
      for (const bz of [-1.15, 1.15]) rivet(ankle.x + bx, 1.02, footZ + bz * fz, V(0, 1, 0));
    }
    // short dust flaps over the ankle
    add(at(boxMesh(1.15, 0.5, 0.22, M.legDust), ankle.x, 1.15, ankle.z + 0.68 * fz));
    for (const bx of [-0.62, 0.62]) {
      add(at(boxMesh(0.22, 0.5, 1.15, M.legDust), ankle.x + bx, 1.15, ankle.z));
    }

    // Gather the parts into a group pinned at the hip, so the leg can step.
    // The parts were placed in machine space, so each one moves back by the hip.
    const lg = new THREE.Group();
    lg.position.copy(hip);
    for (const part of machine.children.slice(first)) {
      machine.remove(part);
      part.position.sub(hip);
      lg.add(part);
    }
    machine.add(lg);
    // diagonal pairs step together, like a trot
    legs.push({ group: lg, sz, phase: sx * sz > 0 ? 0 : Math.PI });
  }

  for (const sz of [1, -1]) {
    for (const sx of [1, -1]) leg(sx, sz);
  }

  /* ---------------- belly hatch geometry ---------------- */
  // One source of truth for the loading hatch. The cut in the belly, the
  // coaming, the doors and the crane rails all read these values, so the
  // opening and the hatch cannot drift apart.
  const HATCH_Z = -3.9; // centre of the opening along the hull
  const HATCH_Y = 11.8; // rim height, just under the belly plate
  const HALF_W = 3.8; // half the opening across the hull
  const HALF_D = 4.2; // half the opening along the hull
  const RIM = 0.3; // coaming thickness round the opening

  // every bay lamp hangs off the one switch on the flank
  const bayLamps = [];

  /* ---------------- main hull ---------------- */
  add(at(boxMesh(11.6, 5.6, 21.0, M.hull), 0, 16.0, 0));
  // belly: four slabs round the hatch opening, so the hold is a real hole and
  // not a panel painted on the underside. The cut is one coaming thickness
  // wider than the doors, so the rim always covers its edges.
  {
    const HW = 4.7; // belly half width
    const HD = 8.75; // belly half length
    const T = 1.5; // belly thickness
    const Y = 12.7; // belly centre height
    const cutW = HALF_W + RIM;
    const cutZ0 = HATCH_Z - HALF_D - RIM;
    const cutZ1 = HATCH_Z + HALF_D + RIM;
    for (const s of [1, -1]) {
      add(at(boxMesh(HW - cutW, T, HD * 2, dark), s * (cutW + (HW - cutW) / 2), Y, 0));
    }
    add(at(boxMesh(cutW * 2, T, HD - cutZ1, dark), 0, Y, (cutZ1 + HD) / 2));
    add(at(boxMesh(cutW * 2, T, cutZ0 + HD, dark), 0, Y, (cutZ0 - HD) / 2));
  }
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

    // work lamp over the door, and a lit kerb at the foot of the opening
    add(at(boxMesh(0.34, 0.16, 3.9, M.chassis), 7.02 * side, 17.24, z));
    bayLamps.push(add(at(boxMesh(0.22, 0.09, 3.6, lamp), 7.06 * side, 17.16, z)));
    bayLamps.push(add(at(boxMesh(0.16, 0.1, 4.2, lamp), 6.6 * side, 13.92, z)));
  }

  for (const s of [1, -1]) {
    bay(s, -6.4, 'mech', patch, s > 0, false);
    bay(s, 0, 'craft', rustDark, false, false);
    bay(s, 6.4, 'cantina', rust, false, true);
  }

  /* ---------------- bay light switch ---------------- */
  // One big knife switch on the starboard flank, between the crafting and
  // cantina bays. Every lamp over a bay door and under the hatch hangs off it.
  const baySwitch = new THREE.Group();
  baySwitch.position.set(5.86, 14.35, 3.1);
  baySwitch.scale.setScalar(1.5); // big enough to spot and hit from the home view
  add(baySwitch);
  baySwitch.add(at(boxMesh(0.16, 1.15, 0.85, M.chassis), 0, 0, 0));
  baySwitch.add(at(boxMesh(0.1, 0.95, 0.66, dark), 0.08, 0, 0));
  baySwitch.add(at(boxMesh(0.06, 0.22, 0.7, M.hazard), 0.14, -0.46, 0));

  const lever = new THREE.Group();
  lever.position.set(0.12, 0.1, 0);
  baySwitch.add(lever);
  lever.add(at(boxMesh(0.1, 0.5, 0.12, M.steel), 0, 0.25, 0));
  lever.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M.livery), 0, 0.52, 0));
  lever.rotation.z = -0.45;

  const onMat = new THREE.MeshStandardMaterial({ color: 0x0d2416, emissive: 0x62ff9a, emissiveIntensity: 2.4, roughness: 0.5 });
  const offMat = new THREE.MeshStandardMaterial({ color: 0x2a1410, emissive: 0x401008, emissiveIntensity: 0.6, roughness: 0.6 });
  const indicator = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), onMat);
  indicator.position.set(0.16, 0.42, 0);
  baySwitch.add(indicator);

  // bracket and the conduit that carries the feed back into the hull
  baySwitch.add(at(boxMesh(0.3, 0.12, 0.12, M.chassis), -0.1, 0.5, 0));
  add(tube([V(5.86, 14.9, 3.1), V(5.9, 15.5, 3.4), V(5.9, 16.3, 3.7)], 0.05, M.rubber));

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

  /* ---------------- belly hatch and the crane run ---------------- */
  // No ramp. The hull opens along its belly at the stern: two doors swing down
  // on rams, and a run of three bridge cranes hoists cargo up through the gap.
  // HATCH_Z, HATCH_Y, HALF_W, HALF_D and RIM are set with the belly above.

  // coaming round the opening, hazard striped on the outside
  for (const dz of [-1, 1]) {
    add(at(boxMesh((HALF_W + RIM) * 2, 0.5, RIM, M.chassis), 0, HATCH_Y, HATCH_Z + dz * (HALF_D + RIM / 2)));
  }
  for (const s of [1, -1]) {
    add(at(boxMesh(RIM, 0.5, (HALF_D + RIM) * 2, M.chassis), s * (HALF_W + RIM / 2), HATCH_Y, HATCH_Z));
  }
  for (const s of [1, -1]) {
    add(at(boxMesh(0.2, 0.14, (HALF_D + RIM) * 2, M.hazard), s * (HALF_W + RIM + 0.16), HATCH_Y - 0.2, HATCH_Z));
  }
  for (const dz of [-1, 1]) {
    add(at(boxMesh((HALF_W + RIM) * 2, 0.14, 0.2, M.hazard), 0, HATCH_Y - 0.2, HATCH_Z + dz * (HALF_D + RIM + 0.16)));
  }

  // lamps under the rim, so the hold and the open doors are lit
  for (const s of [1, -1]) {
    bayLamps.push(add(at(boxMesh(0.12, 0.1, HALF_D * 2 - 0.4, lamp), s * (HALF_W - 0.2), HATCH_Y - 0.05, HATCH_Z)));
  }
  for (const dz of [-1, 1]) {
    bayLamps.push(add(at(boxMesh(HALF_W * 2 - 0.4, 0.1, 0.12, lamp), 0, HATCH_Y - 0.05, HATCH_Z + dz * (HALF_D - 0.2))));
  }

  // the hold under the hatch: a lit deck and a glow along the rim, so the
  // opening reads as a working space and not as a black hole
  add(at(boxMesh(HALF_W * 2 - 0.2, 1.1, HALF_D * 2 - 0.2, warm), 0, HATCH_Y + 0.3, HATCH_Z));
  for (const s of [1, -1]) {
    add(at(boxMesh(0.08, 0.3, HALF_D * 2 - 0.4, warm), s * (HALF_W - 0.06), HATCH_Y - 0.15, HATCH_Z));
  }
  add(at(boxMesh(HALF_W * 2 - 0.4, 0.3, 0.08, warm), 0, HATCH_Y - 0.15, HATCH_Z - HALF_D + 0.08));
  add(at(boxMesh(HALF_W * 2 - 0.6, 0.5, 0.6, dark), 0, HATCH_Y + 0.42, HATCH_Z - HALF_D + 0.6));

  // two belly doors, hinged on their long edges and swung down on rams
  for (const s of [1, -1]) {
    const hinge = new THREE.Group();
    hinge.position.set(s * (HALF_W + RIM / 2), HATCH_Y - 0.1, HATCH_Z);
    hinge.rotation.z = s * 1.15;
    add(hinge);

    const leaf = boxMesh(HALF_W - 0.04, 0.26, HALF_D * 2 - 0.08, M.legPlate);
    leaf.position.x = (-s * (HALF_W - 0.04)) / 2;
    hinge.add(leaf);
    // ribs and a hazard edge on the inside face of the door
    for (const dz of [-2.0, 0, 2.0]) {
      hinge.add(at(boxMesh(HALF_W - 0.4, 0.14, 0.3, M.chassis), (-s * (HALF_W - 0.04)) / 2, 0.18, dz));
    }
    hinge.add(at(boxMesh(0.22, 0.12, HALF_D * 2 - 0.3, M.hazard), -s * (HALF_W - 0.06), 0.16, 0));
    // lamp bar on the inner face of the door
    const doorLamp = at(boxMesh(0.14, 0.06, HALF_D * 2 - 0.8, lamp), (-s * (HALF_W - 0.04)) / 2, -0.16, 0);
    hinge.add(doorLamp);
    bayLamps.push(doorLamp);

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, HALF_D * 2, 10), M.steel);
    pin.rotation.x = Math.PI / 2;
    hinge.add(pin);

    // ram from the hull down onto the open door
    add(rod(
      V(s * (HALF_W + 0.55), 13.1, HATCH_Z + 1.6),
      V(s * (HALF_W + 1.85), 10.3, HATCH_Z + 1.6),
      0.12, M.steel, 8,
    ));
  }

  // a run of three bridge cranes on a pair of belly rails
  for (const s of [1, -1]) {
    add(at(boxMesh(0.28, 0.32, HALF_D * 2 + 1.4, M.chassis), s * (HALF_W + 0.1), HATCH_Y - 0.35, HATCH_Z));
  }
  const craneZ = [-1.4, -4.2, -7.0];
  const bellyCranes = [];
  craneZ.forEach((cz, i) => {
    const g = new THREE.Group();
    g.position.set(0, HATCH_Y - 0.35, cz);
    add(g);

    // the bridge beam is fixed; the trolley runs along it
    g.add(at(boxMesh(HALF_W * 2 + 0.44, 0.26, 0.44, M.legDark), 0, 0, 0));

    const trolley = new THREE.Group();
    g.add(trolley);
    trolley.add(at(boxMesh(1.15, 0.6, 0.8, M.legPlate), 0, 0.18, 0));
    trolley.add(at(boxMesh(1.25, 0.14, 0.9, M.hazard), 0, 0.5, 0));
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 10), M.steel);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, 0.1, 0.55);
    trolley.add(drum);

    // cable, block and hook hang off the trolley
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), M.steel);
    cable.position.y = -0.5;
    trolley.add(cable);

    const hoist = new THREE.Group();
    trolley.add(hoist);
    hoist.add(at(boxMesh(0.34, 0.3, 0.34, M.chassis), 0, -0.18, 0));
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 5, 10), M.steel);
    hook.position.set(0, -0.48, 0);
    hook.rotation.y = Math.PI / 2;
    hoist.add(hook);

    // one crane carries a crate, one a fuel drum, one runs empty
    if (i === 1) {
      hoist.add(at(boxMesh(1.5, 1.3, 1.5, M.legPlate), 0, -1.2, 0));
      hoist.add(at(boxMesh(1.55, 0.2, 1.55, M.hazard), 0, -0.7, 0));
    } else if (i === 2) {
      hoist.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.5, 12), rust), 0, -1.05, 0));
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 5, 10), M.steel);
      band.position.y = -0.5;
      hoist.add(band);
    }

    bellyCranes.push({
      trolley, cable, hoist,
      span: HALF_W - 0.9,
      speed: 0.17 + i * 0.05,
      phase: i * 2.2,
      hoistMin: 1.5 + i * 0.2,
      hoistMax: 3.1 + i * 0.3,
      hoistSpeed: 0.3 + i * 0.07,
      hoistPhase: i * 1.9,
    });
  });

  // The deck settlement and the scavenger layers are thousands of meshes. A
  // distant view can skip them and keep the hull, legs and gear; each layer can
  // also be dropped on its own, so a slow machine still gets the flanks.
  const detail = opts.detail !== false;
  const wantScavenger = opts.scavenger ?? detail;
  const wantTown = opts.town ?? detail;

  /* ---------------- the scavenger layers ---------------- */
  const scav = wantScavenger ? buildScavenger(M, T) : { group: new THREE.Group(), animated: [] };
  shell.add(scav.group);

  /* ---------------- the settlement on the deck ---------------- */
  // In metres, on top of the scaled hull: an avenue, two cross streets,
  // service alleys, dozens of houses and a market square at the stern.
  const town = wantTown
    ? buildTown(M, T, SCALE)
    : { group: new THREE.Group(), animated: [], anchors: {}, walkers: [], turrets: [], cranes: [], buildings: 0 };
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
      anchor: V(86, 60, 62),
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
    bellyCranes,
    armament,
    mastPods,
    rotor: null,
    emissive: { beacon, mast: mastBox },
    scale: SCALE,
    machine,
    legs,
    bayLamps,
    baySwitch: { group: baySwitch, lever, indicator, onMat, offMat },
    town: town.group,
    deck: 19.2 * SCALE,
    buildings: town.buildings,
  };
}
