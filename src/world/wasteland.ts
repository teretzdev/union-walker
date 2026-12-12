// The wasteland, live: dusty sky, low sun, mesas on the horizon, drifting dust.
// Everything animates in the frame loop, so the game has a moving world behind
// it rather than a still.
import * as THREE from 'three';
import { createTextures } from './legacy/textures.js';

export interface Wasteland {
  textures: any;
  materials: any;
  update(dt: number, t: number): void;
  /** Slides the ground texture back by `metres`, so a still vehicle reads as moving. */
  scroll(metres: number): void;
}

/** Renderer with the tone mapping the imported art was graded for. */
export function makeRenderer(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  return renderer;
}

/** The graded dusk sky from the crawler scene: blue overhead, dust at the horizon. */
export function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const x = c.getContext('2d')!;

  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#2f404f');
  g.addColorStop(0.26, '#66727e');
  g.addColorStop(0.43, '#b1a48d');
  g.addColorStop(0.5, '#e0c69c');
  g.addColorStop(0.57, '#9c8365');
  g.addColorStop(1.0, '#443a2d');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 512);

  const sg = x.createRadialGradient(96, 246, 4, 96, 246, 128);
  sg.addColorStop(0, 'rgba(255,238,205,0.95)');
  sg.addColorStop(0.4, 'rgba(255,205,150,0.34)');
  sg.addColorStop(1, 'rgba(255,200,140,0)');
  x.fillStyle = sg;
  x.fillRect(0, 140, 128, 220);

  for (let i = 0; i < 44; i++) {
    x.fillStyle = `rgba(${200 + Math.random() * 40},${170 + Math.random() * 40},${140 + Math.random() * 30},${0.03 + Math.random() * 0.05})`;
    x.fillRect(Math.random() * 128, 196 + Math.random() * 130, 20 + Math.random() * 90, 2 + Math.random() * 8);
  }

  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft round glow used by the sun and every muzzle flash in the game. */
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 62);
  rad.addColorStop(0, 'rgba(255,255,235,1)');
  rad.addColorStop(0.25, 'rgba(255,214,150,0.85)');
  rad.addColorStop(0.6, 'rgba(255,150,70,0.28)');
  rad.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** Puff of dust kicked up under a foot or a shell impact. */
export function dustTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const rad = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  rad.addColorStop(0, 'rgba(232,214,186,0.75)');
  rad.addColorStop(0.55, 'rgba(206,183,148,0.34)');
  rad.addColorStop(1, 'rgba(190,165,130,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface WastelandOptions {
  /** Metres of open ground. */
  size?: number;
  /** Keeps the light rig cheap when the view is a small panel. */
  shadows?: boolean;
  dust?: number;
}

/** Sky, sun, ground, horizon rock and dust: the set every scene stands on. */
export function buildWasteland(renderer: THREE.WebGLRenderer, scene: THREE.Scene, opts: WastelandOptions = {}): Wasteland {
  const { size = 320, shadows = true, dust = 700 } = opts;

  const sky = skyTexture();
  scene.background = sky;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(sky).texture;
  pmrem.dispose();
  scene.fog = new THREE.Fog(0xbca98a, size * 0.28, size * 1.5);

  const sun = new THREE.DirectionalLight(0xffe2b8, 3.3);
  sun.position.set(size * 0.32, size * 0.4, size * 0.26);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = shadows;
  if (shadows) {
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = size * 2.4;
    sun.shadow.camera.left = -size * 0.45;
    sun.shadow.camera.right = size * 0.45;
    sun.shadow.camera.top = size * 0.45;
    sun.shadow.camera.bottom = -size * 0.45;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.35;
  }
  scene.add(sun, sun.target);

  const rim = new THREE.DirectionalLight(0x89b0d0, 0.9);
  rim.position.set(-size * 0.3, size * 0.2, -size * 0.34);
  scene.add(rim);

  const bounce = new THREE.DirectionalLight(0xd9b98c, 0.5);
  bounce.position.set(-size * 0.1, 12, size * 0.2);
  scene.add(bounce);

  scene.add(new THREE.HemisphereLight(0xa9bcc8, 0x6b5a44, 0.95));

  // the sun itself, low on the horizon and flaring
  const sunSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe6c0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  sunSprite.position.set(size * 0.5, size * 0.16, -size * 0.95);
  sunSprite.scale.setScalar(size * 0.42);
  scene.add(sunSprite);

  const textures = createTextures();

  const groundTex = textures.ground.clone();
  groundTex.needsUpdate = true;
  groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(size / 4, size / 4);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(size * 3, size * 3),
    new THREE.MeshStandardMaterial({ map: groundTex, color: 0x9a8d74, roughness: 0.98, metalness: 0.04 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = shadows;
  scene.add(ground);

  // mesas on the horizon, so the ground reads as a place and not a plane
  const rockMats = [0x8a7a63, 0x7c6c57, 0x94836b, 0x6f5f4c].map(
    (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, flatShading: true }),
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.random() * 0.4;
    const r = size * 1.15 + Math.random() * size * 1.6;
    const h = 14 + Math.random() * size * 0.34;
    const rad = 8 + Math.random() * size * 0.16;
    const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad, h, 7, 1), rockMats[i % rockMats.length]);
    mesa.position.set(Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r);
    mesa.rotation.y = Math.random() * 3;
    scene.add(mesa);
  }

  // boulders in the middle distance for scale
  for (let i = 0; i < 22; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = size * 0.28 + Math.random() * size * 0.7;
    const s = 0.7 + Math.random() * 2.6;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMats[i % rockMats.length]);
    rock.position.set(Math.cos(a) * r, s * 0.4, Math.sin(a) * r);
    rock.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    rock.castShadow = shadows;
    rock.receiveShadow = shadows;
    scene.add(rock);
  }

  // dust on the wind
  const positions = new Float32Array(dust * 3);
  const drift = new Float32Array(dust);
  for (let i = 0; i < dust; i++) {
    positions[i * 3] = (Math.random() - 0.5) * size * 1.6;
    positions[i * 3 + 1] = Math.random() * 22 + 0.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * size * 1.6;
    drift[i] = 0.9 + Math.random() * 2.6;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dustPoints = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      map: dustTexture(),
      size: size * 0.012,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.NormalBlending,
      color: 0xe6d3b0,
    }),
  );
  scene.add(dustPoints);

  // One ground-texture repeat covers 12 m of terrain (plane 3*size, repeat size/4).
  const metresPerRepeat = 12;

  return {
    textures,
    materials: null,
    scroll(metres) {
      groundTex.offset.x += metres / metresPerRepeat;
    },
    update(dt) {
      const pos = dustGeo.getAttribute('position') as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      for (let i = 0; i < dust; i++) {
        arr[i * 3] += drift[i] * dt;
        arr[i * 3 + 1] += Math.sin((arr[i * 3] + i) * 0.6) * dt * 0.25;
        if (arr[i * 3] > size * 0.8) arr[i * 3] = -size * 0.8;
      }
      pos.needsUpdate = true;
      sunSprite.material.opacity = 0.85 + Math.sin(performance.now() * 0.0006) * 0.08;
    },
  };
}
