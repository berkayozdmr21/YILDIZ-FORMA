// Maç anı (pozisyon) simülasyonu. Çizimden bağımsızdır; render bu durumu okur.
import { BALL_R, GOAL_HALF, createBall, cloneBall, stepBall, predict, kick, speedOf } from './physics.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const headingTo = (dx, dz) => Math.atan2(dx, -dz); // 0 = kaleye (-z)


const smooth = t => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// Çalımlar. move: oyuncunun hızı [ileri, sağa], ball: topun oyuncuya göre yeri [ileri, sağa, yükseklik].
// d: çalımın yönü (+1 sağ, -1 sol)
export const SKILLS = {
  makas: { name: 'Makas', dur: 0.95,
    move: (t, d) => t < 0.62 ? [1.3, 0] : [6, 3.4 * d],
    ball: (t, d) => t < 0.62 ? [0.55, 0, 0] : [0.55 + (t - 0.62) * 0.9, (t - 0.62) * 1.3 * d, 0] },
  rulet: { name: 'Rulet', dur: 0.85, spin: (t, d) => smooth(t) * Math.PI * 2 * d,
    move: (t, d) => [3.4, Math.sin(Math.PI * t) * 1.8 * d],
    ball: (t, d) => [0.48 * Math.cos(Math.PI * 2 * smooth(t)), 0.48 * Math.sin(Math.PI * 2 * smooth(t)) * d, 0] },
  elastiko: { name: 'Elastiko', dur: 0.72,
    move: (t, d) => t < 0.36 ? [1.4, -1.8 * d] : [4.6, 4.8 * d],
    ball: (t, d) => [0.58, (t < 0.36 ? -0.55 * smooth(t / 0.36) : -0.55 + 1.15 * smooth((t - 0.36) / 0.24)) * d, 0] },
  gokkusagi: { name: 'Gökkuşağı', dur: 1.15, air: [0.18, 0.95],
    move: t => t < 0.24 ? [1.2, 0] : [6.2, 0],
    ball: t => {
      if (t < 0.18) return [-0.3 * smooth(t / 0.18) + 0.45 * (1 - smooth(t / 0.18)), 0, 0.1 * t];
      const u = (t - 0.18) / 0.82;
      return [-0.3 + u * 0.9 + Math.sin(Math.PI * u) * 1.7, 0, Math.sin(Math.PI * u) * 3];
    } },
  besik: { name: 'Beşik arası', dur: 0.85, air: [0.15, 0.85],
    move: (t, d) => t < 0.25 ? [1.6, 0] : [6.4, Math.sin(Math.PI * 2 * (t - 0.25) / 0.75) * 3.4 * d],
    ball: t => [0.55 + (t < 0.15 ? 0 : Math.sin(Math.PI * (t - 0.15) / 0.85) * 2.3), 0, 0] },
  taban: { name: 'Taban çekişi', dur: 0.85,
    move: (t, d) => t < 0.42 ? [-1.7, 0] : [3, 5 * d],
    ball: (t, d) => t < 0.42 ? [0.65 - 0.75 * smooth(t / 0.42), 0, 0.02] : [-0.1 + 0.65 * smooth((t - 0.42) / 0.3), 0.55 * smooth((t - 0.42) / 0.3) * d, 0] },
  feyk: { name: 'Şut feyki', dur: 0.82,
    move: (t, d) => t < 0.46 ? [0.7, 0] : [3.4, 5.6 * d],
    ball: (t, d) => [0.58, t < 0.46 ? 0 : 0.5 * smooth((t - 0.46) / 0.25) * d, 0] },
};

export const MOMENT_NAMES = {
  run: 'Hücum', through: 'Asist fırsatı', freekick: 'Frikik', penalty: 'Penaltı', cross: 'Orta geliyor',
};

export class Moment {
  constructor({ type, stats, height = 180, foot = 'R', oppStr = 70, teamStr = 70, stamina = 100, rng = Math.random }) {
    this.type = type;
    this.stats = stats;
    this.foot = foot;
    this.oppStr = oppStr;
    this.teamStr = teamStr;
    this.stamina = stamina;
    this.rng = rng;
    this.time = 0;
    this.events = [];
    this.result = null;
    this.endT = 0;
    this.owner = null;
    this.shot = null;       // topa son vuruş bilgisi
    this.pending = null;    // geri savurma sırasında bekleyen vuruş
    this.looseT = 0;
    this.wantBall = -9;       // pas istendiği an
    this.taken = false;      // duran top kullanıldı mı
    this.ents = [];
    this.aimSide = this.rng() < 0.5 ? -1 : 1;
    this.ball = createBall(0, 25);
    this.me = this.add('me', 0, 26, { h: height / 100 });
    this.gk = this.add('gk', 0, 1, { h: 1.9, heading: Math.PI, str: oppStr });
    this.mates = [];
    this.defs = [];
    this['setup_' + type]();
  }

  rand(a, b) { return a + this.rng() * (b - a); }
  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) / 0.5; }

  add(role, x, z, extra = {}) {
    const e = {
      id: this.ents.length, role, x, z, y: 0, vx: 0, vz: 0, heading: role === 'me' || role === 'mate' ? 0 : Math.PI,
      state: 'idle', st: 0, h: this.rand(1.74, 1.9), cool: 0, noCtl: 0, str: this.oppStr, dive: null, ...extra,
    };
    this.ents.push(e);
    return e;
  }
  addMate(x, z, extra) { const e = this.add('mate', x, z, { str: this.teamStr, ...extra }); this.mates.push(e); return e; }
  addDef(x, z, job, extra) { const e = this.add('def', x, z, { job, ...extra }); this.defs.push(e); return e; }

  give(ball_x, ball_z) {
    this.ball = createBall(ball_x, ball_z);
    this.owner = this.me;
    this.me.x = ball_x; this.me.z = ball_z + 0.55;
  }

  setup_run() {
    const x = this.rand(-13, 13), z = this.rand(22, 29);
    this.give(x, z);
    this.me.heading = headingTo(-x, -z);
    this.addDef(x * 0.75 + this.rand(-2, 2), z - this.rand(6, 9), 'press');
    this.addDef(this.rand(-6, 6), this.rand(11, 14), 'cover', { off: (this.rng() < 0.5 ? -1 : 1) * this.rand(1, 2.6) });
    const side = x > 0 ? -1 : 1;
    const m = this.addMate(side * this.rand(6, 13), z - this.rand(2, 6), { run: { x: side * this.rand(3, 8), z: this.rand(8, 12) } });
    this.addDef(m.x * 0.8, m.z - 3, 'mark', { mark: m });
  }

  setup_through() {
    const x = this.rand(-9, 9), z = this.rand(31, 36);
    this.give(x, z);
    const line = this.rand(18, 21);
    const side = this.rng() < 0.5 ? -1 : 1;
    const m = this.addMate(side * this.rand(5, 10), line + this.rand(0.8, 2), { run: { x: side * this.rand(2, 6), z: 8 } });
    this.addDef(x * 0.6, z - this.rand(6, 8), 'press');
    this.addDef(m.x * 0.7, line, 'mark', { mark: m });
    this.addDef(-side * this.rand(2, 7), line + this.rand(-0.5, 0.5), 'cover');
    this.addMate(-side * this.rand(11, 17), line + this.rand(2, 5), { run: { x: -side * 9, z: 13 } });
  }

  setup_freekick() {
    const x = this.rand(-12, 12), z = this.rand(18, 26);
    this.ball = createBall(x, z);
    this.owner = null;
    const a = headingTo(-x, -z);
    this.me.x = x - Math.sin(a) * 2.6 - (this.foot === 'R' ? 0.9 : -0.9);
    this.me.z = z + Math.cos(a) * 2.6;
    this.me.heading = headingTo(x - this.me.x, z - this.me.z);
    // baraj yakın direği kapatır
    const near = x >= 0 ? GOAL_HALF - 0.3 : -GOAL_HALF + 0.3;
    const wa = headingTo(near - x, -z);
    const cx = x + Math.sin(wa) * 9.15, cz = z - Math.cos(wa) * 9.15;
    const inward = x >= 0 ? -1 : 1;
    for (let i = 0; i < 4; i++) {
      this.addDef(cx + inward * Math.cos(wa) * i * 0.55, cz + inward * Math.sin(wa) * i * 0.55, 'wall',
        { heading: headingTo(x - cx, z - cz) });
    }
    this.gk.x = x >= 0 ? -1.2 : 1.2;
    this.gk.z = 0.6;
    this.addMate(x + (x >= 0 ? -2.2 : 2.2), z + 1.4);
  }

  setup_penalty() {
    this.ball = createBall(0, 11);
    this.owner = null;
    this.me.x = this.foot === 'R' ? -1.5 : 1.5; this.me.z = 13.6;
    this.me.heading = headingTo(-this.me.x, 11 - this.me.z);
    this.gk.x = 0; this.gk.z = 0.15;
    for (let i = 0; i < 3; i++) this.addDef(-9 + i * 8 + this.rand(-1, 1), 19.5 + this.rand(0, 2), 'wait');
    for (let i = 0; i < 2; i++) this.addMate(-5 + i * 11, 20 + this.rand(0, 2));
  }

  setup_cross() {
    const side = this.rng() < 0.5 ? -1 : 1;
    const x = this.rand(-4, 4);
    this.me.x = x; this.me.z = this.rand(14, 17);
    const winger = this.addMate(side * 24, this.rand(9, 14), { heading: -side * Math.PI / 2 });
    this.ball = createBall(winger.x - side * 0.6, winger.z);
    this.owner = winger;
    this.winger = winger;
    this.crossT = 1.1;
    this.landing = { x: this.rand(-4.5, 4.5), z: this.rand(7, 11.5) };
    this.addDef(this.landing.x + this.rand(-2, 2), this.landing.z - this.rand(0.5, 2), 'cover');
    this.addDef(x + this.rand(-2.5, 2.5), this.me.z - this.rand(2, 3.5), 'mark', { mark: this.me });
  }

  // ---- oyuncu girdileri ----
  /** Frikik / penaltı henüz kullanılmadı. */
  get setPiece() { return !this.taken && (this.type === 'freekick' || this.type === 'penalty'); }
  /** Hücum sahnesi: top ölene ya da savunma uzaklaştırana kadar sürer. */
  get attack() { return true; }

  get canKick() {
    if (this.result || this.pending || this.shot?.by === this.me && this.ball.t < 0.6) return false;
    if (this.setPiece) return true;
    if (this.me.state === 'down') return false;
    if (this.me.skill && this.ball.p.y > 0.45) return false;
    if (this.owner === this.me) return true;
    return this.owner === null && !this.holder && dist(this.me, this.ball.p) < 1.9 && this.ball.p.y < this.me.h + 0.75;
  }

  get canMove() { return !this.result && !this.setPiece; }

  nearestDefDist() {
    return this.defs.reduce((m, d) => Math.min(m, dist(d, this.me)), 99);
  }

  /** aim: {yaw, power, contactX, contactY, curve} */
  shoot(aim) {
    if (!this.canKick) return false;
    const s = this.stats;
    const setPiece = this.setPiece;
    const air = !setPiece && this.owner !== this.me && this.ball.p.y > 0.45;
    const header = air && this.ball.p.y > this.me.h * 0.72;
    const skill = header ? s.kafa : s.sut;
    const pressure = setPiece ? 0 : clamp(1 - (this.nearestDefDist() - 0.8) / 3, 0, 1);
    const tired = 1 + clamp((40 - this.stamina) / 60, 0, 0.6);
    const running = Math.hypot(this.me.vx, this.me.vz) > 5.5 ? 1.3 : 1;
    const err = (1 - skill / 115) * 0.075 * (1 + pressure * 0.8) * tired * running * (air ? 1.9 : 1) * (0.55 + aim.power * 0.8) * (aim.loose || 1);
    const p = {
      ...aim,
      yaw: aim.yaw + this.gauss() * err,
      power: clamp(aim.power + this.gauss() * err * 0.8, 0.05, 1),
      contactY: clamp(aim.contactY + this.gauss() * err * 2.2, -1, 1),
      shotPower: header ? s.kafa * 0.3 : s.guc,
      curveSkill: header ? 0 : s.falso,
    };
    // tuşla vuruşta yükseklik de sapar (frikikte baraj ve üst direk için)
    if (aim.loose) p.lift = (p.lift || 0) + this.gauss() * err * (this.type === 'freekick' ? 55 : 30);
    if (header) { p.curve = 0; p.contactX = 0; p.contactY = Math.max(0, p.contactY); }
    this.me.skill = null;
    // düğmeden gelen vuruş alıcısını kendisi söyler, kaydırmada yönden bulunur
    const mate = setPiece && this.type === 'penalty' ? null : aim.to !== undefined ? aim.to : this.passTarget(aim);
    if (mate) this.tunePass(p, mate);
    this.pending = { t: header || air ? 0.02 : 0.14, p, mate, header, rawYaw: aim.yaw };
    this.me.state = header ? 'header' : 'kick';
    this.me.st = 0;
    this.me.heading = p.yaw;
    return true;
  }

  passTarget(aim) {
    let best = null, bestA = 0.21;
    for (const m of this.mates) {
      const d = dist(m, this.ball.p);
      if (d < 4) continue;
      const lead = d / 16;
      const a = Math.abs(wrap(headingTo(m.x + m.vx * lead - this.ball.p.x, m.z + m.vz * lead - this.ball.p.z) - aim.yaw));
      if (a < bestA) { bestA = a; best = m; }
    }
    if (!best) return null;
    const b = this.ball.p;
    const l = headingTo(-GOAL_HALF - b.x, -b.z), r = headingTo(GOAL_HALF - b.x, -b.z);
    const atGoal = aim.yaw > l && aim.yaw < r && aim.power > 0.55;
    return atGoal ? null : best;
  }

  tunePass(p, m) {
    const b = this.ball.p, help = clamp(this.stats.pas / 120, 0.25, 0.85);
    let t = dist(m, b) / 15;
    const tx = m.x + m.vx * t, tz = m.z + m.vz * t;
    const d = Math.hypot(tx - b.x, tz - b.z);
    p.yaw += wrap(headingTo(tx - b.x, tz - b.z) - p.yaw) * help;
    const lofted = p.contactY < -0.55;
    const want = lofted ? 10 + d * 0.42 : 8 + d * 0.62;
    const top = 17 + 17 * (p.shotPower / 100);
    p.power += (clamp((want - 7) / (top - 7), 0.08, 1) - p.power) * help;
    if (!lofted) { p.contactY = Math.max(p.contactY, 0.05); p.lift = -2; }
  }

  // ---- vuruş düğmesi ----
  get kickKind() { return 'shot'; }
  /** Sahipli ve yerdeki topta güç doldurulur; havadaki ya da boştaki topa anında vurulur. */
  get charges() { return this.owner === this.me || this.setPiece; }
  get canPass() { return !(this.setPiece && this.type === 'penalty') && this.mates.length > 0; }
  /** Top takım arkadaşındaysa (ya da ona giderken) tuş pas istemeye döner. */
  get passLabel() { return this.attack && (this.owner?.role === 'mate' || !this.owner && this.shot?.mate) ? 'PAS İSTE' : 'PAS'; }

  /** PAS tuşu: top bendeyse pas verir, arkadaşımdaysa pas ister. */
  pressPass(stick = { x: 0, z: 0 }) {
    if (this.result || !this.canPass) return false;
    if (this.passLabel === 'PAS İSTE') {
      if (this.winger) return false;
      this.wantBall = this.time;
      this.events.push({ type: 'call' });
      return true;
    }
    if (!this.canKick) return false;
    const mate = this.pickMate(stick);
    return !!mate && this.shoot(this.passAim(mate));
  }

  /** Ayakta/kafada havadan vuruş mu? */
  get airStyle() {
    const air = !this.setPiece && this.owner !== this.me && this.ball.p.y > 0.45;
    return { air, header: air && this.ball.p.y > this.me.h * 0.72 };
  }

  /**
   * Düğmeyle nişan. stick: çubuğun sahadaki yanal/ileri değeri {x, z}, charge: 0..1.
   * Kaleye vuruşta yükseklik ve yön, top hedefe gidecek şekilde hesaplanır.
   */
  buttonAim(stick = { x: 0, z: 0 }, charge = 0.5) {
    if (this.kickKind === 'clear') return this.clearAim(stick);
    return this.shotAim(stick, clamp(charge, 0, 1));
  }

  pickMate(stick) {
    const b = this.ball.p, l = Math.hypot(stick.x, stick.z);
    let best = null, top = -1e9;
    this.mates.forEach((m, i) => {
      const d = dist(m, b);
      if (d < 4) return;
      let score = Math.min(8, this.defs.reduce((v, o) => Math.min(v, dist(o, m)), 99)) + (i === 0 ? 4 : 0) - d * 0.05;
      if (l > 0.3) score += ((m.x - b.x) * stick.x + (m.z - b.z) * stick.z) / (d * l) * 14;
      if (score > top) { top = score; best = m; }
    });
    return best;
  }

  passAim(mate) {
    const b = this.ball.p, t = dist(mate, b) / 15;
    const tx = mate.x + mate.vx * t, tz = mate.z + mate.vz * t;
    const d = Math.hypot(tx - b.x, tz - b.z);
    const speed = 17 + 17 * (this.stats.guc / 100);
    return { yaw: headingTo(tx - b.x, tz - b.z), power: clamp((1 + d * 0.62) / (speed - 7), 0.08, 1), contactX: 0, contactY: 0.05, curve: 0, lift: -2, to: mate };
  }

  shotAim(stick, charge) {
    const b = this.ball.p, set = this.setPiece;
    // çubuk boşsa kalecinin boş bıraktığı köşe
    const open = this.gk.x > 0.15 ? -1 : this.gk.x < -0.15 ? 1 : this.type === 'penalty' ? this.aimSide : b.x > 0 ? -1 : 1;
    const steer = Math.abs(stick.x) > 0.25;
    const tx = steer ? clamp(stick.x * 1.2, -1, 1) * 3.0 : open * 2.0;
    const { header } = this.airStyle;
    const shot = { shotPower: header ? this.stats.kafa * 0.3 : this.stats.guc, curveSkill: header ? 0 : this.stats.falso };
    const aim = { yaw: headingTo(tx - b.x, -b.z), power: 0.48 + charge * 0.37, contactX: 0, contactY: header ? 0.1 : -0.1, curve: 0, lift: 0, to: null, loose: set ? 1.9 : 1.5 };
    // uzaktan vuruş biraz yerden yükselmek zorunda
    let height = Math.max(0.3 + 1.7 * charge * charge, (Math.hypot(tx - b.x, b.z) - 17) * 0.07);
    if (header) height = 0.6;
    if (set && this.type === 'freekick') {
      // frikik: barajın üstünden kıvrılıp inen vuruş
      Object.assign(aim, { power: 0.42 + charge * 0.2, contactY: 0.35, curve: tx > b.x ? -0.45 : 0.45 });
      height = 1.1 + charge;
    } else if (!set && this.owner !== this.me) aim.power = header ? 0.8 : 0.75;
    return this.solveAim(aim, tx, height, shot);
  }

  /** Top kale çizgisini istenen noktadan geçsin diye yön ve yükselişi arar. */
  solveAim(aim, tx, height, shot) {
    const b = this.ball.p;
    const crossing = () => {
      const ball = cloneBall(this.ball);
      kick(ball, { ...aim, ...shot });
      // direğe çarpmadan önce durup çizgiye kadar uzat
      const path = predict(ball, 3, q => q.p.z <= 0.6);
      const e = path[path.length - 1], a = path[path.length - 2] || e;
      if (e.z > 0.6 || a.z <= e.z) return e;
      const k = e.z / (a.z - e.z);
      return { x: e.x + (e.x - a.x) * k, y: e.y + (e.y - a.y) * k, z: 0 };
    };
    for (let pass = 0; pass < 3; pass++) {
      let lo = -10, hi = 30;
      for (let i = 0; i < 8; i++) {
        aim.lift = (lo + hi) / 2;
        const end = crossing();
        if (end.z > 0.05 || end.y < height) lo = aim.lift; else hi = aim.lift;
      }
      aim.lift = (lo + hi) / 2;
      const end = crossing();
      if (end.z > 0.05) break;
      aim.yaw += wrap(headingTo(tx - b.x, -b.z) - headingTo(end.x - b.x, end.z - b.z));
    }
    return aim;
  }

  clearAim(stick) {
    const b = this.ball.p;
    const x = Math.abs(stick.x) > 0.25 ? b.x + stick.x * 20 : b.x + (b.x >= 0 ? 11 : -11);
    return { yaw: headingTo(x - b.x, 26), power: 0.9, contactX: 0, contactY: -0.65, curve: 0, lift: 0, to: null };
  }

  // ---- eylem düğmesi: çalım ve müdahale ----
  get actionLabel() {
    const theirs = this.owner ? this.owner.role === 'def' : this.taken || this.shot;
    return theirs && !this.setPiece ? 'MÜDAHALE' : 'ÇALIM';
  }
  action() {
    if (this.owner === this.me) return this.skill();
    if (this.owner?.role === 'mate' || this.setPiece) return false;
    return this.tackleByMe();
  }

  tackleByMe() {
    const me = this.me;
    if (this.result || me.cool > 0 || me.state === 'down' || me.state === 'tackle') return false;
    const b = this.ball.p;
    const foe = this.nearestFoe(me);
    // orta sahada havadaki topta omuz omuza mücadele
    if (this.type === 'midfield' && !this.owner && foe && dist(foe, me) < 1.7) {
      me.cool = 0.9;
      const chance = clamp(0.45 + (this.stats.kuvvet - this.oppStr) / 90, 0.2, 0.85);
      this.events.push({ type: 'tackle' });
      if (this.rng() < chance) { foe.state = 'stumble'; foe.st = 0; foe.cool = 1.6; this.events.push({ type: 'won-duel' }); }
      return true;
    }
    const dx = b.x - me.x, dz = b.z - me.z, l = Math.hypot(dx, dz) || 1;
    me.heading = headingTo(dx, dz);
    const power = Math.min(7.5, 3 + l * 2.4);
    me.vx = dx / l * power; me.vz = dz / l * power;
    me.state = 'tackle'; me.st = 0; me.cool = 1.3;
    this.tried = false;
    this.events.push({ type: 'tackle' });
    return true;
  }

  get foulKind() { return 'myfoul'; }

  resolveTackle(dt) {
    const me = this.me;
    if (this.later > 0) {
      this.later -= dt;
      if (this.later <= 0 && me.state === 'tackle') { me.state = 'down'; me.st = 0.25; }
    }
    if (me.state !== 'tackle' || this.tried || this.owner?.role !== 'def' || me.st > 0.45) return;
    const o = this.owner;
    if (dist(me, this.ball.p) > 1.05) return;
    this.tried = true;
    const s = this.stats;
    const skill = s.kuvvet * 0.45 + s.hiz * 0.25 + s.dripling * 0.3;
    const chance = clamp(0.6 + (skill - this.oppStr) / 100 - (o.feintT > 0 ? 0.35 : 0), 0.15, 0.92);
    if (this.rng() < chance) {
      this.owner = me;
      this.shot = null;
      this.lost = false;
      o.state = 'stumble'; o.st = 0; o.cool = 2.4;
      this.won = this.time;
      this.events.push({ type: 'won-duel' });
    } else if (dist(me, o) < 0.9 && this.rng() < 0.22) {
      o.state = 'down'; o.st = 0;
      this.inBox = o.z < 16.5 && Math.abs(o.x) < 20;
      this.finish(this.foulKind);
    } else {
      this.later = 0.35;
    }
  }

  /** Sıradaki artistik çalımı yapar; id verilirse onu dener. */
  skill(id) {
    const me = this.me;
    if (!this.canMove || this.owner !== me || me.skill || this.pending || this.stamina < 2 || me.state === 'down') return false;
    const near = this.nearestFoe(me);
    const fx = Math.sin(me.heading), fz = -Math.cos(me.heading);
    let side = this.rng() < 0.5 ? -1 : 1, ahead = false, gap = 99;
    if (near) {
      gap = dist(near, me);
      side = ((near.x - me.x) * -fz + (near.z - me.z) * fx) > 0 ? -1 : 1;
      ahead = ((near.x - me.x) * fx + (near.z - me.z) * fz) > 0;
    }
    if (!id) {
      let pool = ['makas', 'rulet', 'elastiko', 'taban', 'feyk'];
      if (ahead && gap < 4.5) pool = pool.concat('gokkusagi', 'besik');
      pool = pool.filter(k => k !== this.lastSkill);
      id = pool[Math.floor(this.rng() * pool.length)];
    }
    this.lastSkill = id;
    me.skill = { id, t: 0, side, heading: me.heading, checked: false, spin: 0 };
    me.state = 'skill'; me.st = 0;
    this.stamina -= 2;
    this.events.push({ type: 'skill', id, name: SKILLS[id].name });
    return true;
  }

  foes() { return this.defs; }
  nearestFoe(e) {
    let best = null;
    for (const d of this.foes()) if (d.state !== 'stumble' && (!best || dist(d, e) < dist(best, e))) best = d;
    return best;
  }

  updateSkill(dt) {
    const me = this.me, k = me.skill, def = SKILLS[k.id];
    k.t += dt / def.dur;
    const t = Math.min(1, k.t);
    const fx = Math.sin(k.heading), fz = -Math.cos(k.heading);
    const [vf, vs] = def.move(t, k.side);
    accel(me, fx * vf - fz * vs, fz * vf + fx * vs, 42, dt);
    me.x = clamp(me.x + me.vx * dt, -33, 33);
    me.z = clamp(me.z + me.vz * dt, 1.2, 103);
    k.spin = def.spin ? def.spin(t, k.side) : 0;
    k.air = !!def.air && t > def.air[0] && t < def.air[1];
    const [bf, bs, by] = def.ball(t, k.side);
    const b = this.ball, px = b.p.x, py = b.p.y, pz = b.p.z;
    b.p.x = me.x + fx * bf - fz * bs;
    b.p.z = me.z + fz * bf + fx * bs;
    b.p.y = BALL_R + by;
    const inv = 1 / Math.max(dt, 1e-3);
    b.v = { x: (b.p.x - px) * inv, y: (b.p.y - py) * inv, z: (b.p.z - pz) * inv };
    b.w = { x: b.v.z / BALL_R, y: 0, z: -b.v.x / BALL_R };
    if (!k.checked && t >= 0.5) {
      k.checked = true;
      const foe = this.nearestFoe(me);
      const chance = clamp(0.3 + this.stats.dripling * 0.0068 - this.oppStr * 0.002, 0.2, 0.92);
      if (foe && foe.job !== 'wall' && dist(foe, me) < 3.4 && this.rng() < chance) {
        foe.state = 'stumble'; foe.st = 0; foe.cool = 2.2;
        foe.vx = fz * k.side * 1.6; foe.vz = -fx * k.side * 1.6;
        this.events.push({ type: 'beaten', name: def.name });
      }
    }
    if (k.t >= 1) { me.skill = null; me.state = 'idle'; me.heading = headingTo(me.vx, me.vz); }
  }

  // ---- ana döngü ----
  update(dt, input = {}) {
    this.time += dt;
    for (const e of this.ents) { e.st += dt; e.cool = Math.max(0, e.cool - dt); e.noCtl = Math.max(0, e.noCtl - dt); }
    if (this.pending) {
      this.pending.t -= dt;
      if (this.pending.t <= 0) this.release();
    }
    this.moveMe(dt, input);
    this.moveMates(dt);
    this.moveDefs(dt);
    this.moveKeeper(dt);
    this.separate();
    if (this.crossT > 0) {
      this.crossT -= dt;
      if (this.crossT <= 0) {
        this.deliverCross();
        // hücumda ortayı yapan arkadaş sonra oyuna katılır
        if (this.attack) this.winger = null;
      }
    }
    this.updateBall(dt);
    this.checkEnd(dt);
  }

  release() {
    const { p, mate, header } = this.pending;
    this.pending = null;
    if (this.result) return;
    const b = this.ball;
    const fromSpot = this.setPiece;
    if (this.owner !== this.me && !fromSpot && dist(this.me, b.p) > 2.6) return;
    this.owner = null;
    this.fromSpot = fromSpot;
    this.taken = true;
    this.offside = false;
    this.saved = false;
    this.lost = false;
    for (const e of this.ents) e.receiving = false;
    for (const d of this.defs) if (d.job === 'wait') d.job = 'press';
    kick(b, p);
    this.me.noCtl = 0.8;
    this.shot = { by: this.me, mate, at: this.time, header };
    this.lastPasser = mate ? this.me : null;
    this.looseT = 0;
    this.events.push({ type: 'kick', power: p.power, header });
    if (mate) {
      mate.receiving = true;
      // ofsayt: pas anında alıcı, son savunmacıdan ileride mi
      const line = Math.min(...this.defs.map(d => d.z), 99);
      if ((this.type === 'through' || this.type === 'run') && mate.z < line - 0.35 && mate.z < b.p.z - 0.5) this.offside = true;
    }
    for (const d of this.defs) d.react = 0.22 + this.rng() * 0.2;
    if (fromSpot && this.type === 'freekick') for (const d of this.defs) if (d.job === 'wall') { d.state = 'jump'; d.st = -0.12 - this.rng() * 0.1; }
    this.keeperRead(mate, p);
  }

  keeperRead(mate) {
    const g = this.gk;
    g.plan = null;
    if (mate) return;
    if (this.fromSpot && this.type === 'penalty') {
      const path = predict(this.ball, 2, b => b.p.z <= 0.15);
      const end = path[path.length - 1];
      const real = Math.abs(end.x) < 1.1 ? 0 : Math.sign(end.x);
      const read = this.rng() < 0.2 + g.str / 450;
      const side = read ? real : [-1, 0, 1][Math.floor(this.rng() * 3)];
      g.plan = { delay: 0.02, tx: read ? end.x : side * 2.6, ty: read ? end.y : this.rand(0.4, 1.4) };
      return;
    }
    const path = predict(this.ball, 3, b => b.p.z <= g.z);
    const end = path[path.length - 1];
    if (end.z > g.z + 0.3 || Math.abs(end.x) > 6 || end.y > 3.6) return;
    const miss = (1 - g.str / 115);
    const blind = this.fromSpot && this.type === 'freekick' ? 0.1 : 0;
    g.plan = {
      // tepki süresinden önce uçamaz; uzak şutta top yaklaşana kadar bekler
      delay: Math.max(0.3 - g.str * 0.0017 + blind + this.rng() * 0.07, end.t - 0.45),
      tx: end.x + this.gauss() * miss * (0.55 + this.ball.knuckle * 0.6),
      ty: clamp(end.y + this.gauss() * miss * 0.35, 0.1, 2.5),
      arrive: end.t,
    };
  }

  steer(e, tx, tz, max, acc, dt) {
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    const sp = Math.min(max, d * 3.2);
    const wx = d > 0.05 ? dx / d * sp : 0, wz = d > 0.05 ? dz / d * sp : 0;
    accel(e, wx, wz, acc, dt);
    e.x += e.vx * dt; e.z += e.vz * dt;
    face(e, this.ball.p, dt);
  }

  moveMe(dt, input) {
    const me = this.me, s = this.stats;
    if (this.result) return this.afterResult(me, dt);
    if (me.state === 'kick' || me.state === 'header') {
      if (me.st > 0.55) me.state = 'idle';
      me.vx *= 1 - dt * 3; me.vz *= 1 - dt * 3;
      me.x += me.vx * dt; me.z += me.vz * dt;
      return;
    }
    if (!this.canMove) return;
    if (me.skill) return this.updateSkill(dt);
    if (me.state === 'tackle') {
      me.x += me.vx * dt; me.z += me.vz * dt; me.vx *= 1 - dt * 2; me.vz *= 1 - dt * 2;
      if (me.st > 0.55) me.state = 'idle';
      return;
    }
    if (me.state === 'down' || me.state === 'stumble') { me.vx = me.vz = 0; if (me.st > 0.9) me.state = 'idle'; return; }
    let mx = input.mx || 0, mz = input.mz || 0;
    // bana pas geliyorsa ve çubuğa dokunmuyorsam topa doğru yürür
    if (me.receiving && !this.owner && Math.hypot(mx, mz) < 0.2) {
      const path = predict(this.ball, 2);
      const pt = path.find(q => Math.hypot(q.x - me.x, q.z - me.z) / 5 <= q.t + 0.1) || path[path.length - 1];
      const dx = pt.x - me.x, dz = pt.z - me.z, l = Math.max(1, Math.hypot(dx, dz));
      mx = dx / l * 0.9; mz = dz / l * 0.9;
    }
    const m = Math.hypot(mx, mz);
    if (m > 1) { mx /= m; mz /= m; }
    // çubuğu sonuna kadar itince depar atar
    const sprint = this.stamina > 2 && Math.hypot(input.mx || 0, input.mz || 0) > 0.92;
    let max = 4.6 + s.hiz * 0.032;
    if (sprint) { max *= 1.14; this.stamina -= dt * (2.4 - s.kondisyon * 0.018); } else max *= 0.92;
    if (this.stamina < 15) max *= 0.85;
    if (this.owner === me) max *= 0.86 + s.dripling * 0.0011;
    accel(me, mx * max, mz * max, 11 + s.hiz * 0.07, dt);
    me.x = clamp(me.x + me.vx * dt, -33, 33);
    me.z = clamp(me.z + me.vz * dt, 1.2, 103);
    const v = Math.hypot(me.vx, me.vz);
    if (v > 0.6) turn(me, headingTo(me.vx, me.vz), dt * 12);
    else if (this.owner !== me) face(me, this.ball.p, dt);
    me.sprinting = sprint;
  }

  moveMates(dt) {
    const b = this.ball.p;
    // sahipsiz topa en yakın arkadaş koşar (ben daha yakınsam bana bırakır)
    let chaser = null;
    const fresh = this.shot && this.time - this.shot.at < 0.9;
    if (!this.result && !this.owner && !this.holder && !this.setPiece && !fresh) {
      for (const m of this.mates) if (dist(m, b) < 14 && dist(m, b) < dist(this.me, b) - 1 && (!chaser || dist(m, b) < dist(chaser, b))) chaser = m;
    }
    for (const m of this.mates) {
      if (this.result) { this.afterResult(m, dt); continue; }
      const max = 4.8 + m.str * 0.028;
      if (this.owner === m) {
        m.vx *= 1 - dt * 4; m.vz *= 1 - dt * 4;
        m.x += m.vx * dt; m.z += m.vz * dt;
        if (m !== this.winger) {
          // istenen pas: topu kontrol eder etmez geri verir
          if (this.time - this.wantBall < 2 && this.time - (m.got || 0) > 0.15) { this.mateFeeds(m); continue; }
          // kaleye yeterince yaklaşana ya da sıkışana kadar topu sürer
          const goalDist = Math.hypot(m.x, m.z);
          const pressed = this.defs.some(d => dist(d, m) < 1.8 && d.z < m.z);
          if (goalDist > 13 && !pressed) accel(m, -m.x / goalDist * max * 0.7, -m.z / goalDist * max * 0.7, 12, dt);
          turn(m, headingTo(-m.x, -m.z), dt * 9);
          m.think = (m.think ?? 1.2) - dt;
          if (m.think <= 0 && (goalDist <= 17 || pressed || m.think < -1.4)) {
            if (goalDist > 24) this.mateFeeds(m); else this.mateShoots(m);
          }
        }
        continue;
      }
      if ((m.state === 'kick' || m.state === 'pass') && m.st < 0.5) continue;
      m.state = 'idle';
      if (m.receiving) {
        if (!m.meet || this.time - m.meet.at > 0.2) {
          const path = predict(this.ball, 3);
          const pt = path.find(q => q.y < 2 && Math.hypot(q.x - m.x, q.z - m.z) / max <= q.t + 0.12) || path[path.length - 1];
          m.meet = { x: pt.x, z: pt.z, at: this.time };
        }
        this.steer(m, m.meet.x, m.meet.z, max * 1.1, 16, dt);
      } else if (m === chaser) {
        this.steer(m, b.x + this.ball.v.x * 0.3, Math.max(1.5, b.z + this.ball.v.z * 0.3), max, 14, dt);
      } else if (m.run && (this.time > 0.5 || this.type === 'through')) {
        // ofsayta düşmemek için savunma hattında bekler, pas çıkınca kaçar
        const line = Math.min(...this.defs.map(d => d.z), 99);
        const hold = this.shot || this.taken && this.owner ? m.run.z : Math.max(m.run.z, line + 0.3);
        this.steer(m, m.run.x, hold, max * 0.75, 9, dt);
      }
    }
  }

  /** Takım arkadaşı topu bana verir. */
  mateFeeds(m) {
    const me = this.me, b = this.ball.p;
    const t = dist(me, b) / 15;
    const tx = me.x + me.vx * t * 0.8, tz = me.z + me.vz * t * 0.8;
    const d = Math.hypot(tx - b.x, tz - b.z);
    this.owner = null;
    this.wantBall = -9;
    this.lastPasser = null;
    this.saved = false;
    // ofsayt: beni son savunmacının ilerisinde bulursa bayrak kalkar
    const line = Math.min(...this.defs.map(o => o.z), 99);
    this.offside = (this.type === 'through' || this.type === 'run') && me.z < line - 0.35 && me.z < b.z - 0.5;
    kick(this.ball, {
      yaw: headingTo(tx - b.x, tz - b.z) + this.gauss() * (1 - m.str / 120) * 0.05,
      power: clamp((1 + d * 0.62) / (10 + 17 * m.str / 100), 0.1, 1), contactY: 0.05, lift: -2, shotPower: m.str, curveSkill: 40,
    });
    m.state = 'pass'; m.st = 0; m.noCtl = 0.7;
    m.receiving = false;
    me.receiving = true;
    this.shot = { by: m, to: me, at: this.time };
    this.events.push({ type: 'kick', power: 0.45 });
    for (const o of this.defs) o.react = 0.3;
    this.gk.plan = null;
  }

  mateShoots(m) {
    const side = this.gk.x > 0.1 ? -1 : this.gk.x < -0.1 ? 1 : (this.rng() < 0.5 ? -1 : 1);
    const tx = side * this.rand(2.2, 3.3);
    const d = Math.hypot(tx - m.x, m.z);
    const err = (1 - m.str / 120) * 0.1;
    this.owner = null;
    kick(this.ball, {
      yaw: headingTo(tx - this.ball.p.x, -this.ball.p.z) + this.gauss() * err,
      power: clamp(0.45 + d / 50, 0.4, 0.9), contactY: clamp(this.gauss() * 0.3 - 0.1, -1, 1),
      shotPower: m.str, curveSkill: 40,
    });
    m.state = 'kick'; m.st = 0; m.noCtl = 1;
    m.receiving = false;
    this.shot = { by: m, at: this.time };
    this.saved = false;
    this.fromSpot = false;
    this.looseT = 0;
    this.events.push({ type: 'kick', power: 0.7 });
    for (const d2 of this.defs) d2.react = 0.25;
    this.keeperRead(null);
  }

  deliverCross() {
    const b = this.ball, w = this.winger;
    this.owner = null;
    w.state = 'kick'; w.st = 0; w.noCtl = 3;
    const tx = this.landing.x, tz = this.landing.z;
    const d = Math.hypot(tx - b.p.x, tz - b.p.z);
    const yaw = headingTo(tx - b.p.x, tz - b.p.z);
    // istenen noktaya baş hizasında varacak hız aranır
    let best = null;
    for (let sp = 14; sp <= 30; sp += 0.5) {
      const trial = createBall(b.p.x, b.p.z);
      const elev = 0.36;
      trial.v = { x: Math.sin(yaw) * sp * Math.cos(elev), y: sp * Math.sin(elev), z: -Math.cos(yaw) * sp * Math.cos(elev) };
      const path = predict(trial, 2.5, q => Math.hypot(q.p.x - b.p.x, q.p.z - b.p.z) >= d);
      const err = Math.abs(path[path.length - 1].y - 1.5);
      if (!best || err < best.err) best = { err, v: trial.v };
    }
    b.v = { ...best.v };
    b.t = 0;
    this.shot = { by: w, at: this.time, cross: true };
    this.events.push({ type: 'kick', power: 0.6 });
  }

  moveDefs(dt) {
    const b = this.ball.p;
    if (!this.result) this.resolveTackle(dt);
    for (const d of this.defs) {
      if (this.result) { this.afterResult(d, dt); continue; }
      if (d.state === 'jump') {
        d.y = d.st > 0 && d.st < 0.6 ? Math.sin(d.st / 0.6 * Math.PI) * 0.42 : 0;
        // baraj yere inince oyuna katılır
        if (d.st > 0.7) { d.state = 'idle'; d.job = 'press'; d.y = 0; }
        continue;
      }
      if ((d.job === 'wall' || d.job === 'wait') && this.setPiece) continue;
      if (d.state === 'stumble') { d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= 1 - dt * 3; d.vz *= 1 - dt * 3; if (d.st > 1.1) d.state = 'idle'; continue; }
      if (d.state === 'tackle') { d.x += d.vx * dt; d.z += d.vz * dt; if (d.st > 0.45) d.state = 'idle'; continue; }
      if (d.state === 'kick' && d.st < 0.5) continue;
      d.state = 'idle';
      const max = 3.6 + d.str * 0.028;
      if (this.owner === d) { this.defCarry(d, dt); continue; }
      // top kendi arkadaşlarındayken geri çekilip açılırlar
      if (this.owner?.role === 'def') { this.steer(d, d.x, d.z + 3, max * 0.35, 6, dt); continue; }
      if (!this.owner && !this.setPiece) {
        d.react = (d.react ?? 0) - dt;
        if (d.react > 0) { d.x += d.vx * dt; d.z += d.vz * dt; continue; }
        this.steer(d, b.x + this.ball.v.x * 0.25, Math.max(2, b.z + this.ball.v.z * 0.25), max * 0.8, 8, dt);
        continue;
      }
      let tx, tz, sp = max;
      if (d.job === 'press' || (this.owner && dist(d, this.owner) < 4.5)) {
        const o = this.owner || { x: b.x, z: b.z, vx: 0, vz: 0 };
        tx = o.x + o.vx * 0.3; tz = o.z + o.vz * 0.3 - 0.4;
        sp *= this.time < 0.7 ? 0.35 : 0.93;
      } else if (d.job === 'mark') {
        tx = d.mark.x * 0.92; tz = d.mark.z - 1.6; sp *= 0.9;
      } else {
        tx = b.x * 0.45 + (d.off || 0); tz = Math.max(7, b.z * 0.5); sp *= 0.75;
      }
      this.steer(d, tx, tz, sp, 10, dt);
      const o = this.owner;
      if (o && (o.role === 'me' || o.role === 'mate') && d.cool <= 0 && dist(d, b) < 1.05 && this.time > 0.8 && o !== this.winger && !this.pending && !(o.skill && o.skill.air)) this.tackle(d, o);
    }
  }

  tackle(d, o) {
    d.state = 'tackle'; d.st = 0; d.cool = 1.8;
    const dx = this.ball.p.x - d.x, dz = this.ball.p.z - d.z, l = Math.hypot(dx, dz) || 1;
    d.vx = dx / l * 4; d.vz = dz / l * 4;
    const mine = o === this.me;
    const drib = mine ? this.stats.dripling * 0.75 + this.stats.kuvvet * 0.25 : this.teamStr;
    let chance = clamp(0.36 + (d.str - drib) / 110, 0.1, 0.72);
    if (mine && o.skill) chance *= 0.18;
    this.events.push({ type: 'tackle' });
    if (this.rng() < chance) {
      // topu savunmacı alır; atak bitmez, geri kazanılabilir
      this.takeByDef(d);
      o.state = 'stumble'; o.st = mine ? 0.45 : 0; o.noCtl = 0.9;
    } else if (mine && !o.skill && this.rng() < 0.16) {
      o.state = 'down'; o.st = 0;
      this.foul = o.z < 16.5 && Math.abs(o.x) < 20 ? 'penalty' : 'freekick';
      this.finish('foul');
    } else {
      d.state = 'stumble'; d.st = 0.4;
    }
  }

  takeByDef(d) {
    this.owner = d;
    this.shot = null;
    this.gk.plan = null;
    this.lastPasser = null;
    this.offside = false;
    this.lost = true;
    for (const e of this.ents) e.receiving = false;
    d.think = this.rand(1.3, 1.9);
    this.events.push({ type: 'lostball' });
  }

  /** Topu kapan savunmacı benden uzaklaşır, fırsat bulunca ileri vurur. */
  defCarry(d, dt) {
    d.think -= dt;
    const dx = d.x - this.me.x, dz = d.z - this.me.z, l = Math.hypot(dx, dz) || 1;
    accel(d, dx / l * 1.5, 1.1 + Math.max(0, dz / l), 9, dt);
    d.x = clamp(d.x + d.vx * dt, -32, 32); d.z = Math.max(1.5, d.z + d.vz * dt);
    turn(d, headingTo(d.vx, d.vz), dt * 8);
    if (d.think <= 0) this.clearAway(d);
  }

  clearAway(d) {
    const b = this.ball.p, side = d.x >= 0 ? 1 : -1;
    const tx = d.x + side * this.rand(3, 12), tz = d.z + 35;
    this.owner = null;
    kick(this.ball, { yaw: headingTo(tx - b.x, tz - b.z), power: this.rand(0.75, 0.95), contactY: -0.5, shotPower: d.str, curveSkill: 30 });
    d.state = 'kick'; d.st = 0; d.noCtl = 1;
    this.shot = { by: d, clearance: true, at: this.time, from: { x: b.x, z: b.z } };
    this.saved = false;
    this.events.push({ type: 'kick', power: 0.7 });
  }

  moveKeeper(dt) {
    const g = this.gk, b = this.ball.p;
    if (this.result && this.result.kind !== 'save') {
      if (g.dive) this.animateDive(g, dt);
      return;
    }
    if (g.dive) return this.animateDive(g, dt);
    if (this.holder === g) return;
    // ceza sahasında boşta kalan topu kaleci alır
    if (this.attack && !this.owner && !g.plan && !this.setPiece && !this.result) {
      const age = this.shot ? this.time - this.shot.at : 9;
      if ((age > 0.9 || this.saved) && b.z > 0 && b.z < 10 && Math.abs(b.x) < 10 && b.y < 1.6 && speedOf(this.ball) < 9) {
        this.steer(g, b.x, Math.max(0.3, b.z), 4.6, 14, dt);
        if (dist(g, b) < 1.1) { this.hold(); this.finish(this.threatened ? 'save' : 'claim'); }
        return;
      }
    }
    if (g.plan) {
      g.plan.delay -= dt;
      if (g.plan.delay <= 0) this.startDive(g);
      return;
    }
    if (this.type === 'penalty' || this.type === 'freekick') { face(g, b, dt); return; }
    const d = Math.hypot(b.x, b.z);
    let out = clamp(d * 0.11, 0.5, 2.8);
    if (this.owner && this.isAttacker(this.owner) && d < 16 && !this.foes().some(q => dist(q, this.owner) < 2.5)) out = clamp(d * 0.42, 1, 7);
    if (this.type === 'cross') out = 0.8;
    const tx = clamp(b.x / (d || 1) * out, -3, 3), tz = clamp(b.z / (d || 1) * out, 0.5, 8);
    this.steer(g, tx, tz, this.shot ? 2 : 3.4, 12, dt);
    // ayağa kapanma
    if (this.owner && this.isAttacker(this.owner) && this.owner !== this.winger && !this.owner.skill?.air && g.cool <= 0 && dist(g, b) < 1.5 && !this.pending) {
      g.cool = 1.5;
      g.plan = null;
      const side = Math.sign(b.x - g.x) || 1;
      g.dive = { dir: side, t: 0, lean: 1.35, vx: side * 2.2, lift: 0 };
      g.state = 'dive'; g.st = 0;
      const drib = this.owner.role === 'me' ? this.stats.dripling : this.owner.str;
      const chance = clamp(0.4 + (g.str - drib) / 120 - (this.owner.skill ? 0.3 : 0), 0.08, 0.7);
      if (this.rng() < chance) { this.hold(); this.finish('save'); }
    }
  }

  startDive(g) {
    const { tx, ty, arrive } = g.plan;
    g.plan = null;
    const dx = tx - g.x, adx = Math.abs(dx);
    const dir = Math.sign(dx) || 1;
    const vmax = 3.4 + g.str * 0.032;
    const time = Math.max(0.18, (arrive ?? 0.45) - (this.time - this.shot.at));
    let lean = 0;
    if (adx > 0.55) lean = ty > 1.7 ? 0.9 : ty > 0.9 ? 1.2 : 1.5;
    // gövde ve kollar erişimin bir kısmını karşılar
    const reach = Math.sin(lean) * g.h * 0.75;
    const vx = dir * clamp((adx - reach) / time, 0, vmax);
    const lift = clamp(ty - 0.6 - Math.cos(lean) * g.h * 0.55, 0, 0.95);
    g.dive = { dir, t: 0, lean, vx, lift, ty };
    g.state = 'dive'; g.st = 0;
    g.heading = Math.PI;
  }

  animateDive(g, dt) {
    const d = g.dive;
    d.t += dt;
    if (d.t < 0.62) g.x = clamp(g.x + d.vx * dt, -4.6, 4.6);
    g.y = d.lift * Math.sin(Math.PI * clamp(d.t / 0.75, 0, 1)) + (d.lean > 1.3 && d.t > 0.2 ? 0.12 : 0);
    d.angle = d.lean * clamp(d.t / 0.3, 0, 1);
    if (d.t > 1.5 && !this.result) { g.dive = null; g.state = 'idle'; g.y = 0; }
  }

  isAttacker(e) { return e.role === 'me' || e.role === 'mate'; }

  keeperShapes() {
    const g = this.gk;
    const a = g.dive?.angle || 0, dir = g.dive?.dir || 1;
    const ux = Math.sin(a) * dir, uy = Math.cos(a);
    const at = (f, r, part, off = 0) => {
      const x = g.x + ux * f * g.h + off, y = Math.max(0.12, g.y + uy * f * g.h);
      return { x, z: g.z, y0: y, y1: y, r, ref: g, part, e: part === 'hands' ? 0.45 : 0.3, vx: g.dive?.vx || g.vx, vz: g.vz };
    };
    const list = [at(0.15, 0.2, 'legs'), at(0.36, 0.22, 'legs'), at(0.54, 0.27, 'hips'), at(0.7, 0.3, 'chest'), at(0.91, 0.17, 'chest')];
    if (g.dive) list.push(at(1.13, 0.2, 'hands'), at(1.27, 0.19, 'hands'));
    else list.push(at(0.6, 0.17, 'hands', -0.48), at(0.6, 0.17, 'hands', 0.48));
    return list;
  }

  obstacles() {
    const list = this.gk.noCtl > 0 ? [] : this.keeperShapes();
    for (const e of this.ents) {
      if (e.role === 'gk' || e.noCtl > 0 || e === this.owner || e.receiving) continue;
      if (e === this.me && (this.pending || this.canKick)) continue;
      const down = e.state === 'down';
      list.push({ x: e.x, z: e.z, y0: e.y + 0.2, y1: e.y + (down ? 0.3 : e.h - 0.2), r: 0.23, ref: e, vx: e.vx, vz: e.vz });
    }
    return list;
  }

  hold() {
    this.owner = null;
    this.holder = this.gk;
    this.ball.v = { x: 0, y: 0, z: 0 };
    this.ball.w = { x: 0, y: 0, z: 0 };
  }

  updateBall(dt) {
    const b = this.ball;
    if (this.holder) {
      const g = this.gk, a = g.dive?.angle || 0, dir = g.dive?.dir || 1;
      const f = g.dive ? 1.12 : 0.66;
      b.p.x = g.x + Math.sin(a) * dir * f * g.h;
      b.p.y = Math.max(BALL_R, g.y + Math.cos(a) * f * g.h);
      b.p.z = g.z + 0.25;
      return;
    }
    const o = this.owner;
    if (o === this.me && this.me.skill) return;
    if (o) {
      const sp = Math.hypot(o.vx, o.vz);
      const phase = Math.abs(Math.sin(this.time * (4 + sp)));
      const loose = o === this.me ? (110 - this.stats.dripling) / 100 : 0.4;
      const ahead = 0.42 + phase * sp * 0.07 * (0.6 + loose) + (o.sprinting ? 0.3 : 0);
      const tx = o.x + Math.sin(o.heading) * ahead, tz = o.z - Math.cos(o.heading) * ahead;
      b.v.x = o.vx + (tx - b.p.x) * 11;
      b.v.z = o.vz + (tz - b.p.z) * 11;
      b.p.x += b.v.x * dt; b.p.z += b.v.z * dt; b.p.y = BALL_R; b.v.y = 0;
      b.w.x = b.v.z / BALL_R; b.w.z = -b.v.x / BALL_R; b.w.y = 0;
      return;
    }
    if ((this.type === 'freekick' || this.type === 'penalty') && !this.shot) return;
    const speed = speedOf(b);
    const events = stepBall(b, dt, { obstacles: this.obstacles(), noise: 1 });
    for (const ev of events) {
      if (ev.type === 'body') this.onBodyHit(ev, speed);
      else if (ev.type === 'goal') this.onGoal();
      else if (ev.type === 'out') this.finish(this.shot?.clearance ? 'away' : this.saved ? 'save' : b.touchedPost ? 'post' : 'miss');
      else {
        if (ev.type === 'post') this.threatened = true;
        this.events.push(ev);
      }
    }
    if (!this.result) this.tryControl();
  }

  onBodyHit(ev, speed) {
    const e = ev.ref;
    if (e.role === 'gk') {
      if (!this.shot) return;
      if (!this.saved) this.events.push({ type: 'save', speed });
      this.saved = true;
      if (this.attack) this.threatened = true;
      const holdable = ev.part !== 'legs' && speed < 13 + e.str * 0.09 && this.rng() < 0.75;
      if (holdable) { this.hold(); this.finish('save'); }
      else {
        e.noCtl = 0.5;
        this.ball.v.x += this.rand(-2.5, 2.5); this.ball.v.y += this.rand(0, 2);
      }
    } else {
      e.noCtl = 0.35;
      this.events.push({ type: 'thud', speed: ev.speed });
    }
  }

  onGoal() {
    if (this.offside) return this.finish('offside');
    const by = this.shot?.by;
    let kind = 'goal';
    if (by && by.role === 'mate') kind = this.lastPasser ? 'assist' : 'teamgoal';
    else if (by && by.role === 'def') kind = 'teamgoal';
    this.events.push({ type: 'goal' });
    this.finish(kind);
  }

  tryControl() {
    const b = this.ball;
    if (b.scored || b.p.y > 1.4 || this.pending) return;
    const sp = speedOf(b);
    for (const e of this.ents) {
      if (e.role === 'gk' || e.noCtl > 0 || e.state === 'down' || e.state === 'stumble' || e === this.winger) continue;
      const d = dist(e, b.p);
      const mine = e === this.me;
      const reach = e.receiving ? 1.1 : mine ? 0.8 : 0.6;
      const limit = e.receiving ? 28 : mine ? 9 + this.stats.dripling * 0.06 : 8;
      if (d > reach || sp > limit) continue;
      if (mine && this.fromSpot && b.t < 1) continue;
      // havadan gelen topu oyuncu ilk vuruşla değerlendirsin
      if (mine && this.shot?.cross && b.p.y > 0.4) continue;
      if (e.role === 'def') {
        if (this.shot?.clearance) continue;
        this.takeByDef(e);
        return;
      }
      if (this.offside && (e.role === 'mate' || this.shot?.to === e)) return this.finish('offside');
      if (this.lost) this.events.push({ type: 'regain' });
      this.lost = false;
      this.owner = e;
      this.holder = null;
      this.shot = null;
      this.gk.plan = null;
      for (const p of this.ents) p.receiving = false;
      if (mine) this.lastPasser = null;
      else { e.got = this.time; e.think = this.rand(1.3, 2.1); this.events.push({ type: 'control' }); }
      return;
    }
  }

  checkEnd(dt) {
    if (this.result) { this.endT += dt; return; }
    const b = this.ball;
    if (b.scored || b.out) return;
    // savunma ileri vurdu: atak bitti
    if (this.shot?.clearance && !this.owner && (dist(b.p, this.shot.from) > 11 || this.time - this.shot.at > 2.5)) return this.finish('away');
    if (b.p.z > 58 || this.owner?.role === 'def' && this.owner.z > 48) return this.finish('away');
    if (!this.owner && !this.holder && !this.setPiece) {
      this.deadT = speedOf(b) < 0.4 ? (this.deadT || 0) + dt : 0;
      if (this.deadT > 4) return this.finish(this.lost ? 'away' : 'miss');
    }
    if (this.time > 45) this.finish('timeout');
  }

  finish(kind) {
    if (this.result) return;
    this.result = { kind };
    this.pending = null;
    this.me.skill = null;
    this.endT = 0;
    if (kind === 'goal' || kind === 'assist' || kind === 'teamgoal') {
      const s = this.shot?.by && this.shot.by.role !== 'def' ? this.shot.by : this.me;
      this.scorer = s;
      this.celebrateAt = { x: (s.x >= 0 ? 1 : -1) * 22, z: 7 };
    }
    this.events.push({ type: 'result', kind });
  }

  afterResult(e, dt) {
    if (this.scorer && (e.role === 'def') === (this.scorer.role === 'def') && e.role !== 'gk') {
      const t = this.celebrateAt, lead = e === this.scorer;
      if (e.state === 'kick' && e.st < 0.6) return;
      if (lead && this.endT > 2.1) { e.state = 'slide'; e.x += e.vx * dt; e.z += e.vz * dt; e.vx *= 1 - dt * 1.4; e.vz *= 1 - dt * 1.4; return; }
      e.state = 'celebrate';
      const s = this.scorer;
      const tx = lead ? t.x : s.x + (e.id % 2 ? 1.2 : -1.2), tz = lead ? t.z : s.z + 1.4;
      const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
      const sp = Math.min(5.6, d * 2);
      accel(e, d > 0.1 ? dx / d * sp : 0, d > 0.1 ? dz / d * sp : 0, 8, dt);
      e.x += e.vx * dt; e.z += e.vz * dt;
      if (d > 0.3) turn(e, headingTo(dx, dz), dt * 8);
      return;
    }
    e.x += e.vx * dt; e.z += e.vz * dt;
    e.vx *= 1 - dt * 3; e.vz *= 1 - dt * 3;
    if (e.state === 'kick' && e.st > 0.55) e.state = 'idle';
    if (e.state === 'jump' && e.st > 0.6) { e.y = 0; e.state = 'idle'; }
  }

  separate() {
    const list = this.ents;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      if (a.job === 'wall' && b.job === 'wall') continue;
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= 0.62 || d < 1e-4) continue;
      const push = (0.62 - d) / 2;
      a.x -= dx / d * push; a.z -= dz / d * push;
      b.x += dx / d * push; b.z += dz / d * push;
    }
  }
}

export { dist, clamp, accel, turn, face, wrap };

function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function turn(e, target, k) { e.heading += wrap(target - e.heading) * Math.min(1, k); }
function face(e, p, dt) {
  const moving = Math.hypot(e.vx, e.vz) > 2.2;
  turn(e, moving ? headingTo(e.vx, e.vz) : headingTo(p.x - e.x, p.z - e.z), dt * 8);
}
function accel(e, wx, wz, a, dt) {
  const dx = wx - e.vx, dz = wz - e.vz, d = Math.hypot(dx, dz);
  const s = d > a * dt ? a * dt / d : 1;
  e.vx += dx * s; e.vz += dz * s;
}
