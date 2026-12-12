// The crawler on the move: the hub's background is the Union Crawler from the
// repo's own model, plodding across the flats with the camera trailing in a slow
// orbit. The ground slips past under it, so the machine reads as travelling
// without ever leaving frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildCrawler } from './legacy/crawler.js';
import { buildCantina } from './legacy/cantina.js';
import { buildInterior } from './legacy/interior.js';
import { buildMechBay } from './legacy/mechbay.js';
import { buildWalker } from '../three/walkerModel';
import { buildWasteland, makeRenderer } from './wasteland';
import { DEFAULT_QUALITY, QUALITY, type Quality } from './quality';

/** Where the hub camera stands: outside the hull, or in one of its rooms. */
export type CrawlerView = 'exterior' | 'bridge' | 'cantina' | 'mechbay';

type RoomId = Exclude<CrawlerView, 'exterior'>;

export interface CrawlerRunHandle {
  resize(): void;
  dispose(): void;
  /** Step inside a room, or back out to the orbit shot. */
  setView(view: CrawlerView): void;
}

/** Each room is a fixed shot: where the eye stands, where it looks and the lens. */
const ROOM_SHOTS: Record<RoomId, { stand: THREE.Vector3; back: number; lift: number; yaw: number; pitch: number; fov: number }> = {
  // a step back from the glazing and a little low, so the holomap table, the
  // crew and the room frame the view instead of the glass
  bridge: { stand: new THREE.Vector3(0.1, -0.32, -1.35), back: 0, lift: 0, yaw: Math.PI, pitch: -0.13, fov: 70 },
  // just inside the hatch, looking down the mess toward the counter
  cantina: { stand: new THREE.Vector3(0, 0, 0), back: 0.3, lift: 0, yaw: Math.PI, pitch: -0.1, fov: 68 },
  // standing in the hangar mouth: both stalls ahead, door beyond
  mechbay: { stand: new THREE.Vector3(0, 0, -0.9), back: 0.8, lift: 0.06, yaw: Math.PI, pitch: -0.09, fov: 72 },
};

/** A tall panel shows far less across a room than a wide one, so in a narrow
 *  frame the rooms widen their lens and stand a little further back. */
const NARROW_FROM = 1.25;
const NARROW_TO = 0.45;
const ROOM_FOV_MAX = 88;

/** Metres per second the ground moves under the feet. */
const SPEED = 2.4;
/** Radians per second the camera drifts around the hull. */
const ORBIT = 0.055;
/** Where the orbit starts, so the first view is three-quarter and not head-on. */
const ORBIT_START = 0.85;
/** The legacy crawler is modelled at settlement size; this brings it to frame. */
const CRAWLER_SCALE = 0.11;

/** Bake a static model into one mesh per material, keeping the same look.
 *  Anything in `skip` (a moving part) is left out of the bake. */
function mergeStatic(root: THREE.Object3D, skip?: Set<THREE.Object3D>): THREE.Group {
  root.updateMatrixWorld(true);
  const byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (skip?.has(mesh)) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!material) return;
    let geo = mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    for (const name of Object.keys(geo.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') geo.deleteAttribute(name);
    }
    if (!geo.attributes.normal) geo.computeVertexNormals();
    if (!geo.attributes.uv) {
      geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    }
    const list = byMaterial.get(material) ?? [];
    list.push(geo);
    byMaterial.set(material, list);
  });

  const out = new THREE.Group();
  for (const [material, geos] of byMaterial) {
    const merged = mergeGeometries(geos, false);
    if (merged) out.add(new THREE.Mesh(merged, material));
    for (const geo of geos) geo.dispose();
  }
  return out;
}

export function createCrawlerRun(canvas: HTMLCanvasElement, quality: Quality = DEFAULT_QUALITY): CrawlerRunHandle {
  // How much of the walking town to build. "Ultra-low" keeps the hull and the
  // legs and drops the deck settlement, which is the slow part to build.
  const spec = QUALITY[quality] ?? QUALITY[DEFAULT_QUALITY];
  const renderer = makeRenderer(canvas);
  const screenRatio = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  renderer.setPixelRatio(Math.min(screenRatio, spec.pixelRatio));
  renderer.shadowMap.enabled = false;
  renderer.toneMappingExposure = 1.06;
  // The OS asks for less motion, or the quality setting does: hold the shot
  // still instead of orbiting.
  const less = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const still = less || !spec.drift;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
  const world = buildWasteland(renderer, scene, { size: 320, dust: spec.dust, shadows: false });

  // The walking settlement itself, from the imported crawler model. Flat
  // materials and a few small painted textures: the legacy texture set takes
  // many seconds to paint and is wasted at this distance.
  const paint = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    draw(canvas.getContext('2d') as CanvasRenderingContext2D);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const panel = paint(128, 128, (x) => {
    x.fillStyle = '#cfc9bb';
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = 'rgba(40,44,43,0.35)';
    x.lineWidth = 2;
    for (let i = 0; i <= 2; i++) {
      x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 128); x.stroke();
      x.beginPath(); x.moveTo(0, i * 64); x.lineTo(128, i * 64); x.stroke();
    }
    x.fillStyle = 'rgba(60,64,62,0.45)';
    for (let i = 8; i < 128; i += 24) for (let j = 8; j < 128; j += 24) {
      x.beginPath(); x.arc(i, j, 1.6, 0, Math.PI * 2); x.fill();
    }
  });
  const ground = paint(128, 128, (x) => {
    x.fillStyle = '#8b7b63';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 600; i++) {
      x.fillStyle = `rgba(${60 + Math.random() * 60 | 0},${52 + Math.random() * 50 | 0},40,0.35)`;
      x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
    }
  });
  const sign = paint(64, 16, (x) => {
    x.fillStyle = '#1a1512';
    x.fillRect(0, 0, 64, 16);
    x.fillStyle = '#e8b06a';
    x.fillRect(4, 5, 40, 6);
  });
  const leg = paint(128, 128, (x) => {
    x.fillStyle = '#d3cebf';
    x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 160; i++) {
      x.globalAlpha = 0.04;
      x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#5e635b';
      x.beginPath(); x.arc(Math.random() * 128, Math.random() * 128, 8 + Math.random() * 30, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
    x.strokeStyle = 'rgba(32,36,34,0.34)';
    x.lineWidth = 2;
    x.beginPath(); x.moveTo(64, 0); x.lineTo(64, 128); x.moveTo(0, 64); x.lineTo(128, 64); x.stroke();
    x.fillStyle = 'rgba(28,32,30,0.35)';
    for (let i = 8; i < 128; i += 16) for (let j = 8; j < 128; j += 16) {
      x.beginPath(); x.arc(i + 6, j + 6, 1.5, 0, Math.PI * 2); x.fill();
    }
  });
  const signs = new Proxy({}, { get: () => sign });
  const textures = { panel, wall: panel, roof: panel, ground, leg, signs, decal: null };
  const mat = (color: number, roughness = 0.7, metalness = 0.3) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const materials = {
    hull: mat(0xc7bda8, 0.6, 0.35),
    livery: mat(0xd2601c, 0.55, 0.35),
    accent: mat(0xd2601c, 0.55, 0.35),
    chassis: mat(0x3b4042, 0.65, 0.5),
    // running gear wears a heavier, dirtier paint than the hull
    legPlate: new THREE.MeshStandardMaterial({ map: leg, bumpMap: leg, bumpScale: 0.02, color: 0x59625f, roughness: 0.82, metalness: 0.42 }),
    legDark: new THREE.MeshStandardMaterial({ map: leg, color: 0x24292a, roughness: 0.9, metalness: 0.45 }),
    legDust: new THREE.MeshStandardMaterial({ map: leg, bumpMap: leg, bumpScale: 0.015, color: 0x4c463a, roughness: 0.94, metalness: 0.22 }),
    steel: mat(0xa9aeb1, 0.4, 1),
    rubber: mat(0x17191a, 0.95, 0.05),
    hazard: mat(0xd8a12a, 0.6, 0.4),
    glass: new THREE.MeshStandardMaterial({ color: 0xdfeef2, transparent: true, opacity: 0.2, roughness: 0.1 }),
    ember: new THREE.MeshStandardMaterial({ color: 0x2a1c08, emissive: 0xffd8a0, emissiveIntensity: 1.4 }),
    decal: null,
    grating: null,
    screens: [],
  };
  // The whole machine: hull, legs, gear, the scavenger layers and the town on
  // the deck. Static parts are merged by material; the moving parts (tarps,
  // banners, flags, awnings) are left out and animated each frame.
  // With cloth off, the awnings and flags are baked in with the hull instead of
  // being animated every frame.
  const built = buildCrawler(materials, textures, {
    detail: spec.town || spec.scavenger,
    town: spec.town,
    scavenger: spec.scavenger,
  });
  const animated: { obj: THREE.Object3D; axis: string; base: number; amp: number; speed: number; phase: number }[] =
    spec.cloth ? built.animated ?? [] : [];
  const moving = new Set<THREE.Object3D>();
  for (const a of animated) a.obj.traverse((o) => moving.add(o));
  const crawler = mergeStatic(built.root, moving);
  for (const a of animated) crawler.attach(a.obj);
  crawler.scale.setScalar(CRAWLER_SCALE);
  crawler.rotation.y = Math.PI / 2;
  scene.add(crawler);

  // The pilot's Mech walks alongside, so the hub still shows the walker.
  const mech = spec.mech ? buildWalker({ variant: 'heavy', tone: 'union' }) : null;
  if (mech) {
    mech.scale.setScalar(1.3);
    mech.position.set(14, 0, -6);
    mech.rotation.y = Math.PI / 2;
    scene.add(mech);
  }

  /* ---------------- inside the hull: bridge, cantina, mech bay ---------------- */
  // The rooms stand at true human scale inside the hull, and only the room you
  // are in is drawn. They are far bigger than the hub's shrunk hull, so drawing
  // them in the outside shot would show boxes through the plate.
  const roomAnchors: Record<RoomId, THREE.Vector3> = {
    bridge: built.eyeLocal.clone(),
    cantina: built.cantinaEye.clone(),
    mechbay: built.mechBayEye.clone(),
  };
  const rooms: Partial<Record<RoomId, THREE.Group>> = {};
  const eyes: Partial<Record<RoomId, THREE.Vector3>> = {};
  // The rooms borrow the imported crawler's own signs, screens and holomap.
  const roomTex = world.textures;

  // Built on first visit: each room costs time and memory, and most visits
  // never go inside.
  const ensureRoom = (id: RoomId): THREE.Group => {
    const have = rooms[id];
    if (have) return have;
    const builtRoom =
      id === 'bridge' ? buildInterior(materials, roomTex) : id === 'cantina' ? buildCantina(materials, roomTex) : buildMechBay(materials, roomTex);
    const group = builtRoom.group as THREE.Group;
    crawler.updateMatrixWorld(true);
    group.position.copy(roomAnchors[id]).applyMatrix4(crawler.matrixWorld);
    group.visible = false;
    scene.add(group);
    rooms[id] = group;
    eyes[id] = group.position.clone().add(ROOM_SHOTS[id].stand);
    return group;
  };

  const narrowness = () =>
    THREE.MathUtils.clamp((NARROW_FROM - camera.aspect) / (NARROW_FROM - NARROW_TO), 0, 1);

  const view = {
    mode: 'exterior' as CrawlerView,
    look: { yaw: Math.PI, pitch: -0.13 },
    tween: null as null | { p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Quaternion; q1: THREE.Quaternion; t: number; dur: number },
    dragging: false,
    lastX: 0,
    lastY: 0,
  };

  const roomPose = (id: RoomId): { pos: THREE.Vector3; quat: THREE.Quaternion; fov: number } => {
    ensureRoom(id);
    const shot = ROOM_SHOTS[id];
    const k = narrowness();
    const pos = (eyes[id] as THREE.Vector3).clone();
    pos.z -= shot.back * k;
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(view.look.pitch + shot.lift * k, view.look.yaw, 0, 'YXZ'));
    return { pos, quat, fov: THREE.MathUtils.lerp(shot.fov, Math.min(ROOM_FOV_MAX, shot.fov * 1.28), k) };
  };

  // The outside shot: a slow orbit around the hull, from three-quarter front.
  const exteriorPose = (t: number) => {
    const sway = still ? 0 : t;
    const angle = ORBIT_START + sway * ORBIT;
    // A portrait window sees less sideways: step back so the whole hull fits.
    const fit = camera.aspect < 0.9 ? 1.55 : 1;
    const radius = (46 + Math.sin(sway * 0.05) * 2.5) * fit;
    const pos = new THREE.Vector3(Math.cos(angle) * radius, 18 + Math.sin(sway * 0.08) * 1, Math.sin(angle) * radius);
    const m = new THREE.Matrix4().lookAt(pos, new THREE.Vector3(0, 8, 0), camera.up);
    return { pos, quat: new THREE.Quaternion().setFromRotationMatrix(m) };
  };

  const startTween = (pos: THREE.Vector3, quat: THREE.Quaternion) => {
    view.tween = { p0: camera.position.clone(), p1: pos.clone(), q0: camera.quaternion.clone(), q1: quat.clone(), t: 0, dur: 1 };
  };

  const setView = (next: CrawlerView) => {
    if (next === view.mode) return;
    if (next === 'exterior') {
      const pose = exteriorPose(t);
      startTween(pose.pos, pose.quat);
    } else {
      view.look.yaw = ROOM_SHOTS[next].yaw;
      view.look.pitch = ROOM_SHOTS[next].pitch;
      const pose = roomPose(next);
      startTween(pose.pos, pose.quat);
    }
    view.mode = next;
    // Only the room you stand in is drawn: each one is bigger than the hull.
    (Object.keys(rooms) as RoomId[]).forEach((id) => {
      (rooms[id] as THREE.Group).visible = id === next;
    });
  };

  // Look around a room by dragging. The outside shot is left to the orbit.
  const onDown = (e: PointerEvent) => {
    if (view.mode === 'exterior' || view.tween) return;
    view.dragging = true;
    view.lastX = e.clientX;
    view.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!view.dragging) return;
    view.look.yaw -= (e.clientX - view.lastX) * 0.0035;
    view.look.pitch -= (e.clientY - view.lastY) * 0.0035;
    view.look.pitch = Math.max(-0.9, Math.min(0.5, view.look.pitch));
    view.look.yaw = Math.max(Math.PI - 1.5, Math.min(Math.PI + 1.5, view.look.yaw));
    view.lastX = e.clientX;
    view.lastY = e.clientY;
  };
  const onUp = () => {
    view.dragging = false;
  };
  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  let raf = 0;
  let last = performance.now();
  let t = 0;
  let lastScreen = -1;
  let disposed = false;

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;

    world.update(dt, t);
    const sway = still ? 0 : t;

    if (!still) {
      // The treadmill: ground slips past, so the crawler keeps its place in frame.
      world.scroll(SPEED * dt);
    }

    // A walking town rolls on its legs: a slow rise and fall, and a lean.
    crawler.position.y = Math.sin(sway * 0.8) * 0.16;
    crawler.rotation.z = Math.sin(sway * 0.8 + 0.5) * 0.008;

    // Cloth on the deck and the flanks: tarps, banners, awnings and flags.
    for (const a of animated) {
      if (a.obj.parent !== crawler) continue;
      const s = Math.sin(sway * a.speed + a.phase) * a.amp;
      (a.obj.rotation as unknown as Record<string, number>)[a.axis] = a.base + s;
    }
    if (mech) mech.position.y = Math.abs(Math.sin(sway * 1.4)) * 0.06;

    /* ---------------- the shot ---------------- */
    // Inside a room the lens widens in a narrow frame and the near plane comes
    // in, because the room is shrunk with the hull. Outside it is the orbit.
    const room = view.mode === 'exterior' ? null : view.mode;
    const targetFov = room ? roomPose(room).fov : 42;
    const targetNear = room ? 0.3 : 0.5;
    if (camera.near !== targetNear) {
      camera.near = targetNear;
      camera.updateProjectionMatrix();
    }

    if (view.tween) {
      view.tween.t += dt;
      const k = Math.min(1, view.tween.t / view.tween.dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(view.tween.p0, view.tween.p1, e);
      camera.quaternion.slerpQuaternions(view.tween.q0, view.tween.q1, e);
      if (k >= 1) view.tween = null;
    } else if (room) {
      const pose = roomPose(room);
      camera.position.copy(pose.pos);
      camera.quaternion.copy(pose.quat);
    } else {
      const pose = exteriorPose(t);
      camera.position.copy(pose.pos);
      camera.lookAt(0, 8, 0);
    }

    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }

    // The command bay screens are live while you stand in the bridge.
    if (view.mode === 'bridge' && t - lastScreen > 0.1) {
      lastScreen = t;
      (roomTex.screens ?? []).forEach((s: { draw?: (time: number) => void }) => s.draw?.(t));
    }

    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    resize,
    setView,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.geometry) m.geometry.dispose();
        const mat = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      renderer.dispose();
    },
  };
}
