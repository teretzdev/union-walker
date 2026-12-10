// The Mech Bay, live: the imported service hangar, your walker standing in the
// middle of it, the camera drifting around the stall. This is the sheet's view
// of the world, not a picture of it.
import * as THREE from 'three';
import { buildMechBay } from './legacy/mechbay.js';
import { createMaterials, createTextures } from './legacy/textures.js';
import { buildWalker, type WalkerVariant } from '../three/walkerModel';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeRenderer } from './wasteland';

export interface BayHandle {
  resize(): void;
  dispose(): void;
}

export function createBay(
  canvas: HTMLCanvasElement,
  opts: { variant?: WalkerVariant; damaged?: boolean } = {},
): BayHandle {
  const renderer = makeRenderer(canvas);
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14100c);
  scene.fog = new THREE.Fog(0x14100c, 14, 30);

  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 80);

  const T = createTextures();
  const M = createMaterials(T);
  const bay = buildMechBay(M, T);
  scene.add(bay.group);

  // a workshop environment, so the frame's plating reads as metal and not as a silhouette
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.05).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  // the frame under repair: your Mech, standing in the free space between stalls
  const walker = buildWalker({ variant: opts.variant ?? 'heavy', tone: 'union', damaged: !!opts.damaged });
  walker.position.set(0, -1.7, 4.1);
  walker.rotation.y = 0.18;
  walker.scale.setScalar(0.86);
  scene.add(walker);

  // the bay's own lamps are emissive meshes; this is the light that reads on metal
  const key = new THREE.DirectionalLight(0xffe3bd, 3.4);
  key.position.set(2.4, 4.6, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  key.shadow.camera.left = -5;
  key.shadow.camera.right = 5;
  key.shadow.camera.top = 5;
  key.shadow.camera.bottom = -5;
  key.shadow.bias = -0.0016;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x8fc8d8, 1.1);
  fill.position.set(-3.4, 2.4, -1.6);
  scene.add(fill);

  // a rim from behind the frame separates it from the stall wall
  const rim = new THREE.DirectionalLight(0xffd7a8, 1.6);
  rim.position.set(-0.6, 2.2, 4.6);
  scene.add(rim);

  scene.add(new THREE.HemisphereLight(0xbcd2dc, 0x2a2018, 0.55));

  // a low light in front of the frame, so the feet are not lost in the dark
  const foot = new THREE.PointLight(0xffb478, 8, 8, 2);
  foot.position.set(0, -0.9, 0.2);
  scene.add(foot);

  const resize = () => {
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  let raf = 0;
  let last = performance.now();
  let t = 0;
  let disposed = false;

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;

    // a slow walk around the stall, the way a bay camera would drift
    // down the clear bay aisle, so the stall gantries stay out of the lens
    camera.position.set(
      -0.35 + Math.sin(t * 0.14) * 0.14,
      0.46 + Math.sin(t * 0.1) * 0.05,
      -2.3 + Math.cos(t * 0.11) * 0.06,
    );
    camera.lookAt(0, -0.72, 4.1);

    // the frame idles on its pistons
    walker.position.y = -1.7 + Math.sin(t * 0.9) * 0.012;
    foot.intensity = 7.4 + Math.sin(t * 1.7) * 0.6;

    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(frame);

  return {
    resize,
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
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
