// The title shot: three frames crossing the dust at dusk, a long camera dolly,
// the sun flaring behind them. Runs live, so the sign-on screen moves.
import * as THREE from 'three';
import { buildWalker } from '../three/walkerModel';
import { buildWasteland, makeRenderer } from './wasteland';

export interface TitleHandle {
  resize(): void;
  dispose(): void;
}

export function createTitle(canvas: HTMLCanvasElement): TitleHandle {
  const renderer = makeRenderer(canvas);
  renderer.shadowMap.enabled = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);

  const world = buildWasteland(renderer, scene, { size: 320, dust: 1100, shadows: false });

  const frames: { group: THREE.Group; body: THREE.Object3D; speed: number; phase: number; z: number }[] = [];
  const line = [
    { variant: 'heavy' as const, x: -12, z: -13, scale: 2.1, speed: 1.05 },
    { variant: 'quad' as const, x: 4, z: -19, scale: 2.7, speed: 0.86 },
    { variant: 'light' as const, x: 19, z: -10, scale: 1.6, speed: 1.25 },
  ];

  for (const spec of line) {
    const group = new THREE.Group();
    const body = buildWalker({ variant: spec.variant, tone: 'union' });
    body.scale.setScalar(spec.scale);
    body.rotation.y = Math.PI * 0.72;
    group.add(body);
    group.position.set(spec.x, 0, spec.z);
    scene.add(group);
    frames.push({ group, body, speed: spec.speed, phase: Math.random() * 6, z: spec.z });
  }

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
  let disposed = false;

  const frame = (now: number) => {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;

    world.update(dt, t);

    for (const f of frames) {
      // a rolling gait: the whole frame rises and falls on each step
      f.group.position.x += f.speed * dt;
      if (f.group.position.x > 40) f.group.position.x = -40;
      f.group.position.y = Math.abs(Math.sin(t * 1.5 + f.phase)) * 0.22;
      f.body.rotation.z = Math.sin(t * 1.5 + f.phase) * 0.035;
      f.body.rotation.x = -0.03;
    }

    camera.position.set(
      Math.sin(t * 0.06) * 4.5,
      3.6 + Math.sin(t * 0.09) * 0.3,
      15 + Math.cos(t * 0.05) * 2.2,
    );
    camera.lookAt(0, 2.4, -16);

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
