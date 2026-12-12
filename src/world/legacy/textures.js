import * as THREE from 'three';

function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, x: c.getContext('2d') };
}

const rand = (a, b) => a + Math.random() * (b - a);

function toTexture(canvas, rx = 1, ry = 1) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/* Factory paint over steel: seams, rivets, scratches, light wear       */
/* ------------------------------------------------------------------ */
function panelTexture() {
  const S = 512;
  const { c, x } = cv(S, S);

  x.fillStyle = '#d2cec3';
  x.fillRect(0, 0, S, S);

  for (let i = 0; i < 600; i++) {
    const r = rand(10, 80);
    x.globalAlpha = rand(0.012, 0.04);
    x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#6a6f68';
    x.beginPath();
    x.arc(rand(0, S), rand(0, S), r, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  const cols = 2;
  const rows = 3;
  const cw = S / cols;
  const ch = S / rows;

  x.lineWidth = 3;
  for (let i = 0; i <= cols; i++) {
    x.strokeStyle = 'rgba(40,44,43,0.4)';
    x.beginPath(); x.moveTo(i * cw, 0); x.lineTo(i * cw, S); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.16)';
    x.beginPath(); x.moveTo(i * cw + 3, 0); x.lineTo(i * cw + 3, S); x.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    x.strokeStyle = 'rgba(40,44,43,0.4)';
    x.beginPath(); x.moveTo(0, j * ch); x.lineTo(S, j * ch); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.16)';
    x.beginPath(); x.moveTo(0, j * ch + 3); x.lineTo(S, j * ch + 3); x.stroke();
  }

  const rivet = (px, py) => {
    x.fillStyle = 'rgba(40,44,43,0.45)';
    x.beginPath(); x.arc(px + 1, py + 1, 3.4, 0, Math.PI * 2); x.fill();
    const g = x.createRadialGradient(px - 1, py - 1, 0.5, px, py, 3.4);
    g.addColorStop(0, '#f2efe6');
    g.addColorStop(1, '#9aa09a');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, 3, 0, Math.PI * 2); x.fill();
  };
  for (let i = 0; i <= cols; i++) for (let y = 16; y < S; y += 30) rivet(i * cw + 12, y);
  for (let j = 0; j <= rows; j++) for (let xx = 16; xx < S; xx += 30) rivet(xx, j * ch + 12);

  for (let i = 0; i < 200; i++) {
    const px = rand(0, S);
    const py = rand(0, S);
    const len = rand(4, 46);
    const a = rand(-0.4, 0.4);
    x.strokeStyle = `rgba(255,255,255,${rand(0.04, 0.13)})`;
    x.lineWidth = rand(0.5, 1.4);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    x.stroke();
  }

  // chipped paint along the seams
  for (let i = 0; i < 26; i++) {
    const px = Math.random() < 0.5 ? rand(0, S) : Math.round(rand(0, cols)) * cw + rand(-4, 4);
    const py = rand(0, S);
    x.fillStyle = `rgba(72,76,74,${rand(0.18, 0.42)})`;
    x.beginPath();
    x.ellipse(px, py, rand(1.5, 6), rand(1, 3), rand(0, 3), 0, Math.PI * 2);
    x.fill();
  }

  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(60,64,62,${rand(0.015, 0.05)})`;
    x.fillRect(rand(0, S), rand(0, S * 0.5), rand(1, 3), rand(20, 120));
  }

  // rust blooms bleeding down from fixings and along the seams
  for (let i = 0; i < 34; i++) {
    const px = rand(0, S);
    const py = rand(0, S * 0.75);
    const w = rand(3, 12);
    const len = rand(26, 150);
    const g = x.createLinearGradient(px, py, px, py + len);
    g.addColorStop(0, `rgba(120,62,28,${rand(0.22, 0.46)})`);
    g.addColorStop(0.55, `rgba(96,54,28,${rand(0.1, 0.2)})`);
    g.addColorStop(1, 'rgba(96,54,28,0)');
    x.fillStyle = g;
    x.fillRect(px, py, w, len);
  }

  // weld beads laid along the horizontal seams
  x.lineCap = 'round';
  for (let i = 0; i <= rows; i++) {
    x.strokeStyle = `rgba(78,74,66,${rand(0.3, 0.5)})`;
    x.lineWidth = 4;
    x.beginPath();
    for (let xx = 0; xx <= S; xx += 8) {
      const yy = i * ch + Math.sin(xx * 0.28) * 1.6;
      if (xx === 0) x.moveTo(xx, yy); else x.lineTo(xx, yy);
    }
    x.stroke();
  }
  x.lineCap = 'butt';

  return toTexture(c);
}

/* ------------------------------------------------------------------ */
/* Corrugated village sheet: mismatched panels, rust runs, grime        */
/* ------------------------------------------------------------------ */
function wallTexture() {
  const S = 512;
  const { c, x } = cv(S, S);

  x.fillStyle = '#d5cfc1';
  x.fillRect(0, 0, S, S);

  // mismatched sheets: each panel a slightly different paint tone
  const cols = 4;
  const rows = 3;
  const cw = S / cols;
  const ch = S / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      x.fillStyle = Math.random() < 0.5
        ? `rgba(255,255,250,${rand(0.03, 0.11)})`
        : `rgba(56,58,54,${rand(0.03, 0.1)})`;
      x.fillRect(i * cw, j * ch, cw, ch);
    }
  }

  // fine vertical corrugation, the thing every shack here is built from
  for (let px = 0; px < S; px += 7) {
    x.fillStyle = 'rgba(255,255,255,0.055)';
    x.fillRect(px, 0, 2, S);
    x.fillStyle = 'rgba(34,36,34,0.07)';
    x.fillRect(px + 3, 0, 2, S);
  }

  // panel seams with a lip on one side
  x.lineWidth = 3;
  for (let i = 0; i <= cols; i++) {
    x.strokeStyle = 'rgba(40,42,40,0.42)';
    x.beginPath(); x.moveTo(i * cw, 0); x.lineTo(i * cw, S); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.2)';
    x.beginPath(); x.moveTo(i * cw + 3, 0); x.lineTo(i * cw + 3, S); x.stroke();
  }
  for (let j = 0; j <= rows; j++) {
    x.strokeStyle = 'rgba(40,42,40,0.36)';
    x.beginPath(); x.moveTo(0, j * ch); x.lineTo(S, j * ch); x.stroke();
    x.strokeStyle = 'rgba(255,255,255,0.16)';
    x.beginPath(); x.moveTo(0, j * ch + 3); x.lineTo(S, j * ch + 3); x.stroke();
  }

  // rust running down from every fixing
  for (let i = 0; i < 90; i++) {
    const px = rand(0, S);
    const py = rand(0, S * 0.72);
    const len = rand(18, 135);
    const g = x.createLinearGradient(px, py, px, py + len);
    g.addColorStop(0, `rgba(128,68,32,${rand(0.24, 0.5)})`);
    g.addColorStop(0.6, `rgba(104,58,30,${rand(0.08, 0.18)})`);
    g.addColorStop(1, 'rgba(104,58,30,0)');
    x.fillStyle = g;
    x.fillRect(px, py, rand(1.5, 6), len);
  }

  // grime gathering along the bottom of the wall
  const gb = x.createLinearGradient(0, S * 0.55, 0, S);
  gb.addColorStop(0, 'rgba(38,34,28,0)');
  gb.addColorStop(1, 'rgba(38,34,28,0.4)');
  x.fillStyle = gb;
  x.fillRect(0, S * 0.55, S, S * 0.45);

  // chipped paint and a few old patch plates
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(74,78,74,${rand(0.16, 0.4)})`;
    x.beginPath();
    x.ellipse(rand(0, S), rand(0, S), rand(2, 8), rand(1.5, 4), rand(0, 3), 0, Math.PI * 2);
    x.fill();
  }
  for (let i = 0; i < 5; i++) {
    const w = rand(40, 110);
    const h = rand(30, 80);
    x.fillStyle = `rgba(${Math.random() < 0.5 ? '150,120,92' : '110,118,112'},0.2)`;
    x.fillRect(rand(0, S - w), rand(0, S - h), w, h);
  }

  return toTexture(c);
}

/* ------------------------------------------------------------------ */
/* Corrugated roof sheet, rusted hard along the ridges                  */
/* ------------------------------------------------------------------ */
function roofTexture() {
  const S = 512;
  const { c, x } = cv(S, S);

  x.fillStyle = '#b9b2a2';
  x.fillRect(0, 0, S, S);

  for (let py = 0; py < S; py += 9) {
    x.fillStyle = 'rgba(255,255,255,0.06)';
    x.fillRect(0, py, S, 3);
    x.fillStyle = 'rgba(30,32,30,0.09)';
    x.fillRect(0, py + 4, S, 3);
  }

  // rain streaks and rust blooms
  for (let i = 0; i < 70; i++) {
    const py = rand(0, S);
    const px = rand(0, S * 0.8);
    const len = rand(30, 200);
    const g = x.createLinearGradient(px, py, px + len, py);
    g.addColorStop(0, `rgba(124,66,32,${rand(0.2, 0.45)})`);
    g.addColorStop(1, 'rgba(124,66,32,0)');
    x.fillStyle = g;
    x.fillRect(px, py, len, rand(2, 8));
  }
  for (let i = 0; i < 22; i++) {
    x.fillStyle = `rgba(112,60,30,${rand(0.16, 0.34)})`;
    x.beginPath();
    x.ellipse(rand(0, S), rand(0, S), rand(6, 22), rand(3, 9), rand(0, 3), 0, Math.PI * 2);
    x.fill();
  }

  // seams where sheets overlap
  for (let px = 0; px < S; px += 128) {
    x.fillStyle = 'rgba(40,40,36,0.35)';
    x.fillRect(px, 0, 4, S);
  }

  return toTexture(c);
}

/* ------------------------------------------------------------------ */
/* Safety chevrons                                                    */
/* ------------------------------------------------------------------ */
function hazardTexture() {
  const S = 256;
  const { c, x } = cv(S, S);

  x.fillStyle = '#c99a26';
  x.fillRect(0, 0, S, S);

  x.save();
  x.translate(S / 2, S / 2);
  x.rotate(-Math.PI / 4);
  x.translate(-S, -S);
  x.fillStyle = '#1b1d1c';
  for (let i = 0; i < 12; i++) x.fillRect(i * 64 + 32, 0, 32, S * 2);
  x.restore();

  for (let i = 0; i < 200; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(150,150,140,0.08)' : 'rgba(40,36,28,0.12)';
    x.fillRect(rand(0, S), rand(0, S), rand(2, 20), rand(1, 4));
  }

  return toTexture(c, 2, 1);
}

/* ------------------------------------------------------------------ */
/* Hangar floor                                                       */
/* ------------------------------------------------------------------ */
function groundTexture() {
  const S = 1024;
  const { c, x } = cv(S, S);

  x.fillStyle = '#8b7b63';
  x.fillRect(0, 0, S, S);

  // broad dust drift
  for (let i = 0; i < 300; i++) {
    const px = rand(0, S);
    const py = rand(0, S);
    const r = rand(40, 280);
    const g = x.createRadialGradient(px, py, 2, px, py, r);
    const dark = Math.random() < 0.5;
    g.addColorStop(0, dark ? 'rgba(92,80,62,0.22)' : 'rgba(186,172,148,0.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, r, 0, Math.PI * 2); x.fill();
  }

  // grit
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(${rand(60, 115) | 0},${rand(52, 100) | 0},${rand(40, 78) | 0},${rand(0.15, 0.5)})`;
    x.fillRect(rand(0, S), rand(0, S), rand(1, 3), rand(1, 3));
  }

  // cracked hardpan
  for (let i = 0; i < 46; i++) {
    x.strokeStyle = `rgba(72,62,46,${rand(0.12, 0.26)})`;
    x.lineWidth = rand(1, 3);
    x.beginPath();
    let px = rand(0, S);
    let py = rand(0, S);
    x.moveTo(px, py);
    for (let k = 0; k < rand(3, 7); k++) {
      px += rand(-95, 95);
      py += rand(-95, 95);
      x.lineTo(px, py);
    }
    x.stroke();
  }

  // dragged scuff marks
  for (let i = 0; i < 8; i++) {
    const px = rand(0, S);
    const py = rand(0, S);
    x.strokeStyle = 'rgba(70,60,46,0.14)';
    x.lineWidth = rand(8, 20);
    x.beginPath();
    x.moveTo(px, py);
    x.quadraticCurveTo(px + rand(-200, 200), py + rand(-200, 200), px + rand(-320, 320), py + rand(-320, 320));
    x.stroke();
  }

  return toTexture(c, 20, 20);
}

/* ------------------------------------------------------------------ */
/* Cab floor tread plate                                              */
/* ------------------------------------------------------------------ */
function gratingTexture() {
  const S = 256;
  const { c, x } = cv(S, S);

  x.fillStyle = '#25292a';
  x.fillRect(0, 0, S, S);

  x.strokeStyle = '#454d4f';
  x.lineWidth = 9;
  for (let i = 0; i <= S; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke();
  }

  x.strokeStyle = 'rgba(190,200,200,0.12)';
  x.lineWidth = 2;
  for (let i = 0; i <= S; i += 32) {
    x.beginPath(); x.moveTo(i + 5, 0); x.lineTo(i + 5, S); x.stroke();
    x.beginPath(); x.moveTo(0, i + 5); x.lineTo(S, i + 5); x.stroke();
  }

  return toTexture(c, 2, 2);
}

/* ------------------------------------------------------------------ */
/* Union Works door decal                                             */
/* ------------------------------------------------------------------ */
function decalTexture() {
  const W = 512;
  const H = 256;
  const { c, x } = cv(W, H);
  x.clearRect(0, 0, W, H);

  // chevron mark
  x.fillStyle = '#d2601c';
  for (let i = 0; i < 3; i++) {
    const bx = 18 + i * 26;
    x.beginPath();
    x.moveTo(bx, 96);
    x.lineTo(bx + 16, 96);
    x.lineTo(bx + 34, 128);
    x.lineTo(bx + 16, 160);
    x.lineTo(bx, 160);
    x.lineTo(bx + 18, 128);
    x.closePath();
    x.fill();
  }

  x.fillStyle = '#2c3133';
  x.font = 'bold 58px Impact, "Arial Narrow", sans-serif';
  x.textBaseline = 'middle';
  x.fillText('UNION', 108, 88);
  x.fillStyle = '#d2601c';
  x.font = 'bold 54px Impact, "Arial Narrow", sans-serif';
  x.fillText('CRAWLER 77', 108, 146);

  x.fillStyle = 'rgba(44,49,51,0.9)';
  x.font = '600 26px "Arial Narrow", sans-serif';
  x.fillText('“KETTLE”', 108, 194);
  x.fillStyle = 'rgba(44,49,51,0.7)';
  x.font = '500 18px monospace';
  x.fillText('WALKING SETTLEMENT  //  140 SOULS', 108, 228);

  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 700; i++) {
    x.fillStyle = `rgba(0,0,0,${rand(0.2, 0.8)})`;
    x.fillRect(rand(0, W), rand(0, H), rand(1, 6), rand(1, 3));
  }
  x.globalCompositeOperation = 'source-over';

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/* Instrument screens                                                 */
/* ------------------------------------------------------------------ */
function makeScreen(kind) {
  const W = 256;
  const H = 160;
  const { c, x } = cv(W, H);

  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const palette =
    kind === 'load'
      ? { bg: '#170f04', line: 'rgba(255,170,60,0.6)', dim: 'rgba(255,170,60,0.18)', text: '#ffc884' }
      : kind === 'sys'
        ? { bg: '#04141a', line: 'rgba(90,200,220,0.5)', dim: 'rgba(90,200,220,0.16)', text: '#8fd8e6' }
        : { bg: '#05130d', line: 'rgba(120,230,150,0.5)', dim: 'rgba(120,230,150,0.15)', text: '#9df0b4' };

  const draw = (time) => {
    x.fillStyle = palette.bg;
    x.fillRect(0, 0, W, H);

    x.strokeStyle = palette.dim;
    x.lineWidth = 1;
    for (let i = 0; i < W; i += 16) {
      x.beginPath(); x.moveTo(i, 0); x.lineTo(i, H); x.stroke();
    }
    for (let j = 0; j < H; j += 16) {
      x.beginPath(); x.moveTo(0, j); x.lineTo(W, j); x.stroke();
    }

    if (kind === 'nav') {
      x.strokeStyle = palette.line;
      x.lineWidth = 2;
      x.beginPath(); x.arc(128, 80, 52, 0, Math.PI * 2); x.stroke();
      x.beginPath(); x.arc(128, 80, 28, 0, Math.PI * 2); x.stroke();

      const a = time * 1.1;
      x.beginPath();
      x.moveTo(128, 80);
      x.lineTo(128 + Math.cos(a) * 52, 80 + Math.sin(a) * 52);
      x.stroke();

      x.fillStyle = palette.text;
      for (let i = 0; i < 4; i++) {
        const ang = i * 1.9 + 0.6;
        const r = 20 + ((i * 11) % 28);
        x.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.4 + i));
        x.fillRect(128 + Math.cos(ang) * r, 80 + Math.sin(ang) * r, 3, 3);
      }
      x.globalAlpha = 1;

      x.font = '11px monospace';
      x.fillText('RNG 120m', 8, 20);
      x.fillText('BAY 04', 200, 20);
      x.fillText('HDG 274', 8, 150);
    } else if (kind === 'sys') {
      x.font = '10px monospace';
      x.fillStyle = palette.text;
      x.fillText('DRIVE', 10, 18);
      x.fillText('HYDRAULICS', 10, 44);
      x.fillText('ACTUATORS', 10, 70);
      x.fillText('COOLANT', 10, 96);

      const bars = [
        [0.74 + Math.sin(time * 1.2) * 0.04, 22],
        [0.56 + Math.sin(time * 0.8 + 1) * 0.06, 48],
        [0.88, 74],
        [0.42 + Math.sin(time * 1.5 + 2) * 0.05, 100],
      ];
      for (const [v, y] of bars) {
        x.strokeStyle = palette.line;
        x.lineWidth = 1;
        x.strokeRect(96, y, 148, 12);
        x.fillStyle = palette.line;
        x.fillRect(97, y + 1, 146 * Math.max(0, Math.min(1, v)), 10);
      }

      x.strokeStyle = palette.line;
      x.lineWidth = 2;
      x.beginPath();
      for (let i = 0; i < W; i += 4) {
        const y = 132 + Math.sin(i * 0.08 + time * 2.6) * 9 * Math.sin(time + i * 0.01);
        if (i === 0) x.moveTo(i, y);
        else x.lineTo(i, y);
      }
      x.stroke();
    } else {
      x.fillStyle = palette.text;
      x.font = 'bold 20px monospace';
      x.fillText('LOAD  3.42 t', 16, 40);

      x.font = '11px monospace';
      x.fillText('AXLE 2  88%', 16, 66);
      x.fillText('C of G  NOMINAL', 16, 84);

      // load bar
      x.strokeStyle = palette.line;
      x.lineWidth = 1;
      x.strokeRect(16, 100, 224, 14);
      x.fillStyle = palette.line;
      x.fillRect(17, 101, 224 * 0.82, 12);

      x.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 2.2));
      x.fillStyle = palette.text;
      x.fillText('STABLE', 16, 140);
      x.globalAlpha = 1;
      x.fillText('STOP', 200, 140);
    }

    x.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < H; y += 3) x.fillRect(0, y, W, 1);

    texture.needsUpdate = true;
  };

  draw(0);
  return { texture, draw };
}

/* ------------------------------------------------------------------ */
/* Running-gear armour: riveted plate, chipped paint, dust and oil      */
/* ------------------------------------------------------------------ */
function legTexture() {
  const S = 512;
  const { c, x } = cv(S, S);

  x.fillStyle = '#d3cebf';
  x.fillRect(0, 0, S, S);

  // uneven paint, so a big plate never reads as one flat tone
  for (let i = 0; i < 420; i++) {
    x.globalAlpha = rand(0.015, 0.055);
    x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#5e635b';
    x.beginPath();
    x.arc(rand(0, S), rand(0, S), rand(16, 110), 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;

  // two big plates each way, welded, so the surface does not read as tiles
  const cols = 2;
  const rows = 2;
  const cw = S / cols;
  const ch = S / rows;
  for (let i = 0; i <= cols; i++) {
    x.fillStyle = 'rgba(32,36,34,0.34)';
    x.fillRect(i * cw - 2, 0, 5, S);
    x.fillStyle = 'rgba(255,255,255,0.14)';
    x.fillRect(i * cw + 3, 0, 3, S);
  }
  for (let j = 0; j <= rows; j++) {
    x.fillStyle = 'rgba(32,36,34,0.4)';
    x.fillRect(0, j * ch - 3, S, 7);
    x.fillStyle = 'rgba(255,255,255,0.12)';
    x.fillRect(0, j * ch + 4, S, 3);
  }
  // weld beads along the horizontal joints
  x.lineCap = 'round';
  for (let j = 0; j <= rows; j++) {
    x.strokeStyle = 'rgba(80,76,68,0.34)';
    x.lineWidth = 5;
    x.beginPath();
    for (let xx = 0; xx <= S; xx += 10) {
      const yy = j * ch + 1 + Math.sin(xx * 0.24) * 1.8;
      if (xx === 0) x.moveTo(xx, yy); else x.lineTo(xx, yy);
    }
    x.stroke();
  }
  x.lineCap = 'butt';

  // a sparse line of rivets set in from each joint
  const bolt = (px, py) => {
    x.fillStyle = 'rgba(28,32,30,0.45)';
    x.beginPath(); x.arc(px + 1.2, py + 1.4, 4, 0, Math.PI * 2); x.fill();
    const g = x.createRadialGradient(px - 1.2, py - 1.2, 1, px, py, 3.8);
    g.addColorStop(0, '#efebe0');
    g.addColorStop(0.6, '#a7ada6');
    g.addColorStop(1, '#6e746d');
    x.fillStyle = g;
    x.beginPath(); x.arc(px, py, 3.5, 0, Math.PI * 2); x.fill();
  };
  for (let j = 0; j <= rows; j++) for (let xx = 40; xx < S; xx += 84) bolt(xx, j * ch + 20);
  for (let i = 0; i <= cols; i++) for (let y = 60; y < S; y += 126) bolt(i * cw + 20, y);

  // scratches down to bare metal
  for (let i = 0; i < 110; i++) {
    const px = rand(0, S);
    const py = rand(0, S);
    const len = rand(6, 58);
    const a = rand(-0.35, 0.35);
    x.strokeStyle = `rgba(245,243,236,${rand(0.05, 0.16)})`;
    x.lineWidth = rand(0.5, 1.6);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(a) * len, py + Math.sin(a) * len);
    x.stroke();
  }

  // chipped paint, a few big flakes among the small ones
  for (let i = 0; i < 70; i++) {
    const px = Math.random() < 0.5 ? rand(0, S) : Math.round(rand(0, cols)) * cw + rand(-8, 8);
    x.fillStyle = `rgba(64,68,64,${rand(0.2, 0.5)})`;
    x.beginPath();
    x.ellipse(px, rand(0, S), rand(2, 10), rand(1.4, 5), rand(0, 3), 0, Math.PI * 2);
    x.fill();
  }

  // rust bleeding down from fixings
  for (let i = 0; i < 36; i++) {
    const px = rand(0, S);
    const py = rand(0, S * 0.7);
    const len = rand(30, 150);
    const g = x.createLinearGradient(px, py, px, py + len);
    g.addColorStop(0, `rgba(122,62,28,${rand(0.24, 0.5)})`);
    g.addColorStop(0.55, `rgba(96,52,26,${rand(0.1, 0.2)})`);
    g.addColorStop(1, 'rgba(96,52,26,0)');
    x.fillStyle = g;
    x.fillRect(px, py, rand(2, 7), len);
  }

  // oil and grease runs, thin and dark
  for (let i = 0; i < 14; i++) {
    const px = rand(0, S);
    const py = rand(0, S * 0.6);
    const len = rand(50, 190);
    const g = x.createLinearGradient(px, py, px, py + len);
    g.addColorStop(0, `rgba(24,26,24,${rand(0.2, 0.42)})`);
    g.addColorStop(1, 'rgba(24,26,24,0)');
    x.fillStyle = g;
    x.fillRect(px, py, rand(1, 4), len);
  }

  // dust caked into the lower panels
  for (let i = 0; i < 90; i++) {
    x.fillStyle = `rgba(${rand(150, 176) | 0},${rand(132, 156) | 0},${rand(104, 124) | 0},${rand(0.05, 0.16)})`;
    x.beginPath();
    x.ellipse(rand(0, S), rand(0, S), rand(8, 46), rand(4, 22), rand(0, 3), 0, Math.PI * 2);
    x.fill();
  }

  return toTexture(c);
}

/* ------------------------------------------------------------------ */
/* Bay signage                                                         */
/* ------------------------------------------------------------------ */
function signTexture(label, sub) {
  const W = 512;
  const H = 148;
  const { c, x } = cv(W, H);
  x.clearRect(0, 0, W, H);

  x.fillStyle = 'rgba(28,32,34,0.94)';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#d2601c';
  x.lineWidth = 6;
  x.strokeRect(7, 7, W - 14, H - 14);

  x.fillStyle = '#e8e2d2';
  x.font = 'bold 62px "Arial Narrow", Impact, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(label, W / 2, 62);

  x.fillStyle = 'rgba(210,96,28,0.95)';
  x.font = '500 22px monospace';
  x.fillText(sub, W / 2, 116);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/* ------------------------------------------------------------------ */
/* Command bay holomap                                                */
/* ------------------------------------------------------------------ */
function holomapTexture() {
  const S = 512;
  const { c, x } = cv(S, S);
  x.clearRect(0, 0, S, S);

  x.strokeStyle = 'rgba(120,235,170,0.18)';
  x.lineWidth = 1;
  for (let i = 0; i <= S; i += 32) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i, S); x.stroke();
    x.beginPath(); x.moveTo(0, i); x.lineTo(S, i); x.stroke();
  }

  x.strokeStyle = 'rgba(120,240,170,0.65)';
  x.lineWidth = 2;
  for (let ring = 0; ring < 5; ring++) {
    x.beginPath();
    for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.12) {
      const r = 60 + ring * 34 + Math.sin(a * 3 + ring) * 18 + Math.cos(a * 5 - ring) * 10;
      const px = 256 + Math.cos(a) * r * 0.9;
      const py = 256 + Math.sin(a) * r * 0.62;
      if (a === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
  }

  x.fillStyle = 'rgba(255,190,90,0.95)';
  const pts = [[318, 232], [214, 306], [362, 318], [262, 190]];
  for (const [px, py] of pts) {
    x.beginPath(); x.arc(px, py, 5, 0, Math.PI * 2); x.fill();
  }

  x.strokeStyle = 'rgba(120,240,170,0.9)';
  x.beginPath();
  x.moveTo(318, 232); x.lineTo(300, 268); x.lineTo(262, 292);
  x.stroke();

  x.fillStyle = 'rgba(160,255,200,0.9)';
  x.font = '11px monospace';
  x.fillText('SECTOR 12  //  HARD PAN', 12, 22);
  x.fillText('SALVAGE: HIGH', 12, 500);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function createTextures() {
  return {
    panel: panelTexture(),
    leg: legTexture(),
    wall: wallTexture(),
    roof: roofTexture(),
    hazard: hazardTexture(),
    ground: groundTexture(),
    grating: gratingTexture(),
    decal: decalTexture(),
    holomap: holomapTexture(),
    signs: {
      mech: signTexture('MECH BAY', 'STOWAGE · 4 PILOTS'),
      cantina: signTexture('CANTINA', 'OPEN ALL HOURS'),
      craft: signTexture('CRAFTING', 'SCRAP IN · MEAT OUT'),
      command: signTexture('COMMAND', 'THE LONG WALK'),
      armament: signTexture('ARMAMENT', 'ONE GUN ONLY'),
      med: signTexture('MED BAY', 'PATCHED UP · WALK IT OFF'),
      storage: signTexture('STORAGE BAY', 'CHASSIS · SYSTEMS · SCRAP'),
      pilot: signTexture('PILOT BAY', 'BUNKS · STOVE · ARGUMENTS'),
      armory: signTexture('ARMOURY', 'ONE KIT PER DOWNTIME'),
      trade: signTexture('TRADING BAY', 'SCRAP FOR SCRAP'),
      barracks: signTexture('BARRACKS', '240 BUNKS · THREE SHIFTS'),
    },
    screens: [makeScreen('nav'), makeScreen('sys'), makeScreen('load')],
  };
}

export function createMaterials(T) {
  const paint = (color, roughness) =>
    new THREE.MeshStandardMaterial({
      map: T.panel,
      bumpMap: T.panel,
      bumpScale: 0.015,
      color,
      roughness,
      metalness: 0.55,
      envMapIntensity: 0.9,
    });

  const hull = paint(0xc7bda8, 0.55);
  const livery = paint(0xd2601c, 0.5);
  const chassis = paint(0x3b4042, 0.62);

  // running gear wears a heavier, dirtier paint than the hull
  const legPlate = new THREE.MeshStandardMaterial({
    map: T.leg,
    bumpMap: T.leg,
    bumpScale: 0.02,
    color: 0x59625f,
    roughness: 0.82,
    metalness: 0.42,
    envMapIntensity: 0.85,
  });
  const legDark = new THREE.MeshStandardMaterial({
    map: T.leg,
    color: 0x24292a,
    roughness: 0.9,
    metalness: 0.45,
  });
  const legDust = new THREE.MeshStandardMaterial({
    map: T.leg,
    bumpMap: T.leg,
    bumpScale: 0.015,
    color: 0x4c463a,
    roughness: 0.94,
    metalness: 0.22,
  });

  const steel = new THREE.MeshStandardMaterial({
    color: 0xa9aeb1,
    roughness: 0.38,
    metalness: 1.0,
    envMapIntensity: 1.1,
  });

  const rubber = new THREE.MeshStandardMaterial({
    color: 0x17191a,
    roughness: 0.95,
    metalness: 0.05,
  });

  const hazard = new THREE.MeshStandardMaterial({
    map: T.hazard,
    roughness: 0.62,
    metalness: 0.4,
    envMapIntensity: 0.8,
  });

  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdfeef2,
    transparent: true,
    opacity: 0.14,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    side: THREE.DoubleSide,
    envMapIntensity: 2,
    depthWrite: false,
  });

  const ember = new THREE.MeshStandardMaterial({
    color: 0x2a1c08,
    emissive: 0xffd8a0,
    emissiveIntensity: 1.4,
    roughness: 0.4,
  });

  return {
    hull,
    livery,
    accent: livery,
    chassis,
    legPlate,
    legDark,
    legDust,
    steel,
    rubber,
    hazard,
    glass,
    ember,
    decal: T.decal,
    grating: T.grating,
    screens: T.screens,
  };
}
