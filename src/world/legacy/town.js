import * as THREE from 'three';
import { V, strut, rod, tube, boxMesh } from './geom.js';

/**
 * The town on the crawler's back.
 *
 * Canon (Salvage Union): "Your Union Crawler is a huge and sprawling Mech,
 * effectively a walking settlement. A Tech 1 starting Union Crawler is about
 * the size of a small village." It is "made of a number of bays" — Command,
 * Mech, Storage, Crafting, Armament, Med, Pilot, Trading, Armoury, Cantina —
 * each with an NPC who runs it.
 *
 * So the hull carries a village: an avenue down the spine, two cross streets,
 * service alleys behind the frontage, thirty-odd houses and workshops, and a
 * stern market square under the crane. Everything here is measured in metres,
 * so the houses stay house-sized and the crew stay people-sized while the
 * machine underneath is a hundred and fifty metres long.
 */
export function buildTown(M, T, SCALE = 7) {
  const g = new THREE.Group();
  const animated = [];
  const anchorAt = {};

  const add = (o) => {
    g.add(o);
    return o;
  };
  const at = (o, x, y, z) => {
    o.position.set(x, y, z);
    return o;
  };

  // the hull's deck plate, in metres (machine-local 6.1 × 10.8 half-extents)
  const DECK = 19.2 * SCALE;
  const HALF_X = 6.1 * SCALE;
  const HALF_Z = 10.8 * SCALE;
  // the raised forecourt band across the bow, shared with the section below
  const BOW_DECK_Y = DECK + 1.7;

  // deterministic, so the town looks the same on every visit
  let seed = 770217;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];

  /* ---------------- materials ---------------- */
  // walls and roofs get their own corrugated sheet textures: the hull is
  // riveted armour plate, but the village on top is welded tin and salvaged
  // siding, and shouldn't read as the same surface.
  const wallTex = T.wall ?? T.panel;
  const roofTex = T.roof ?? T.panel;
  const panel = (color, rough = 0.94, metal = 0.3, map = wallTex) =>
    new THREE.MeshStandardMaterial({ map, color, roughness: rough, metalness: metal });
  const wallMats = [0x8a5b38, 0x6e7770, 0x49636e, 0xb3a68c, 0x8e4433, 0x556045, 0x9b8f74, 0xc6bb9f, 0x5f7b84].map((c) => panel(c));
  const roofMats = [0x5f4430, 0x7a4a33, 0x4a5358, 0xa8a79b, 0x8d5033].map((c) => panel(c, 1, 0.35, roofTex));
  const concrete = panel(0x7b7566, 1, 0.1);
  const weld = new THREE.MeshStandardMaterial({ color: 0x36322c, roughness: 1, metalness: 0.55 });
  const rope = new THREE.MeshStandardMaterial({ color: 0x2b2620, roughness: 1 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a2329, roughness: 0.22, metalness: 0.6 });
  const tarpMats = [0x6d6a48, 0x9c5f37, 0x4f5d55, 0xb5ac92].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0.02, side: THREE.DoubleSide }),
  );
  const clothMats = [0xd9d3c2, 0xbdb49c, 0x8e8b70, 0xa26a44, 0x5d6a63].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, side: THREE.DoubleSide }),
  );
  const warm = new THREE.MeshStandardMaterial({ color: 0x2a1a08, emissive: 0xffa552, emissiveIntensity: 1.7, roughness: 0.7 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffb578, toneMapped: false });
  const puddleMat = new THREE.MeshStandardMaterial({ color: 0x2f3a3d, roughness: 0.12, metalness: 0.85 });

  const streetMat = (rx, ry, color) => {
    const t = T.ground.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, color, roughness: 1, metalness: 0.03 });
  };

  function cloth(w, h, billow, mat, segW = 7, segH = 5) {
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

  function slab(x, z, w, d, mat, y = DECK + 0.03) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    p.rotation.x = -Math.PI / 2;
    p.position.set(x, y, z);
    p.receiveShadow = true;
    g.add(p);
    return p;
  }

  function railing(x0, z0, x1, z1, y = DECK) {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const posts = Math.max(2, Math.round(len / 9));
    for (let i = 0; i <= posts; i++) {
      const k = i / posts;
      add(at(boxMesh(0.14, 1.1, 0.14, M.steel), x0 + (x1 - x0) * k, y + 0.55, z0 + (z1 - z0) * k));
    }
    const a = V(x0, y + 1.06, z0);
    const b = V(x1, y + 1.06, z1);
    add(strut(a, b, 0.1, 0.1, M.steel));
    add(strut(a.clone().setY(y + 0.6), b.clone().setY(y + 0.6), 0.06, 0.06, M.steel));
  }

  /* ---------------- the deck edge ---------------- */
  // kerb round the whole roof so the town reads as a walled deck, not a slab
  for (const s of [1, -1]) {
    add(at(boxMesh(0.9, 0.5, HALF_Z * 2 - 1.0, concrete), s * (HALF_X - 0.5), DECK + 0.25, 0));
    add(at(boxMesh(HALF_X * 2 - 1.0, 0.5, 0.9, concrete), 0, DECK + 0.25, s * (HALF_Z - 0.5)));
  }
  railing(-HALF_X + 0.6, -HALF_Z + 0.6, -HALF_X + 0.6, HALF_Z - 0.6);
  railing(HALF_X - 0.6, -HALF_Z + 0.6, HALF_X - 0.6, HALF_Z - 0.6);
  railing(-HALF_X + 0.6, -HALF_Z + 0.6, HALF_X - 0.6, -HALF_Z + 0.6);
  railing(-HALF_X + 0.6, HALF_Z - 0.6, HALF_X - 0.6, HALF_Z - 0.6);

  /* ---------------- streets ---------------- */
  const dust = streetMat(1.4, 9, 0xa79c88);
  const sideDust = streetMat(0.6, 11, 0x9c9382);
  const squareDust = streetMat(8, 2, 0xa29884);

  // the avenue: 15 m wide, from the market gate to the gun forecourt
  slab(0, -16, 15, 82, dust);
  for (const s of [1, -1]) {
    add(at(boxMesh(0.7, 0.42, 82, concrete), s * 7.85, DECK + 0.21, -16));
    add(at(boxMesh(1.0, 0.08, 82, M.chassis), s * 7.9, DECK + 0.46, -16));
  }
  // dashed centre line and a couple of worn ruts
  for (let i = 0; i < 9; i++) {
    add(at(boxMesh(0.3, 0.03, 3.2, M.hazard), 0, DECK + 0.06, -52 + i * 8.6));
  }
  for (const rx of [-2.6, 2.6]) {
    add(at(boxMesh(1.5, 0.02, 80, new THREE.MeshStandardMaterial({ color: 0x6f6a5e, roughness: 1 })), rx, DECK + 0.045, -16));
  }

  // cross street, broken at the avenue and the two alleys
  for (const [x0, x1] of [[-39, -26.5], [-21.5, -7.5], [7.5, 21.5], [26.5, 39]]) {
    slab((x0 + x1) / 2, -7, x1 - x0, 12, dust);
  }
  // service alleys behind the frontage
  for (const s of [1, -1]) slab(s * 24, -9.5, 5, 95, sideDust);
  // market square at the stern and the gun forecourt at the bow
  slab(0, -66, 79, 17.5, squareDust);
  slab(0, 33.5, 79, 16.5, squareDust);
  // kerbs along the alleys
  for (const s of [1, -1]) {
    for (const ax of [21.5, 26.5]) {
      add(at(boxMesh(0.5, 0.36, 95, concrete), s * ax, DECK + 0.18, -9.5));
    }
  }
  // drain grates and puddles
  for (let i = 0; i < 7; i++) {
    const z = -50 + i * 12;
    add(at(boxMesh(1.2, 0.06, 2.2, M.chassis), 7.0, DECK + 0.07, z));
    add(at(boxMesh(1.2, 0.06, 2.2, M.chassis), -7.0, DECK + 0.07, z + 6));
  }
  for (const [px, pz, pw, pd] of [[-3.4, 6, 4.2, 2.4], [4.6, -22, 3.4, 2.0], [-5.2, -40, 4.6, 2.6], [2.2, -62, 5.0, 3.0]]) {
    const pud = add(at(new THREE.Mesh(new THREE.CircleGeometry(1, 16), puddleMat), px, DECK + 0.055, pz));
    pud.rotation.x = -Math.PI / 2;
    pud.scale.set(pw / 2, pd / 2, 1);
  }

  /* ---------------- buildings ---------------- */
  // Fronts face the avenue (+z in local space), so a building is built with its
  // shopfront on local +z and then turned to face the street.
  const buildingCount = { n: 0 };
  // footprints and roof heights, so the upper levels can actually meet roofs
  const built = [];

  function building(o) {
    const { x, z, front, depth, h, facing } = o;
    const b = new THREE.Group();
    b.position.set(x, DECK, z);
    b.rotation.y = (facing * Math.PI) / 2;
    const wall = o.mat ?? pick(wallMats);
    const base = 0.7;
    const top = base + h;

    // plinth, body, floor seams
    b.add(at(boxMesh(front + 1.4, base, depth + 1.4, concrete), 0, base / 2, 0));
    b.add(at(boxMesh(front, h, depth, wall), 0, base + h / 2, 0));
    const seams = Math.max(1, Math.round(h / 3.4));
    for (let i = 1; i < seams; i++) {
      b.add(at(boxMesh(front + 0.08, 0.1, depth + 0.08, weld), 0, base + (h / seams) * i, 0));
    }

    // windows on the street face
    const floors = Math.max(1, Math.min(3, Math.floor((h - 1.0) / 3.3)));
    for (let f = 0; f < floors; f++) {
      const wy = base + 3.0 + f * 3.3;
      if (wy > top - 1.6) break;
      for (const wx of [-front * 0.26, front * 0.26]) {
        b.add(at(boxMesh(1.8, 2.1, 0.18, M.chassis), wx, wy, depth / 2 + 0.05));
        b.add(at(boxMesh(1.5, 1.76, 0.1, rnd() > 0.42 ? warm : glass), wx, wy, depth / 2 + 0.12));
        b.add(at(boxMesh(1.9, 0.16, 0.24, weld), wx, wy - 1.12, depth / 2 + 0.1));
      }
    }

    // door, frame, lintel and lamp
    b.add(at(boxMesh(2.3, 3.0, 0.2, M.chassis), 0, base + 1.5, depth / 2 + 0.06));
    b.add(at(boxMesh(1.9, 2.7, 0.14, glass), 0, base + 1.5, depth / 2 + 0.14));
    b.add(at(boxMesh(0.24, 3.2, 0.24, weld), -1.3, base + 1.6, depth / 2 + 0.1));
    b.add(at(boxMesh(0.24, 3.2, 0.24, weld), 1.3, base + 1.6, depth / 2 + 0.1));
    b.add(at(boxMesh(2.9, 0.24, 0.3, M.chassis), 0, base + 3.18, depth / 2 + 0.1));
    b.add(at(boxMesh(1.1, 0.14, 0.34, glow), 0, base + 3.42, depth / 2 + 0.2));

    // corrugated frontage
    const ribs = Math.max(3, Math.round(front / 2.2));
    for (let i = 1; i < ribs; i++) {
      b.add(at(boxMesh(0.14, h - 0.5, 0.12, wall), -front / 2 + (i / ribs) * front, base + h / 2, depth / 2 + 0.05));
    }

    // roof: flat with a parapet, or a pitched tin roof over the ridge
    b.add(at(boxMesh(front + 0.7, 0.32, depth + 0.7, pick(roofMats)), 0, top + 0.16, 0));
    if (o.pitched) {
      for (const rs of [-1, 1]) {
        const sheet = boxMesh(front + 1.1, 0.16, depth * 0.62, pick(roofMats));
        sheet.position.set(0, top + 0.6, rs * depth * 0.24);
        sheet.rotation.x = rs * 0.3;
        b.add(sheet);
      }
    } else if (o.parapet) {
      for (const rs of [1, -1]) {
        b.add(at(boxMesh(front + 0.8, 0.75, 0.28, wall), 0, top + 0.55, rs * (depth / 2 + 0.2)));
        b.add(at(boxMesh(0.28, 0.75, depth + 0.8, wall), rs * (front / 2 + 0.2), top + 0.55, 0));
      }
    }

    if (o.awning) {
      const aw = cloth(front * 0.8, 2.8, 0.22, pick(tarpMats), 6, 4);
      aw.position.set(0, base + 3.7, depth / 2 + 1.1);
      aw.rotation.x = -Math.PI / 2.45;
      b.add(aw);
      animated.push({ obj: aw, axis: 'x', base: -Math.PI / 2.45, amp: 0.045, speed: 1 + rnd() * 0.5, phase: rnd() * 6.3 });
    }
    if (o.sign) {
      b.add(at(boxMesh(Math.min(6.6, front * 0.82), 1.7, 0.16, M.chassis), 0, top - h * 0.3, depth / 2 + 0.1));
      const s = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(6.3, front * 0.8), 1.5),
        new THREE.MeshBasicMaterial({ map: T.signs[o.sign], transparent: true, toneMapped: false }),
      );
      s.position.set(0, top - h * 0.3, depth / 2 + 0.19);
      b.add(s);
    }
    if (o.tank) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 2.1, 12), pick(wallMats));
      tank.position.set(-front * 0.22, top + 1.45, -depth * 0.18);
      tank.castShadow = true;
      b.add(tank);
      b.add(at(new THREE.Mesh(new THREE.ConeGeometry(1.2, 0.5, 12), M.chassis), -front * 0.22, top + 2.7, -depth * 0.18));
    }
    if (o.chimney) {
      b.add(rod(V(front * 0.24, top, depth * 0.2), V(front * 0.24, top + 3.6, depth * 0.2), 0.3, M.steel, 8));
      b.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.4, 8), M.chassis), front * 0.24, top + 3.8, depth * 0.2));
    }
    if (o.aerial) {
      b.add(rod(V(-front * 0.3, top, depth * 0.3), V(-front * 0.3, top + 5.0, depth * 0.3), 0.08, M.steel, 5));
      b.add(at(boxMesh(2.2, 0.07, 0.07, M.steel), -front * 0.3, top + 3.9, depth * 0.3));
    }
    if (o.shack) {
      const sh = new THREE.Group();
      sh.position.set(front * 0.14, top + 0.3, -depth * 0.18);
      sh.add(at(boxMesh(3.6, 2.6, 3.4, pick(wallMats)), 0, 1.3, 0));
      sh.add(at(boxMesh(4.0, 0.16, 3.8, pick(roofMats)), 0, 2.7, 0));
      sh.add(at(boxMesh(0.9, 0.7, 0.1, glow), 0.9, 1.6, 1.72));
      b.add(sh);
    }
    // a pipe and a hung tarp down one side wall
    b.add(rod(V(front / 2 + 0.14, base + 0.4, -depth / 2 + 0.6), V(front / 2 + 0.14, top - 0.2, -depth / 2 + 0.6), 0.12, M.steel, 6));
    if (rnd() > 0.55) {
      const tarp = cloth(2.4, 4.2, 0.22, pick(tarpMats), 5, 5);
      tarp.rotation.y = -Math.PI / 2;
      tarp.position.set(front / 2 + 0.16, base + 3.4, depth * 0.16);
      b.add(tarp);
      animated.push({ obj: tarp, axis: 'y', base: -Math.PI / 2, amp: 0.05, speed: 0.9 + rnd() * 0.6, phase: rnd() * 6.3 });
    }

    b.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(b);
    buildingCount.n++;
    built.push({ x, z, front, depth, top, facing });

    const faceX = x + facing * (depth / 2);
    return { faceX, z, top };
  }

  // blocks between the cross streets; each band is split into two lots
  const bands = [
    { z0: 19.0, z1: 38.0 },
    { z0: -1.0, z1: 16.0 },
    { z0: -33.0, z1: -13.0 },
    { z0: -57.0, z1: -36.0 },
  ];
  const rows = [
    { x: 15.5, depth: 12.0, minH: 8.5, maxH: 14.5 },
    { x: 32.5, depth: 12.0, minH: 6.0, maxH: 11.0 },
  ];
  const signs = {
    '1:0:0:0': 'armory',
    '1:0:1:0': 'med',
    '1:0:2:1': 'trade',
    '1:0:3:0': 'storage',
    '-1:0:1:1': 'pilot',
    '-1:0:2:1': 'cantina',
    '-1:0:3:1': 'craft',
    '1:1:0:1': 'craft',
    '1:1:2:0': 'trade',
    '-1:1:1:0': 'storage',
    '-1:1:3:1': 'med',
  };

  for (const s of [1, -1]) {
    const facing = s > 0 ? -1 : 1;
    rows.forEach((row, ri) => {
      bands.forEach((band, bi) => {
        const span = band.z1 - band.z0;
        const lotLen = (span - 1.2) / 2;
        for (let li = 0; li < 2; li++) {
          // the first lot of the bow-side block is the barracks, built below
          if (s === 1 && ri === 0 && bi === 0 && li === 0) return;
          const zc = li === 0 ? band.z0 + lotLen / 2 : band.z1 - lotLen / 2;
          const front = lotLen - 0.5;
          const h = row.minH + rnd() * (row.maxH - row.minH);
          const sign = signs[`${s}:${ri}:${bi}:${li}`];
          const res = building({
            x: s * row.x,
            z: zc,
            front,
            depth: row.depth,
            h,
            facing,
            sign,
            mat: pick(wallMats),
            pitched: rnd() > 0.58,
            parapet: rnd() > 0.5,
            awning: rnd() > 0.4,
            chimney: rnd() > 0.5,
            tank: rnd() > 0.72,
            aerial: rnd() > 0.66,
            shack: rnd() > 0.78,
          });
          if (sign) {
            anchorAt[sign] = V(res.faceX, DECK + 0.7 + h + 3.0, zc);
          }
        }
      });
    });
  }

  /* ---------------- barracks ---------------- */
  // Bunks for the off-shift. Three floors of them on the bow-side block, with
  // stove pipes at each end, a water tank on the roof and washing strung
  // along the flank, because two hundred and forty people sleep somewhere.
  {
    const b = new THREE.Group();
    const front = 8.4;
    const depth = 11.5;
    const h = 10.6;
    const base = 0.8;
    const top = base + h;
    b.position.set(15.5, DECK, 23.45);
    b.rotation.y = -Math.PI / 2;
    add(b);

    b.add(at(boxMesh(front + 1.5, base, depth + 1.5, concrete), 0, base / 2, 0));
    b.add(at(boxMesh(front, h, depth, panel(0x9a9078)), 0, base + h / 2, 0));
    for (let i = 1; i < 3; i++) {
      b.add(at(boxMesh(front + 0.12, 0.12, depth + 0.12, weld), 0, base + (h / 3) * i, 0));
    }
    // corrugated ribs down the street face
    for (let i = 1; i < 7; i++) {
      b.add(at(boxMesh(0.16, h - 0.5, 0.14, panel(0x877e68)), -front / 2 + (i / 7) * front, base + h / 2, depth / 2 + 0.06));
    }
    // three floors of bunk windows, two to a floor, one of them always lit
    for (let f = 0; f < 3; f++) {
      const wy = base + 2.5 + f * 3.15;
      for (const wx of [-1.85, 1.85]) {
        b.add(at(boxMesh(1.5, 1.5, 0.2, M.chassis), wx, wy, depth / 2 + 0.07));
        b.add(at(boxMesh(1.22, 1.22, 0.1, rnd() > 0.4 ? warm : glass), wx, wy, depth / 2 + 0.15));
        b.add(at(boxMesh(1.62, 0.16, 0.24, weld), wx, wy - 0.86, depth / 2 + 0.11));
        b.add(at(boxMesh(0.08, 1.4, 0.1, M.steel), wx, wy, depth / 2 + 0.17));
      }
    }
    // door, lintel, lamp and a tin canopy
    b.add(at(boxMesh(2.6, 2.9, 0.2, M.chassis), 0, base + 1.45, depth / 2 + 0.08));
    b.add(at(boxMesh(2.25, 2.6, 0.14, glass), 0, base + 1.45, depth / 2 + 0.16));
    b.add(at(boxMesh(2.9, 0.2, 0.3, M.chassis), 0, base + 2.95, depth / 2 + 0.12));
    b.add(at(boxMesh(1.2, 0.14, 0.3, glow), 0, base + 3.2, depth / 2 + 0.22));
    b.add(at(boxMesh(3.2, 0.14, 1.2, weld), 0, base + 3.62, depth / 2 + 0.55));
    // the sign over the door
    const sg = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 1.56),
      new THREE.MeshBasicMaterial({ map: T.signs.barracks, transparent: true, toneMapped: false }),
    );
    sg.position.set(0, top - 1.5, depth / 2 + 0.14);
    b.add(sg);
    // roof: parapet, stove pipes, water tank, a vent
    for (const rs of [1, -1]) {
      b.add(at(boxMesh(front + 0.9, 0.7, 0.3, panel(0x877e68)), 0, top + 0.5, rs * (depth / 2 + 0.2)));
      b.add(at(boxMesh(0.3, 0.7, depth + 0.9, panel(0x877e68)), rs * (front / 2 + 0.2), top + 0.5, 0));
    }
    for (const rz of [-2.6, 2.4]) {
      b.add(rod(V(1.6, top, rz), V(1.6, top + 2.6, rz), 0.16, M.steel, 6));
      b.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.5, 6), M.chassis), 1.6, top + 2.8, rz));
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.4, 12), panel(0x8d8268));
    tank.position.set(-1.6, top + 1.6, 0);
    b.add(tank);
    b.add(at(boxMesh(1.0, 0.4, 1.0, M.chassis), 0.9, top + 0.4, 3.4));
    // washing line and a stack of crates down the flank
    const line = cloth(3.0, 1.6, 0.18, pick(clothMats), 6, 4);
    line.position.set(0, base + 4.2, -depth / 2 - 0.9);
    line.rotation.x = -Math.PI / 2;
    b.add(line);
    for (const lx of [-2.2, 2.2]) {
      b.add(rod(V(lx, base + 2.2, -depth / 2 - 0.9), V(lx, base + 5.0, -depth / 2 - 0.9), 0.05, M.steel, 4));
    }
    for (let i = 0; i < 3; i++) {
      b.add(at(boxMesh(1.2, 0.9, 1.0, pick(wallMats)), -front / 2 + 1.0 + i * 1.5, 0.45, depth / 2 + 1.5));
    }
    b.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    buildingCount.n += 1;
    anchorAt.barracks = V(15.5, DECK + top + 2.5, 23.45);
  }

  /* ---------------- the way up to the bridge ---------------- */
  // A gangway climbing the starboard side of the bridge to a lit doorway. It
  // is built in metres like the rest of the town, so the treads are the size
  // a person actually climbs, not the size of the hull plates.
  {
    const x0 = 24.6;
    const z0 = 45.0;
    const z1 = 66.0;
    const rise = 4.9;      // deck to the bridge floor
    const steps = 20;
    const run = (z1 - z0) / steps;
    const topY = DECK + rise;

    // stringers under the climb
    for (const sx of [-0.85, 0.85]) {
      add(strut(V(x0 + sx, DECK + 0.12, z0), V(x0 + sx, topY + 0.12, z1), 0.26, 0.26, M.chassis));
    }
    // treads, with a hazard nose on each
    for (let i = 0; i < steps; i++) {
      const z = z0 + run * (i + 0.5);
      const y = DECK + rise * ((i + 1) / steps);
      add(at(boxMesh(1.9, 0.09, run + 0.06, M.steel), x0, y - 0.045, z));
      add(at(boxMesh(1.94, 0.035, 0.13, M.hazard), x0, y + 0.01, z - run * 0.34));
      if (i % 4 === 0) {
        for (const sx of [-0.85, 0.85]) {
          add(at(boxMesh(0.12, 0.95, 0.12, M.chassis), x0 + sx, DECK + 0.47 + (rise * i) / steps, z));
        }
      }
    }
    // handrails, top and mid
    for (const sx of [-0.85, 0.85]) {
      add(rod(V(x0 + sx, DECK + 1.18, z0), V(x0 + sx, topY + 1.18, z1), 0.06, M.steel, 6));
      add(rod(V(x0 + sx, DECK + 0.64, z0), V(x0 + sx, topY + 0.64, z1), 0.045, M.steel, 6));
    }

    // landing at the top and the platform across to the door
    add(at(boxMesh(2.7, 0.18, 2.4, M.chassis), x0, topY - 0.09, z1 + 1.2));
    add(at(boxMesh(2.4, 0.06, 2.2, M.steel), x0, topY - 0.005, z1 + 1.2));
    add(at(boxMesh(2.6, 0.18, 2.6, M.chassis), 23.0, topY - 0.09, 65.9));
    add(at(boxMesh(2.3, 0.06, 2.3, M.steel), 23.0, topY - 0.005, 65.9));
    for (const px of [23.4, 25.6]) {
      for (const pz of [66.4, 67.4]) add(rod(V(px, DECK, pz), V(px, topY - 0.12, pz), 0.1, M.chassis, 6));
    }
    for (const s of [1, -1]) {
      add(rod(V(23.0 + s * 1.15, topY + 1.05, 65.0), V(23.0 + s * 1.15, topY + 1.05, 67.3), 0.05, M.steel, 5));
    }
    railing(x0 - 1.25, z1 + 2.4, x0 + 1.25, z1 + 2.4, topY);

    // the doorway: recess, lit leaf, frame, canopy, lamps, stencil
    const fx = 21.72;
    add(at(boxMesh(0.14, 2.4, 1.34, M.chassis), fx - 0.03, topY + 1.18, 65.9));
    add(at(boxMesh(0.1, 2.1, 1.12, warm), fx + 0.05, topY + 1.14, 65.9));
    for (const s of [1, -1]) {
      add(at(boxMesh(0.16, 2.7, 0.17, M.chassis), fx + 0.02, topY + 1.25, 65.9 + s * 0.76));
    }
    add(at(boxMesh(0.16, 0.2, 1.7, M.chassis), fx + 0.02, topY + 2.52, 65.9));
    add(at(boxMesh(0.22, 0.12, 1.45, M.hazard), fx + 0.08, topY + 0.1, 65.9));
    add(at(boxMesh(0.85, 0.14, 2.0, M.chassis), fx + 0.45, topY + 2.82, 65.9));
    for (const s of [1, -1]) {
      add(at(boxMesh(0.22, 0.16, 0.22, glow), fx + 0.85, topY + 2.68, 65.9 + s * 0.72));
    }
    add(at(boxMesh(0.05, 0.52, 0.95, panel(0x6b7a72)), fx + 0.04, topY + 1.7, 64.35));
  }

  /* ---------------- winches, blocks and hooks ---------------- */
  // Heavy-lift gear either side of the bridge: drum winches on the bow deck,
  // falls led over the edge and down the hull face into double pulley blocks,
  // a spreader beam and hooks, with a crate already slung under them. The
  // crew can pick cargo straight off the ground the crawler is walking on.
  {
    for (const s of [1, -1]) {
      const wx = s * 30.0;
      const wz = 69.0;
      // base, A-frame and drum
      add(at(boxMesh(3.4, 0.5, 3.6, M.chassis), wx, DECK + 0.25, wz));
      add(at(boxMesh(3.5, 0.1, 3.7, M.hazard), wx, DECK + 0.52, wz));
      for (const s2 of [-1, 1]) {
        add(at(boxMesh(0.3, 2.2, 0.4, M.chassis), wx + s2 * 1.35, DECK + 1.6, wz - 0.9));
        add(at(boxMesh(0.3, 2.2, 0.4, M.chassis), wx + s2 * 1.35, DECK + 1.6, wz + 0.9));
      }
      add(at(boxMesh(3.0, 0.28, 1.1, M.chassis), wx, DECK + 2.72, wz - 0.9));
      add(at(boxMesh(3.0, 0.28, 1.1, M.chassis), wx, DECK + 2.72, wz + 0.9));
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.4, 16), M.steel);
      drum.rotation.z = Math.PI / 2;
      drum.position.set(wx, DECK + 1.55, wz);
      drum.castShadow = true;
      drum.receiveShadow = true;
      add(drum);
      for (let i = 0; i < 7; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.08, 6, 16), M.chassis);
        ring.rotation.y = Math.PI / 2;
        ring.position.set(wx - 1.0 + i * 0.33, DECK + 1.55, wz);
        add(ring);
      }
      // motor and brake wheel at the outboard end
      add(at(boxMesh(1.1, 1.1, 1.1, panel(0xb0673a)), wx + s * 1.9, DECK + 1.0, wz));
      add(at(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.07, 6, 12), M.steel), wx + s * 1.9, DECK + 1.95, wz));

      // the fall: lead sheave at the bow edge, then down the hull face
      add(at(boxMesh(0.7, 1.2, 0.5, M.chassis), wx, DECK + 1.5, 75.0));
      const sheave = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 6, 14), M.steel);
      sheave.position.set(wx, DECK + 1.55, 75.15);
      sheave.rotation.y = Math.PI / 2;
      add(sheave);
      add(rod(V(wx, DECK + 2.4, wz - 1.1), V(wx, DECK + 2.0, 75.0), 0.075, M.steel, 6));
      add(rod(V(wx, DECK + 1.4, 75.2), V(wx, DECK - 16.0, 75.9), 0.075, M.steel, 6));

      // double pulley block hanging under the bow
      const blk = new THREE.Group();
      blk.position.set(wx, DECK - 16.6, 76.1);
      add(blk);
      blk.add(at(boxMesh(1.1, 2.1, 0.42, M.chassis), 0, 0, 0));
      for (const dy of [-0.5, 0.5]) {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 14), M.steel);
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(0, dy, 0);
        blk.add(wheel);
      }
      blk.add(at(boxMesh(1.2, 0.2, 0.6, M.hazard), 0, 1.15, 0.02));
      add(rod(V(wx, DECK - 17.7, 76.1), V(wx, DECK - 23.6, 76.1), 0.06, M.steel, 6));
    }

    // spreader beam, slings, hook blocks and hooks
    add(at(boxMesh(13.4, 0.42, 0.55, M.chassis), 0, DECK - 23.9, 76.1));
    add(at(boxMesh(13.5, 0.14, 0.65, M.hazard), 0, DECK - 23.65, 76.1));
    for (const s of [1, -1]) {
      add(at(boxMesh(0.5, 0.6, 0.55, M.chassis), s * 6.4, DECK - 23.9, 76.1));
      add(rod(V(s * 5.4, DECK - 24.1, 76.1), V(s * 3.6, DECK - 27.0, 76.1), 0.06, M.steel, 5));
      add(at(boxMesh(0.6, 0.75, 0.4, M.chassis), s * 3.6, DECK - 27.2, 76.1));
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 12, Math.PI * 1.5), M.steel);
      hook.position.set(s * 3.6, DECK - 27.75, 76.1);
      hook.rotation.x = Math.PI / 2;
      add(hook);
      add(rod(V(s * 3.0, DECK - 23.7, 76.1), V(s * 3.0, DECK - 30.2, 76.1), 0.05, M.steel, 4));
    }
    // the load: a crate on the slings
    add(at(boxMesh(8.0, 3.2, 4.4, panel(0x9b8f74)), 0, DECK - 31.8, 76.1));
    add(at(boxMesh(8.2, 0.22, 4.6, M.chassis), 0, DECK - 30.1, 76.1));
    add(at(boxMesh(8.1, 0.5, 0.2, M.hazard), 0, DECK - 31.8, 78.3));
    add(at(boxMesh(4.6, 0.2, 0.22, M.steel), 0, DECK - 33.5, 76.1));

    // a tail fall running back under the deck to a padeye
    add(rod(V(-30, DECK - 5.0, 74.0), V(-27, DECK + 0.4, 72.0), 0.07, M.steel, 6));
    add(at(boxMesh(0.7, 0.7, 0.7, M.chassis), -27, DECK + 0.4, 72.0));
  }

  /* ---------------- the market gate ---------------- */
  {
    const z = -60.5;
    for (const s of [1, -1]) {
      add(at(boxMesh(5.2, 13.5, 5.2, panel(0x7a6a52)), s * 10.5, DECK + 6.75, z));
      add(at(boxMesh(5.8, 0.6, 5.8, M.chassis), s * 10.5, DECK + 13.8, z));
      add(at(boxMesh(5.3, 0.9, 5.3, M.hazard), s * 10.5, DECK + 2.0, z));
      for (let i = 0; i < 3; i++) {
        add(at(boxMesh(0.2, 0.7, 0.2, glow), s * 10.5, DECK + 9.0 + i * 1.6, z + 2.7));
      }
    }
    add(at(boxMesh(26.4, 1.1, 1.3, M.chassis), 0, DECK + 14.0, z));
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.7),
      new THREE.MeshBasicMaterial({ map: T.signs.trade, transparent: true, toneMapped: false }),
    );
    sign.position.set(0, DECK + 12.7, z + 0.75);
    add(sign);
    // banners on the gate legs
    for (const s of [1, -1]) {
      const bn = cloth(2.4, 6.0, 0.25, pick(tarpMats), 5, 6);
      bn.position.set(s * 10.5, DECK + 8.2, z + 2.75);
      add(bn);
      animated.push({ obj: bn, axis: 'x', base: 0, amp: 0.06, speed: 0.85 + rnd() * 0.4, phase: rnd() * 6.3 });
    }
  }

  /* ---------------- water tower, watchtower, radio mast ---------------- */
  {
    const x = -27;
    const z = -65;
    for (const lx of [-4, 4]) {
      for (const lz of [-4, 4]) {
        add(rod(V(x + lx, DECK, z + lz), V(x + lx * 0.55, DECK + 15, z + lz * 0.55), 0.34, M.steel, 8));
      }
    }
    for (const yy of [5, 10]) {
      for (const s of [1, -1]) {
        add(strut(V(x - 3.7, DECK + yy, z + s * 3.7), V(x + 3.7, DECK + yy, z + s * 3.7), 0.22, 0.22, M.steel));
        add(strut(V(x + s * 3.7, DECK + yy, z - 3.7), V(x + s * 3.7, DECK + yy, z + 3.7), 0.22, 0.22, M.steel));
      }
    }
    add(at(boxMesh(9.8, 0.6, 9.8, M.chassis), x, DECK + 15.2, z));
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 6.2, 18), panel(0x9a8a6d));
    tank.position.set(x, DECK + 18.6, z);
    tank.castShadow = true;
    tank.receiveShadow = true;
    add(tank);
    add(at(new THREE.Mesh(new THREE.ConeGeometry(4.85, 1.8, 18), panel(0x6e5b41)), x, DECK + 22.6, z));
    for (let i = 0; i < 3; i++) {
      add(at(new THREE.Mesh(new THREE.TorusGeometry(4.66, 0.09, 6, 20), M.steel), x, DECK + 16.5 + i * 1.7, z)).rotation.x = Math.PI / 2;
    }
    add(rod(V(x + 4.3, DECK + 16, z + 1.2), V(x + 4.3, DECK + 0.3, z + 1.2), 0.26, M.steel, 8));
    // ladder up the tank
    for (const lz of [0.6, 1.6]) {
      add(rod(V(x - 3.6, DECK, z - 4.4 + lz), V(x - 3.6, DECK + 16.2, z - 4.4 + lz), 0.05, M.steel, 4));
    }
    for (let i = 0; i < 20; i++) {
      add(at(boxMesh(0.06, 0.05, 1.0, M.steel), x - 3.6, DECK + 0.8 + i * 0.8, z - 3.9));
    }
  }
  {
    const x = 27.5;
    const z = -62;
    for (const lx of [-3.2, 3.2]) {
      for (const lz of [-3.2, 3.2]) {
        add(rod(V(x + lx, DECK, z + lz), V(x + lx * 0.62, DECK + 13.5, z + lz * 0.62), 0.26, M.steel, 8));
      }
    }
    for (const yy of [4.5, 9.2]) {
      for (const s of [1, -1]) {
        add(strut(V(x - 3, DECK + yy, z + s * 3), V(x + 3, DECK + yy, z + s * 3), 0.18, 0.18, M.steel));
        add(strut(V(x + s * 3, DECK + yy, z - 3), V(x + s * 3, DECK + yy, z + 3), 0.18, 0.18, M.steel));
      }
    }
    add(at(boxMesh(7.4, 0.5, 7.4, M.chassis), x, DECK + 13.8, z));
    add(at(boxMesh(6.2, 4.4, 6.2, panel(0x6d7a72)), x, DECK + 16.2, z));
    for (const s of [1, -1]) {
      add(at(boxMesh(6.3, 1.3, 0.16, glass), x, DECK + 16.9, z + s * 3.1));
      add(at(boxMesh(0.16, 1.3, 6.3, glass), x + s * 3.1, DECK + 16.9, z));
    }
    add(at(boxMesh(7.6, 0.45, 7.6, roofMats[0]), x, DECK + 18.6, z));
    add(rod(V(x, DECK + 18.8, z), V(x, DECK + 26, z), 0.1, M.steel, 6));
    add(at(boxMesh(0.6, 0.6, 0.6, glow), x, DECK + 26, z));
    // stair up the tower
    for (let i = 0; i < 14; i++) {
      add(at(boxMesh(1.4, 0.14, 0.7, M.steel), x - 3.9, DECK + 0.9 + i * 0.92, z + 3.0 - i * 0.55));
    }
  }
  {
    // radio mast out on the bow forecourt, clear of the bridge
    const x = 34;
    const z = 58;
    const my = DECK;
    for (const [dx, dz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) {
      add(rod(V(x + dx, my, z + dz), V(x + dx * 0.3, my + 34, z + dz * 0.3), 0.16, M.steel, 6));
    }
    for (let i = 1; i < 14; i++) {
      const k = i / 14;
      const w = 3.2 * (1 - k * 0.72);
      add(strut(V(x - w, my + 34 * k, z - w), V(x + w, my + 34 * k, z + w), 0.1, 0.1, M.steel));
      add(strut(V(x - w, my + 34 * k, z + w), V(x + w, my + 34 * k, z - w), 0.1, 0.1, M.steel));
    }
    add(at(boxMesh(0.5, 0.5, 0.5, warm), x, my + 34.4, z));
    add(rod(V(x, my + 34, z), V(x, my + 38, z), 0.05, M.steel, 4));
    for (const [gx, gz] of [[-12, -8], [8, -12], [0, 14]]) {
      add(rod(V(x, my + 32, z), V(x + gx, my + 0.2, z + gz), 0.035, M.steel, 4));
    }
  }

  /* ---------------- market stalls and square furniture ---------------- */
  function stall(x, z, ry, mat) {
    const s = new THREE.Group();
    s.position.set(x, DECK, z);
    s.rotation.y = ry;
    for (const px of [-2.5, 2.5]) {
      for (const pz of [-1.7, 1.7]) s.add(rod(V(px, 0, pz), V(px, 3.3, pz), 0.1, M.steel, 6));
    }
    const canopy = cloth(5.4, 4.2, 0.3, mat, 8, 6);
    canopy.rotation.x = -Math.PI / 2;
    canopy.position.set(0, 3.35, 0);
    s.add(canopy);
    animated.push({ obj: canopy, axis: 'x', base: -Math.PI / 2, amp: 0.05, speed: 1.1 + rnd() * 0.5, phase: rnd() * 6.3 });
    s.add(at(boxMesh(4.8, 0.95, 1.6, M.chassis), 0, 0.5, 1.15));
    s.add(at(boxMesh(5.0, 0.14, 1.8, pick(wallMats)), 0, 1.05, 1.15));
    for (let i = 0; i < 4; i++) {
      s.add(at(boxMesh(0.8, 0.6, 0.7, pick(wallMats)), -1.8 + i * 1.2, 1.4, 1.15));
    }
    s.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(s);
  }
  stall(-20, -73, 0.25, tarpMats[1]);
  stall(-16, -64.5, -0.2, tarpMats[0]);
  stall(4, -71, 0.1, tarpMats[3]);
  stall(-3, -65, Math.PI, tarpMats[2]);
  stall(12, -73, -0.4, tarpMats[1]);
  stall(-5.5, 9.5, 0.05, tarpMats[2]);

  // brazier in the square
  {
    const x = 14;
    const z = -66;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.1, 1.2, 12, 1, true), M.chassis);
    bowl.position.set(x, DECK + 1.0, z);
    bowl.castShadow = true;
    add(bowl);
    add(at(new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 8), warm), x, DECK + 1.8, z));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      add(at(new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 0), concrete), x + Math.cos(a) * 2.4, DECK + 0.3, z + Math.sin(a) * 2.4));
    }
  }

  // cargo stacks and a gantry hoist at the starboard stern
  for (const [cx, cz, ch, cm] of [[35, -71, 3.2, 0], [35, -67.5, 2.8, 1], [31, -73, 2.6, 2], [38.5, -66, 3.0, 3]]) {
    add(at(boxMesh(6.2, ch, 6.4, pick(wallMats)), cx, DECK + ch / 2, cz));
    add(at(boxMesh(6.4, 0.2, 6.6, M.chassis), cx, DECK + ch, cz));
    add(at(boxMesh(5.4, 0.5, 0.2, M.hazard), cx, DECK + ch * 0.6, cz + 3.25));
  }
  {
    for (const gx of [-4, 4]) {
      add(rod(V(20 + gx, DECK, -72), V(20 + gx, DECK + 11, -72), 0.24, M.steel, 8));
    }
    add(at(boxMesh(10, 0.6, 0.8, M.chassis), 20, DECK + 11.2, -72));
    add(rod(V(20, DECK + 10.9, -72), V(20, DECK + 5.0, -72), 0.05, M.steel, 4));
    add(at(boxMesh(0.7, 0.9, 0.7, M.chassis), 20, DECK + 4.6, -72));
  }

  /* ---------------- the outer quarter, out over the stern ramp ---------------- */
  // A deck cantilevered aft of the hull on raking struts, carrying the rest of
  // the village: the street runs on past the market gate to a second gate at
  // the tip, with workshops on both sides and the stern ramp slung underneath.
  {
    const EXT_F = -76.0;
    const EXT_Z = -111.5;
    const EXT_X = 30.5;
    const depth = EXT_F - EXT_Z;
    const cz = (EXT_F + EXT_Z) / 2;

    add(at(boxMesh(EXT_X * 2, 0.7, depth, M.chassis), 0, DECK - 0.35, cz));
    // deck edge kerbs and rails
    add(at(boxMesh(0.9, 0.5, depth, concrete), -EXT_X + 0.5, DECK + 0.25, cz));
    add(at(boxMesh(0.9, 0.5, depth, concrete), EXT_X - 0.5, DECK + 0.25, cz));
    add(at(boxMesh(EXT_X * 2, 0.5, 0.9, concrete), 0, DECK + 0.25, EXT_Z + 0.5));
    railing(-EXT_X + 0.6, EXT_Z + 0.6, -EXT_X + 0.6, EXT_F);
    railing(EXT_X - 0.6, EXT_Z + 0.6, EXT_X - 0.6, EXT_F);
    railing(-EXT_X + 0.6, EXT_Z + 0.6, EXT_X - 0.6, EXT_Z + 0.6);

    // the understructure: edge beams, three cross beams, raking struts back
    // into the hull's stern and the ramp frame
    for (const s of [1, -1]) {
      add(at(boxMesh(1.0, 1.4, depth, M.chassis), s * (EXT_X - 1.6), DECK - 1.2, cz));
      // raking struts landing on the hull's stern face, not in mid-air
      add(strut(V(s * (EXT_X - 2.0), DECK - 1.6, EXT_Z + 3), V(s * 30, 104, -73.4), 1.1, 1.1, M.chassis));
      add(strut(V(s * (EXT_X - 2.0), DECK - 1.6, -88), V(s * 26, 94, -73.4), 0.9, 0.9, concrete));
    }
    for (const bz of [-84, -93.5, -103]) {
      add(at(boxMesh(EXT_X * 2 - 3, 1.0, 1.1, M.chassis), 0, DECK - 1.3, bz));
      for (const s of [1, -1]) {
        add(strut(V(s * (EXT_X - 3), DECK - 1.4, bz), V(0, DECK - 6.0, bz - 1.5), 0.7, 0.7, concrete));
      }
    }

    // the street carries on through the gate
    slab(0, cz, 15, depth - 2.0, dust);
    for (const s of [1, -1]) {
      add(at(boxMesh(0.7, 0.42, depth - 2.0, concrete), s * 7.85, DECK + 0.21, cz));
    }
    for (let i = 0; i < 4; i++) {
      add(at(boxMesh(0.3, 0.03, 3.2, M.hazard), 0, DECK + 0.06, -82 + i * 8.0));
    }

    // workshops and sheds either side of the street
    const extSigns = { '1:0': 'craft', '-1:1': 'storage', '1:2': 'trade', '-1:2': 'craft' };
    for (const s of [1, -1]) {
      for (let i = 0; i < 3; i++) {
        const zc = -82.5 - i * 10.5;
        const h = 6.4 + rnd() * 4.4;
        building({
          x: s * 16.5,
          z: zc,
          front: 9.2,
          depth: 13.0,
          h,
          facing: s > 0 ? -1 : 1,
          mat: pick(wallMats),
          pitched: rnd() > 0.5,
          parapet: rnd() > 0.5,
          chimney: rnd() > 0.6,
          tank: rnd() > 0.7,
          sign: extSigns[`${s}:${i}`],
        });
      }
    }
    // second gate and a last pair of huts closing the deck
    for (const s of [1, -1]) {
      add(at(boxMesh(2.2, 9.5, 2.2, M.chassis), s * 8.2, DECK + 4.75, EXT_Z + 4.2));
      add(at(boxMesh(2.5, 0.5, 2.5, weld), s * 8.2, DECK + 9.7, EXT_Z + 4.2));
    }
    add(at(boxMesh(18.6, 0.8, 0.9, M.chassis), 0, DECK + 9.6, EXT_Z + 4.2));
    add(at(boxMesh(9.2, 0.22, 0.3, glow), 0, DECK + 9.0, EXT_Z + 3.7));

    // a couple of crates and a parked hauler on the outer deck
    parkedMech(24.5, -109.5, 2.4, 0.9);
    for (let i = 0; i < 6; i++) {
      const x = (rnd() > 0.5 ? 1 : -1) * (8.2 + rnd() * 1.2);
      const z = -80 - rnd() * 27;
      const w = 1.0 + rnd() * 1.4;
      add(at(boxMesh(w, w * 0.8, w, pick(wallMats)), x, DECK + w * 0.4, z)).rotation.y = rnd();
    }
  }

  /* ---------------- street furniture ---------------- */
  function lampPost(x, z, rot) {
    const p = new THREE.Group();
    p.position.set(x, DECK, z);
    p.rotation.y = rot;
    p.add(rod(V(0, 0, 0), V(0, 7.4, 0), 0.14, M.steel, 6));
    p.add(strut(V(0, 7.1, 0), V(1.8, 7.5, 0), 0.13, 0.13, M.steel));
    p.add(at(boxMesh(0.95, 0.3, 0.55, M.chassis), 1.85, 7.35, 0));
    p.add(at(boxMesh(0.75, 0.12, 0.45, glow), 1.85, 7.13, 0));
    p.traverse((n) => {
      if (n.isMesh) n.castShadow = true;
    });
    add(p);
  }
  for (let i = 0; i < 6; i++) {
    const z = -50 + i * 14;
    lampPost(-8.7, z, 0);
    lampPost(8.7, z + 7, Math.PI);
  }
  for (const z of [-84, -99]) {
    lampPost(-8.7, z, 0);
    lampPost(8.7, z - 6, Math.PI);
  }
  lampPost(-8.8, -55, 0);
  lampPost(8.8, -55, Math.PI);

  // laundry and pennant lines across the avenue
  function laundry(a, b, count, clothSize = 1) {
    const span = a.distanceTo(b);
    const sag = span * 0.09;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    mid.y -= sag;
    add(tube([a, mid, b], 0.035, rope, 18));
    for (let i = 1; i <= count; i++) {
      const u = i / (count + 1);
      const p = a.clone().lerp(b, u);
      p.y -= 4 * sag * u * (1 - u);
      const c = cloth((1.3 + rnd() * 0.7) * clothSize, (1.7 + rnd() * 1.0) * clothSize, 0.2, pick(clothMats));
      c.position.set(p.x, p.y - 1.0 * clothSize, p.z);
      c.rotation.y = rnd() * 0.8 - 0.4;
      add(c);
      animated.push({ obj: c, axis: 'x', base: 0, amp: 0.13, speed: 0.9 + rnd() * 0.8, phase: rnd() * 6.3 });
      animated.push({ obj: c, axis: 'z', base: 0, amp: 0.07, speed: 1.2 + rnd() * 0.7, phase: rnd() * 6.3 });
      add(at(boxMesh(0.07, 0.16, 0.07, rope), p.x, p.y - 0.06, p.z));
    }
  }
  for (const z of [-46, -31, -19, 2, 14]) {
    laundry(V(-9.4, DECK + 7.4 + rnd() * 2.2, z), V(9.4, DECK + 7.2 + rnd() * 2.2, z + 2.5), 7);
  }
  laundry(V(-9.4, DECK + 6.4, 24), V(9.4, DECK + 6.8, 26.5), 6);

  // pennants over the market gate
  add(tube([V(-9.5, DECK + 17, -55.2), V(0, DECK + 15.4, -55.2), V(9.5, DECK + 17, -55.2)], 0.035, rope, 18));
  for (let i = 1; i <= 7; i++) {
    const u = i / 8;
    const p = V(-9.5, DECK + 17, -55.2).lerp(V(9.5, DECK + 17, -55.2), u);
    p.y = DECK + 17 - 1.6 * Math.sin(Math.PI * u);
    const flag = cloth(1.1, 0.7, 0.14, clothMats[i % clothMats.length], 5, 4);
    flag.position.set(p.x, p.y - 0.45, p.z);
    add(flag);
    animated.push({ obj: flag, axis: 'z', base: 0, amp: 0.16, speed: 1.8 + rnd(), phase: i });
    animated.push({ obj: flag, axis: 'x', base: 0, amp: 0.1, speed: 1.4 + rnd(), phase: i * 2 });
  }

  // cables strung between roofs
  add(tube([V(-9.5, DECK + 11, -24), V(0, DECK + 9.6, -25), V(9.5, DECK + 11, -26)], 0.05, rope, 16));
  add(tube([V(-9.5, DECK + 10, 8), V(0, DECK + 8.6, 9), V(9.5, DECK + 10, 10)], 0.05, rope, 16));
  add(tube([V(-9.5, DECK + 12, -44), V(-24, DECK + 10, -47), V(-34, DECK + 9, -45)], 0.05, rope, 18));

  // a well at the crossroads, where the water carts fill up
  {
    const w = new THREE.Group();
    w.position.set(-12, DECK, -7);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 1.3, 14, 1, true), concrete);
    ring.position.y = 0.65;
    ring.castShadow = true;
    ring.receiveShadow = true;
    w.add(ring);
    w.add(at(new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 0.1, 14), puddleMat), 0, 1.15, 0));
    for (const s of [1, -1]) w.add(rod(V(2.9 * s, 0, 0), V(2.9 * s, 4.6, 0), 0.16, M.steel, 6));
    w.add(at(boxMesh(6.4, 0.4, 0.5, M.chassis), 0, 4.7, 0));
    w.add(rod(V(0, 4.5, 0), V(0, 2.6, 0), 0.05, rope, 4));
    w.add(at(boxMesh(0.7, 0.9, 0.7, M.chassis), 0, 2.3, 0));
    for (const s of [1, -1]) w.add(at(boxMesh(1.2, 0.6, 1.0, pick(wallMats)), 3.6 * s, 0.3, 1.4));
    w.traverse((n) => {
      if (n.isMesh) n.castShadow = true;
    });
    add(w);
  }

  // handcarts, crates and drums
  function cart(x, z, ry) {
    const c = new THREE.Group();
    c.position.set(x, DECK, z);
    c.rotation.y = ry;
    c.add(at(boxMesh(3.4, 0.3, 1.9, pick(wallMats)), 0, 1.0, 0));
    c.add(at(boxMesh(3.4, 0.5, 0.14, M.chassis), 0, 1.4, -0.9));
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-1.0, 1.0]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.22, 12), M.rubber);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.55, wz);
        c.add(wheel);
      }
    }
    c.add(rod(V(1.7, 1.1, 0), V(3.0, 0.9, 0.7), 0.06, M.steel, 4));
    c.add(rod(V(1.7, 1.1, 0), V(3.0, 0.9, -0.7), 0.06, M.steel, 4));
    c.add(at(boxMesh(1.3, 0.8, 1.2, pick(wallMats)), -0.7, 1.55, 0));
    c.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(c);
  }
  cart(-4.2, 18.5, 0.3);
  cart(5.6, -37, 2.6);
  cart(17, -64, 1.1);

  for (let i = 0; i < 26; i++) {
    const lane = rnd();
    const x = lane < 0.4 ? (rnd() > 0.5 ? 1 : -1) * (8.6 + rnd() * 1.4) : (rnd() > 0.5 ? 1 : -1) * (10 + rnd() * 26);
    const z = -72 + rnd() * 108;
    const w = 1.2 + rnd() * 1.8;
    add(at(boxMesh(w, w * 0.8, w, pick(wallMats)), x, DECK + w * 0.4, z)).rotation.y = rnd();
  }
  for (let i = 0; i < 12; i++) {
    const x = (rnd() > 0.5 ? 1 : -1) * (8.4 + rnd() * 2.2);
    const z = -74 + rnd() * 110;
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.5, 10), pick(wallMats));
    d.position.set(x, DECK + 0.75, z);
    d.castShadow = true;
    add(d);
  }

  /* ---------------- parked mechs ---------------- */
  function parkedMech(x, z, ry, s = 1) {
    const m = new THREE.Group();
    m.position.set(x, DECK, z);
    m.rotation.y = ry;
    m.scale.setScalar(s);
    const accent = pick(wallMats);
    for (const lx of [-1.0, 1.0]) {
      m.add(at(boxMesh(0.7, 1.7, 0.8, M.chassis), lx, 2.4, 0));
      m.add(at(boxMesh(0.9, 1.6, 1.0, accent), lx, 0.9, 0.1));
      m.add(at(boxMesh(1.3, 0.36, 1.9, M.chassis), lx, 0.18, 0.25));
    }
    m.add(at(boxMesh(3.0, 2.0, 1.8, accent), 0, 4.0, 0));
    m.add(at(boxMesh(1.3, 0.9, 1.25, M.chassis), 0, 5.25, 0.1));
    m.add(at(boxMesh(0.55, 0.3, 0.5, glow), 0, 5.3, 0.8));
    m.add(at(boxMesh(0.55, 1.8, 0.55, M.steel), -1.8, 3.8, 0));
    m.add(at(boxMesh(0.42, 1.45, 0.42, M.chassis), 1.75, 3.5, 0.2));
    m.add(strut(V(-1.8, 5.1, 0), V(-2.6, 3.6, 0.5), 0.5, 0.5, M.chassis));
    m.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(m);
  }
  parkedMech(33, -60.5, 1.35, 1);
  parkedMech(-34.5, -71, -0.4, 0.92);
  parkedMech(24, -36, 0.2, 0.85);

  /* ---------------- crew: people walking the streets ---------------- */
  const coatMats = [0x6b5c45, 0x3f4d55, 0x7d4a33, 0x4a5348, 0x8a7a60].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, metalness: 0.05 }),
  );
  const skinMats = [0xc9a884, 0xa07a55, 0x6e5140, 0xd6b596].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 }),
  );

  // A figure is a small rig: hips, two legs that pivot at the hip, two arms and
  // a head. The walker record carries the route and the distance along it, so
  // the frame loop only advances a number and sets a few rotations.
  const walkers = [];
  // x/z are metres on the deck. o.y lifts a figure onto one of the raised
  // levels, and o.stride / o.armsForward / o.lean pose it mid-step or at a rail,
  // because the scene is painted once and nothing actually moves.
  function figure(x, z, ry, o = {}) {
    const f = new THREE.Group();
    const baseY = o.y ?? DECK;
    f.position.set(x, baseY, z);
    f.rotation.y = ry;
    if (o.lean) f.rotation.x = o.lean;
    const coat = o.coat ?? pick(coatMats);
    const skin = o.skin ?? pick(skinMats);

    const legs = [];
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.12, 0.9, 0);
      const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 0.86, 6), coat);
      shin.position.y = -0.43;
      hip.add(shin);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.3), M.chassis);
      boot.position.set(0, -0.88, 0.06);
      hip.add(boot);
      f.add(hip);
      legs.push(hip);
    }
    f.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 0.56, 7), coat), 0, 1.16, 0));

    const arms = [];
    for (const s of [-1, 1]) {
      const shoulder = new THREE.Group();
      shoulder.position.set(s * 0.22, 1.4, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 5), coat);
      arm.position.y = -0.31;
      shoulder.add(arm);
      f.add(shoulder);
      arms.push(shoulder);
    }
    if (o.stride) {
      legs[0].rotation.x = o.stride;
      legs[1].rotation.x = -o.stride;
      arms[0].rotation.x = -o.stride * 0.8;
      arms[1].rotation.x = o.stride * 0.8;
    }
    if (o.armsForward) {
      arms[0].rotation.x = -1.05;
      arms[1].rotation.x = -1.05;
    }
    f.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), skin), 0, 1.56, 0));
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      pick(coatMats),
    );
    cap.position.set(0, 1.59, 0);
    f.add(cap);
    if (o.carry) {
      const load = boxMesh(0.62, 0.5, 0.44, pick(wallMats));
      load.position.set(0, 1.0, 0.34);
      f.add(load);
    }
    f.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(f);

    const w = { group: f, legs, arms, path: null, speed: 0, t: 0, phase: rnd() * 6.3, deck: baseY };
    walkers.push(w);
    return w;
  }

  // A closed loop of waypoints in metres, measured round the deck so the frame
  // loop can find a position from a single distance.
  function route(points, speed, o = {}) {
    const pts = points.map(([x, z]) => V(x, DECK, z));
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.001) continue;
      segs.push({ a, b, len, start: total, angle: Math.atan2(b.x - a.x, b.z - a.z) });
      total += len;
    }
    const w = figure(points[0][0], points[0][1], 0, o);
    w.path = { segs, total };
    w.speed = speed;
    w.t = (o.offset ?? 0) * total;
    return w;
  }

  // The avenue, the cross street, the service alleys, the market square, the
  // outer quarter and the bow forecourt all get foot traffic.
  route([[-4.4, 24], [-4.4, -54], [4.4, -54], [4.4, 24]], 1.0, { offset: 0.05 });
  route([[5.2, 20], [5.2, -50], [-5.2, -50], [-5.2, 20]], 0.86, { offset: 0.45 });
  route([[-37, -5.2], [37, -5.2], [37, -8.8], [-37, -8.8]], 1.05, { offset: 0.2 });
  route([[-22.4, -46], [-22.4, 30], [-25.6, 30], [-25.6, -46]], 0.92, { offset: 0.6 });
  route([[22.4, -46], [22.4, 30], [25.6, 30], [25.6, -46]], 0.88, { offset: 0.3 });
  route([[-34, -58.4], [-14, -58.4], [-14, -60.0], [-34, -60.0]], 0.78, { offset: 0.7 });
  route([[14, -58.4], [34, -58.4], [34, -60.0], [14, -60.0]], 0.74, { offset: 0.25 });
  route([[-9, -82], [-9, -108], [9, -108], [9, -82]], 0.95, { offset: 0.15 });
  route([[-36, 46], [-36, 70], [36, 70], [36, 46]], 0.8, { offset: 0.55 });

  // People standing about: the well, the brazier, the gate, a stall.
  figure(-4.8, -7.4, 2.4);
  figure(-3.4, -6.4, -1.1);
  figure(7.8, -64.6, 1.9);
  figure(9.4, -65.8, -2.3);
  figure(-7.4, -56.2, 0.6);
  figure(2.4, -8.6, 2.9);
  figure(23.6, -37.4, -0.7);
  figure(-20.4, -70.6, 1.2);

  /* ---------------- deck guns ---------------- */
  // Salvaged point-defence turrets bolted to the deck edge. They traverse in a
  // slow sweep, so the town reads as armed without ever pointing at itself.
  const turrets = [];
  function deckTurret(x, z, dir, speed, phase, s = 1, y = DECK) {
    const t = new THREE.Group();
    t.position.set(x, y, z);
    t.rotation.y = dir;
    t.scale.setScalar(s);
    t.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.6, 0.5, 12), concrete), 0, 0.25, 0));
    const yaw = new THREE.Group();
    yaw.position.y = 0.5;
    t.add(yaw);
    yaw.add(at(boxMesh(2.4, 1.7, 2.9, M.chassis), 0, 0.85, 0));
    yaw.add(at(boxMesh(2.5, 0.26, 3.0, M.hazard), 0, 1.72, 0));
    yaw.add(at(boxMesh(1.8, 1.15, 0.5, M.chassis), 0, 1.0, 1.7));
    for (const b of [-0.52, 0.52]) {
      yaw.add(rod(V(b, 1.0, 1.6), V(b, 1.0, 4.7), 0.15, M.steel, 6));
      yaw.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 8), M.chassis), b, 1.0, 4.65));
    }
    yaw.add(at(boxMesh(0.42, 0.42, 0.42, glow), 0, 1.02, -1.62));
    t.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(t);
    const rec = { yaw, base: 0, speed, phase, amp: 0.55 };
    turrets.push(rec);
    return rec;
  }
  for (const s of [1, -1]) {
    // the two forward pairs stand up on the raised wall-walk (built below)
    deckTurret(s * 40.2, -20, s * (Math.PI / 2), 0.25, s > 0 ? 0.4 : 2.3, 1, DECK + 1.85);
    deckTurret(s * 40.2, -44, s * (Math.PI / 2), 0.32, s > 0 ? 2.6 : 4.1, 1, DECK + 1.85);
    deckTurret(s * 28.4, -94, s * (Math.PI / 2), 0.21, s > 0 ? 1.2 : 3.3, 0.9);
  }

  /* ---------------- working cranes ---------------- */
  // Derricks in the market square and the outer quarter: slew, luff and hoist.
  const cranes = [];
  function derrickCrane(x, z, h, boomLen, speed, phase, s = 1) {
    const c = new THREE.Group();
    c.position.set(x, DECK, z);
    c.scale.setScalar(s);
    c.add(at(new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 1.4, 12), concrete), 0, 0.7, 0));
    const slew = new THREE.Group();
    slew.position.y = 1.4;
    c.add(slew);
    slew.add(at(boxMesh(3.0, 2.3, 3.4, M.chassis), 0, 1.15, 0));
    slew.add(at(boxMesh(3.1, 0.26, 3.5, M.hazard), 0, 2.35, 0));
    slew.add(at(boxMesh(1.9, 1.4, 1.2, M.chassis), 0, 1.45, 2.2));
    slew.add(at(boxMesh(1.2, 0.85, 0.12, glow), 0, 1.55, 2.83));
    slew.add(rod(V(0, 2.3, 0), V(0, h, 0), 0.19, M.steel, 8));
    slew.add(strut(V(-1.0, h - 0.9, 0), V(0, h + 0.6, 0), 0.1, 0.1, M.steel));
    slew.add(strut(V(1.0, h - 0.9, 0), V(0, h + 0.6, 0), 0.1, 0.1, M.steel));
    const boom = new THREE.Group();
    boom.position.set(0, h - 0.4, 0);
    slew.add(boom);
    for (const sx of [-0.5, 0.5]) {
      for (const sy of [-0.3, 0.3]) {
        boom.add(strut(V(sx, sy, 0), V(sx * 0.45, sy * 0.45, boomLen), 0.08, 0.08, M.steel));
      }
    }
    for (let i = 1; i < 6; i++) {
      const k = i / 6;
      boom.add(strut(V(-0.5, 0.3, boomLen * k), V(0.5, -0.3, boomLen * k), 0.05, 0.05, M.steel));
    }
    boom.add(at(boxMesh(0.8, 0.8, 0.8, M.chassis), 0, 0, boomLen));
    const hook = new THREE.Group();
    hook.position.set(0, 0, boomLen);
    boom.add(hook);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 4), M.steel);
    cable.position.y = -0.5;
    hook.add(cable);
    const block = new THREE.Group();
    block.add(at(boxMesh(0.55, 0.5, 0.55, M.chassis), 0, 0, 0));
    block.add(at(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 5, 10), M.steel), 0, -0.45, 0));
    hook.add(block);
    slew.add(at(boxMesh(2.0, 1.3, 1.5, weld), 0, 1.2, -2.4));
    c.traverse((n) => {
      if (n.isMesh) {
        n.castShadow = true;
        n.receiveShadow = true;
      }
    });
    add(c);
    const rec = {
      slew, boom, cable, block, base: 0, speed, phase, amp: 1.15,
      boomBase: -0.1, boomAmp: 0.09, hoistMin: 2.4, hoistMax: 7.2, hoistSpeed: 0.23,
    };
    cranes.push(rec);
    return rec;
  }
  derrickCrane(-30.5, -72.5, 17.0, 15.5, 0.15, 0.7);
  derrickCrane(27.0, -103.0, 14.0, 12.5, 0.19, 2.9, 0.92);

  /* ---------------- the upper town: terraces, stairs and skyways ------- */
  // A deck plate is one flat plane, and from above it read like a car park.
  // So the top of the crawler is terraced the way a shanty town on a hillside
  // is: a raised wall-walk round the deck edges, tin skyways between the roofs
  // over the avenue, two storeys of workshop terraces across the stern
  // quarter, and a galleried platform under the gate at the very tip. Every
  // level is reached by treads or a ramp, so the pathways join up.

  const upperDeck = panel(0x8d8269, 1, 0.5);
  const upperTrim = panel(0x6d6a5c, 1, 0.12);

  const platform = (x, z, w, d, y, mat = upperDeck, t = 0.44) => {
    add(at(boxMesh(w, t, d, mat), x, y - t / 2, z));
  };

  // treads climbing along z from (z0, y0) to (z1, y1)
  function stairZ(x, z0, z1, w, y0, y1) {
    const climb = y1 - y0;
    const n = Math.max(5, Math.round(Math.abs(climb) / 0.235));
    const dz = (z1 - z0) / n;
    const dir = Math.sign(dz);
    for (let i = 0; i < n; i++) {
      const z = z0 + dz * (i + 0.5);
      const y = y0 + (climb * (i + 1)) / n;
      add(at(boxMesh(w, 0.1, Math.abs(dz) + 0.05, M.steel), x, y - 0.05, z));
      add(at(boxMesh(w + 0.02, 0.035, 0.11, M.hazard), x, y + 0.005, z - dir * Math.abs(dz) * 0.34));
    }
    for (const sx of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.1);
      add(strut(V(px, y0 + 0.1, z0), V(px, y1 + 0.1, z1), 0.22, 0.22, M.chassis));
      add(rod(V(px, y0 + 1.08, z0), V(px, y1 + 1.08, z1), 0.05, M.steel, 6));
      add(rod(V(px, y0 + 0.6, z0), V(px, y1 + 0.6, z1), 0.035, M.steel, 5));
    }
  }

  // a plate ramp for carts and cargo, climbing along z
  function rampZ(x, z0, z1, w, y0, y1) {
    add(strut(V(x, y0, z0), V(x, y1, z1), w, 0.26, M.chassis));
    for (const sx of [-1, 1]) {
      const px = x + sx * (w / 2 - 0.1);
      add(strut(V(px, y0 + 0.16, z0), V(px, y1 + 0.16, z1), 0.2, 0.34, M.chassis));
      add(rod(V(px, y0 + 1.0, z0), V(px, y1 + 1.0, z1), 0.045, M.steel, 5));
      for (let i = 0; i < 5; i++) {
        const k = (i + 0.5) / 5;
        add(at(boxMesh(0.1, 0.95, 0.1, M.steel), px, y0 + (y1 - y0) * k + 0.5, z0 + (z1 - z0) * k));
      }
    }
  }

  /* ---- the wall-walk round the deck edge ---- */
  {
    const WX = 40.0;
    const WW = 2.8;
    const WY = DECK + 1.85;
    const z0 = -55.0;
    const z1 = 37.5;
    const mid = (z0 + z1) / 2;
    for (const s of [1, -1]) {
      const x = s * WX;
      platform(x, mid, WW, z1 - z0, WY);
      add(at(boxMesh(0.2, 0.4, z1 - z0, upperTrim), x - s * (WW / 2 - 0.1), WY + 0.2, mid));
      add(at(boxMesh(0.16, 0.28, z1 - z0, upperTrim), x + s * (WW / 2 - 0.08), WY + 0.14, mid));
      railing(x + s * (WW / 2 - 0.18), z0 + 0.5, x + s * (WW / 2 - 0.18), z1 - 0.5, WY);
      // posts and knees carrying the walk off the deck plate
      for (let z = z0 + 2.5; z <= z1 - 1; z += 7.2) {
        add(rod(V(x + s * 0.5, DECK + 0.1, z), V(x + s * 0.5, WY - 0.45, z), 0.14, M.steel, 6));
        add(strut(V(x - s * 1.3, DECK + 0.35, z), V(x + s * 1.2, WY - 0.5, z), 0.18, 0.18, M.steel));
      }
      // steps down at either end
      stairZ(x, z0 - 0.15, z0 - 2.9, 2.1, WY, DECK + 0.02);
      stairZ(x, z1 + 0.15, z1 + 2.9, 2.1, WY, DECK + 0.02);
      // lamp standards and deck cargo on the walk
      for (const lz of [-38, -8, 22]) {
        add(rod(V(x - s * 0.55, WY, lz), V(x - s * 0.55, WY + 4.2, lz), 0.09, M.steel, 6));
        add(at(boxMesh(0.7, 0.2, 0.42, glow), x - s * 0.55, WY + 4.28, lz));
      }
      for (const cz of [-47, 3, 30]) {
        add(at(boxMesh(1.5, 1.2, 1.5, pick(wallMats)), x + s * 0.15, WY + 0.6, cz)).rotation.y = rnd();
      }
      add(rod(V(x - s * 0.9, WY, 12), V(x - s * 0.9, WY + 5.0, 12), 0.05, M.steel, 4));
      const pennant = cloth(1.5, 0.8, 0.16, pick(clothMats), 5, 4);
      pennant.position.set(x - s * 0.9, WY + 4.5, 12.7);
      add(pennant);
      // crew on the walk: a porter heading aft, the watch leaning on the rail
      figure(x + s * 0.35, s > 0 ? 24 : -12, Math.PI, { y: WY, stride: 0.4, carry: true });
      figure(x + s * 0.55, -2, s * (Math.PI / 2), { y: WY, lean: 0.13, armsForward: true });
      figure(x + s * 0.1, s > 0 ? -30 : 16, s > 0 ? 0 : Math.PI, { y: WY, stride: 0.32 });
    }
  }

  // A scaffold stair tower from the street up to a skyway: four or six flights
  // of switchback treads, a plank landing at every head, posts, ledgers and
  // braces on the open face. The top landing meets the bridge deck through a
  // gap left in its railing.
  function stairTower(z, y, sT) {
    const x0 = 4.6;
    const x1 = 8.0;
    const xc = (x0 + x1) / 2;
    const zA = z + sT * 2.4;   // end nearest the skyway
    const zB = z + sT * 6.0;   // far end
    const hgt = y - DECK;
    const nF = hgt > 12.5 ? 6 : 4;
    const rise = hgt / nF;
    const frame = new THREE.MeshStandardMaterial({ color: 0x6d6552, roughness: 0.9, metalness: 0.45 });

    for (const [px, pz] of [[x0 + 0.1, zA], [x1 - 0.1, zA], [x0 + 0.1, zB], [x1 - 0.1, zB]]) {
      add(rod(V(px, DECK + 0.05, pz), V(px, y + 1.5, pz), 0.085, frame, 6));
      add(at(boxMesh(0.6, 0.14, 0.6, M.chassis), px, DECK + 0.07, pz));
    }
    // ledgers round the frame, and a zigzag brace on the outboard face
    for (let i = 0; i <= nF; i++) {
      const yy = DECK + i * rise + 0.12;
      for (const zz of [zA, zB]) add(rod(V(x0 + 0.1, yy, zz), V(x1 - 0.1, yy, zz), 0.05, frame, 5));
      add(rod(V(x1 - 0.1, yy, zA), V(x1 - 0.1, yy, zB), 0.05, frame, 5));
      add(rod(V(x0 + 0.1, yy, zA), V(x0 + 0.1, yy, zB), 0.05, frame, 5));
      if (i < nF) add(strut(V(x1 - 0.1, yy, zA), V(x1 - 0.1, yy + rise - 0.12, zB), 0.05, 0.05, frame));
    }
    for (let i = 0; i < nF; i++) {
      const y0 = DECK + i * rise;
      const y1 = DECK + (i + 1) * rise;
      const lane = i % 2 === 0 ? x0 + 0.8 : x1 - 0.8;
      if (i % 2 === 0) stairZ(lane, zA, zB, 1.4, y0 + 0.02, y1);
      else stairZ(lane, zB, zA, 1.4, y0 + 0.02, y1);
      // landing at the head of the flight
      const head = i % 2 === 0 ? zB + sT * 0.6 : zA - sT * 0.45;
      const dep = i % 2 === 0 ? 1.2 : 0.9;
      platform(xc, head, x1 - x0 + 0.3, dep, y1 - 0.02);
      railing(x1 - 0.02, head - dep / 2 + 0.06, x1 - 0.02, head + dep / 2 - 0.06, y1 - 0.02);
      add(at(boxMesh(0.09, 0.18, dep, M.hazard), x1 - 0.02, y1 + 0.07, head));
    }
    // a lamp on the top landing and the crew using the stairs
    add(rod(V(x0 + 0.3, y, zB), V(x0 + 0.3, y + 2.2, zB), 0.05, M.steel, 4));
    add(at(boxMesh(0.42, 0.16, 0.3, glow), x0 + 0.3, y + 2.26, zB));
    figure(x0 + 1.4, zA - sT * 0.45, sT > 0 ? Math.PI : 0, { y: y - 0.02 });
    figure(x1 - 1.0, zB + sT * 1.4, sT > 0 ? 0 : Math.PI, { stride: 0.26, carry: true });
  }

  /* ---- tin skyways between the roofs over the avenue ---- */
  function skyway(z, y) {
    const half = 10.4;
    const w = 3.2;
    // put the stair tower on whichever side of the span has less street clutter
    // — lamp posts and washing lines — standing in its footprint
    const clutter = [-50, -46, -43, -36, -31, -29, -22, -19, -15, -8, -1, 2, 6, 13, 14, 20, 24, 27];
    const after = clutter.filter((c) => c > z - 6.8 && c < z - 1.0).length;
    const fore = clutter.filter((c) => c > z + 1.0 && c < z + 6.8).length;
    const sT = fore < after ? 1 : -1;
    add(at(boxMesh(half * 2, 0.3, w, upperDeck), 0, y - 0.15, z));
    add(at(boxMesh(half * 2 - 0.8, 0.06, w - 0.7, M.steel), 0, y + 0.02, z));
    for (const s of [1, -1]) {
      const zp = z + s * (w / 2 - 0.14);
      // the railing is left open where the stair tower lands
      const gated = s === sT;
      const runs = gated ? [[-half, 4.4], [8.2, half]] : [[-half, half]];
      for (const [xa, xb] of runs) {
        add(rod(V(xa, y + 1.34, zp), V(xb, y + 1.34, zp), 0.075, M.steel, 6));
        add(rod(V(xa, y + 0.14, zp), V(xb, y + 0.14, zp), 0.05, M.steel, 5));
      }
      for (let i = 0; i <= 8; i++) {
        const xx = -half + (i / 8) * half * 2;
        if (gated && xx > 4.4 && xx < 8.2) continue;
        add(at(boxMesh(0.09, 1.2, 0.09, M.steel), xx, y + 0.72, zp));
      }
      for (let i = 0; i < 8; i++) {
        const xa = -half + (i / 8) * half * 2;
        const xb = -half + ((i + 1) / 8) * half * 2;
        if (gated && xb > 4.4 && xa < 8.2) continue;
        add(strut(V(xa, y + 0.2, zp), V(xb, y + 1.28, zp), 0.055, 0.055, M.steel));
        add(strut(V(xb, y + 0.2, zp), V(xa, y + 1.28, zp), 0.045, 0.045, M.steel));
      }
      const canopy = boxMesh(11.0, 0.1, 2.6, pick(roofMats));
      canopy.position.set(0, y + 2.92, z + s * 0.55);
      canopy.rotation.x = s * 0.2;
      add(canopy);
      for (const cx of [-4.2, 0, 4.2]) {
        add(rod(V(cx, y + 1.36, zp), V(cx, y + 2.86, z + s * 0.5), 0.05, M.steel, 5));
      }
    }
    // bearing brackets where the span enters the two buildings
    for (const s of [1, -1]) {
      add(at(boxMesh(0.7, 1.7, w + 0.7, M.chassis), s * (half - 0.3), y - 0.85, z));
      for (const dz of [-1.05, 1.05]) {
        add(strut(V(s * (half - 0.3), y - 1.6, z + dz), V(s * (half - 2.4), y + 1.1, z + dz), 0.12, 0.12, M.steel));
      }
    }
    for (const lx of [-5.2, 5.2]) {
      add(rod(V(lx, y - 0.3, z), V(lx, y - 1.1, z), 0.035, M.steel, 5));
      add(at(boxMesh(0.52, 0.14, 0.52, glow), lx, y - 1.2, z));
    }
    add(at(boxMesh(1.2, 1.0, 1.1, pick(wallMats)), 3.2, y + 0.5, z - 0.5)).rotation.y = 0.3;
    add(at(boxMesh(0.9, 0.8, 0.9, pick(wallMats)), 1.8, y + 0.4, z + 0.6)).rotation.y = 0.7;
    const flag = cloth(1.4, 0.8, 0.14, pick(clothMats), 5, 4);
    flag.position.set(-7.4, y + 2.1, z + 1.6);
    add(flag);
    // one crossing, one stopped with a load, so the span is in use
    figure(-4.2, z + 0.15, Math.PI / 2, { y, stride: 0.36 });
    figure(1.4, z - 0.4, -Math.PI / 2, { y, stride: 0.28, carry: true });
    figure(-7.0, z + 0.55, Math.PI / 2, { y, lean: 0.1, armsForward: true });
    // down to the street
    stairTower(z, y, sT);
  }

  // pick the two pairs of facing roofs that sit closest in height, and bridge
  // between them, so the spans land on parapets instead of hanging in the air
  {
    const spans = [];
    for (let z = -52; z <= 12; z += 2) {
      const a = built.find((b) => b.x > 0 && Math.abs(z - b.z) <= b.front / 2 - 0.6);
      const c = built.find((b) => b.x < 0 && Math.abs(z - b.z) <= b.front / 2 - 0.6);
      if (!a || !c) continue;
      spans.push({ z, y: DECK + Math.min(a.top, c.top) + 1.15, diff: Math.abs(a.top - c.top) });
    }
    spans.sort((p, q) => p.diff - q.diff);
    const picked = [];
    for (const sp of spans) {
      if (picked.some((p) => Math.abs(p.z - sp.z) < 30)) continue;
      picked.push(sp);
      if (picked.length === 2) break;
    }
    for (const sp of picked) skyway(sp.z, sp.y);
  }

  /* ---- the stern quarter, terraced ---- */
  {
    const T1 = DECK + 2.75;
    const T2 = DECK + 5.55;
    const z0 = -78.6;   // bow end of the lower terrace
    const z1 = -100.8;  // stern end
    const z2a = -84.0;  // upper tier, bow end
    const z2b = -96.0;  // upper tier, stern end

    for (const s of [1, -1]) {
      const x1 = s * 26.4;
      const w1 = 6.4;
      const x2 = s * 27.4;
      const w2 = 4.4;
      const in1 = x1 - s * (w1 / 2 - 0.16);
      const out1 = x1 + s * (w1 / 2 - 0.16);

      // lower terrace: plate, kerbs, rails, posts
      platform(x1, (z0 + z1) / 2, w1, z0 - z1, T1);
      add(at(boxMesh(0.22, 0.4, z0 - z1, upperTrim), x1 - s * (w1 / 2 - 0.11), T1 + 0.2, (z0 + z1) / 2));
      add(at(boxMesh(0.18, 0.26, z0 - z1, upperTrim), x1 + s * (w1 / 2 - 0.09), T1 + 0.13, (z0 + z1) / 2));
      // the street rail is broken where the footbridge lands
      railing(in1, z0 + 0.5, in1, -91.5, T1);
      railing(in1, -94.5, in1, z1 - 0.5, T1);
      railing(out1, z0 + 0.5, out1, z1 - 0.5, T1);
      for (let z = z1 + 2.0; z <= z0 - 1.0; z += 5.4) {
        for (const k of [-1, 1]) {
          add(rod(V(x1 + k * (w1 / 2 - 0.55), DECK + 0.05, z), V(x1 + k * (w1 / 2 - 0.55), T1 - 0.42, z), 0.15, M.steel, 6));
        }
        add(strut(V(x1 - s * (w1 / 2 - 0.55), DECK + 0.7, z), V(x1 + s * (w1 / 2 - 0.55), T1 - 0.5, z), 0.12, 0.12, M.steel));
      }
      // cargo ramp over the bow end, crew stair down to the street aft
      rampZ(x1 - s * 0.9, z0, z0 + 5.4, 2.6, T1, DECK + 0.02);
      stairZ(x1 - s * 2.2, z1, z1 - 3.8, 1.7, T1, DECK + 0.02);

      // what is stacked on the lower terrace
      add(at(boxMesh(3.8, 2.5, 2.6, pick(wallMats)), x1, T1 + 1.25, -80.6)).rotation.y = 0.08 * s;
      add(at(boxMesh(4.0, 0.18, 2.8, M.chassis), x1, T1 + 2.55, -80.6));
      add(at(boxMesh(3.6, 0.4, 0.18, M.hazard), x1, T1 + 1.5, -79.25));
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 3.6, 14), panel(0x8f7a55));
      tank.rotation.z = Math.PI / 2;
      tank.position.set(x1, T1 + 1.55, -91.8);
      tank.castShadow = true;
      tank.receiveShadow = true;
      add(tank);
      for (const tz of [-90.6, -93.0]) {
        add(at(boxMesh(1.0, 0.5, 0.5, M.chassis), x1, T1 + 0.25, tz));
      }
      add(at(boxMesh(3.4, 2.6, 2.8, panel(0x8a7a5c)), x1, T1 + 1.3, -98.4));
      add(at(boxMesh(3.8, 0.16, 3.2, pick(roofMats)), x1, T1 + 2.68, -98.4));
      add(at(boxMesh(0.9, 0.7, 0.12, warm), x1 - s * 0.6, T1 + 1.55, -97.06));
      add(at(boxMesh(1.0, 2.0, 0.12, M.chassis), x1 + s * 1.0, T1 + 1.0, -97.06));
      add(rod(V(x1 - s * 1.6, T1, -87.2), V(x1 - s * 1.6, T1 + 4.4, -87.2), 0.1, M.steel, 6));
      add(at(boxMesh(0.72, 0.2, 0.42, glow), x1 - s * 1.6, T1 + 4.46, -87.2));
      // washing strung across the terrace
      add(rod(V(in1, T1 + 2.35, -86.4), V(x1 + s * 2.6, T1 + 2.35, -88.6), 0.03, rope, 5));
      for (let i = 1; i <= 4; i++) {
        const k = i / 5;
        const c = cloth(1.1 + rnd() * 0.5, 1.3 + rnd() * 0.6, 0.18, pick(clothMats));
        c.position.set(in1 + (x1 + s * 2.6 - in1) * k, T1 + 1.7, -86.4 - 2.2 * k);
        add(c);
      }
      for (const [cx, cz, cw] of [[-1.7, -85.0, 1.1], [1.3, -84.2, 0.9], [0.4, -95.2, 1.3]]) {
        add(at(boxMesh(cw, cw * 0.8, cw, pick(wallMats)), x1 + s * cx, T1 + cw * 0.4, cz)).rotation.y = rnd();
      }
      for (const [dx, dz] of [[1.9, -82.9], [2.5, -83.5]]) {
        const d = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 10), pick(wallMats));
        d.position.set(x1 + s * dx, T1 + 0.7, dz);
        d.castShadow = true;
        add(d);
      }

      // upper tier
      platform(x2, (z2a + z2b) / 2, w2, z2a - z2b, T2);
      const in2 = x2 - s * (w2 / 2 - 0.15);
      add(at(boxMesh(0.2, 0.36, z2a - z2b, upperTrim), in2, T2 + 0.18, (z2a + z2b) / 2));
      railing(in2, z2a + 1.9, in2, z2b - 0.4, T2);
      railing(x2 - s * (w2 / 2 - 0.2), z2b - 0.4, x2 + s * (w2 / 2 - 0.2), z2b - 0.4, T2);
      for (const pz of [z2a + 0.8, z2b - 0.8]) {
        for (const k of [-1, 1]) {
          add(rod(V(x2 + k * (w2 / 2 - 0.5), T1 + 0.02, pz), V(x2 + k * (w2 / 2 - 0.5), T2 - 0.44, pz), 0.14, M.steel, 6));
        }
      }
      stairZ(x2 + s * 0.5, z2a, z2a + 3.8, 1.8, T2, T1);
      add(at(boxMesh(3.0, 2.4, 3.0, panel(0x7c6f57)), x2, T2 + 1.2, -90.6));
      add(at(boxMesh(3.4, 0.14, 3.4, roofMats[0]), x2, T2 + 2.5, -90.6));
      add(at(boxMesh(0.8, 0.6, 0.1, warm), x2 - s * 0.7, T2 + 1.5, -89.06));
      const vt = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.6, 12), panel(0x9a8a6d));
      vt.rotation.z = Math.PI / 2;
      vt.position.set(x2, T2 + 1.1, -94.2);
      vt.castShadow = true;
      add(vt);
      add(rod(V(x2 + s * 1.3, T2, -95.3), V(x2 + s * 1.3, T2 + 4.0, -95.3), 0.09, M.steel, 6));
      add(at(boxMesh(0.6, 0.18, 0.36, glow), x2 + s * 1.3, T2 + 4.06, -95.3));
      add(at(boxMesh(1.0, 0.9, 1.0, pick(wallMats)), x2 + s * 0.4, T2 + 0.45, -86.5)).rotation.y = rnd();
      add(at(boxMesh(0.8, 0.7, 0.8, pick(wallMats)), x2 - s * 0.6, T2 + 0.35, -87.4)).rotation.y = rnd();
      for (const k of [-0.34, 0.34]) {
        add(rod(V(x2 + k, T2 - 0.1, z2b + 0.1), V(x2 + k, T1 + 0.1, z2b + 0.1), 0.045, M.steel, 4));
      }
      for (let i = 0; i < 12; i++) {
        add(at(boxMesh(0.72, 0.05, 0.05, M.steel), x2, T1 + 0.3 + i * 0.22, z2b + 0.1));
      }
    }

    // the footbridge tying the two terraces together over the outer street
    {
      const span = 46.4;
      add(at(boxMesh(span, 0.3, 2.6, upperDeck), 0, T1 - 0.15, -93));
      for (const zz of [-94.2, -91.8]) {
        add(rod(V(-span / 2, T1 + 1.3, zz), V(span / 2, T1 + 1.3, zz), 0.07, M.steel, 6));
        add(rod(V(-span / 2, T1 + 0.14, zz), V(span / 2, T1 + 0.14, zz), 0.05, M.steel, 5));
        for (let i = 0; i <= 14; i++) {
          add(at(boxMesh(0.08, 1.15, 0.08, M.steel), -span / 2 + (i / 14) * span, T1 + 0.72, zz));
        }
      }
      for (const px of [-1.5, 1.5]) {
        for (const pz of [-1.4, 1.4]) {
          add(rod(V(px, DECK, -93 + pz), V(px, T1 - 0.35, -93 + pz), 0.16, M.steel, 6));
        }
      }
      for (const yy of [0.9, 1.9]) {
        add(strut(V(-1.5, DECK + yy, -94.4), V(1.5, DECK + yy, -94.4), 0.1, 0.1, M.steel));
        add(strut(V(-1.5, DECK + yy, -91.6), V(1.5, DECK + yy, -91.6), 0.1, 0.1, M.steel));
        add(strut(V(-1.5, DECK + yy, -94.4), V(-1.5, DECK + yy, -91.6), 0.1, 0.1, M.steel));
        add(strut(V(1.5, DECK + yy, -94.4), V(1.5, DECK + yy, -91.6), 0.1, 0.1, M.steel));
      }
      for (const lx of [-12, 0, 12]) {
        add(rod(V(lx, T1 - 0.3, -93), V(lx, T1 - 1.1, -93), 0.035, M.steel, 5));
        add(at(boxMesh(0.5, 0.14, 0.5, glow), lx, T1 - 1.2, -93));
      }
      add(at(boxMesh(1.2, 1.0, 1.1, pick(wallMats)), 16.5, T1 + 0.5, -92.6));
    }

    // hands on the terraces: a porter at the ramp head, two arguing by the tank,
    // a fitter at the lean-to, and the watch up on the top tier
    for (const s of [1, -1]) {
      const x1 = s * 26.4;
      const x2 = s * 27.4;
      figure(x1 - s * 0.3, -83.0, Math.PI, { y: T1, stride: 0.38, carry: true });
      figure(x1 + s * 0.7, -89.5, -s * (Math.PI / 2), { y: T1 });
      figure(x1 - s * 0.55, -89.9, s * (Math.PI / 2), { y: T1 });
      figure(x1 + s * 1.0, -96.6, s > 0 ? -Math.PI / 2 : 0, { y: T1 });
      figure(x2, -88.3, 0, { y: T2 });
      figure(x2 - s * 1.65, -93.4, -s * (Math.PI / 2), { y: T2, lean: 0.1, armsForward: true });
    }
    // someone starting up the ramp with a barrow, still on the deck plate
    figure(25.1, -72.2, Math.PI, { stride: 0.34, carry: true });
  }

  /* ---- the stern gallery ---- */
  // Steps run up from the outer street to a galleried platform carrying the
  // second gate and a beacon mast, so the settlement ends on a high note
  // instead of dropping off the edge of a flat plate.
  {
    const GY = DECK + 3.6;
    const zf = -104.4;
    const zb = -110.3;
    const HW = 13.5;
    platform(0, (zf + zb) / 2, HW * 2, zf - zb, GY);
    add(at(boxMesh(HW * 2, 0.5, 0.9, upperTrim), 0, GY - 0.72, zf));
    railing(-HW + 0.3, zf, -4.4, zf, GY);
    railing(4.4, zf, HW - 0.3, zf, GY);
    railing(-HW + 0.3, zf, -HW + 0.3, zb, GY);
    railing(HW - 0.3, zf, HW - 0.3, zb, GY);
    railing(-HW + 0.3, zb, HW - 0.3, zb, GY);
    stairZ(0, zf, zf + 5.8, 7.2, GY, DECK + 0.02);
    for (const px of [-12, -6, 6, 12]) {
      add(rod(V(px, DECK + 0.05, zb + 0.4), V(px, GY - 0.4, zb + 0.4), 0.16, M.steel, 6));
    }
    // the beacon mast
    add(rod(V(0, GY, -108.9), V(0, GY + 10.5, -108.9), 0.13, M.steel, 8));
    for (const yy of [3.4, 6.8]) {
      add(strut(V(-1.2, GY + yy, -108.9), V(1.2, GY + yy, -108.9), 0.07, 0.07, M.steel));
      add(strut(V(0, GY + yy - 1.2, -109.6), V(0, GY + yy, -108.3), 0.06, 0.06, M.steel));
    }
    add(at(boxMesh(0.55, 0.55, 0.55, warm), 0, GY + 10.0, -108.9));
    // two guards in the gateway, one on the beacon, one at the rail
    figure(-3.4, -105.4, 0, { y: GY });
    figure(2.9, -105.2, 0, { y: GY, stride: 0.3 });
    figure(1.1, -108.1, Math.PI, { y: GY });
    figure(-6.2, -106.9, -Math.PI / 2, { y: GY, lean: 0.11, armsForward: true });
    for (const s of [1, -1]) {
      add(rod(V(s * 4.6, GY + 9.0, -109.2), V(s * 11.5, GY + 1.1, -110.0), 0.035, M.steel, 4));
      add(rod(V(s * 11.4, GY, -109.4), V(s * 11.4, GY + 4.2, -109.4), 0.1, M.steel, 6));
      add(at(boxMesh(0.7, 0.2, 0.45, glow), s * 11.4, GY + 4.28, -109.4));
      add(at(boxMesh(1.6, 1.2, 1.5, pick(wallMats)), s * 5.2, GY + 0.6, -109.6)).rotation.y = 0.3 * s;
    }
  }

  /* ---------------- the bow deck: forecourt, dais and fo'c'sle --------- */
  // The stern is terraced, so the front cannot stay one flat plate. The two gun
  // barbettes fill most of the bow flanks, so the new levels go where the deck
  // is free: a raised forecourt band in front of them, a higher ammo deck under
  // the barrels, a stepped dais against the bridge, and a low fo'c'sle at the
  // tip above the winch falls.
  {
    const FY = BOW_DECK_Y;      // forecourt band, 1.7 m up
    const UY = DECK + 3.3;      // ammo deck, 3.3 m up
    const massMat = panel(0x7c7365, 1, 0.35);
    const bulk = (x, z, w, d, y) =>
      add(at(boxMesh(w, y - DECK, d, massMat), x, (DECK + y) / 2, z));
    const nose = (x, z, w, d, y) =>
      add(at(boxMesh(w, 0.28, d, upperTrim), x, y + 0.14, z));

    for (const s of [1, -1]) {
      /* ---- the forecourt band, from the bridge front out to the wall-walk */
      bulk(s * 29.7, 41.5, 17.4, 5.8, FY);
      nose(s * 29.7, 38.74, 17.4, 0.2, FY);
      nose(s * 38.32, 41.5, 0.2, 5.8, FY);
      nose(s * 29.7, 44.26, 17.4, 0.2, FY);
      railing(s * 24.8, 38.74, s * 38.3, 38.74, FY);
      railing(s * 38.3, 39.0, s * 38.3, 44.1, FY);
      railing(s * 21.3, 42.6, s * 21.3, 44.25, FY);
      railing(s * 21.3, 44.25, s * 27.4, 44.25, FY);
      railing(s * 30.0, 44.25, s * 38.3, 44.25, FY);
      stairZ(s * 23.4, 38.6, 35.8, 2.4, FY, DECK + 0.02);

      /* ---- the ammo deck above it, right under the gun barrels */
      bulk(s * 30.0, 41.5, 9.0, 4.2, UY);
      nose(s * 30.0, 39.55, 9.0, 0.2, UY);
      nose(s * 34.42, 41.5, 0.2, 4.2, UY);
      railing(s * 25.7, 39.6, s * 34.3, 39.6, UY);
      railing(s * 25.6, 39.8, s * 25.6, 43.4, UY);
      railing(s * 34.3, 39.8, s * 34.3, 43.3, UY);
      railing(s * 25.7, 43.5, s * 33.9, 43.5, UY);
      stairZ(s * 35.3, 43.6, 41.2, 2.0, UY, FY);

      // ready racks of shells, a locker and a working lamp
      for (const rz of [40.3, 42.2]) {
        add(at(boxMesh(7.0, 0.14, 0.5, M.chassis), s * 30.2, UY + 0.55, rz));
        add(at(boxMesh(7.0, 0.14, 0.5, M.chassis), s * 30.2, UY + 1.15, rz));
        for (let i = 0; i < 5; i++) {
          const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.4, 8), M.chassis);
          sh.rotation.z = Math.PI / 2;
          sh.position.set(s * (27.2 + i * 1.5), UY + 0.85, rz);
          sh.castShadow = true;
          add(sh);
        }
      }
      add(at(boxMesh(1.8, 1.1, 1.2, panel(0x8a7a5c)), s * 26.6, UY + 0.55, 43.0));
      add(rod(V(s * 33.4, UY, 39.9), V(s * 33.4, UY + 2.6, 39.9), 0.09, M.steel, 6));
      add(at(boxMesh(0.55, 0.5, 0.65, M.chassis), s * 33.4, UY + 2.75, 39.9));
      add(at(boxMesh(0.4, 0.4, 0.08, glow), s * 33.4, UY + 2.75, 40.24));

      // crew working the ready racks and standing at the aft rail
      figure(s * 27.4, 41.2, s * (Math.PI / 2), { y: UY, armsForward: true });
      figure(s * 30.2, 40.4, Math.PI, { y: FY, stride: 0.3, carry: true });
      figure(s * 25.2, 43.8, s * (Math.PI / 2), { y: FY, lean: 0.1, armsForward: true });

      /* ---- the fo'c'sle at the bow tip, above the winch falls */
      bulk(s * 31.4, 72.85, 19.6, 2.9, FY);
      nose(s * 31.4, 71.54, 19.6, 0.2, FY);
      nose(s * 41.14, 72.85, 0.2, 2.9, FY);
      railing(s * 25.6, 71.6, s * 41.0, 71.6, FY);
      railing(s * 21.8, 72.0, s * 21.8, 74.1, FY);
      railing(s * 21.8, 74.15, s * 41.0, 74.15, FY);
      stairZ(s * 24.2, 71.4, 69.2, 2.4, FY, DECK + 0.02);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.16, 6, 16), rope);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(s * 31.0, FY + 0.18, 73.2);
      add(coil);
      add(at(boxMesh(1.4, 1.0, 1.2, pick(wallMats)), s * 37.6, FY + 0.5, 72.9));
      add(rod(V(s * 39.9, FY, 73.7), V(s * 39.9, FY + 3.0, 73.7), 0.09, M.steel, 6));
      add(at(boxMesh(0.6, 0.5, 0.7, M.chassis), s * 39.9, FY + 3.15, 73.7));
      add(at(boxMesh(0.4, 0.4, 0.08, glow), s * 39.9, FY + 3.15, 73.3));
      figure(s * 26.6, 72.6, 0, { y: FY });
      figure(s * 34.8, 73.0, 0, { y: FY, stride: 0.26 });
    }

    /* ---- the dais in front of the bridge ---- */
    {
      const DY = DECK + 1.4;
      add(at(boxMesh(42.0, DY - DECK, 3.8, massMat), 0, (DECK + DY) / 2, 40.5));
      add(at(boxMesh(41.8, 0.3, 0.18, upperTrim), 0, DY + 0.15, 38.68));
      add(at(boxMesh(0.18, 0.3, 3.7, upperTrim), -20.9, DY + 0.15, 40.5));
      add(at(boxMesh(0.18, 0.3, 3.7, upperTrim), 20.9, DY + 0.15, 40.5));
      stairZ(0, 38.6, 34.9, 9.0, DY, DECK + 0.02);
      railing(-20.8, 38.78, -4.9, 38.78, DY);
      railing(4.9, 38.78, 20.8, 38.78, DY);
      railing(-20.8, 38.78, -20.8, 42.2, DY);
      railing(20.8, 38.78, 20.8, 42.2, DY);
      for (const s of [1, -1]) {
        add(rod(V(s * 17.6, DY, 39.4), V(s * 17.6, DY + 4.0, 39.4), 0.1, M.steel, 6));
        add(at(boxMesh(0.62, 0.2, 0.4, glow), s * 17.6, DY + 4.06, 39.4));
        figure(s * 9.4, 41.4, s * (Math.PI / 2), { y: DY });
        figure(s * 14.2, 41.2, 0, { y: DY, stride: 0.26 });
      }
      add(at(boxMesh(1.4, 1.0, 1.2, pick(wallMats)), -7.2, DY + 0.5, 41.6));
      add(at(boxMesh(1.0, 0.8, 0.9, pick(wallMats)), -8.4, DY + 0.4, 40.9));
    }
  }

  return { group: g, animated, anchors: anchorAt, buildings: buildingCount.n, walkers, turrets, cranes };
}
