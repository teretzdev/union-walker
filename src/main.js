import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createTextures, createMaterials } from './textures.js';
import { buildCrawler } from './crawler.js';
import { buildInterior } from './interior.js';
import { buildCantina } from './cantina.js';
import { buildMechBay } from './mechbay.js';
import { mergeStatic } from './merge.js';

/* ------------------------------------------------------------------ */
/* Renderer                                                            */
/* ------------------------------------------------------------------ */
const host = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.26;
renderer.outputColorSpace = THREE.SRGBColorSpace;
host.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xb5a184, 700, 3400);

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 7000);

/* ------------------------------------------------------------------ */
/* Dusty wasteland sky                                                 */
/* ------------------------------------------------------------------ */
function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 512;
  const x = c.getContext('2d');

  const g = x.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#3d5164');
  g.addColorStop(0.28, '#71808e');
  g.addColorStop(0.44, '#b9ac93');
  g.addColorStop(0.5, '#e0c69c');
  g.addColorStop(0.56, '#9c8365');
  g.addColorStop(1.0, '#4a3f31');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 512);

  // sun haze on the horizon
  const sg = x.createRadialGradient(96, 244, 4, 96, 244, 120);
  sg.addColorStop(0, 'rgba(255,238,205,0.95)');
  sg.addColorStop(0.45, 'rgba(255,214,158,0.35)');
  sg.addColorStop(1, 'rgba(255,200,140,0)');
  x.fillStyle = sg;
  x.fillRect(0, 150, 128, 200);

  // dust smears
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(${200 + Math.random() * 40},${170 + Math.random() * 40},${140 + Math.random() * 30},${0.03 + Math.random() * 0.05})`;
    x.fillRect(Math.random() * 128, 200 + Math.random() * 120, 20 + Math.random() * 90, 2 + Math.random() * 8);
  }

  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const sky = skyTexture();
scene.background = sky;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(sky).texture;
pmrem.dispose();

/* ------------------------------------------------------------------ */
/* Lights                                                              */
/* ------------------------------------------------------------------ */
const sun = new THREE.DirectionalLight(0xffe2b8, 3.4);
sun.position.set(320, 380, 260);
sun.target.position.set(0, 100, 0);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 40;
sun.shadow.camera.far = 1200;
sun.shadow.camera.left = -200;
sun.shadow.camera.right = 200;
sun.shadow.camera.top = 250;
sun.shadow.camera.bottom = -120;
sun.shadow.bias = -0.0012;
sun.shadow.normalBias = 0.35;
scene.add(sun);
scene.add(sun.target);

const rim = new THREE.DirectionalLight(0x89b0d0, 0.85);
rim.position.set(-260, 160, -300);
scene.add(rim);

const bounce = new THREE.DirectionalLight(0xd9b98c, 0.55);
bounce.position.set(-80, 18, 140);
scene.add(bounce);

scene.add(new THREE.HemisphereLight(0xa9bcc8, 0x6b5a44, 0.92));

/* ------------------------------------------------------------------ */
/* Wasteland floor and distant mesas                                   */
/* ------------------------------------------------------------------ */
const T = createTextures();
const M = createMaterials(T);

const groundTex = T.ground.clone();
groundTex.repeat.set(90, 90);
groundTex.needsUpdate = true;
const groundMat = new THREE.MeshStandardMaterial({
  map: groundTex,
  color: 0x968970,
  roughness: 0.98,
  metalness: 0.05,
});
const ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const rockMats = [0x8a7a63, 0x7c6c57, 0x94836b, 0x6f5f4c].map(
  (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, flatShading: true }),
);

for (let i = 0; i < 18; i++) {
  const a = (i / 18) * Math.PI * 2 + Math.random() * 0.4;
  const r = 900 + Math.random() * 1900;
  const h = 120 + Math.random() * 320;
  const rad = 70 + Math.random() * 220;
  const mesa = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.7, rad, h, 7, 1), rockMats[i % rockMats.length]);
  mesa.position.set(Math.cos(a) * r, h / 2 - 10, Math.sin(a) * r);
  mesa.rotation.y = Math.random() * 3;
  scene.add(mesa);
}

// boulders out in the dust, so the scale of the legs reads
for (let i = 0; i < 26; i++) {
  const a = Math.random() * Math.PI * 2;
  const r = 190 + Math.random() * 620;
  const s = 3 + Math.random() * 15;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMats[i % rockMats.length]);
  rock.position.set(Math.cos(a) * r, s * 0.45, Math.sin(a) * r);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}

/* ------------------------------------------------------------------ */
/* The crawler                                                         */
/* ------------------------------------------------------------------ */
const crawler = buildCrawler(M, T);
scene.add(crawler.root);

const interior = buildInterior(M, T);
interior.group.position.copy(crawler.eyeLocal);
crawler.root.add(interior.group);

const cantina = buildCantina(M, T);
cantina.group.position.copy(crawler.cantinaEye);
crawler.root.add(cantina.group);

const mechBay = buildMechBay(M, T);
mechBay.group.position.copy(crawler.mechBayEye);
crawler.root.add(mechBay.group);

/* ------------------------------------------------------------------ */
/* Camera controls                                                     */
/* ------------------------------------------------------------------ */
// The home shot is solved, not fixed: the machine is ~190 m of walking town and
// the panel it sits in can be a tall portrait or a wide landscape. Keep the same
// three-quarter angle and pull back until every corner of the crawler is inside
// both the vertical and the horizontal field of view.
const HOME_FOV = 42;
const HOME_PAD = 1.12; // breathing room around the hull, and clear of the HUD
const HOME_ANGLE = new THREE.Vector3(168, 312, 198)
  .sub(new THREE.Vector3(0, 118, -28))
  .normalize();
const HOME_POS = new THREE.Vector3();
const HOME_TARGET = new THREE.Vector3();
let homeDistance = 0;

// Sample the real silhouette once, in world space: the corners of every mesh's
// box. One box round the whole crawler overshoots badly at this angle, because
// its corners are empty air well outside the hull, and fitting to those leaves
// the machine looking small.
const homeSamples = (() => {
  crawler.root.updateWorldMatrix(true, true);
  const pts = [];
  const v = new THREE.Vector3();
  crawler.root.traverse((n) => {
    const g = n.geometry;
    if (!n.isMesh || !g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(n.matrixWorld);
      pts.push(v.x, v.y, v.z);
    }
  });
  return new Float64Array(pts);
})();

// The town was placed mesh by mesh, which is thousands of draw calls every
// frame. Nothing up there moves, so bake it into a few merged meshes now that
// the framing has taken its silhouette samples. Merging only changes how the
// same triangles are batched, not where they are.
mergeStatic(crawler.town);

const fitRight = new THREE.Vector3();
const fitUp = new THREE.Vector3();
const fitCenter = new THREE.Vector3();

function homeFraming(aspect) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(HOME_FOV) / 2);
  const tanH = tanV * aspect;

  fitRight.crossVectors(camera.up, HOME_ANGLE).normalize();
  fitUp.crossVectors(HOME_ANGLE, fitRight).normalize();

  // reference point: middle of the whole point cloud
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < homeSamples.length; i += 3) {
    const x = homeSamples[i], y = homeSamples[i + 1], z = homeSamples[i + 2];
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
    if (z < z0) z0 = z;
    if (z > z1) z1 = z;
  }
  fitCenter.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

  const cx = fitCenter.x, cy = fitCenter.y, cz = fitCenter.z;
  const rx = fitRight.x, ry = fitRight.y, rz = fitRight.z;
  const ux = fitUp.x, uy = fitUp.y, uz = fitUp.z;
  const ax = HOME_ANGLE.x, ay = HOME_ANGLE.y, az = HOME_ANGLE.z;

  let aMin = Infinity, aMax = -Infinity, bMin = Infinity, bMax = -Infinity, cMin = Infinity, cMax = -Infinity;
  for (let i = 0; i < homeSamples.length; i += 3) {
    const vx = homeSamples[i] - cx, vy = homeSamples[i + 1] - cy, vz = homeSamples[i + 2] - cz;
    const a = vx * rx + vy * ry + vz * rz;
    const b = vx * ux + vy * uy + vz * uz;
    const c = vx * ax + vy * ay + vz * az;
    if (a < aMin) aMin = a;
    if (a > aMax) aMax = a;
    if (b < bMin) bMin = b;
    if (b > bMax) bMax = b;
    if (c < cMin) cMin = c;
    if (c > cMax) cMax = c;
  }

  // aim at the middle of the silhouette, not the middle of a box
  const aMid = (aMin + aMax) / 2;
  const bMid = (bMin + bMax) / 2;
  const cMid = (cMin + cMax) / 2;
  fitCenter.addScaledVector(fitRight, aMid).addScaledVector(fitUp, bMid).addScaledVector(HOME_ANGLE, cMid);

  let dist = 0;
  for (let i = 0; i < homeSamples.length; i += 3) {
    const vx = homeSamples[i] - cx, vy = homeSamples[i + 1] - cy, vz = homeSamples[i + 2] - cz;
    // depth is how much nearer that point is than the focus point
    const depth = vx * ax + vy * ay + vz * az - cMid;
    const a = Math.abs(vx * rx + vy * ry + vz * rz - aMid);
    const b = Math.abs(vx * ux + vy * uy + vz * uz - bMid);
    dist = Math.max(dist, depth + (a * HOME_PAD) / tanH, depth + (b * HOME_PAD) / tanV);
  }

  homeDistance = dist;
  HOME_TARGET.copy(fitCenter);
  HOME_POS.copy(fitCenter).addScaledVector(HOME_ANGLE, dist);
}

homeFraming(camera.aspect);
camera.position.copy(HOME_POS);
camera.lookAt(HOME_TARGET);

/* Render-on-demand: the scene is heavy, so it only redraws when something
   actually changes (camera drag, zoom, mode switch, resize). */
let running = false;
let warm = 4;
let shadowsFrozen = false;
let prev = performance.now();

function requestRender(n = 2) {
  warm = Math.max(warm, n);
  if (!running) {
    running = true;
    prev = performance.now();
    requestAnimationFrame(frame);
  }
}

// A phone gets less of the camera, not more: the slow turn fights the thumb
// while you read, and a tap on a marker is easy to turn into a nudge. So on a
// touch-first screen the view stays where you leave it, a tap may drift a
// little further, and the hint speaks of taps and pinches.
const touchFirst = window.matchMedia('(pointer: coarse)').matches;
const TAP_SLOP = touchFirst ? 14 : 6;

const orbit = new OrbitControls(camera, renderer.domElement);
orbit.target.copy(HOME_TARGET);
orbit.enableDamping = true;
orbit.dampingFactor = 0.07;
orbit.minDistance = 60;
orbit.maxDistance = 1500;
orbit.maxPolarAngle = Math.PI * 0.495;
orbit.enablePan = false;
orbit.autoRotate = !touchFirst; // a slow turn, so the crawler shows itself
orbit.autoRotateSpeed = 0.14;
orbit.addEventListener('change', () => requestRender(2));
orbit.update();

// Come back to the slow turn a few seconds after the viewer lets go, so the
// camera does not fight their own drag.
let orbitHold = 0;
function holdAutoRotate() {
  orbit.autoRotate = false;
  clearTimeout(orbitHold);
  orbitHold = setTimeout(() => {
    if (!touchFirst && !isRoom(mode)) orbit.autoRotate = true;
  }, 4000);
}
orbit.addEventListener('start', holdAutoRotate);


const look = { yaw: Math.PI, pitch: -0.05 };
let mode = 'exterior';
let tween = null;
let dragging = false;
let lastX = 0;
let lastY = 0;
let faded = false;

const savedOrbit = HOME_POS.clone();
const eyeWorld = new THREE.Vector3();
const m4 = new THREE.Matrix4();

// each interior is stood in at a fixed spot, with its own lens and framing
const ROOMS = {
  interior: {
    // a step back from the glazing and a little low, so the holomap table,
    // the crew and the room frame the view instead of the glass
    anchor: crawler.eyeLocal,
    stand: new THREE.Vector3(0.1, -0.32, -1.35),
    back: 0, // already close to the aft wall
    yaw: Math.PI,
    pitch: -0.13,
    fov: 70,
  },
  cantina: {
    // just inside the hatch, looking down the mess toward the counter
    anchor: crawler.cantinaEye,
    stand: new THREE.Vector3(0, 0, 0),
    back: 0.3,
    yaw: Math.PI,
    pitch: -0.1,
    fov: 68,
  },
  mechbay: {
    // standing in the hangar mouth: both stalls ahead, door beyond
    anchor: crawler.mechBayEye,
    stand: new THREE.Vector3(0, 0, -0.9),
    back: 0.8, // the stalls are wide enough that a tall panel has to stand back
    lift: 0.06, // a tall panel would otherwise be half deck
    yaw: Math.PI,
    pitch: -0.09,
    fov: 72,
  },
};

const isRoom = (m) => m === 'interior' || m === 'cantina' || m === 'mechbay';

// A tall side panel shows far less across a room than a wide one, so in a
// narrow frame the rooms widen their lens and stand a little further back.
// On a wide panel nothing moves: that is the shape these shots were set for.
const NARROW_FROM = 1.25; // aspect where the widening starts
const NARROW_TO = 0.45; // aspect where it is at full strength
const ROOM_FOV_MAX = 88;

function narrowness() {
  return THREE.MathUtils.clamp((NARROW_FROM - camera.aspect) / (NARROW_FROM - NARROW_TO), 0, 1);
}

function roomFov(room) {
  return THREE.MathUtils.lerp(room.fov, Math.min(ROOM_FOV_MAX, room.fov * 1.28), narrowness());
}

function roomEye(room) {
  // room anchors are already in world metres; the rooms themselves are built
  // at human scale, so the eye offset stays a couple of metres
  eyeWorld.copy(room.anchor).add(room.stand);
  // +Z is forward in every room, so standing back is a nudge toward the hatch
  if (room.back) eyeWorld.z -= room.back * narrowness();
  return eyeWorld;
}

function getEye() {
  return roomEye(ROOMS[mode] ?? ROOMS.interior);
}

function lookQuat(pos, target) {
  m4.lookAt(pos, target, camera.up);
  return new THREE.Quaternion().setFromRotationMatrix(m4);
}

function interiorQuat() {
  const room = ROOMS[mode];
  // in a tall panel the room tilts its head up a touch to keep the deck out of
  // the bottom third; the drag limits still work against the composed pitch
  const lift = room && room.lift ? room.lift * narrowness() : 0;
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(look.pitch + lift, look.yaw, 0, 'YXZ'));
}

function startTween(toPos, toQuat, dur = 1.15) {
  tween = {
    p0: camera.position.clone(),
    p1: toPos.clone(),
    q0: camera.quaternion.clone(),
    q1: toQuat.clone(),
    t: 0,
    dur,
  };
  orbit.enabled = false;
}

function onTweenEnd() {
  if (isRoom(mode)) {
    orbit.enabled = false;
  } else {
    orbit.enabled = true;
    orbit.update();
  }
}

/* ------------------------------------------------------------------ */
/* Cutaway: ghost the hull, leave the command bay solid                */
/* ------------------------------------------------------------------ */
function setFaded(on) {
  if (on === faded) return;
  faded = on;

  const seen = new Set();
  crawler.hull.forEach((obj) => {
    obj.traverse((n) => {
      if (!n.isMesh) return;
      n.castShadow = !on;
      const mats = Array.isArray(n.material) ? n.material : [n.material];
      mats.forEach((mat) => {
        if (!mat || seen.has(mat)) return;
        seen.add(mat);

        if (on) {
          mat.userData.prev = {
            transparent: mat.transparent,
            opacity: mat.opacity,
            depthWrite: mat.depthWrite,
          };
          mat.transparent = true;
          mat.opacity = 0.14;
          mat.depthWrite = false;
        } else if (mat.userData.prev) {
          Object.assign(mat, mat.userData.prev);
          delete mat.userData.prev;
        }
        mat.needsUpdate = true;
      });
    });
  });
}

/* ------------------------------------------------------------------ */
/* UI                                                                  */
/* ------------------------------------------------------------------ */
const hint = document.getElementById('hint');
const card = document.getElementById('card');
const hotspotLayer = document.getElementById('hotspots');

crawler.hotspots.forEach((h) => {
  const el = document.createElement('button');
  el.className = 'hotspot';
  el.type = 'button';
  el.innerHTML = `<span class="lead"></span><span class="dot"></span><span class="tag">${h.label}</span>`;
  el.addEventListener('click', () => showCard(h));
  hotspotLayer.appendChild(el);
  h.el = el;
  h.tag = el.querySelector('.tag');
  h.lead = el.querySelector('.lead');
  h.tagW = 0;
  h.tagH = 0;
});

// the tags are measured to place them: once the webfonts land, measure again
document.fonts?.ready.then(() => {
  crawler.hotspots.forEach((h) => {
    h.tagW = 0;
    h.tagH = 0;
  });
  requestRender(2);
});

function showCard(h) {
  document.getElementById('card-kicker').textContent = 'Crawler // bay';
  document.getElementById('card-title').textContent = h.title;
  document.getElementById('card-body').textContent = h.body;
  card.classList.add('open');
}

document.getElementById('card-close').addEventListener('click', () => card.classList.remove('open'));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') card.classList.remove('open');
  if (e.key === '1') setMode('exterior');
  if (e.key === '2') setMode('interior');
  if (e.key === '3') setMode('cantina');
  if (e.key === '4') setMode('mechbay');
  if (e.key === '5') setMode('cutaway');
});

const modeButtons = [...document.querySelectorAll('[data-mode]')];
modeButtons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));

function updateUI() {
  modeButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  // no keyboard on a phone, so the key hint is dropped there
  hint.textContent =
    mode === 'interior'
      ? `Drag to look around the command bay${touchFirst ? '' : ' · press 3 for the cantina'}`
      : mode === 'cantina'
        ? `Drag to look around the cantina${touchFirst ? '' : ' · press 4 for the mech bay'}`
        : mode === 'mechbay'
          ? `Drag to look around the mech bay${touchFirst ? '' : ' · press 2 for the bridge'}`
          : mode === 'cutaway'
            ? `Hull ghosted · drag to orbit${touchFirst ? '' : ' · press 2, 3 or 4 to step inside'}`
            : touchFirst
              ? 'Drag to orbit · pinch to zoom · tap a marker'
              : 'Drag to orbit · scroll to zoom · click a marker or the bay switch';
}

function setMode(next) {
  if (isRoom(next)) {
    if (!isRoom(mode)) savedOrbit.copy(camera.position);
    setFaded(false);
    const room = ROOMS[next];
    look.yaw = room.yaw;
    look.pitch = room.pitch;
    startTween(roomEye(room), interiorQuat());
  } else {
    if (isRoom(mode)) {
      orbit.target.copy(HOME_TARGET);
      startTween(savedOrbit, lookQuat(savedOrbit, HOME_TARGET));
    }
    setFaded(next === 'cutaway');
  }

  orbit.autoRotate = !isRoom(next) && !touchFirst;
  mode = next;
  card.classList.remove('open');
  updateUI();
  renderer.shadowMap.needsUpdate = true;
  requestRender(3);
}

/* ------------------------------------------------------------------ */
/* Look-around on the bridge                                           */
/* ------------------------------------------------------------------ */
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!isRoom(mode) || tween) return;
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  renderer.domElement.setPointerCapture(e.pointerId);
  renderer.domElement.style.cursor = 'grabbing';
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  look.yaw -= (e.clientX - lastX) * 0.0035;
  look.pitch -= (e.clientY - lastY) * 0.0035;
  look.pitch = Math.max(-0.9, Math.min(0.5, look.pitch));
  look.yaw = Math.max(Math.PI - 1.5, Math.min(Math.PI + 1.5, look.yaw));
  lastX = e.clientX;
  lastY = e.clientY;
  requestRender(2);
});

window.addEventListener('pointerup', () => {
  dragging = false;
  renderer.domElement.style.cursor = '';
});

/* ------------------------------------------------------------------ */
/* Bay light switch                                                    */
/* ------------------------------------------------------------------ */
// The switch is a real object on the hull, so it is picked with a ray. A drag
// that orbits the camera must not flip it: only a short, still click counts.
const raycaster = new THREE.Raycaster();
const pick = new THREE.Vector2();
let pressAt = null;
let bayLightsOn = true;

function setBayLights(on) {
  bayLightsOn = on;
  crawler.bayLamps.forEach((m) => {
    m.visible = on;
  });
  crawler.baySwitch.lever.rotation.z = on ? -0.45 : 0.45;
  crawler.baySwitch.indicator.material = on ? crawler.baySwitch.onMat : crawler.baySwitch.offMat;
  requestRender(2);
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pressAt = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!pressAt) return;
  const moved = Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y);
  pressAt = null;
  if (moved > TAP_SLOP || isRoom(mode) || tween) return;

  pick.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pick, camera);
  if (raycaster.intersectObject(crawler.baySwitch.group, true).length) setBayLights(!bayLightsOn);
});

/* ------------------------------------------------------------------ */
/* Hotspot projection and label layout                                 */
/* ------------------------------------------------------------------ */
// The bays all sit close together on the hull, so in a narrow panel their
// labels land on top of one another. Each tag gets a preferred spot just
// outboard of its dot, then the pass below walks it up and down until it clears
// the other tags and the HUD, and draws a leader back to the dot. Labels are
// placed top-down so a stack of them cascades in reading order.
const proj = new THREE.Vector3();
const LABEL_GAP = 6;
const LABEL_STEP = 7;
const LABEL_MAX_STEPS = 60;
const KEEPOUT = ['.hud', '.hint', '.modes'];

const keepOut = [];
const placedLabels = [];

function overlaps(x, y, w, h, r) {
  return Math.abs(x - r.x) < (w + r.w) / 2 + LABEL_GAP && Math.abs(y - r.y) < (h + r.h) / 2 + LABEL_GAP;
}

function collectKeepOut() {
  keepOut.length = 0;
  for (const sel of KEEPOUT) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const b = el.getBoundingClientRect();
    if (b.width < 1 || b.height < 1) continue;
    // ignore chrome that is off this edge of the panel
    keepOut.push({ x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height });
  }
  if (card.classList.contains('open')) {
    const b = card.getBoundingClientRect();
    if (b.width > 1) keepOut.push({ x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width, h: b.height });
  }
}

function updateHotspots() {
  const show = !isRoom(mode) && !tween;
  if (!show) {
    for (const h of crawler.hotspots) h.el.classList.remove('on');
    return;
  }

  const W = window.innerWidth;
  const H = window.innerHeight;
  collectKeepOut();

  const list = [];
  for (const h of crawler.hotspots) {
    proj.copy(h.anchor).applyMatrix4(crawler.root.matrixWorld).project(camera);
    const x = (proj.x * 0.5 + 0.5) * W;
    const y = (-proj.y * 0.5 + 0.5) * H;

    if (proj.z > 1 || x < -60 || y < -60 || x > W + 60 || y > H + 60) {
      h.el.classList.remove('on');
      continue;
    }

    if (!h.tagW) {
      h.tagW = h.tag.offsetWidth || 96;
      h.tagH = h.tag.offsetHeight || 21;
    }

    h.el.classList.add('on');
    h.el.style.left = `${x.toFixed(1)}px`;
    h.el.style.top = `${y.toFixed(1)}px`;
    list.push({ h, ax: x, ay: y });
  }

  list.sort((p, q) => p.ay - q.ay);
  placedLabels.length = 0;

  for (const { h, ax, ay } of list) {
    const w = h.tagW;
    const hh = h.tagH;

    // preferred spot: outboard of the dot, on the side of the frame with room
    const side = ax < W * 0.5 ? 1 : -1;
    const minX = 10 + w / 2;
    const maxX = W - 10 - w / 2;
    let px = ax + side * (13 + w / 2);
    px = maxX >= minX ? Math.min(maxX, Math.max(minX, px)) : W / 2;

    let tx = px;
    let ty = ay;
    let found = false;

    for (let step = 0; step <= LABEL_MAX_STEPS && !found; step++) {
      for (const dir of step === 0 ? [0] : [1, -1]) {
        const cy = ay + dir * step * LABEL_STEP;
        if (cy - hh / 2 < 10 || cy + hh / 2 > H - 10) continue;

        let free = true;
        for (const r of keepOut) {
          if (overlaps(px, cy, w, hh, r)) {
            free = false;
            break;
          }
        }
        if (free) {
          for (const r of placedLabels) {
            if (overlaps(px, cy, w, hh, r)) {
              free = false;
              break;
            }
          }
        }

        if (!free) continue;
        tx = px;
        ty = cy;
        found = true;
        break;
      }
    }

    // leader from the dot to the near edge of the tag, so it never crosses text
    const dx = tx - ax;
    const dy = ty - ay;
    const len = Math.hypot(dx, dy);
    const ux = len > 0.01 ? dx / len : 1;
    const uy = len > 0.01 ? dy / len : 0;
    const reach = Math.min(w / 2 / Math.max(Math.abs(ux), 1e-4), hh / 2 / Math.max(Math.abs(uy), 1e-4));
    const ex = tx - ux * (reach + 3);
    const ey = ty - uy * (reach + 3);
    const lx = ex - ax;
    const ly = ey - ay;
    const llen = Math.hypot(lx, ly);

    h.tag.style.left = `${(tx - ax).toFixed(1)}px`;
    h.tag.style.top = `${(ty - ay).toFixed(1)}px`;
    h.lead.style.width = `${Math.max(0, llen).toFixed(1)}px`;
    h.lead.style.transform = `rotate(${Math.atan2(ly, lx).toFixed(4)}rad)`;
    h.lead.style.opacity = llen > 20 ? '1' : '0';

    placedLabels.push({ x: tx, y: ty, w, h: hh });
  }
}

/* ------------------------------------------------------------------ */
/* Shadows                                                             */
/* ------------------------------------------------------------------ */
// The shadow map is redrawn now and then for the walking legs and the working
// cranes, so the pass has to stay cheap. Only big parts go back in it: at this
// size a rivet, a railing or a crate casts nothing you can see, and there are
// more than a thousand of them.
scene.updateMatrixWorld(true);
const shadowScale = new THREE.Vector3();
const SHADOW_MIN = 10; // world metres
scene.traverse((o) => {
  if (!o.isMesh || !o.castShadow) return;
  if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
  const s = o.getWorldScale(shadowScale);
  if (o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < SHADOW_MIN) o.castShadow = false;
});

/* ------------------------------------------------------------------ */
/* Cranes                                                              */
/* ------------------------------------------------------------------ */
// The deck derricks and the rear crane slew, luff and hoist. The three belly
// cranes run their trolleys along the rails and hoist their loads.
function animateCranes(t) {
  for (const c of crawler.cranes) {
    c.slew.rotation.y = c.base + Math.sin(t * c.speed + c.phase) * c.amp;
    c.boom.rotation.x = c.boomBase + Math.sin(t * c.speed * 0.7 + c.phase) * c.boomAmp;
    const k = (Math.sin(t * c.hoistSpeed + c.phase * 1.7) + 1) / 2;
    const drop = THREE.MathUtils.lerp(c.hoistMin, c.hoistMax, k);
    c.cable.scale.y = drop;
    c.cable.position.y = -drop / 2;
    c.block.position.y = -drop;
  }

  for (const c of crawler.bellyCranes) {
    c.trolley.position.x = Math.sin(t * c.speed + c.phase) * c.span;
    const k = (Math.sin(t * c.hoistSpeed + c.hoistPhase) + 1) / 2;
    const drop = THREE.MathUtils.lerp(c.hoistMin, c.hoistMax, k);
    c.cable.scale.y = drop;
    c.cable.position.y = -drop / 2;
    c.hoist.position.y = -drop;
  }
}

// A slow plod. Each leg shortens on the rams to lift its foot, so the foot
// never sinks into the ground, and the hull rides the gait.
function animateWalk(t) {
  for (const l of crawler.legs) {
    const s = Math.sin(t * 0.9 + l.phase);
    l.group.scale.y = 1 - 0.035 * Math.max(0, s);
    l.group.rotation.x = -l.sz * 0.012 * s;
  }
  crawler.machine.position.y = Math.sin(t * 1.8) * 1.2;
  crawler.machine.rotation.z = Math.sin(t * 0.9) * 0.003;
}

/* ------------------------------------------------------------------ */
/* Frame loop                                                          */
/* ------------------------------------------------------------------ */
let screensDrawn = false;
let booted = false;
let lastShadow = 0;
let lastDraw = 0;

function frame(now) {
  const dt = Math.min((now - prev) / 1000, 0.05);
  prev = now;

  const moving = !isRoom(mode);

  // the cranes read fine at about thirty frames a second, and the scene is
  // heavy, so skip the odd frame instead of drawing every one
  if (moving && !tween && now - lastDraw < 32) {
    requestAnimationFrame(frame);
    return;
  }
  lastDraw = now;

  // The crew and guns stand where they were placed. The cranes work, so the
  // loop keeps drawing while they move. The screens are painted once.
  if (moving) {
    animateCranes(now / 1000);
    animateWalk(now / 1000);
  }

  if (!screensDrawn) {
    screensDrawn = true;
    T.screens[0].draw(0);
    T.screens[1].draw(0);
    T.screens[2].draw(0);
  }

  const targetFov = ROOMS[mode] ? roomFov(ROOMS[mode]) : HOME_FOV;
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }

  if (tween) {
    tween.t += dt;
    const k = Math.min(1, tween.t / tween.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    camera.quaternion.slerpQuaternions(tween.q0, tween.q1, e);
    if (k >= 1) {
      tween = null;
      onTweenEnd();
    }
  } else if (ROOMS[mode]) {
    camera.position.copy(getEye());
    camera.quaternion.copy(interiorQuat());
  } else {
    orbit.update(dt);
  }

  updateHotspots();
  renderer.render(scene, camera);

  // first frame is on screen: dismiss the build notice
  if (!booted) {
    booted = true;
    const boot = document.getElementById('booting');
    if (boot) {
      boot.classList.add('done');
      setTimeout(() => boot.remove(), 450);
    }
  }

  // shadows are mostly static: draw them once, then refresh them now and then
  // so the moving cranes do not leave their shadows behind
  if (!shadowsFrozen) {
    renderer.shadowMap.autoUpdate = false;
    shadowsFrozen = true;
  }
  // a shadow pass costs about three frames, so keep it rare: once every five
  // seconds, and never in the middle of a drag
  if (moving && !dragging && !tween && now - lastShadow > 5000) {
    lastShadow = now;
    renderer.shadowMap.needsUpdate = true;
  }

  warm = Math.max(0, warm - 1);
  // keep drawing while the lens is still easing to its new value, so a resize
  // while standing in a room does not freeze the fov half way
  if (warm > 0 || tween || moving || Math.abs(camera.fov - targetFov) > 0.05) {
    requestAnimationFrame(frame);
  } else {
    running = false;
  }
}

updateUI();
// One frame is enough now that nothing moves; extra warm-up frames only add
// seconds of freeze on a software renderer.
requestRender(1);

/* ------------------------------------------------------------------ */
window.addEventListener('resize', () => {
  const prevTarget = HOME_TARGET.clone();
  const prevDist = homeDistance;

  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(1);

  homeFraming(camera.aspect);

  // A shot still on the home framing follows the new panel shape; one the user
  // has zoomed or dragged to somewhere of their own is left where it is.
  const atHome = Math.abs(savedOrbit.distanceTo(prevTarget) - prevDist) < prevDist * 0.06;
  if (atHome) savedOrbit.copy(HOME_POS);

  if (!isRoom(mode) && !tween && Math.abs(camera.position.distanceTo(orbit.target) - prevDist) < prevDist * 0.06) {
    orbit.target.copy(HOME_TARGET);
    camera.position.copy(HOME_POS);
    orbit.update();
  }

  requestRender(2);
});
