// The Union walker as real geometry: hull plates, knee pins, piston rods, a
// cockpit and a hinged canopy, assembled from beams, boxes and cylinders.
// Nothing here draws to a screen — walkerShot.ts renders it once off screen and
// the UI reuses the picture, so a page can hold a dozen walkers for free.
import * as THREE from 'three';

export type WalkerVariant = 'heavy' | 'light' | 'quad';
export type WalkerTone = 'union' | 'npc';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const UP = new THREE.Vector3(0, 1, 0);

/** Points an object's local +Y axis from a to b. */
function alignBetween(obj: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  const dir = new THREE.Vector3().subVectors(b, a);
  obj.position.copy(a).addScaledVector(dir, 0.5);
  obj.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  return dir.length();
}

/** A box beam spanning two points. */
function strut(a: THREE.Vector3, b: THREE.Vector3, w: number, d: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, a.distanceTo(b), d), mat);
  alignBetween(m, a, b);
  return m;
}

/** A cylinder spanning two points. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg), mat);
  alignBetween(m, a, b);
  return m;
}

function box(w: number, h: number, d: number, mat: THREE.Material) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

function at<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.position.set(x, y, z);
  return o;
}

/* ---------------- materials ---------------- */

let panelTex: THREE.Texture | null = null;

/** Pitted, seamed hull plating, painted once and shared by every walker. */
function panelTexture(): THREE.Texture {
  if (panelTex) return panelTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (!g) return (panelTex = new THREE.Texture());

  g.fillStyle = '#9b9b93';
  g.fillRect(0, 0, 256, 256);

  // pitting and dust
  for (let i = 0; i < 2600; i++) {
    const light = Math.random() < 0.5;
    const v = light ? 255 : 18;
    g.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.08})`;
    g.beginPath();
    g.arc(Math.random() * 256, Math.random() * 256, 0.4 + Math.random() * 2.4, 0, Math.PI * 2);
    g.fill();
  }

  // plate seams, four to a side
  g.lineWidth = 2;
  for (const p of [0, 64, 128, 192]) {
    g.strokeStyle = 'rgba(26,21,17,0.5)';
    g.beginPath();
    g.moveTo(p + 0.5, 0);
    g.lineTo(p + 0.5, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p + 0.5);
    g.lineTo(256, p + 0.5);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.moveTo(p + 2.5, 0);
    g.lineTo(p + 2.5, 256);
    g.stroke();
  }

  // rivets in the corners of each plate
  g.fillStyle = 'rgba(40,32,25,0.45)';
  for (const x of [14, 50, 78, 114, 142, 178, 206, 242]) {
    for (const y of [14, 50, 78, 114, 142, 178, 206, 242]) {
      g.beginPath();
      g.arc(x, y, 1.3, 0, Math.PI * 2);
      g.fill();
    }
  }

  // scratches and rust bleeds
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 4 + Math.random() * 26;
    g.strokeStyle = Math.random() < 0.35 ? 'rgba(122,72,38,0.3)' : 'rgba(24,20,16,0.16)';
    g.lineWidth = 0.6 + Math.random();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len * (Math.random() - 0.5), y + len * (Math.random() - 0.5));
    g.stroke();
  }

  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  panelTex = t;
  return t;
}

function materials(tone: WalkerTone, damaged: boolean) {
  const tex = panelTexture();
  const union = tone === 'union';

  const paint = (hex: number, roughness = 0.62) => {
    const col = new THREE.Color(hex);
    if (damaged) col.multiplyScalar(0.74);
    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.012,
      color: col,
      roughness,
      metalness: 0.42,
      envMapIntensity: 0.55,
    });
  };

  return {
    hull: paint(union ? 0x8d9387 : 0x8b7764),
    accent: paint(union ? 0xd2601c : 0xa8311b, 0.5),
    chassis: paint(union ? 0x3b4042 : 0x4a3f38),
    trim: paint(0x2e3531, 0.64),
    steel: new THREE.MeshStandardMaterial({ color: 0xa9aeb1, roughness: 0.34, metalness: 1, envMapIntensity: 0.9 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x17191a, roughness: 0.95, metalness: 0.05 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xdfeef2,
      transparent: true,
      opacity: 0.28,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      side: THREE.DoubleSide,
      envMapIntensity: 1.4,
      depthWrite: false,
    }),
    cockpit: new THREE.MeshStandardMaterial({
      color: 0x08120f,
      emissive: union ? 0x63e0b4 : 0xe8b53f,
      emissiveIntensity: damaged ? 0.55 : 1.5,
      roughness: 0.4,
    }),
    ember: new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff5a1e, emissiveIntensity: 2.6, roughness: 0.6 }),
  };
}

type Mats = ReturnType<typeof materials>;

/* ---------------- the legs ---------------- */

function leg(parent: THREE.Group, hip: THREE.Vector3, knee: THREE.Vector3, ankle: THREE.Vector3, s: number, m: Mats) {
  // foot: wide pad, toe plate, rubber heel, livery trim
  parent.add(at(box(0.68, 0.22, 1.06, m.hull), ankle.x, 0.12, ankle.z + 0.12));
  parent.add(at(box(0.62, 0.12, 0.3, m.steel), ankle.x, 0.07, ankle.z + 0.62));
  parent.add(at(box(0.56, 0.14, 0.24, m.rubber), ankle.x, 0.06, ankle.z - 0.3));
  parent.add(at(box(0.68, 0.05, 0.9, m.accent), ankle.x, 0.22, ankle.z + 0.1));

  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.66, 10), m.steel);
  pin.rotation.z = Math.PI / 2;
  pin.position.set(ankle.x, 0.52, ankle.z);
  parent.add(pin);

  // shin, guard and piston
  parent.add(strut(ankle.clone().setY(0.58), knee, 0.3, 0.4, m.hull));
  parent.add(strut(ankle.clone().setY(0.62).add(V(0, 0, 0.2)), knee.clone().add(V(0, -0.12, 0.21)), 0.16, 0.12, m.accent));
  parent.add(
    rod(ankle.clone().setY(0.52).add(V(-0.14 * s, 0, -0.16)), knee.clone().add(V(-0.16 * s, 0.1, -0.18)), 0.09, m.steel, 8),
  );

  // knee pin and guard
  const kp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.68, 12), m.steel);
  kp.rotation.z = Math.PI / 2;
  kp.position.copy(knee);
  parent.add(kp);
  parent.add(at(box(0.5, 0.32, 0.32, m.accent), knee.x, knee.y + 0.2, knee.z + 0.16));

  // thigh
  parent.add(strut(knee.clone(), hip, 0.34, 0.44, m.hull));
  parent.add(rod(hip.clone().add(V(0, -0.1, -0.3)), knee.clone().add(V(0, 0.22, -0.3)), 0.09, m.steel, 8));
}

/* ---------------- the chassis ---------------- */

function chassisOf(m: Mats, quad: boolean, canopyOpen: boolean) {
  const body = new THREE.Group();

  // hips, waist and torso
  body.add(at(box(0.98, 0.36, 0.64, m.hull), 0, 2.06, 0));
  body.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.3, 12), m.steel), 0, 2.28, 0));
  body.add(at(box(1.12, 0.9, 0.78, m.hull), 0, 2.68, 0));
  body.add(at(box(0.94, 0.52, 0.12, m.accent), 0, 2.76, 0.42)).rotation.x = -0.12;

  // livery flashes down both flanks
  for (const s of [1, -1]) body.add(at(box(0.04, 0.4, 0.5, m.accent), 0.58 * s, 2.72, 0.02));

  // backpack: radiator fins and two exhaust stubs
  body.add(at(box(0.74, 0.64, 0.34, m.chassis), 0, 2.66, -0.52));
  for (let i = 0; i < 3; i++) body.add(at(box(0.6, 0.06, 0.1, m.steel), 0, 2.8 - i * 0.15, -0.72));
  body.add(rod(V(0.26, 2.96, -0.62), V(0.3, 3.16, -0.74), 0.06, m.chassis, 6));
  body.add(rod(V(-0.26, 2.96, -0.62), V(-0.3, 3.16, -0.74), 0.06, m.chassis, 6));

  // shoulders
  for (const s of [1, -1]) body.add(at(box(0.34, 0.44, 0.52, m.accent), 0.74 * s, 2.86, 0));

  // cockpit head, antenna and hinged canopy
  body.add(at(box(0.62, 0.44, 0.54, m.hull), 0, 3.14, 0.06));
  body.add(at(box(0.66, 0.08, 0.58, m.trim), 0, 3.38, 0.06));
  body.add(at(box(0.3, 0.26, 0.06, m.cockpit), 0, 3.08, 0.3));
  body.add(rod(V(0.26, 3.3, 0), V(0.36, 3.86, -0.08), 0.02, m.steel, 5));

  const hinge = new THREE.Group();
  hinge.position.set(0, 3.34, 0.34);
  hinge.rotation.x = canopyOpen ? -1.05 : 0;
  const glass = box(0.46, 0.3, 0.05, m.glass);
  glass.position.set(0, -0.15, 0);
  hinge.add(glass);
  hinge.add(at(box(0.5, 0.04, 0.06, m.trim), 0, -0.3, 0.02));
  body.add(hinge);

  if (quad) {
    // no arms on a four-legged frame; the gun rides the nose instead
    body.add(at(box(0.24, 0.2, 0.5, m.chassis), 0, 2.42, 0.62));
    body.add(rod(V(0, 2.44, 0.8), V(0, 2.44, 1.55), 0.07, m.steel, 8));
    body.add(at(box(0.16, 0.16, 0.2, m.trim), 0, 2.44, 1.62));
  }

  return body;
}

function arm(body: THREE.Group, s: number, m: Mats) {
  const sh = V(0.78 * s, 2.8, 0);
  const elbow = V(0.99 * s, 2.32, 0.08);
  const wrist = V(0.97 * s, 1.9, 0.14);

  body.add(strut(sh, elbow, 0.24, 0.3, m.hull));
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.3, 10), m.steel);
  pin.rotation.z = Math.PI / 2;
  pin.position.copy(elbow);
  body.add(pin);
  body.add(strut(elbow, wrist, 0.22, 0.26, m.hull));
  body.add(at(box(0.26, 0.26, 0.28, m.chassis), wrist.x, wrist.y - 0.14, wrist.z));
  body.add(at(box(0.1, 0.22, 0.2, m.accent), wrist.x + 0.16 * s, wrist.y - 0.02, wrist.z));
  return wrist;
}

function shoulderGun(body: THREE.Group, m: Mats) {
  body.add(at(box(0.3, 0.24, 0.44, m.chassis), 0.78, 3.14, -0.02));
  body.add(rod(V(0.78, 3.16, 0.15), V(0.78, 3.16, 1.35), 0.075, m.steel, 8));
  body.add(at(box(0.16, 0.16, 0.22, m.trim), 0.78, 3.16, 1.42));
  body.add(at(box(0.34, 0.1, 0.3, m.accent), 0.78, 3.0, 0.1));
}

/* ---------------- the walker ---------------- */

export interface WalkerOptions {
  variant?: WalkerVariant;
  tone?: WalkerTone;
  damaged?: boolean;
}

export function buildWalker({ variant = 'heavy', tone = 'union', damaged = false }: WalkerOptions = {}): THREE.Group {
  const m = materials(tone, damaged);
  const g = new THREE.Group();
  const quad = variant === 'quad';
  const light = variant === 'light';

  if (quad) {
    // four splayed legs, two forward and two aft
    for (const s of [-1, 1]) {
      for (const z of [0.52, -0.62]) {
        const hip = V(0.36 * s, 1.94, z * 0.5);
        const knee = V(0.74 * s, 1.22, z);
        const ankle = V(0.8 * s, 0.44, z * 1.15);
        leg(g, hip, knee, ankle, s, m);
      }
    }
  } else {
    for (const s of [-1, 1]) {
      leg(g, V(0.4 * s, 2.0, 0), V(0.58 * s, 1.26, 0.1), V(0.52 * s, 0.44, 0.02), s, m);
    }
  }

  const body = chassisOf(m, quad, light);
  if (quad) body.position.y = -0.1;
  g.add(body);

  if (!quad) {
    const arms = light ? [1] : [-1, 1];
    for (const s of arms) {
      const wrist = arm(body, s, m);
      if (light) {
        // the scout carries a forearm gun
        body.add(rod(V(wrist.x + 0.04, wrist.y - 0.12, wrist.z + 0.1), V(wrist.x + 0.04, wrist.y - 0.12, 1.05), 0.06, m.steel, 8));
        body.add(at(box(0.14, 0.14, 0.3, m.chassis), wrist.x + 0.04, wrist.y - 0.12, 0.78));
      }
    }
    if (!light) shoulderGun(body, m);
  }

  if (damaged) {
    // battle damage: glowing breaches at the shoulder, hip and backpack
    const emberGeo = new THREE.SphereGeometry(0.055, 8, 6);
    for (const p of [V(-0.62, 1.94, 0.18), V(0.5, 2.44, -0.36), V(-0.24, 2.78, -0.72)]) {
      const e = new THREE.Mesh(emberGeo, m.ember);
      e.position.copy(p);
      g.add(e);
    }
  }

  if (light) g.scale.setScalar(0.9);
  return g;
}
