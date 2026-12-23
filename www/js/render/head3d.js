// Yontulmuş kafa, boyanmış yüz dokusu, kulaklar, saç ve sakal.
import * as THREE from '../../vendor/three.module.js';

export const FACES = ['Oval', 'Köşeli', 'Yuvarlak', 'İnce'];
const SHAPES = [
  { jaw: 0.0, w: 1.0, len: 1.0 }, { jaw: 0.14, w: 1.02, len: 0.98 },
  { jaw: 0.07, w: 1.07, len: 0.94 }, { jaw: -0.02, w: 0.94, len: 1.05 },
];
const EYES = ['#4a2c17', '#3a2414', '#5b3a1e', '#4f6b3a', '#41688c'];
const R = 0.104;

const g = (d, s) => Math.exp(-(d * d) / (s * s));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Birim küre yönünü kafa yüzeyindeki noktaya çevirir. +z yüz tarafı. */
export function headPoint(n, face = 0, out = new THREE.Vector3()) {
  const s = SHAPES[face] || SHAPES[0];
  const nx = n.x, ny = n.y, nz = n.z, ax = Math.abs(nx);
  const front = Math.max(0, nz) ** 2;
  let x = nx * R * 0.9 * s.w, y = ny * R * 1.16 * s.len, z = nz * R * 1.04;
  const low = smooth(0.05, -0.95, ny);
  x *= 1 - low * (0.3 - s.jaw);
  z *= 1 + 0.07 * smooth(0, -0.4, nz) * smooth(-0.5, -0.1, ny);          // ense çıkıntısı
  y *= 1 - 0.13 * smooth(-0.55, -0.92, ny) * smooth(0.8, 0.2, nz);       // çene altı
  z += 0.012 * g(nx, 0.3 + s.jaw) * g(ny + 0.8, 0.17) * front;           // çene
  x += Math.sign(nx) * 0.004 * g(ax - 0.72, 0.2) * g(ny + 0.1, 0.2) * Math.max(0, nz); // elmacık
  z -= 0.0095 * g(ax - 0.36, 0.14) * g(ny - 0.07, 0.11) * front;          // göz çukuru
  z += 0.0045 * g(ny - 0.24, 0.08) * g(nx, 0.6) * front;                  // kaş kemiği
  const bridge = ny > -0.3 ? smooth(0.2, -0.28, ny) : g(ny + 0.3, 0.05);  // burun
  z += 0.021 * g(nx, 0.085 + 0.07 * smooth(-0.05, -0.28, ny)) * bridge * front;
  z += 0.0045 * g(ny + 0.47, 0.045) * g(nx, 0.2) * front;                 // dudaklar
  z += 0.0035 * g(ny + 0.57, 0.045) * g(nx, 0.17) * front;
  z -= 0.004 * g(ny + 0.66, 0.05) * g(nx, 0.25) * front;
  return out.set(x, y, z);
}

// saç çizgisi: yüzden enseye doğru açıya göre en alçak saç yüksekliği
const LINE = [[0, 0.66], [0.55, 0.62], [0.95, 0.4], [1.22, 0.06], [1.38, -0.18], [1.52, 0.2], [1.9, 0.12], [2.3, -0.3], [Math.PI, -0.48]];
function hairline(n) {
  const a = Math.abs(Math.atan2(n.x, n.z));
  for (let i = 1; i < LINE.length; i++) if (a <= LINE[i][0]) {
    const [a0, v0] = LINE[i - 1], [a1, v1] = LINE[i];
    return v0 + (v1 - v0) * (a - a0) / (a1 - a0);
  }
  return -0.48;
}
const hairMask = (n, soft = 0.09) => smooth(-soft, soft, n.y - hairline(n));
const beardMask = n => smooth(-0.3, -0.42, n.y + 0.22 * Math.max(0, Math.abs(n.x) - 0.3) - 0.1 * g(n.x, 0.3)) * smooth(-0.15, 0.25, n.z) * (1 - 0.95 * g(n.y + 0.52, 0.07) * g(n.x, 0.25)) * smooth(-0.97, -0.8, n.y);

const noise = (x, y, z) => Math.sin(x * 37 + y * 11) * Math.sin(y * 41 + z * 17) * Math.sin(z * 31 + x * 23);

/** Saç stiline göre yüzeyden kalınlık (metre). */
function thickness(style, n) {
  const top = smooth(0.35, 0.85, n.y);
  switch (style) {
    case 0: return 0.0016;
    case 1: return 0.006 + 0.008 * top + noise(n.x, n.y, n.z) * 0.0025;
    case 2: return 0.0035 + 0.024 * top * (0.65 + 0.35 * smooth(-0.6, 0.6, -n.x)) * (1 + 0.4 * Math.max(0, n.z)) - 0.012 * g(n.x - 0.42, 0.06) * top + noise(n.x, n.y * 2, n.z) * 0.0025;
    case 3: return 0.012 + 0.01 * top + noise(n.x * 0.6, n.y, n.z * 0.6) * 0.003;
    case 4: return 0.038 + 0.022 * top + noise(n.x * 1.7, n.y * 1.7, n.z * 1.7) * 0.009;
    case 5: return 0.006 + 0.004 * top;
    case 6: return 0.002 + 0.048 * g(n.x, 0.2) * smooth(-0.1, 0.5, n.y) * (1 + noise(n.x * 2, n.y * 2, n.z * 2) * 0.35);
    default: return 0.006;
  }
}

const textures = new Map();
/** Tel tel saç dokusu. alpha verilirse aralar saydam kalır. */
function strandTexture(color, sparse = false) {
  const key = color + sparse;
  if (textures.has(key)) return textures.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const q = c.getContext('2d');
  const base = new THREE.Color(color);
  const tone = k => '#' + base.clone().multiplyScalar(k).getHexString();
  if (!sparse) { q.fillStyle = tone(0.8); q.fillRect(0, 0, 256, 256); }
  q.lineCap = 'round';
  const count = sparse ? 650 : 2600;
  for (let i = 0; i < count; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, len = 10 + Math.random() * 30;
    q.strokeStyle = tone(0.45 + Math.random() * 1.15);
    q.lineWidth = sparse ? 1.6 : 0.8 + Math.random();
    q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + (Math.random() - 0.5) * 9, y + len / 2, x + (Math.random() - 0.5) * 12, y + len); q.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  t.userData.shared = true;
  textures.set(key, t);
  return t;
}

const materials = new Map();
function hairMaterial(color, fuzz = false) {
  const key = color + fuzz;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({
    map: strandTexture(color, fuzz), roughness: 0.55, side: THREE.DoubleSide, alphaTest: fuzz ? 0.45 : 0, color: '#ffffff',
  }));
  return materials.get(key);
}

/** Kafa yüzeyini izleyen kabuk (saç ya da sakal). */
function shell(face, mask, thick, material, lift = 0, detail = 1, repeat = 4) {
  const geo = new THREE.SphereGeometry(1, Math.round(56 * detail), Math.round(42 * detail));
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const n = new THREE.Vector3(), p = new THREE.Vector3(), m = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    m[i] = mask(n);
    headPoint(n, face, p);
    const t = m[i] > 0.01 ? thick(n) * m[i] + lift * m[i] + 0.0008 : -0.004;
    p.addScaledVector(n, t);
    pos.setXYZ(i, p.x, p.y, p.z);
    uv.setXY(i, uv.getX(i) * repeat, uv.getY(i) * repeat * 0.6);
  }
  const src = geo.index.array, keep = [];
  for (let i = 0; i < src.length; i += 3) {
    if (m[src[i]] > 0.01 || m[src[i + 1]] > 0.01 || m[src[i + 2]] > 0.01) keep.push(src[i], src[i + 1], src[i + 2]);
  }
  geo.setIndex(keep);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/** Uzun saç tutamları. */
function locks(face, material, detail) {
  const verts = [], uvs = [], index = [];
  const count = Math.round(70 * detail), seg = 7;
  const n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const az = 1.25 + (Math.PI * 2 - 2.5) * (i / (count - 1));
    const y0 = 0.25 + (i % 3) * 0.14;
    const c = Math.sqrt(1 - y0 * y0);
    n.set(Math.sin(az) * c, y0, Math.cos(az) * c);
    headPoint(n, face, p).addScaledVector(n, 0.012 + (i % 3) * 0.003);
    const len = 0.15 + Math.random() * 0.05, w = 0.014;
    const tx = Math.cos(az), tz = -Math.sin(az), ox = Math.sin(az), oz = Math.cos(az);
    const start = verts.length / 3, u0 = Math.random();
    for (let j = 0; j <= seg; j++) {
      const f = j / seg;
      const out = 0.02 * Math.sin(f * 2.2) - 0.008 * f * f;
      const width = w * (1 - f * 0.75);
      for (const side of [-1, 1]) {
        verts.push(p.x + ox * out + tx * width * side, p.y - len * f, p.z + oz * out + tz * width * side);
        uvs.push(u0 + (side + 1) * 0.06, 1 - f);
      }
      if (j < seg) { const a = start + j * 2; index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

// ---- yüz dokusu ----
function faceTexture({ skin, hairColor, hair, beard, eye, size }) {
  const W = size, H = size / 2, k = size / 1024;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const q = c.getContext('2d');
  const base = new THREE.Color(skin);
  const hex = col => '#' + col.getHexString();
  const shade = (f, red = 0) => { const s = base.clone().multiplyScalar(f); s.r = Math.min(1, s.r * (1 + red)); return hex(s); };
  const dir = (X, Y) => { const phi = X / W * Math.PI * 2, th = Y / H * Math.PI; return new THREE.Vector3(-Math.cos(phi) * Math.sin(th), Math.cos(th), Math.sin(phi) * Math.sin(th)); };
  const at = (nx, ny) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    return [(Math.atan2(nz, -nx) / (Math.PI * 2)) * W, Math.acos(ny) / Math.PI * H];
  };
  q.fillStyle = skin; q.fillRect(0, 0, W, H);
  for (let i = 0; i < 9000 * k; i++) {
    q.fillStyle = Math.random() < 0.5 ? 'rgba(120,50,30,.07)' : 'rgba(255,220,190,.07)';
    q.fillRect(Math.random() * W, Math.random() * H, 2 * k + 1, 2 * k + 1);
  }
  const soft = (nx, ny, rx, ry, color, alpha) => {
    const [x, y] = at(nx, ny);
    q.save(); q.translate(x, y); q.scale(rx * k, ry * k);
    const gr = q.createRadialGradient(0, 0, 0, 0, 0, 1);
    // saydam uç aynı renkte olmalı, yoksa geçiş grileşir
    gr.addColorStop(0, color); gr.addColorStop(1, color + '00');
    q.globalAlpha = alpha; q.fillStyle = gr; q.beginPath(); q.arc(0, 0, 1, 0, 7); q.fill(); q.restore();
  };
  const oval = (x, y, rx, ry, color) => { q.fillStyle = color; q.beginPath(); q.ellipse(x, y, rx, ry, 0, 0, 7); q.fill(); };
  for (const s of [-1, 1]) {
    soft(s * 0.55, -0.22, 70, 50, shade(0.95, 0.22), 0.7);   // yanak
    soft(s * 0.37, 0.09, 46, 30, shade(0.62), 0.55);         // göz çukuru gölgesi
    soft(s * 0.14, -0.14, 16, 55, shade(0.68), 0.4);         // burun yanı
  }
  soft(0, -0.34, 30, 11, shade(0.72), 0.35);
  soft(0, -0.7, 55, 16, shade(0.72), 0.25);

  for (const s of [-1, 1]) {
    const [x, y] = at(s * 0.35, 0.065);
    q.save(); q.beginPath(); q.ellipse(x, y, 20 * k, 8.5 * k, s * -0.05, 0, 7); q.clip();
    oval(x, y, 21 * k, 10 * k, '#ded6d0');
    oval(x, y, 8 * k, 8 * k, eye);
    oval(x, y, 3.6 * k, 3.6 * k, '#08060a');
    oval(x - 2.5 * k, y - 2.5 * k, 1.7 * k, 1.7 * k, '#ffffff');
    oval(x, y - 9 * k, 22 * k, 4.5 * k, 'rgba(60,30,20,.35)');
    q.restore();
    q.lineCap = 'round';
    q.strokeStyle = '#24150f'; q.lineWidth = 3.4 * k;
    q.beginPath(); q.moveTo(x - 21 * k, y + k); q.quadraticCurveTo(x, y - 13 * k, x + 21 * k, y); q.stroke();
    q.strokeStyle = shade(0.6); q.lineWidth = 2 * k;
    q.beginPath(); q.moveTo(x - 18 * k, y + 4 * k); q.quadraticCurveTo(x, y + 12 * k, x + 18 * k, y + 3 * k); q.stroke();
    q.beginPath(); q.moveTo(x - 20 * k, y - 10 * k); q.quadraticCurveTo(x, y - 18 * k, x + 20 * k, y - 9 * k); q.stroke();
    // kaş: tek tek kıllar
    const [bx, by] = at(s * 0.36, 0.215);
    q.strokeStyle = hex(new THREE.Color(hairColor).multiplyScalar(0.75));
    for (let i = 0; i < 90; i++) {
      const t = Math.random() * 2 - 1;
      const px = bx + t * 30 * k, py = by - (1 - t * t) * 7 * k + (Math.random() - 0.5) * 7 * k * (1 - Math.abs(t) * 0.5) + t * s * 2 * k;
      q.lineWidth = 1.6 * k; q.globalAlpha = 0.85;
      q.beginPath(); q.moveTo(px, py); q.lineTo(px + s * 9 * k, py - 3 * k); q.stroke();
    }
    q.globalAlpha = 1;
    const [nx, ny] = at(s * 0.075, -0.33);
    oval(nx, ny, 4.5 * k, 2.6 * k, 'rgba(70,30,20,.55)');
  }
  // dudaklar
  const [mx, my] = at(0, -0.52);
  const lip = base.clone().multiplyScalar(0.97); lip.g *= 0.76; lip.b *= 0.8;
  q.fillStyle = hex(lip.clone().multiplyScalar(0.85));
  q.beginPath(); q.moveTo(mx - 31 * k, my); q.quadraticCurveTo(mx - 12 * k, my - 12 * k, mx, my - 7 * k);
  q.quadraticCurveTo(mx + 12 * k, my - 12 * k, mx + 31 * k, my); q.closePath(); q.fill();
  q.fillStyle = hex(lip);
  q.beginPath(); q.moveTo(mx - 31 * k, my); q.quadraticCurveTo(mx, my + 20 * k, mx + 31 * k, my); q.closePath(); q.fill();
  q.strokeStyle = 'rgba(80,30,24,.75)'; q.lineWidth = 2 * k;
  q.beginPath(); q.moveTo(mx - 31 * k, my); q.quadraticCurveTo(mx, my + 3 * k, mx + 31 * k, my); q.stroke();
  soft(0, -0.6, 22, 9, '#ffffff', 0.12);

  // saç diplerinin ve sakalın kökleri
  const step = Math.max(2, Math.round(3 * k));
  const roots = new THREE.Color(hairColor).multiplyScalar(0.7);
  for (let X = 0; X < W; X += step) for (let Y = 0; Y < H; Y += step) {
    const n = dir(X, Y);
    const h = hairMask(n, 0.07);
    if (h > 0.02) {
      q.globalAlpha = h * (hair === 0 ? 0.55 + Math.random() * 0.35 : 0.9);
      q.fillStyle = hex(roots); q.fillRect(X, Y, step, step);
    }
    const b = beard ? beardMask(n) : 0;
    if (b > 0.05 && Math.random() < (beard === 2 ? 0.95 : 0.28)) {
      q.globalAlpha = b * (beard === 2 ? 0.85 : 0.3);
      q.fillStyle = hex(roots); q.fillRect(X + Math.random() * step, Y + Math.random() * step, step * 0.7, step * (beard === 2 ? 1.4 : 0.8));
    }
  }
  q.globalAlpha = 1;
  if (beard) { // bıyık
    q.strokeStyle = hex(roots); q.lineWidth = 1.2 * k; q.globalAlpha = beard === 2 ? 0.95 : 0.22;
    for (let i = 0; i < (beard === 2 ? 160 : 60); i++) {
      const t = Math.random() * 2 - 1;
      const x = mx + t * 34 * k, y = my - 14 * k + Math.abs(t) * 8 * k + (Math.random() - 0.5) * 7 * k;
      q.beginPath(); q.moveTo(x, y); q.lineTo(x + t * 6 * k, y + 4 * k); q.stroke();
    }
    q.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Kafa grubunu kurar. hi: yakın plan ayrıntısı. */
export function createHead({ skin, hairColor, hair = 1, beard = 0, face = 0, eye = 0, hi = false }) {
  const head = new THREE.Group();
  const detail = hi ? 1 : 0.7;
  const geo = new THREE.SphereGeometry(1, Math.round(64 * detail), Math.round(48 * detail));
  const pos = geo.attributes.position, n = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).normalize();
    headPoint(n, face, p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  geo.computeVertexNormals();
  const texture = faceTexture({ skin, hairColor, hair, beard, eye: EYES[eye % EYES.length], size: hi ? 1024 : 512 });
  const skinMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.58 });
  const skull = new THREE.Mesh(geo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  const plain = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6 });
  const inner = new THREE.MeshStandardMaterial({ color: new THREE.Color(skin).multiplyScalar(0.62), roughness: 0.7 });
  const width = R * 0.9 * (SHAPES[face] || SHAPES[0]).w;
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0058, 8, 18, Math.PI * 1.7), plain);
    rim.rotation.z = -0.6; rim.scale.y = 1.4;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), inner);
    bowl.scale.set(0.9, 1.35, 0.3);
    ear.add(rim, bowl);
    ear.rotation.y = s * (Math.PI / 2 - 0.28);
    ear.position.set(s * (width + 0.001), -0.004, -0.006);
    head.add(ear);
  }

  if (hair > 0) {
    const mat = hairMaterial(hairColor);
    const mask = hair === 6 ? v => hairMask(v) * Math.max(g(v.x, 0.3), 0.15) : hairMask;
    head.add(shell(face, mask, v => thickness(hair, v), mat, 0, detail, hair === 4 ? 7 : 4));
    // dış tüy katmanı kenarları yumuşatır
    head.add(shell(face, mask, v => thickness(hair, v), hairMaterial(hairColor, true), hair === 4 ? 0.011 : 0.0045, detail * 0.8, hair === 4 ? 8 : 5));
    if (hair === 3) head.add(locks(face, hairMaterial(hairColor), detail));
    if (hair === 5) {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.043, 20, 16), mat);
      bun.position.set(0, 0.115, -0.055); bun.scale.y = 0.82; bun.castShadow = true;
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.006, 8, 20), new THREE.MeshStandardMaterial({ color: '#111111' }));
      band.position.set(0, 0.092, -0.048); band.rotation.x = Math.PI / 2 - 0.45;
      head.add(bun, band);
    }
  }
  if (beard === 2) head.add(shell(face, beardMask, v => 0.0075 + noise(v.x * 2, v.y * 2, v.z * 2) * 0.002, hairMaterial(hairColor, true), 0.002, detail, 7));

  head.userData.disposables = [texture, skinMat, plain, inner];
  return head;
}
