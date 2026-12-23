// Stadyum: çim, çizgiler, kale ve file, tribünler, seyirci, ışıklar, reklam panoları.
import * as THREE from '../../vendor/three.module.js';
import { GOAL_HALF, GOAL_H, NET_D, POST_R } from '../physics.js';

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const AW = 80, AL = 117, PX = 16; // çim alanı: x -40..40, z -6..111
function pitchTexture(night) {
  return canvasTexture(AW * PX, AL * PX, g => {
    for (let i = 0; i < AL / 5.25 + 2; i++) {
      g.fillStyle = i % 2 ? (night ? '#2f7a33' : '#3d8f39') : (night ? '#37883a' : '#48a041');
      g.fillRect(0, (6 + (i - 2) * 5.25) * PX, AW * PX, 5.25 * PX + 1);
    }
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,200,.06)' : 'rgba(0,30,0,.09)';
      g.fillRect(Math.random() * AW * PX, Math.random() * AL * PX, 2, 4);
    }
    const X = x => (x + 40) * PX, Z = z => (z + 6) * PX;
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.fillStyle = '#fff'; g.lineWidth = 0.13 * PX;
    const rect = (x0, z0, x1, z1) => g.strokeRect(X(x0), Z(z0), (x1 - x0) * PX, (z1 - z0) * PX);
    const arc = (x, z, r, a, b) => { g.beginPath(); g.arc(X(x), Z(z), r * PX, a, b); g.stroke(); };
    const dot = (x, z) => { g.beginPath(); g.arc(X(x), Z(z), 0.16 * PX, 0, 7); g.fill(); };
    rect(-34, 0, 34, 105);
    g.beginPath(); g.moveTo(X(-34), Z(52.5)); g.lineTo(X(34), Z(52.5)); g.stroke();
    arc(0, 52.5, 9.15, 0, Math.PI * 2); dot(0, 52.5);
    const a = Math.asin(5.5 / 9.15);
    for (const [line, dir] of [[0, 1], [105, -1]]) {
      rect(-20.16, Math.min(line, line + dir * 16.5), 20.16, Math.max(line, line + dir * 16.5));
      rect(-9.16, Math.min(line, line + dir * 5.5), 9.16, Math.max(line, line + dir * 5.5));
      dot(0, line + dir * 11);
      arc(0, line + dir * 11, 9.15, dir > 0 ? a : Math.PI + a, dir > 0 ? Math.PI - a : Math.PI * 2 - a);
    }
    arc(-34, 0, 1, 0, Math.PI / 2); arc(34, 0, 1, Math.PI / 2, Math.PI);
  });
}

// ---- kale ve dalgalanan file ----
function makeGoal(scene, z, dir, interactive) {
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 });
  const bar = (len, x, y, zz, rx, rz) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(POST_R, POST_R, len, 14), white);
    m.position.set(x, y, zz); m.rotation.set(rx, 0, rz); m.castShadow = true; scene.add(m);
  };
  bar(GOAL_H, -GOAL_HALF, GOAL_H / 2, z, 0, 0);
  bar(GOAL_H, GOAL_HALF, GOAL_H / 2, z, 0, 0);
  bar(GOAL_HALF * 2, 0, GOAL_H, z, 0, Math.PI / 2);
  for (const x of [-GOAL_HALF, GOAL_HALF]) bar(NET_D, x, GOAL_H, z - dir * NET_D / 2, Math.PI / 2, 0);

  const verts = [];
  const sheet = (nu, nv, fn) => {
    for (let i = 0; i <= nu; i++) for (let j = 0; j < nv; j++) verts.push(...fn(i / nu, j / nv), ...fn(i / nu, (j + 1) / nv));
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) verts.push(...fn(i / nu, j / nv), ...fn((i + 1) / nu, j / nv));
  };
  const W = GOAL_HALF * 2, back = z - dir * NET_D;
  sheet(48, 16, (u, v) => [-GOAL_HALF + u * W, v * GOAL_H, back]);
  sheet(48, 12, (u, v) => [-GOAL_HALF + u * W, GOAL_H, z - dir * v * NET_D]);
  for (const x of [-GOAL_HALF, GOAL_HALF]) sheet(12, 16, (u, v) => [x, v * GOAL_H, z - dir * u * NET_D]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const net = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#e8eef5', transparent: true, opacity: 0.55 }));
  net.frustumCulled = false;
  scene.add(net);
  if (!interactive) return null;

  const rest = Float32Array.from(geo.attributes.position.array);
  let waves = [];
  return {
    hit(x, y, zz, speed) { waves.push({ x, y, z: zz, amp: Math.min(0.55, speed * 0.028), t: 0 }); },
    update(dt) {
      if (!waves.length) return;
      for (const w of waves) w.t += dt;
      waves = waves.filter(w => w.t < 1.6);
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const x = rest[i], y = rest[i + 1], zz = rest[i + 2];
        let push = 0;
        for (const w of waves) {
          const d = Math.hypot(x - w.x, y - w.y, zz - w.z);
          push += w.amp * Math.exp(-d * 1.5) * Math.exp(-w.t * 3) * Math.cos(w.t * 17 - d * 3);
        }
        const free = Math.min(1, y * 2);
        p[i] = x + push * free * (Math.abs(x) > GOAL_HALF - 0.01 ? Math.sign(x) : 0);
        p[i + 1] = y + push * free * (y > GOAL_H - 0.01 ? 1 : 0);
        p[i + 2] = zz - push * free * (Math.abs(zz - back) < 0.01 ? 1 : 0);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

const BRANDS = ['ZİRVE ENERJİ', 'BOĞAZ HAVA', 'NOVA TELEKOM', 'ÇINAR SİGORTA', 'ATLAS LASTİK', 'MAVİ SU', 'YILDIZ FORMA', 'KUZEY BANK'];
function adTexture() {
  return canvasTexture(2048, 64, g => {
    const cols = [['#0b2a6f', '#fff'], ['#e10f2a', '#fff'], ['#f4f4f4', '#111'], ['#0c7a43', '#fff'], ['#ffd400', '#111'], ['#111', '#35e0ff']];
    for (let i = 0; i < 8; i++) {
      const [bg, fg] = cols[i % cols.length];
      g.fillStyle = bg; g.fillRect(i * 256, 0, 256, 64);
      g.fillStyle = fg; g.font = '800 28px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(BRANDS[i], i * 256 + 128, 34, 236);
    }
  });
}

export function buildStadium(scene, { level = 2, home, night = true }) {
  const group = new THREE.Group();
  scene.add(group);
  scene.background = canvasTexture(4, 256, g => {
    const gr = g.createLinearGradient(0, 0, 0, 256);
    const stops = night ? ['#050a18', '#14254a', '#2c4570'] : ['#3a7bd5', '#8cc0f0', '#dcecf8'];
    stops.forEach((c, i) => gr.addColorStop(i / 2, c));
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  });
  scene.fog = new THREE.Fog(night ? '#101c36' : '#bcd6ee', 90, 260);

  const grass = new THREE.Mesh(new THREE.PlaneGeometry(AW, AL), new THREE.MeshStandardMaterial({ map: pitchTexture(night), roughness: 0.95 }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, 0, -6 + AL / 2); grass.receiveShadow = true; group.add(grass);
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: '#23302a', roughness: 1 }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(0, -0.03, 50); group.add(outer);

  const net = makeGoal(group, 0, 1, true);
  makeGoal(group, 105, -1, false);

  // köşe bayrakları
  for (const x of [-34, 34]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5), new THREE.MeshStandardMaterial({ color: '#eee' }));
    pole.position.set(x, 0.75, 0); group.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.28), new THREE.MeshBasicMaterial({ color: home.c1, side: THREE.DoubleSide }));
    flag.position.set(x - Math.sign(x) * 0.2, 1.35, 0); group.add(flag);
  }

  // reklam panoları
  const ads = adTexture();
  ads.wrapS = THREE.RepeatWrapping;
  const board = (len, x, z, ry, rep) => {
    const t = ads.clone(); t.repeat.set(rep, 1); t.needsUpdate = true;
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.95, 0.15), [0, 1, 2, 3, 4, 5].map(i =>
      i === 4 ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ color: '#181c22' })));
    m.position.set(x, 0.475, z); m.rotation.y = ry; group.add(m);
  };
  board(76, 0, -4.2, 0, 1.4);
  board(108, -38, 52, Math.PI / 2, 2);
  board(108, 38, 52, -Math.PI / 2, 2);

  // tribünler ve seyirci
  const rows = [6, 12, 19][level - 1];
  const stepD = 0.85, stepH = 0.48;
  const concrete = new THREE.MeshStandardMaterial({ color: night ? '#3a414d' : '#8a919b', roughness: 0.9 });
  const seats = [];
  const stand = (len, cx, cz, ry) => {
    const s = new THREE.Group();
    s.position.set(cx, 0, cz); s.rotation.y = ry; group.add(s);
    for (let r = 0; r < rows; r++) {
      const h = 1.1 + r * stepH;
      const step = new THREE.Mesh(new THREE.BoxGeometry(len, h, stepD), concrete);
      step.position.set(0, h / 2, -r * stepD); step.receiveShadow = false; s.add(step);
      for (let x = -len / 2 + 0.5; x < len / 2 - 0.4; x += 0.62) {
        if (Math.abs(x % 11) < 0.6) continue; // merdiven boşlukları
        if (Math.random() < (level === 1 ? 0.45 : 0.1)) continue;
        const local = new THREE.Vector3(x + (Math.random() - 0.5) * 0.15, h + 0.3, -r * stepD);
        local.applyAxisAngle(new THREE.Vector3(0, 1, 0), ry).add(s.position);
        seats.push(local);
      }
    }
    const top = 1.1 + rows * stepH, depth = rows * stepD;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, top + 1.6, 0.4), new THREE.MeshStandardMaterial({ color: home.c1, roughness: 0.8 }));
    wall.position.set(0, (top + 1.6) / 2, -depth); s.add(wall);
    if (level >= 2) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(len, 0.3, depth * 0.85), new THREE.MeshStandardMaterial({ color: '#1d232d', metalness: 0.4, roughness: 0.6 }));
      roof.position.set(0, top + 3.1, -depth * 0.62); roof.rotation.x = -0.08; s.add(roof);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: night ? '#eaf6ff' : '#cfd6de' }));
      strip.position.set(0, top + 3.0, -depth * 0.2); s.add(strip);
    }
  };
  stand(84, 0, -7.5, 0);
  stand(112, -41.5, 52, Math.PI / 2);
  stand(112, 41.5, 52, -Math.PI / 2);
  stand(84, 0, 114, Math.PI);

  const bodyGeo = new THREE.BoxGeometry(0.4, 0.55, 0.28);
  const headGeo = new THREE.SphereGeometry(0.14, 7, 5);
  const crowd = new THREE.InstancedMesh(bodyGeo, new THREE.MeshLambertMaterial(), seats.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial(), seats.length);
  const skins = ['#e8b894', '#c68d62', '#8a5a3b', '#f2cdb0'];
  const neutral = ['#2b3240', '#d9d9d9', '#39455c', '#6b7280'];
  const color = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const phase = seats.map(() => Math.random() * 6.3);
  seats.forEach((p, i) => {
    const r = Math.random();
    color.set(r < 0.5 ? home.c1 : r < 0.72 ? home.c2 : neutral[Math.floor(Math.random() * 4)]);
    crowd.setColorAt(i, color);
    heads.setColorAt(i, color.set(skins[Math.floor(Math.random() * 4)]));
    crowd.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z));
    heads.setMatrixAt(i, m4.makeTranslation(p.x, p.y + 0.41, p.z));
  });
  crowd.frustumCulled = heads.frustumCulled = false;
  group.add(crowd, heads);

  // ışık direkleri
  if (level >= 2 || night) {
    const pole = new THREE.MeshStandardMaterial({ color: '#59606b' });
    for (const [x, z] of [[-48, -13], [48, -13], [-48, 118], [48, 118]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 26, 8), pole);
      p.position.set(x, 13, z); group.add(p);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 0.4), new THREE.MeshBasicMaterial({ color: night ? '#fffdf0' : '#d7dbe0', fog: false }));
      panel.position.set(x, 27, z); panel.lookAt(0, 0, 52); group.add(panel);
    }
  }

  const hemi = new THREE.HemisphereLight(night ? '#b9cdf5' : '#dceeff', '#2c4a2a', night ? 1.15 : 1.5);
  const sun = new THREE.DirectionalLight(night ? '#f4f7ff' : '#fff1d6', night ? 1.9 : 2.4);
  sun.position.set(14, 30, 26);
  sun.target.position.set(0, 0, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 5, far: 80 });
  sun.shadow.bias = -0.0004;
  const fill = new THREE.DirectionalLight('#9fb8ff', 0.6);
  fill.position.set(-20, 18, -10);
  group.add(hemi, sun, sun.target, fill);

  let excite = 0, t = 0, settled = true;
  return {
    group,
    net,
    cheer(seconds) { excite = seconds; },
    update(dt, focusZ = 14) {
      t += dt;
      // gölge alanı oyunu takip eder
      const z = Math.min(90, Math.max(14, focusZ));
      sun.target.position.z = z;
      sun.position.z = z + 12;
      net.update(dt);
      if (excite <= 0 && settled) return;
      excite -= dt;
      settled = excite <= 0;
      seats.forEach((p, i) => {
        const jump = settled ? 0 : Math.max(0, Math.sin(t * 9 + phase[i])) * 0.34;
        m4.makeTranslation(p.x, p.y + jump, p.z); crowd.setMatrixAt(i, m4);
        m4.makeTranslation(p.x, p.y + jump + 0.41, p.z); heads.setMatrixAt(i, m4);
      });
      crowd.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(group);
      group.traverse(o => {
        o.geometry?.dispose();
        for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
      });
      scene.background?.dispose?.();
    },
  };
}
