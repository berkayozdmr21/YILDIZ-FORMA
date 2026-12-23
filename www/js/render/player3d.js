// İskeletli, yekpare gövdeli 3D futbolcu ve animasyonları. Model +z yönüne bakar.
import * as THREE from '../../vendor/three.module.js';
import { createHead, FACES } from './head3d.js';

export { FACES };
export const SKINS = ['#f1c9ac', '#dfab86', '#c68d62', '#a26c45', '#7a4c30', '#503223'];
export const HAIR_COLORS = ['#17120f', '#3b2417', '#6b4423', '#a9743a', '#d9b56c', '#9c3b1f', '#c9c9c9', '#2f6bd6'];
export const HAIR_STYLES = ['Kazınmış', 'Kısa', 'Yana taralı', 'Uzun', 'Afro', 'Topuz', 'Mohawk'];
export const BEARDS = ['Yok', 'Kirli sakal', 'Tam sakal'];
export const BOOTS = ['#111111', '#f4f4f4', '#ff3b30', '#c6ff00', '#00c2ff', '#ff9500', '#ff2d92'];

const mats = new Map();
function mat(color, rough = 0.75) {
  const key = color + rough;
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough }));
  return mats.get(key);
}
const lum = hex => { const c = new THREE.Color(hex); return 0.3 * c.r + 0.6 * c.g + 0.1 * c.b; };

export function kitTexture(kit, number, name) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const { c1, c2, pattern } = kit;
  g.fillStyle = c1; g.fillRect(0, 0, 512, 256);
  g.fillStyle = c2;
  if (pattern === 's') for (let i = 0; i < 16; i += 2) g.fillRect(i * 32 + 16, 0, 32, 256);
  if (pattern === 'h') for (let i = 1; i < 8; i += 2) g.fillRect(0, i * 34, 512, 34);
  if (pattern === 'y') { g.fillRect(0, 0, 128, 256); g.fillRect(256, 0, 128, 256); }
  if (pattern === 'b') g.fillRect(0, 70, 512, 56);
  if (pattern === 'c') { g.save(); g.lineWidth = 46; g.strokeStyle = c2; g.beginPath(); g.moveTo(-64, 0); g.lineTo(64, 256); g.moveTo(448, 0); g.lineTo(576, 256); g.moveTo(192, 0); g.lineTo(320, 256); g.stroke(); g.restore(); }
  // kumaş kıvrımları ve yan gölgeler
  for (const x of [128, 384]) {
    const gr = g.createLinearGradient(x - 45, 0, x + 45, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - 45, 0, 90, 256);
  }
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.08)'; g.lineWidth = 3 + Math.random() * 4;
    const x = Math.random() * 512, y = 150 + Math.random() * 100;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 20, y - 8, x + 45, y + (Math.random() - 0.5) * 14); g.stroke();
  }
  g.fillStyle = c2; g.fillRect(0, 249, 512, 7);
  if (number != null) {
    const ink = lum(c1) > 0.45 ? '#101418' : '#ffffff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 7;
    g.strokeStyle = ink === '#ffffff' ? '#101418' : '#ffffff';
    g.font = '900 104px Arial Black, Arial';
    g.strokeText(String(number), 256, 134); g.fillStyle = ink; g.fillText(String(number), 256, 134);
    if (name) {
      g.font = '800 28px Arial';
      g.strokeText(name.toLocaleUpperCase('tr'), 256, 62, 160); g.fillText(name.toLocaleUpperCase('tr'), 256, 62, 160);
    }
    g.font = '900 38px Arial Black, Arial';
    g.strokeText(String(number), 478, 92); g.fillText(String(number), 478, 92);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---- iskelet ve gövde yüzeyi ----
function makeSkeleton() {
  const bones = [];
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent?.add(b); bones.push(b); return b; };
  const body = bone(null, 0, 0, 0);
  const hips = bone(body, 0, 0.95, 0);
  const spine = bone(hips, 0, 0.11, 0);
  const chest = bone(spine, 0, 0.2, 0);
  const neck = bone(chest, 0, 0.27, -0.008);
  const head = bone(neck, 0, 0.1, 0.012);
  const arm = s => {
    const shoulder = bone(chest, s * 0.188, 0.18, -0.005);
    const elbow = bone(shoulder, 0, -0.29, 0);
    const wrist = bone(elbow, 0, -0.262, 0);
    return { shoulder, elbow, wrist };
  };
  const leg = s => {
    const hip = bone(hips, s * 0.095, -0.02, 0);
    const knee = bone(hip, 0, -0.43, 0);
    const ankle = bone(knee, 0, -0.43, 0);
    return { hip, knee, ankle };
  };
  const rig = { body, hips, spine, chest, neck, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1) };
  return { bones, rig };
}

/** Halkalardan yumuşak yüzey örer. Halkalar aşağıdan yukarı verilir. */
function loft(out, rings, group, seg, uvRange) {
  const start = out.pos.length / 3;
  rings.forEach((r, k) => {
    const a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)];
    const slope = ((b.rx + b.rz) - (a.rx + a.rz)) / 2 / Math.max(1e-3, b.y - a.y);
    for (let i = 0; i <= seg; i++) {
      const th = i / seg * Math.PI * 2, s = Math.sin(th), c = Math.cos(th);
      out.pos.push(r.x + s * r.rx, r.y, r.z + c * r.rz);
      const n = new THREE.Vector3(s / Math.max(r.rx, 1e-3), 0, c / Math.max(r.rz, 1e-3)).normalize();
      n.y = -slope; n.normalize();
      out.norm.push(n.x, n.y, n.z);
      out.uv.push(i / seg, uvRange ? (r.y - uvRange[0]) / (uvRange[1] - uvRange[0]) : 0);
      const [[b0, w0], [b1, w1] = [0, 0]] = r.w;
      out.skinIndex.push(b0, b1, 0, 0);
      out.skinWeight.push(w0, w1, 0, 0);
    }
  });
  const idx = out.index[group];
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) {
    const a = start + k * (seg + 1) + i, b = a + seg + 1;
    idx.push(a, a + 1, b + 1, a, b + 1, b);
  }
}

const SHIRT = 0, SKIN = 1, SHORTS = 2, SOCK = 3, SLEEVE = 4;

function bodyGeometry(rig, bones, { mass, wide, mus, keeper }) {
  const out = { pos: [], norm: [], uv: [], skinIndex: [], skinWeight: [], index: [[], [], [], [], []] };
  const id = b => bones.indexOf(b);
  const blend = (y, lo, hi, low, high) => {
    const t = Math.min(1, Math.max(0, (y - lo) / (hi - lo)));
    return t <= 0 ? [[id(low), 1]] : t >= 1 ? [[id(high), 1]] : [[id(low), 1 - t], [id(high), t]];
  };
  const ring = (x, y, z, rx, rz, w) => ({ x, y, z, rx, rz, w });

  // gövde
  const trunk = y => y < 1.12 ? blend(y, 0.98, 1.12, rig.hips, rig.spine) : blend(y, 1.18, 1.34, rig.spine, rig.chest);
  const T = ([y, rx, rz, z = 0], fat) => ring(0, y, z, rx * fat, rz * (fat * 0.9 + mus * 0.12 + 0.1), trunk(y));
  const shortsT = [[0.855, 0.02, 0.02], [0.875, 0.142, 0.086], [0.92, 0.168, 0.108, -0.006], [0.985, 0.153, 0.106, -0.006], [1.035, 0.136, 0.095]];
  loft(out, shortsT.map(r => T(r, mass)), SHORTS, 28);
  const shirtT = [[1.015, 0.142, 0.1], [1.06, 0.134, 0.093], [1.13, 0.134, 0.091], [1.2, 0.147, 0.099], [1.27, 0.166, 0.111, 0.004],
    [1.34, 0.174, 0.117, 0.006], [1.4, 0.175, 0.108, 0.002], [1.45, 0.164, 0.094, -0.004], [1.49, 0.128, 0.077, -0.008], [1.52, 0.092, 0.064, -0.01], [1.54, 0.062, 0.058, -0.008]];
  loft(out, shirtT.map((r, i) => T(r, i < 3 ? mass : mass * (1 + mus * 0.2))), SHIRT, 28, [1.015, 1.54]);
  const neckT = [[1.52, 0.063, 0.06], [1.555, 0.051, 0.05], [1.59, 0.047, 0.046], [1.625, 0.043, 0.042]];
  loft(out, neckT.map(([y, rx, rz]) => ring(0, y, -0.012, rx * wide, rz * wide, blend(y, 1.54, 1.63, rig.chest, rig.neck))), SKIN, 20);

  for (const [s, arm, leg] of [[1, rig.armL, rig.legL], [-1, rig.armR, rig.legR]]) {
    // kol
    const armW = y => y > 1.43 ? blend(y, 1.43, 1.5, arm.shoulder, rig.chest) : y > 1.05 ? blend(y, 1.11, 1.2, arm.elbow, arm.shoulder) : [[id(arm.elbow), 1]];
    const A = ([y, r, dx = 0, rz = 1]) => ring(s * (0.188 + dx), y, -0.005, r * wide, r * wide * rz, armW(y));
    loft(out, [[1.285, 0.048, 0.006], [1.34, 0.051, 0.006], [1.4, 0.055, 0.002], [1.445, 0.051, -0.008], [1.475, 0.037, -0.024], [1.49, 0.01, -0.04]].map(A), SLEEVE, 18);
    const armRings = [[0.89, 0.024, 0.005, 0.72], [0.93, 0.024, 0.005, 0.78], [1.0, 0.031, 0.006], [1.07, 0.041, 0.008], [1.12, 0.039, 0.006],
      [1.16, 0.034, 0.005], [1.2, 0.041, 0.005], [1.25, 0.048, 0.006], [1.295, 0.046, 0.006]];
    loft(out, armRings.map(A), keeper ? SLEEVE : SKIN, 18);
    // bacak
    const legW = y => y > 0.87 ? blend(y, 0.87, 0.99, leg.hip, rig.hips) : blend(y, 0.445, 0.555, leg.knee, leg.hip);
    const L = ([y, rx, rz, z = 0, dx = 0]) => ring(s * (0.095 * mass + dx), y, z, rx * wide, rz * wide, legW(y));
    loft(out, [[0.655, 0.074, 0.078, 0, 0.008], [0.7, 0.075, 0.079, 0, 0.006], [0.8, 0.081, 0.088, -0.002], [0.9, 0.072, 0.09, -0.006, -0.004], [0.96, 0.05, 0.076, -0.008, -0.008]].map(L), SHORTS, 22);
    loft(out, [[0.445, 0.049, 0.05], [0.5, 0.047, 0.051, 0.004], [0.545, 0.05, 0.053, 0.002], [0.61, 0.061, 0.066, 0.004], [0.66, 0.061, 0.067, 0.004, 0.004], [0.72, 0.054, 0.06, 0.004, 0.006]].map(L), SKIN, 22);
    loft(out, [[0.055, 0.032, 0.036], [0.11, 0.031, 0.034, -0.002], [0.18, 0.036, 0.039, -0.006], [0.27, 0.05, 0.056, -0.015], [0.34, 0.056, 0.063, -0.017], [0.4, 0.052, 0.055, -0.008], [0.455, 0.052, 0.053]].map(L), SOCK, 22);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(out.norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out.skinIndex, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(out.skinWeight, 4));
  geo.setIndex(out.index.flat());
  let at = 0;
  out.index.forEach((list, m) => { geo.addGroup(at, list.length, m); at += list.length; });
  return geo;
}

function hand(s, material, keeper) {
  const h = new THREE.Group();
  const k = keeper ? 1.3 : 1;
  const add = (geo, x, y, z, sx = 1, sy = 1, sz = 1, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.z = rz; m.castShadow = true; h.add(m); return m;
  };
  add(new THREE.SphereGeometry(0.03, 12, 10), 0, -0.033, 0, 0.55, 1.25, 1.05);
  const finger = new THREE.CapsuleGeometry(0.0072, 0.034, 3, 6);
  for (let i = 0; i < 4; i++) add(finger, -s * 0.006, -0.084 - (i === 1 || i === 2 ? 0.006 : 0), -0.022 + i * 0.0148, 1, 1, 1, -s * 0.28);
  const thumb = add(finger, -s * 0.014, -0.048, 0.031, 1.1, 0.85, 1.1);
  thumb.rotation.x = -0.6;
  h.scale.setScalar(k);
  return h;
}

function boot(color) {
  const b = new THREE.Group();
  const shoe = new THREE.SphereGeometry(1, 20, 14);
  const p = shoe.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const toe = Math.max(0, z);
    y *= 1 - toe * 0.45;
    if (y < -0.45) y = -0.45;
    x *= 1 - Math.max(0, -z) * 0.12;
    p.setXYZ(i, x * 0.048, y * 0.055 - toe * 0.008, z * 0.125);
  }
  shoe.computeVertexNormals();
  const upper = new THREE.Mesh(shoe, mat(color, 0.32));
  upper.position.set(0, -0.022, 0.048); upper.castShadow = true;
  const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.043, 0.155, 4, 12), mat(lum(color) > 0.5 ? '#222831' : '#e8e8e8', 0.5));
  sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, 0.22); sole.position.set(0, -0.05, 0.048);
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.005, 6, 20, Math.PI), mat(lum(color) > 0.5 ? '#111111' : '#ffffff', 0.4));
  stripe.position.set(0, -0.033, 0.02); stripe.scale.y = 0.75;
  b.add(upper, sole, stripe);
  for (const [x, z] of [[-0.025, -0.04], [0.025, -0.04], [-0.027, 0.09], [0.027, 0.09], [0, 0.13]]) {
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.012, 6), mat('#c9ced6', 0.3));
    stud.position.set(x, -0.063, z); b.add(stud);
  }
  return b;
}

export function createPlayer({ kit, shorts, socks, look = {}, number = 9, name = '', keeper = false, hi = false }) {
  const { skin = 2, hair = 1, hairColor = 0, beard = 0, boots = 0, height = 180, weight = 76, muscle = 50, face = 0, eye = 0 } = look;
  const bmi = weight / (height / 100) ** 2;
  const mass = 1 + (bmi - 23) * 0.028;
  const mus = (muscle - 50) / 100;
  const wide = mass * (1 + mus * 0.22);

  const root = new THREE.Group();
  const { bones, rig } = makeSkeleton();
  root.add(rig.body);
  for (const [s, leg, arm] of [[1, rig.legL, rig.armL], [-1, rig.legR, rig.armR]]) {
    leg.hip.position.x = s * 0.095 * mass;
    arm.shoulder.position.x = s * 0.188;
  }

  const shirtM = new THREE.MeshStandardMaterial({ map: kitTexture(kit, number, name), roughness: 0.78 });
  const sleeveM = mat(kit.pattern === 'k' ? kit.c2 : kit.c1, 0.78);
  const skinM = mat(SKINS[skin], 0.58);
  const geometry = bodyGeometry(rig, bones, { mass, wide, mus, keeper });
  const mesh = new THREE.SkinnedMesh(geometry, [shirtM, skinM, mat(shorts, 0.8), mat(socks, 0.85), sleeveM]);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));

  const head = createHead({ skin: SKINS[skin], hairColor: HAIR_COLORS[hairColor], hair, beard, face, eye, hi });
  head.position.set(0, 0.032, 0.004);
  rig.head.add(head);

  // yaka ve kol ağzı
  const trim = mat(kit.c2, 0.7);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.058 * wide, 0.008, 8, 28), trim);
  collar.position.set(0, 0.272, -0.007); collar.rotation.x = Math.PI / 2 + 0.12; rig.chest.add(collar);
  for (const [s, arm] of [[1, rig.armL], [-1, rig.armR]]) {
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.049 * wide, 0.0065, 8, 22), trim);
    cuff.position.set(s * 0.006, -0.155, 0); cuff.rotation.x = Math.PI / 2; arm.shoulder.add(cuff);
    arm.wrist.add(hand(s, keeper ? mat('#f2f4f6', 0.5) : skinM, keeper));
  }
  for (const leg of [rig.legL, rig.legR]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.052 * wide, 0.007, 8, 22), trim);
    band.position.set(0, -0.06, 0); band.rotation.x = Math.PI / 2; leg.knee.add(band);
    leg.ankle.add(boot(BOOTS[boots]));
  }

  root.scale.setScalar(height / 180);
  root.userData = { rig, cycle: Math.random(), breathe: Math.random() * 6, shirtM, head, mesh, prev: null };
  return root;
}

export function disposePlayer(p) {
  const { shirtM, head, mesh } = p.userData;
  shirtM.map.dispose();
  shirtM.dispose();
  for (const d of head.userData.disposables) d.dispose();
  mesh.skeleton.dispose();
  p.traverse(o => o.geometry?.dispose());
}

// ---- animasyon ----
const D = Math.PI / 180;
const clamp01 = v => Math.min(1, Math.max(0, v));
const ease = t => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const keys = (t, list) => {
  if (t <= list[0][0]) return list[0][1];
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) {
    const [a, va] = list[i - 1], [b, vb] = list[i];
    return va + (vb - va) * ease((t - a) / (b - a));
  }
  return list[list.length - 1][1];
};
// bir adım döngüsünün eklem açıları (derece): 0 = ayağın yere değdiği an
const RUN = {
  hip: [[0, 34], [0.14, 10], [0.34, -20], [0.46, -12], [0.66, 38], [0.82, 62], [0.93, 48], [1, 34]],
  knee: [[0, 20], [0.13, 44], [0.32, 20], [0.48, 82], [0.63, 118], [0.8, 82], [0.94, 18], [1, 20]],
  ankle: [[0, -6], [0.14, -14], [0.34, 32], [0.55, 14], [0.8, -6], [1, -6]],
};
const WALK = {
  hip: [[0, 27], [0.3, 2], [0.5, -12], [0.62, -4], [0.82, 27], [1, 27]],
  knee: [[0, 4], [0.14, 18], [0.4, 4], [0.6, 40], [0.73, 62], [0.92, 14], [1, 4]],
  ankle: [[0, -4], [0.1, 6], [0.45, -8], [0.62, 18], [0.8, -2], [1, -4]],
};

function joints(rig) {
  return [rig.body, rig.spine, rig.chest, rig.neck, rig.head, rig.hips,
    rig.armL.shoulder, rig.armL.elbow, rig.armR.shoulder, rig.armR.elbow,
    rig.legL.hip, rig.legL.knee, rig.legL.ankle, rig.legR.hip, rig.legR.knee, rig.legR.ankle];
}

const legReach = l => (0.43 * Math.cos(l.hip.rotation.x) + 0.43 * Math.cos(l.hip.rotation.x + l.knee.rotation.x)) * Math.cos(l.hip.rotation.z);

/**
 * s: {state, st, speed, dir, turn, dt, foot, skill: {id, t, side}, keeper}
 * dir: hızın bakış yönüne göre açısının kosinüsü (geri geri koşu için eksi)
 */
export function animatePlayer(model, s) {
  const u = model.userData;
  const { rig } = u;
  const { body, hips, spine, chest, neck, head, armL, armR, legL, legR } = rig;
  const speed = s.speed || 0, dt = s.dt || 0, t = s.st || 0;
  const all = joints(rig);
  for (const j of all) j.rotation.set(0, 0, 0);
  body.position.set(0, 0, 0);
  u.breathe += dt * 2;

  let fixedHips = null, lift = 0, rate = 30;
  const back = (s.dir ?? 1) < -0.25;
  const run = ease(clamp01((speed - 1.9) / 1.6));
  const sprint = ease(clamp01((speed - 4.8) / 2.4));
  const moving = ease(clamp01((speed - 0.15) / 0.6));
  const cadence = speed < 2.2 ? mix(0.75, 1.05, speed / 2.2) : mix(1.2, 1.85, clamp01((speed - 2.2) / 5));
  if (moving > 0) u.cycle = ((u.cycle + dt * cadence * (back ? -1 : 1)) % 1 + 1) % 1;
  const p = u.cycle;

  // hareketsiz duruş
  const br = Math.sin(u.breathe) * 0.012;
  legL.hip.rotation.set(-5 * D, 0.08, 4 * D); legR.hip.rotation.set(2 * D, -0.08, -4 * D);
  legL.knee.rotation.x = 9 * D; legR.knee.rotation.x = 6 * D;
  legL.ankle.rotation.x = -4 * D; legR.ankle.rotation.x = -8 * D;
  armL.shoulder.rotation.set(0.02, 0, 9 * D + br); armR.shoulder.rotation.set(0.02, 0, -9 * D - br);
  armL.elbow.rotation.x = armR.elbow.rotation.x = -14 * D;
  spine.rotation.x = 2 * D + br; chest.rotation.x = br;
  neck.rotation.x = 2 * D; head.rotation.y = Math.sin(u.breathe * 0.37) * 0.08;

  if (moving > 0) {
    const small = (back ? 0.6 : 1) * moving;
    for (const [leg, off, side] of [[legL, 0, 1], [legR, 0.5, -1]]) {
      const q = (p + off) % 1;
      const get = k => mix(keys(q, WALK[k]), keys(q, RUN[k]) * (k === 'ankle' ? 1 : 0.82 + sprint * 0.3), run);
      leg.hip.rotation.set(mix(leg.hip.rotation.x, -get('hip') * D, small), 0, side * 1.5 * D);
      leg.knee.rotation.x = mix(leg.knee.rotation.x, get('knee') * D * (back ? 0.7 : 1), moving);
      leg.ankle.rotation.x = mix(leg.ankle.rotation.x, get('ankle') * D, moving);
    }
    const swing = Math.cos(p * Math.PI * 2);
    const amp = mix(20, mix(34, 58, sprint), run) * D * small;
    const bend = mix(22, mix(78, 92, sprint), run);
    armL.shoulder.rotation.set(swing * amp + 4 * D, 0, mix(9, 12, run) * D);
    armR.shoulder.rotation.set(-swing * amp + 4 * D, 0, -mix(9, 12, run) * D);
    armL.elbow.rotation.x = -(bend - swing * 20 * run) * D;
    armR.elbow.rotation.x = -(bend + swing * 20 * run) * D;
    const lean = (back ? -4 : mix(5, 9, run) + sprint * 9) * moving;
    spine.rotation.set(lean * 0.65 * D, 0, 0);
    chest.rotation.set(lean * 0.35 * D, swing * mix(6, 11, run) * D, 0);
    hips.rotation.set(sprint * 5 * D, -swing * mix(5, 9, run) * D, Math.sin(p * Math.PI * 4) * 1.5 * D);
    neck.rotation.set(-lean * 0.55 * D, -swing * 3 * D, 0);
    head.rotation.set(0, 0, 0);
    lift = run * (0.012 + sprint * 0.02) * Math.max(0, -Math.cos(Math.PI * 4 * (p - 0.13)));
    body.rotation.z = Math.max(-0.22, Math.min(0.22, -(s.turn || 0) * speed * 0.011)) * moving;
  } else if (s.keeper) {
    legL.hip.rotation.set(-32 * D, 0, 14 * D); legR.hip.rotation.set(-32 * D, 0, -14 * D);
    legL.knee.rotation.x = legR.knee.rotation.x = 52 * D;
    legL.ankle.rotation.x = legR.ankle.rotation.x = -18 * D;
    spine.rotation.x = 20 * D; neck.rotation.x = -14 * D;
    armL.shoulder.rotation.set(-28 * D, 0, 36 * D + br * 3); armR.shoulder.rotation.set(-28 * D, 0, -36 * D - br * 3);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -48 * D;
    lift = Math.abs(Math.sin(u.breathe * 2.3)) * 0.015;
  }

  const right = s.foot !== 'L';
  if (s.skill) {
    rate = 40;
    skillPose(rig, s.skill);
  } else if (s.state === 'kick' || s.state === 'pass') {
    rate = 45;
    const k = right ? legR : legL, o = right ? legL : legR, side = right ? 1 : -1;
    k.hip.rotation.set(keys(t, [[0, 0.72], [0.1, 0.92], [0.19, -0.75], [0.34, -1.35], [0.55, -0.1]]), 0, -side * keys(t, [[0, 0.1], [0.19, -0.12], [0.34, -0.2]]));
    k.knee.rotation.x = keys(t, [[0, 1.55], [0.1, 1.8], [0.19, 0.3], [0.34, 0.12], [0.55, 0.25]]);
    k.ankle.rotation.x = 0.55;
    o.hip.rotation.set(-0.28, 0, side * 0.08); o.knee.rotation.x = 0.42; o.ankle.rotation.x = -0.14;
    spine.rotation.set(keys(t, [[0, 0.08], [0.19, 0.2], [0.4, -0.05]]), 0, side * 0.1);
    chest.rotation.set(0, side * keys(t, [[0, -0.42], [0.3, 0.5], [0.55, 0]]), 0);
    hips.rotation.y = side * keys(t, [[0, -0.2], [0.25, 0.3], [0.55, 0]]);
    (right ? armL : armR).shoulder.rotation.set(keys(t, [[0, -0.5], [0.3, 0.4]]), 0, side * 1.2);
    (right ? armR : armL).shoulder.rotation.set(keys(t, [[0, 0.8], [0.3, -0.4]]), 0, -side * 0.45);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.45;
    neck.rotation.x = 0.3;
  } else if (s.state === 'header') {
    rate = 40;
    const jump = Math.sin(Math.PI * Math.min(1, t / 0.55));
    body.position.y = jump * 0.5;
    spine.rotation.x = keys(t, [[0, -0.28], [0.14, 0.32], [0.55, 0.04]]);
    chest.rotation.x = keys(t, [[0, -0.22], [0.14, 0.22], [0.55, 0]]);
    neck.rotation.x = keys(t, [[0, -0.35], [0.14, 0.45], [0.5, 0]]);
    legL.knee.rotation.x = 1.1 * jump; legR.knee.rotation.x = 0.6 * jump;
    legL.hip.rotation.x = -0.15; legR.hip.rotation.x = 0.2 * jump;
    armL.shoulder.rotation.set(-0.35, 0, 1.15); armR.shoulder.rotation.set(-0.35, 0, -1.15);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.9;
  } else if (s.state === 'tackle') {
    const k = clamp01(t / 0.15);
    fixedHips = 0.95 - k * 0.62; body.rotation.x = -k * 0.6;
    legL.hip.rotation.set(-1.3 * k, 0, 0.05); legL.knee.rotation.x = 0.06; legL.ankle.rotation.x = 0.4;
    legR.hip.rotation.set(-0.45 * k, 0, -0.25); legR.knee.rotation.x = 1.7 * k;
    armL.shoulder.rotation.set(0.8, 0, 1.0); armR.shoulder.rotation.set(1.0, 0, -0.5);
    armR.elbow.rotation.x = -0.3; neck.rotation.x = 0.45 * k;
  } else if (s.state === 'down' || s.state === 'stumble') {
    const depth = s.state === 'down' ? 1 : Math.sin(Math.PI * clamp01(t / 1.1)) * 0.55;
    const k = clamp01(t / 0.35) * depth;
    fixedHips = 0.95 - k * 0.76; body.rotation.x = k * 1.38; body.position.z = -k * 0.35;
    armL.shoulder.rotation.set(-2.3 * k, 0, 0.35); armR.shoulder.rotation.set(-1.9 * k, 0, -0.5);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.6 * k;
    legL.knee.rotation.x = 1.2 * k; legR.knee.rotation.x = 0.45 * k; legL.hip.rotation.x = -0.3 * k;
    neck.rotation.x = -0.5 * k;
  } else if (s.state === 'celebrate') {
    armL.shoulder.rotation.set(-0.15, 0, 2.55 + Math.sin(u.breathe * 5) * 0.16);
    armR.shoulder.rotation.set(-0.15, 0, -2.55 - Math.sin(u.breathe * 5) * 0.16);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.2;
    neck.rotation.x = -0.25; chest.rotation.x = -0.1;
  } else if (s.state === 'slide') {
    fixedHips = 0.5;
    legL.hip.rotation.set(-0.05, 0, 0.16); legR.hip.rotation.set(-0.05, 0, -0.16);
    legL.knee.rotation.x = legR.knee.rotation.x = 2.3;
    spine.rotation.x = -0.2; chest.rotation.x = -0.18; neck.rotation.x = -0.35;
    armL.shoulder.rotation.set(-0.7, 0, 1.7); armR.shoulder.rotation.set(-0.7, 0, -1.7);
  } else if (s.state === 'jump') {
    armL.shoulder.rotation.set(-0.55, 0, -0.12); armR.shoulder.rotation.set(-0.55, 0, 0.12);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.95;
  } else if (s.state === 'dive') {
    rate = 24;
    const k = clamp01(t / 0.2);
    fixedHips = 0.95;
    armL.shoulder.rotation.set(0, 0, 0.5 + 2.45 * k); armR.shoulder.rotation.set(0, 0, -0.5 - 2.45 * k);
    armL.elbow.rotation.x = armR.elbow.rotation.x = -0.1;
    legL.hip.rotation.set(-0.2, 0, 0.14); legR.hip.rotation.set(-0.5, 0, -0.04);
    legL.knee.rotation.x = 0.3; legR.knee.rotation.x = 0.95;
    spine.rotation.set(0, 0, 0); chest.rotation.set(0, 0, 0);
  }

  // önceki kareden yumuşak geçiş
  const a = u.prev && dt > 0 ? 1 - Math.exp(-dt * rate) : 1;
  const prev = u.prev || (u.prev = all.map(() => [0, 0, 0]));
  all.forEach((j, i) => {
    const q = prev[i];
    q[0] = mix(q[0], j.rotation.x, a); q[1] = mix(q[1], j.rotation.y, a); q[2] = mix(q[2], j.rotation.z, a);
    j.rotation.set(q[0], q[1], q[2]);
  });

  // ayaklar yerde kalsın: kalça yüksekliği basan bacağa göre
  const grounded = Math.max(legReach(legL), legReach(legR)) + 0.09;
  u.hipY = mix(u.hipY ?? 0.95, fixedHips ?? grounded + lift, dt > 0 ? 1 - Math.exp(-dt * 30) : 1);
  hips.position.y = u.hipY;
}

/** Çalım hareketleri. t: 0..1, side: +1 sağa, -1 sola. */
function skillPose(rig, { id, t, side }) {
  const { hips, spine, chest, neck, armL, armR, legL, legR } = rig;
  const [near, far] = side > 0 ? [legR, legL] : [legL, legR];
  const arms = (a, b = a) => { armL.shoulder.rotation.set(-0.15, 0, a); armR.shoulder.rotation.set(-0.15, 0, -b); armL.elbow.rotation.x = armR.elbow.rotation.x = -0.6; };
  const bend = k => { for (const l of [legL, legR]) { l.hip.rotation.x = -0.35 * k; l.knee.rotation.x = 0.65 * k; l.ankle.rotation.x = -0.25 * k; } };
  neck.rotation.x = 0.35;
  if (id === 'makas') {
    if (t < 0.64) {
      bend(1);
      const step = (leg, s, u) => {
        const c = Math.sin(Math.PI * clamp01(u));
        leg.hip.rotation.set(-0.35 - c * 0.75, 0, s * (0.05 + Math.sin(Math.PI * 2 * clamp01(u)) * -0.28 + c * 0.42));
        leg.knee.rotation.x = 0.6 + c * 0.25;
      };
      step(legR, -1, t / 0.32); step(legL, 1, (t - 0.32) / 0.32);
      spine.rotation.set(0.25, 0, Math.sin(t * Math.PI / 0.32) * 0.2);
      arms(0.8);
    }
  } else if (id === 'rulet') {
    bend(0.8); arms(1.25);
    far.hip.rotation.x = keys(t, [[0, -0.6], [0.35, 0.1], [0.55, -0.9], [1, 0]]);
    near.hip.rotation.x = keys(t, [[0, 0.1], [0.3, -0.8], [0.6, 0.2], [1, 0]]);
    near.knee.rotation.x = keys(t, [[0, 0.3], [0.3, 0.9], [1, 0.3]]);
    spine.rotation.x = 0.22;
  } else if (id === 'elastiko') {
    bend(0.9);
    const out = side > 0 ? -1 : 1;
    near.hip.rotation.set(-0.6, 0, out * keys(t, [[0, 0.05], [0.33, 0.62], [0.55, -0.45], [1, 0]]));
    near.knee.rotation.x = keys(t, [[0, 0.4], [0.33, 0.25], [0.55, 0.7], [1, 0.4]]);
    spine.rotation.set(0.2, 0, side * keys(t, [[0, 0], [0.33, 0.3], [0.62, -0.32], [1, 0]]));
    arms(1.0);
  } else if (id === 'gokkusagi') {
    const k = keys(t, [[0, 0], [0.14, 1], [0.3, 0]]);
    legR.hip.rotation.x = keys(t, [[0, -0.2], [0.18, 0.95], [0.34, -0.2], [1, -0.3]]);
    legR.knee.rotation.x = keys(t, [[0, 0.4], [0.18, 1.7], [0.36, 0.6]]);
    rig.body.position.y = 0.16 * k;
    if (t < 0.34) { legL.hip.rotation.x = -0.15 * k; legL.knee.rotation.x = 0.55 * k; spine.rotation.x = 0.3 * k; arms(1.1); }
    neck.rotation.x = t > 0.3 && t < 0.8 ? -0.45 : 0.3;
  } else if (id === 'besik') {
    if (t < 0.3) {
      bend(0.6);
      near.hip.rotation.x = keys(t, [[0, 0.3], [0.16, -0.75], [0.3, -0.3]]);
      near.knee.rotation.x = 0.2; near.ankle.rotation.x = 0.55;
      arms(0.8);
    } else spine.rotation.z = side * 0.18;
  } else if (id === 'taban') {
    bend(0.7); arms(0.95);
    near.hip.rotation.x = keys(t, [[0, -0.7], [0.18, -0.95], [0.42, 0.15], [1, -0.2]]);
    near.knee.rotation.x = keys(t, [[0, 0.5], [0.18, 0.45], [0.42, 1.3], [1, 0.4]]);
    chest.rotation.y = -side * keys(t, [[0, 0], [0.4, 0.1], [0.65, 0.6], [1, 0]]);
    spine.rotation.x = 0.2;
  } else if (id === 'feyk') {
    if (t < 0.48) {
      bend(0.5);
      near.hip.rotation.x = keys(t, [[0, 0.2], [0.3, 1.0], [0.48, -0.15]]);
      near.knee.rotation.x = keys(t, [[0, 0.5], [0.3, 1.8], [0.48, 0.5]]);
      chest.rotation.y = side * keys(t, [[0, 0], [0.3, -0.5], [0.48, 0]]);
      armL.shoulder.rotation.set(-0.4, 0, side > 0 ? 1.4 : 0.4); armR.shoulder.rotation.set(-0.4, 0, side > 0 ? -0.4 : -1.4);
    } else spine.rotation.z = -side * 0.22;
  }
  hips.rotation.x = 0.06;
}
