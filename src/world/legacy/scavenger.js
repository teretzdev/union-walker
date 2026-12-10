import * as THREE from 'three';
import { V, strut, rod, tube, boxMesh } from './geom.js';

/**
 * The scavenger layers: the parts of Crawler #77 that were never in a factory.
 * Mismatched plating welded over the hull, corrugated sheeting, a buckled plate
 * hanging off the stern, tarps lashed to the flanks, tyres and a rope ladder
 * down the port side, and hand-painted billboards.
 *
 * Everything here hangs off the hull itself, so it ghosts out with the rest of
 * the shell in cutaway. The town on the deck lives in town.js.
 */
export function buildScavenger(M, T) {
  const g = new THREE.Group();
  const animated = [];

  const add = (o) => {
    g.add(o);
    return o;
  };
  const at = (o, x, y, z) => {
    o.position.set(x, y, z);
    return o;
  };

  // deterministic, so the patches look the same on every visit
  let seed = 20260726;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  /* ---------------- materials ---------------- */
  const panel = (color, rough = 0.94, metal = 0.35) =>
    new THREE.MeshStandardMaterial({ map: T.panel, color, roughness: rough, metalness: metal });
  const plateMats = [
    panel(0x8a5b38), // rust
    panel(0x6e7770), // grey-green
    panel(0x49636e), // faded blue
    panel(0xb3a68c), // pale
    panel(0x8e4433), // red oxide
    panel(0x556045), // olive
  ];
  const weld = new THREE.MeshStandardMaterial({ color: 0x36322c, roughness: 1, metalness: 0.55 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 1 });
  const tarpMats = [0x6d6a48, 0x9c5f37, 0x4f5d55, 0xb5ac92].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0.02, side: THREE.DoubleSide }),
  );
  const clothMats = [0xd9d3c2, 0xbdb49c, 0x8e8b70, 0xa26a44, 0x5d6a63].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
  );

  function cloth(w, h, billow, mat, segW = 8, segH = 6) {
    const geo = new THREE.PlaneGeometry(w, h, segW, segH);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = (x + w / 2) / w;
      const v = (y + h / 2) / h;
      pos.setZ(i, Math.sin(Math.PI * u) * Math.sin(Math.PI * 0.6 + v * 1.4) * billow);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /* ---------------- mismatched plating welded over the hull ---------------- */
  for (let i = 0; i < 38; i++) {
    const side = rnd() > 0.5 ? 1 : -1;
    const z = -9.7 + rnd() * 19.4;
    const y = rnd() > 0.5 ? 13.75 + rnd() * 1.5 : 17.45 + rnd() * 0.75;
    const w = 0.9 + rnd() * 2.8;
    const h = 0.7 + rnd() * 1.5;
    const plate = boxMesh(0.1, h, w, pick(plateMats));
    plate.position.set(5.87 * side, y, z);
    plate.rotation.x = (rnd() - 0.5) * 0.07;
    plate.rotation.z = (rnd() - 0.5) * 0.05;
    add(plate);
    if (rnd() > 0.45) {
      add(at(boxMesh(0.13, 0.1, w * 0.92, weld), 5.9 * side, y + h / 2 - 0.06, z));
    }
    if (rnd() > 0.7) {
      add(at(boxMesh(0.13, h * 0.9, 0.1, weld), 5.9 * side, y, z + w / 2 - 0.06));
    }
  }

  // patches on the bow and stern faces too
  for (let i = 0; i < 10; i++) {
    const zf = rnd() > 0.5 ? 10.55 : -10.55;
    const w = 1.1 + rnd() * 2.4;
    const h = 0.8 + rnd() * 1.6;
    add(at(boxMesh(w, h, 0.1, pick(plateMats)), -4.2 + rnd() * 8.4, 13.8 + rnd() * 4.6, zf));
  }

  // a few big, hand-welded patches in loud salvage colours, with seam beads
  const bold = [
    [6.02, 16.5, 3.1, 2.1, 3.4, plateMats[2]],
    [6.02, 14.3, 4.7, 1.5, 2.2, plateMats[4]],
    [6.02, 16.0, -0.8, 2.6, 2.0, plateMats[3]],
    [6.02, 14.6, -4.4, 1.8, 3.0, plateMats[5]],
  ];
  for (const [px, py, pz, ph, pw, pm] of bold) {
    add(at(boxMesh(0.12, ph, pw, pm), px, py, pz));
    add(at(boxMesh(0.15, 0.1, pw * 0.95, weld), px + 0.01, py + ph / 2 - 0.05, pz));
    add(at(boxMesh(0.15, 0.1, pw * 0.95, weld), px + 0.01, py - ph / 2 + 0.05, pz));
  }

  // corrugated sheeting patched over the flanks
  function corrugated(x, y, z, w, h, mat) {
    add(at(boxMesh(0.09, h, w, mat), x, y, z));
    const n = Math.max(4, Math.round(w / 0.34));
    for (let i = 0; i < n; i++) {
      add(at(boxMesh(0.06, h * 0.92, 0.1, mat), x + 0.06, y, z - w / 2 + (i + 0.5) * (w / n)));
    }
  }
  corrugated(6.05, 17.4, -6.4, 3.2, 1.3, plateMats[1]);
  corrugated(-6.05, 16.9, 7.4, 2.8, 1.2, plateMats[4]);

  // buckled plate hanging half off the stern
  const flap = boxMesh(1.9, 2.3, 0.08, plateMats[2]);
  flap.position.set(-3.4, 15.2, -10.62);
  flap.rotation.x = 0.35;
  add(flap);

  /* ---------------- tarps lashed to the flanks ---------------- */
  const tarpB = cloth(3.6, 5.4, 0.45, tarpMats[2], 8, 8);
  tarpB.position.set(5.95, 15.4, -2.6);
  tarpB.rotation.y = Math.PI / 2;
  add(tarpB);
  animated.push({ obj: tarpB, axis: 'y', base: Math.PI / 2, amp: 0.05, speed: 0.8, phase: 3.4 });

  const tarpS = cloth(3.0, 4.2, 0.4, tarpMats[0], 7, 7);
  tarpS.position.set(-6.0, 14.6, -8.4);
  tarpS.rotation.y = -Math.PI / 2;
  add(tarpS);
  animated.push({ obj: tarpS, axis: 'y', base: -Math.PI / 2, amp: 0.045, speed: 1.0, phase: 1.7 });

  /* ---------------- tyres and a rope ladder down the port flank ---------------- */
  add(rod(V(-6.05, 18.9, -6.0), V(-6.25, 15.2, -6.4), 0.035, rope, 6));
  for (let i = 0; i < 3; i++) {
    const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.2, 8, 14), M.rubber);
    tyre.position.set(-6.22, 15.9 + i * 1.0, -6.4 - i * 0.05);
    tyre.rotation.y = Math.PI / 2;
    add(tyre);
  }

  /* ---------------- washing hung off the deck edge above the cantina ---------------- */
  add(rod(V(5.95, 18.75, 4.1), V(5.95, 18.6, 6.7), 0.03, rope, 6));
  for (let i = 1; i <= 4; i++) {
    const u = i / 5;
    const c = cloth(0.85 + rnd() * 0.5, 1.05 + rnd() * 0.6, 0.18, pick(clothMats));
    c.position.set(5.96, 18.2 - u * 0.1, 4.1 + u * 2.6);
    c.rotation.y = Math.PI / 2;
    add(c);
    animated.push({ obj: c, axis: 'x', base: 0, amp: 0.15, speed: 0.9 + rnd() * 0.8, phase: rnd() * 6.3 });
    animated.push({ obj: c, axis: 'z', base: 0, amp: 0.08, speed: 1.3 + rnd() * 0.7, phase: rnd() * 6.3 });
  }

  /* ---------------- billboards and painted signage ---------------- */
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 4.6),
    new THREE.MeshStandardMaterial({ map: T.panel, color: 0xcfc4a8, roughness: 0.95, metalness: 0.05, side: THREE.DoubleSide }),
  );
  banner.position.set(5.98, 15.9, 3.4);
  banner.rotation.y = Math.PI / 2;
  add(banner);
  animated.push({ obj: banner, axis: 'y', base: Math.PI / 2, amp: 0.03, speed: 0.9, phase: 4.2 });

  for (const [bz, by] of [[-10.58, 17.2], [10.58, 15.8]]) {
    add(at(boxMesh(3.2, 1.7, 0.12, M.chassis), 2.2, by, bz));
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 1.5),
      new THREE.MeshBasicMaterial({ map: T.signs.mech, transparent: true, toneMapped: false }),
    );
    sign.position.set(2.2, by, bz + (bz > 0 ? -0.08 : 0.08));
    if (bz < 0) sign.rotation.y = Math.PI;
    add(sign);
  }

  return { group: g, animated };
}
