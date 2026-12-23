// Tek WebGL sahnesi: maç görünümü, tekrar gösterimi ve karakter önizlemesi.
import * as THREE from '../../vendor/three.module.js';
import { buildStadium } from './stadium.js';
import { createPlayer, animatePlayer, disposePlayer } from './player3d.js';
import { BALL_R, predict, kick, cloneBall } from '../physics.js';

function ballTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f7f4'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#15181d';
  const patch = (x, y, r) => {
    const sx = 1 / Math.max(0.3, Math.sin(y / 256 * Math.PI));
    g.beginPath();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; g.lineTo(x + Math.cos(a) * r * sx, y + Math.sin(a) * r); }
    g.fill();
  };
  patch(256, 8, 20); patch(256, 248, 20);
  for (let i = 0; i < 5; i++) { patch(i * 102.4 + 30, 85, 25); patch(i * 102.4 + 81, 171, 25); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const kitsClash = (a, b) => {
  const x = new THREE.Color(a), y = new THREE.Color(b);
  return Math.hypot(x.r - y.r, x.g - y.g, x.b - y.b) < 0.35;
};

export class Scene3D {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(52, 1, 0.1, 600);
    this.camPos = new THREE.Vector3(0, 6, 40);
    this.camLook = new THREE.Vector3(0, 1, 0);
    this.models = [];
    this.stadium = null;

    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R * 1.12, 28, 20), new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.4 }));
    this.ball.castShadow = true;
    this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.17, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.35, depthWrite: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.55, 32), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.9, depthWrite: false }));
    this.marker.rotation.x = -Math.PI / 2;
    this.landing = this.marker.clone();
    this.landing.material = new THREE.MeshBasicMaterial({ color: '#ff5a36', transparent: true, opacity: 0.8, depthWrite: false });
    const dotM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.85 });
    this.dots = Array.from({ length: 16 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), dotM));
    for (const o of [this.ball, this.blob, this.marker, this.landing, ...this.dots]) this.scene.add(o);
    this.resize();
  }

  resize() {
    const el = this.renderer.domElement;
    const w = el.clientWidth || window.innerWidth, h = el.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 58 : 45;
    this.camera.updateProjectionMatrix();
  }

  clear() {
    for (const m of this.models) { this.scene.remove(m); disposePlayer(m); }
    this.models = [];
    this.stadium?.dispose();
    this.stadium = null;
    this.preview && (this.preview.visible = false);
    for (const o of [this.ball, this.blob, this.marker, this.landing, ...this.dots]) o.visible = false;
  }

  setupStadium({ level, home, night }) {
    this.clear();
    this.disposePreview();
    this.stadium = buildStadium(this.scene, { level, home, night });
  }

  /** Pozisyonlar arasında sahayı boşaltır. */
  clearActors() {
    for (const m of this.models) { this.scene.remove(m); disposePlayer(m); }
    this.models = [];
    for (const o of [this.ball, this.blob, this.marker, this.landing, ...this.dots]) o.visible = false;
  }

  /** Yeni pozisyon için oyuncu modellerini kurar. */
  setupMoment(moment, { myTeam, oppTeam, myLook, myNumber, myName }) {
    for (const m of this.models) { this.scene.remove(m); disposePlayer(m); }
    const clash = kitsClash(myTeam.c1, oppTeam.c1);
    const oppKit = clash ? { c1: kitsClash(myTeam.c1, '#f2f2f2') ? '#1d2430' : '#f2f2f2', c2: oppTeam.c1, pattern: 'b' } : oppTeam;
    let n = 2;
    this.models = moment.ents.map(e => {
      const mine = e.role === 'me' || e.role === 'mate';
      const gk = e.role === 'gk';
      const rnd = k => Math.floor(Math.random() * k);
      const look = e.role === 'me' ? myLook : {
        skin: rnd(6), hair: rnd(7), hairColor: rnd(5), beard: rnd(3), boots: rnd(7), face: rnd(4), eye: rnd(5),
        height: Math.round(e.h * 100), weight: Math.round(70 + Math.random() * 14), muscle: 40 + rnd(35),
      };
      const kit = gk ? { c1: kitsClash(myTeam.c1, '#d7ff3a') ? '#ff7a1a' : '#d7ff3a', c2: '#111111', pattern: 'd' } : mine ? myTeam : oppKit;
      let number = e.role === 'me' ? myNumber : gk ? 1 : n++;
      if (e.role !== 'me' && number === myNumber) number = n++;
      const model = createPlayer({
        kit, look, number, keeper: gk, name: e.role === 'me' ? myName : '',
        shorts: gk ? '#16181d' : kit.pattern === 'd' || kit.pattern === 'h' ? kit.c1 : kit.c2,
        socks: gk ? kit.c1 : kit.c1,
      });
      this.scene.add(model);
      return model;
    });
    this.landing.visible = !!moment.landing && moment.type !== 'midfield';
    if (moment.landing) this.landing.position.set(moment.landing.x, 0.02, moment.landing.z);
    this.snapCamera(moment);
  }

  cameraGoal(m) {
    const b = m.ball.p, me = m.me;
    const portrait = this.camera.aspect < 0.8;
    let px, py, pz, lx, ly, lz;
    if (m.flip && !(m.result && m.scorer)) {
      // savunma: kendi kalemizin tarafından sahaya bakış
      const t = m.type === 'clear' ? m.landing : { x: (me.x + b.x) / 2, z: Math.max(me.z + 7, Math.min(b.z, me.z + 14)) };
      px = (me.x + t.x) / 2;
      pz = Math.min(me.z, t.z) - (portrait ? 12 : 10);
      py = m.type === 'clear' ? 8.6 : 7;
      lx = px + (b.x - px) * (m.type === 'clear' ? 0.12 : 0.4);
      ly = 0.6;
      lz = t.z + (m.type === 'clear' ? 3 : 1);
      return [new THREE.Vector3(px, py, pz), new THREE.Vector3(lx, ly, lz)];
    }
    if (m.result && m.scorer) {
      const s = m.scorer;
      px = s.x * 0.8; py = 2.4; pz = s.z + 8.5; lx = s.x; ly = 1; lz = s.z;
    } else {
      // kamera yalnız kaleye giden şutu takip eder; paslarda ve seken topta oyunu gösterir
      const flying = m.shot && !m.owner && !m.shot.cross && !m.shot.loose && !m.shot.mate && !m.shot.to && !m.shot.clearance && !m.threatened && m.type !== 'midfield' && m.shot.by.role !== 'gk';
      const fz = flying ? Math.max(b.z, 9) : Math.max(me.z, b.z);
      const fx = flying ? b.x : (me.x + b.x) / 2;
      const set = m.setPiece ?? (m.type === 'penalty' || m.type === 'freekick');
      const back = set ? 7.5 : portrait ? 11 : 9.5;
      px = fx * (set ? 1.18 : 1.05); pz = fz + back; py = set ? 3.1 : 5.6 + Math.min(2, fz * 0.04);
      lx = fx * (set || flying ? 0.45 : 0.8); ly = 0.6; lz = Math.max(0, fz - (set ? 11 : 13));
      if (flying) { px = (px + this.camPos.x) / 2; lx = b.x * 0.7; lz = Math.max(0, b.z - 8); ly = 0.5 + b.y * 0.3; }
      // top ve oyuncu yanlara açıldıysa ikisi de görünene kadar geri çekil
      if (!set && !flying && !(m.shot?.cross || m.crossT > 0)) {
        const spread = Math.abs(me.x - b.x);
        const extra = Math.min(22, Math.max(0, spread * (portrait ? 2.1 : 0.9) - back + 2));
        const wide = Math.min(1, extra / 6);
        px += (fx - px) * wide; lx += (fx - lx) * wide;
        pz += extra; py += extra * 0.38;
      }
      if (m.type === 'cross' && !flying && (m.crossT > 0 || m.shot?.cross)) {
        // oyuncu ve topun düşeceği halka birlikte görünsün
        const mid = (me.x + m.landing.x) / 2;
        px = mid; pz = Math.max(me.z, 14) + (portrait ? 14 : 11); py = 8.5; lx = mid + (b.x - mid) * 0.08; lz = m.landing.z - 2;
      }
    }
    return [new THREE.Vector3(px, py, pz), new THREE.Vector3(lx, ly, lz)];
  }

  snapCamera(m) { const [p, l] = this.cameraGoal(m); this.camPos.copy(p); this.camLook.copy(l); }

  /** Anlık durumu modellere uygular. */
  sync(m, dt, foot) {
    m.ents.forEach((e, i) => {
      const model = this.models[i];
      if (!model) return;
      model.position.set(e.x, e.y, e.z);
      const skill = e.skill && { id: e.skill.id, t: Math.min(1, e.skill.t), side: e.skill.side };
      model.rotation.set(0, Math.PI - e.heading - (e.skill?.spin || 0), 0);
      if (e.role === 'gk' && e.dive) model.rotation.z = -e.dive.dir * (e.dive.angle || 0);
      const u = model.userData, speed = Math.hypot(e.vx, e.vz);
      const last = u.heading ?? e.heading;
      const rate = dt > 0 ? Math.atan2(Math.sin(e.heading - last), Math.cos(e.heading - last)) / dt : 0;
      u.heading = e.heading;
      u.turn = (u.turn || 0) + (rate - (u.turn || 0)) * Math.min(1, dt * 8);
      const dir = speed > 0.2 ? (Math.sin(e.heading) * e.vx - Math.cos(e.heading) * e.vz) / speed : 1;
      animatePlayer(model, {
        state: e.state, st: e.st, dt, speed, dir, turn: u.turn, skill,
        foot: e.role === 'me' ? foot : 'R', keeper: e.role === 'gk',
      });
    });
    this.placeBall(m.ball.p, m.ball.w, dt);
    this.marker.visible = !m.result;
    if (m.type === 'cross' && !(m.crossT > 0 || m.shot?.cross)) this.landing.visible = false;
    this.marker.position.set(m.me.x, 0.025, m.me.z);
    this.marker.material.opacity = m.canKick ? 0.95 : 0.4;
    if (m.result) this.landing.visible = false;
  }

  placeBall(p, w, dt) {
    this.ball.visible = this.blob.visible = true;
    this.ball.position.set(p.x, p.y, p.z);
    if (w) {
      const s = Math.hypot(w.x, w.y, w.z);
      if (s > 0.01) this.ball.rotateOnWorldAxis(new THREE.Vector3(w.x / s, w.y / s, w.z / s), s * dt);
    }
    this.blob.position.set(p.x, 0.012, p.z);
    this.blob.material.opacity = Math.max(0.08, 0.42 - p.y * 0.1);
  }

  showAim(moment, aim) {
    for (const d of this.dots) d.visible = false;
    if (!aim) return;
    const ball = cloneBall(moment.ball);
    kick(ball, { ...aim, shotPower: moment.stats.guc, curveSkill: moment.stats.falso });
    // görüş yeteneği arttıkça çizgi uzar
    const len = 0.22 + (moment.stats.pas + moment.stats.sut) / 200 * 0.3;
    const path = predict(ball, len);
    this.dots.forEach((d, i) => {
      const pt = path[Math.floor((i + 1) / this.dots.length * (path.length - 1))];
      if (!pt) return;
      d.visible = true; d.position.set(pt.x, pt.y, pt.z);
      d.scale.setScalar(1 - i / 22);
    });
  }

  updateCamera(m, dt) {
    const [p, l] = this.cameraGoal(m);
    const k = 1 - Math.exp(-dt * 4.2);
    this.camPos.lerp(p, k); this.camLook.lerp(l, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  /** Gol tekrarı: kale arkasından çapraz, ağır çekim. */
  replayCamera(ball, side, dt) {
    const target = new THREE.Vector3(side * 4.6, 2.9, -5.8);
    this.camPos.lerp(target, 1 - Math.exp(-dt * 6));
    this.camLook.lerp(new THREE.Vector3(ball.x * 0.6, 0.5 + ball.y * 0.4, Math.min(ball.z, 16) * 0.45 + 1), 1 - Math.exp(-dt * 8));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  render(dt) {
    this.stadium?.update(dt, this.camLook.z);
    this.renderer.render(this.scene, this.camera);
  }

  // ---- karakter önizlemesi ----
  showPreview({ team, look, number, name }) {
    this.clear();
    if (!this.previewSet) {
      this.camPos.set(0, 1.25, 4.3);
      this.camLook.set(0, 0.28, 0);
      const set = new THREE.Group();
      const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), new THREE.MeshStandardMaterial({ color: '#1f5c3a', roughness: 0.9 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.14, 64), new THREE.MeshBasicMaterial({ color: '#ffd23f' }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002;
      const key = new THREE.DirectionalLight('#fff', 2.4); key.position.set(2.5, 4, 3); key.castShadow = true;
      const rim = new THREE.DirectionalLight('#7fb0ff', 1.8); rim.position.set(-3, 2, -3);
      const front = new THREE.DirectionalLight('#ffe9d6', 0.8); front.position.set(-0.5, 1.4, 4);
      set.add(floor, ring, key, rim, front, new THREE.HemisphereLight('#cfe0ff', '#4a3a34', 1.25));
      this.previewSet = set;
      this.scene.add(set);
    }
    this.scene.background = new THREE.Color('#0d1526');
    this.scene.fog = null;
    this.previewYaw ??= 0.35;
    this.disposeModel();
    this.preview = createPlayer({ kit: team, look, number, name, shorts: team.c2, socks: team.c1, hi: true });
    this.previewHeight = (look.height || 180) / 180;
    this.scene.add(this.preview);
  }

  disposeModel() {
    if (!this.preview) return;
    this.scene.remove(this.preview);
    disposePlayer(this.preview);
    this.preview = null;
  }

  disposePreview() {
    this.disposeModel();
    if (this.previewSet) { this.scene.remove(this.previewSet); this.previewSet = null; }
  }

  renderPreview(dt) {
    if (!this.preview) return;
    this.preview.rotation.y = this.previewYaw;
    animatePlayer(this.preview, { state: 'idle', dt, speed: 0 });
    // model ekranın üst yarısında kalsın, alt yarı ayar paneline ait
    const face = this.previewFocus === 'face', h = this.previewHeight;
    const pos = face ? new THREE.Vector3(0, 1.69 * h, 0.9) : new THREE.Vector3(0, 1.25, 4.3);
    const look = face ? new THREE.Vector3(0, 1.69 * h - 0.24, 0) : new THREE.Vector3(0, 0.28, 0);
    const k = dt > 0 ? 1 - Math.exp(-dt * 7) : 1;
    this.camPos.lerp(pos, k); this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.renderer.render(this.scene, this.camera);
  }
}
