// One WebGL renderer, off screen, rendering each walker once into a PNG data
// URL. The Mech bay hero, the recruit cards and the battle tokens all reuse the
// same picture, so the table pays for one canvas instead of a dozen.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildWalker, type WalkerOptions, type WalkerTone, type WalkerVariant } from './walkerModel';

const PX = 720;
const FOV = 30;

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;

const shots = new Map<string, string>();

/** A soft contact shadow so the walker stands on something. */
function shadowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.3)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function prepare() {
  if (renderer) return;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(PX, PX, false);
  r.setClearColor(0x000000, 0);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.06;
  renderer = r;

  const s = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(r);
  s.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  s.environmentIntensity = 0.5;

  s.add(new THREE.HemisphereLight(0xdfe9ff, 0x1a1410, 0.6));

  const key = new THREE.DirectionalLight(0xffe6c2, 2.5);
  key.position.set(4.5, 7, 5);
  s.add(key);

  const rim = new THREE.DirectionalLight(0x9fe8dd, 1.7);
  rim.position.set(-5.5, 3.4, -4.5);
  s.add(rim);

  const fill = new THREE.DirectionalLight(0x8fb8d8, 0.75);
  fill.position.set(-3.5, 2, 4.5);
  s.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, opacity: 0.6, depthWrite: false }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.004;
  s.add(ground);

  scene = s;
  camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
}

/** Renders the walker once and returns a data URL, or null if WebGL is unavailable. */
export function walkerShot({ variant = 'heavy', tone = 'union', damaged = false }: WalkerOptions = {}): string | null {
  const key = `${variant}:${tone}:${damaged ? 'hurt' : 'whole'}`;
  const cached = shots.get(key);
  if (cached) return cached;

  try {
    prepare();
  } catch {
    renderer = null;
    return null;
  }
  if (!renderer || !scene || !camera) return null;

  const group = buildWalker({ variant, tone, damaged });
  scene.add(group);

  // frame the silhouette whatever the variant's size and guns do to the bounds
  const bounds = new THREE.Box3().setFromObject(group);
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(FOV / 2))) * 0.84;
  const dir = new THREE.Vector3(0.82, 0.3, 1).normalize();
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.lookAt(sphere.center);

  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');

  scene.remove(group);
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
  });

  shots.set(key, url);
  return url;
}

export type { WalkerTone, WalkerVariant };
