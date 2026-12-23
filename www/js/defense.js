// Savunma ve orta saha sahneleri. Roller: 'me' ve 'mate' bizim takım, 'def' rakip, 'gk' bizim kaleci.
// Savunma sahnelerinde z=0 bizim kalemizdir.
import { BALL_R, createBall, kick, predict, speedOf } from './physics.js';
import { Moment, headingTo, dist, clamp, accel, turn } from './match.js';

export const DEFENSE_TYPES = ['duel', 'clear', 'intercept', 'midfield'];
export const DEFENSE_NAMES = { duel: 'Savunma', clear: 'Uzaklaştır', intercept: 'Pas arası', midfield: 'Orta saha mücadelesi' };
export const DEFENSE_WINS = ['won', 'cleared', 'intercepted', 'buildup'];

export class DefenseMoment extends Moment {
  constructor(opts) {
    super(opts);
    this.gk.str = this.teamStr;
  }

  /** Kamera kendi kalemizin tarafından sahaya bakar. */
  get flip() { return this.type !== 'midfield'; }
  get kickKind() { return 'clear'; }
  get actionLabel() { return this.owner === this.me ? 'ÇALIM' : 'MÜDAHALE'; }
  get canKick() {
    if (this.result || this.pending || this.me.state === 'down') return false;
    if (this.me.skill && this.ball.p.y > 0.45) return false;
    if (this.owner === this.me) return true;
    return this.owner === null && !this.holder && dist(this.me, this.ball.p) < 1.9 && this.ball.p.y < this.me.h + 0.75;
  }
  isAttacker(e) { return e.role === 'def'; }
  opp(x, z, job, extra) { return this.addDef(x, z, job, { heading: 0, ...extra }); }
  friend(x, z, job, extra) { return this.addMate(x, z, { job, heading: Math.PI, ...extra }); }

  // ---- kurulumlar ----
  setup_duel() {
    const x = this.rand(-11, 11), z = this.rand(27, 31);
    const a = this.opp(x, z, 'carry');
    this.ball = createBall(x, z - 0.6);
    this.owner = a;
    this.me.x = x * 0.7; this.me.z = z - this.rand(7, 8.5); this.me.heading = Math.PI;
    const side = x > 0 ? -1 : 1;
    const b = this.opp(side * this.rand(8, 13), z - this.rand(3, 6), 'support', { tx: side * this.rand(3, 7), tz: this.rand(11, 14) });
    this.friend(b.x * 0.8, b.z - 4, 'mark', { mark: b });
    this.target = { x: this.rand(-5, 5), z: this.rand(10, 14) };
    this.weave = 0;
  }

  setup_clear() {
    const side = this.rng() < 0.5 ? -1 : 1;
    const winger = this.opp(side * 23, this.rand(9, 14), 'wing', { heading: side * Math.PI / 2 * -1 });
    this.winger = winger;
    this.ball = createBall(winger.x - side * 0.6, winger.z);
    this.owner = winger;
    this.crossT = 1.1;
    this.landing = { x: this.rand(-4, 4), z: this.rand(6.5, 10) };
    this.me.x = this.landing.x + this.rand(-3, 3); this.me.z = this.landing.z - this.rand(1.5, 3.5); this.me.heading = Math.PI;
    this.opp(this.landing.x + this.rand(-1.5, 1.5), this.landing.z + this.rand(2, 3.6), 'attack');
    this.opp(this.landing.x - side * this.rand(3, 6), this.landing.z + this.rand(2, 4), 'support', { tx: this.landing.x - side * 3, tz: this.landing.z });
    this.friend(this.landing.x + side * 3, this.landing.z - 1, 'hold');
  }

  setup_intercept() {
    const s = this.rng() < 0.5 ? -1 : 1;
    const a = this.opp(s * this.rand(10, 15), this.rand(33, 37), 'pass');
    const b = this.opp(-s * this.rand(8, 13), this.rand(27, 31), 'pass');
    const c = this.opp(s * this.rand(2, 7), this.rand(17, 20), 'pass');
    this.chain = [a, b, c];
    this.step = 0;
    this.ball = createBall(a.x, a.z - 0.6);
    this.owner = a;
    a.think = 1.3;
    this.me.x = this.rand(-3, 3); this.me.z = this.rand(23, 26); this.me.heading = Math.PI;
    this.friend(c.x * 0.6, c.z - 3, 'mark', { mark: c });
    this.friend(b.x * 0.7, b.z - 7, 'hold');
  }

  setup_midfield() {
    const side = this.rng() < 0.5 ? -1 : 1;
    const land = { x: this.rand(-6, 6), z: this.rand(47, 55) };
    this.landing = land;
    this.ball = createBall(side * 26, land.z + this.rand(-4, 4), 1);
    const b = this.ball.p, dx = land.x - b.x, dz = land.z - b.z, d = Math.hypot(dx, dz);
    // yüksekten gelen uzun top
    const air = 2.0;
    this.ball.v = { x: dx / d * d / air * 1.18, y: 9.6, z: dz / d * d / air * 1.18 };
    this.me.x = land.x + side * -this.rand(2, 4); this.me.z = land.z + this.rand(3, 5);
    this.me.heading = headingTo(land.x - this.me.x, land.z - this.me.z);
    const r = this.opp(land.x + side * this.rand(1, 2.5), land.z - this.rand(2.5, 4), 'race', { str: Math.min(95, this.oppStr + 6) });
    r.react = 0.25;
    this.opp(land.x - 9, land.z - 12, 'cover');
    this.friend(land.x + this.rand(9, 13), land.z - 8, 'run', { run: { x: land.x + 14, z: land.z - 24 } });
    this.friend(land.x - this.rand(7, 11), land.z - 5, 'run', { run: { x: land.x - 12, z: land.z - 22 } });
    this.shot = { by: r, at: 0, loose: true };
  }

  get attack() { return false; }
  get foulKind() { return 'foulconceded'; }
  action() {
    if (this.owner === this.me) return this.skill();
    return this.tackleByMe();
  }

  // ---- yapay zekâ ----
  opponentShoots(o, spread = 0.12) {
    const side = this.gk.x > 0.1 ? -1 : this.gk.x < -0.1 ? 1 : (this.rng() < 0.5 ? -1 : 1);
    const tx = side * this.rand(1.8, 3.2);
    const d = Math.hypot(tx - o.x, o.z);
    const header = this.ball.p.y > 1.1;
    this.owner = null;
    kick(this.ball, {
      yaw: headingTo(tx - this.ball.p.x, -this.ball.p.z) + this.gauss() * (1 - o.str / 125) * spread * 1.6,
      power: clamp(0.45 + d / 50, 0.4, 0.9) * (header ? 0.6 : 1), contactY: clamp(this.gauss() * 0.3 - (header ? 0 : 0.1), -1, 1),
      shotPower: o.str * (header ? 0.5 : 1), curveSkill: 40,
    });
    o.state = header ? 'header' : 'kick'; o.st = 0; o.noCtl = 1; o.receiving = false;
    this.shot = { by: o, at: this.time };
    this.looseT = 0;
    this.events.push({ type: 'kick', power: 0.7 });
    this.keeperRead(null);
  }

  opponentPasses(o, to) {
    const d = dist(o, to);
    this.owner = null;
    kick(this.ball, {
      yaw: headingTo(to.x + to.vx * 0.5 - this.ball.p.x, to.z + to.vz * 0.5 - this.ball.p.z) + this.gauss() * (1 - o.str / 125) * 0.08,
      power: clamp((8 + d * 0.62 - 7) / (17 + 17 * o.str / 100 - 7), 0.15, 0.85), contactY: 0.1, lift: -2, shotPower: o.str, curveSkill: 30,
    });
    o.state = 'pass'; o.st = 0; o.noCtl = 0.8;
    to.receiving = true;
    this.shot = { by: o, to, at: this.time, pass: true };
    this.looseT = 0;
    this.events.push({ type: 'kick', power: 0.45 });
  }

  moveDefs(dt) {
    const b = this.ball.p, me = this.me;
    this.resolveTackle(dt);
    for (const o of this.defs) {
      o.feintT = Math.max(0, (o.feintT || 0) - dt);
      if (this.result) { this.afterResult(o, dt); continue; }
      if (o.state === 'stumble' || o.state === 'down') { o.x += o.vx * dt; o.z += o.vz * dt; o.vx *= 1 - dt * 3; o.vz *= 1 - dt * 3; if (o.st > 1.3) o.state = 'idle'; continue; }
      if ((o.state === 'kick' || o.state === 'pass' || o.state === 'header') && o.st < 0.5) { o.vx *= 1 - dt * 3; o.vz *= 1 - dt * 3; o.x += o.vx * dt; o.z += o.vz * dt; continue; }
      o.state = 'idle';
      const max = 3.6 + o.str * 0.024;
      if (this.owner === o) { this.withBall(o, dt, max); continue; }
      if (this.owner === me) {
        const first = o === this.nearestFoe(me);
        if (first && this.time - (this.won ?? 0) > 0.7) {
          this.steer(o, me.x, me.z, max, 9, dt);
          if (o.cool <= 0 && dist(o, b) < 1.0 && !me.skill?.air) {
            o.cool = 1.6;
            const chance = clamp(0.25 + (o.str - this.stats.dripling) / 130, 0.06, 0.55) * (me.skill ? 0.2 : 1);
            this.events.push({ type: 'tackle' });
            if (this.rng() < chance) { this.owner = o; me.state = 'stumble'; me.st = 0; o.think = 0.5; }
            else { o.state = 'stumble'; o.st = 0.5; }
          }
        } else this.steer(o, o.x, o.z, 0, 8, dt);
        continue;
      }
      // boştaki ya da havadaki top
      if (o.receiving || o.job === 'race' || o.job === 'attack') {
        o.react = (o.react ?? (o.job === 'attack' ? 0.2 : 0.2)) - dt;
        if (o.react > 0) continue;
        if (!o.meet || this.time - o.meet.at > 0.25) {
          const path = predict(this.ball, 3);
          const pt = path.find(q => q.y < 1.9 && Math.hypot(q.x - o.x, q.z - o.z) / max <= q.t + 0.1) || path[path.length - 1];
          o.meet = { x: pt.x, z: pt.z, at: this.time };
        }
        this.steer(o, o.meet.x, o.meet.z, max, 12, dt);
      } else if (o.job === 'support') this.steer(o, o.tx, o.tz, max * 0.7, 8, dt);
      else if (o.job === 'cover') this.steer(o, b.x * 0.6, b.z - 9, max * 0.6, 8, dt);
      else this.steer(o, o.x + Math.sin(this.time * 1.3 + o.id) * 2, o.z - 1.5, max * 0.45, 6, dt);
    }
    if (!this.result) this.strikeCheck();
  }

  /** Topu taşıyan rakibin davranışı. */
  withBall(o, dt, max) {
    if (o === this.winger) { o.vx = o.vz = 0; return; }
    o.think = (o.think ?? 0) - dt;
    const me = this.me, gap = dist(o, me);
    if (this.type === 'intercept') {
      o.vx *= 1 - dt * 4; o.vz *= 1 - dt * 4;
      turn(o, headingTo((this.chain[this.step + 1] || { x: 0 }).x - o.x, (this.chain[this.step + 1] || { z: 0 }).z - o.z), dt * 8);
      if (o.think <= 0) {
        const i = this.chain.indexOf(o);
        if (i >= 0 && i < this.chain.length - 1) { this.step = i + 1; this.opponentPasses(o, this.chain[i + 1]); }
        else this.opponentShoots(o);
      }
      return;
    }
    if (this.type === 'midfield') {
      this.steer(o, o.x, o.z - 6, max * 0.8, 10, dt);
      return;
    }
    // savunmacıyı geçmeye çalışan hücumcu
    this.target ||= { x: clamp(o.x, -8, 8), z: 11 };
    this.weave ??= 0;
    this.weave -= dt;
    if (this.weave <= 0) { this.weave = this.rand(0.7, 1.2); this.target.x = clamp(o.x + this.rand(-7, 7), -14, 14); }
    let tx = this.target.x - o.x, tz = this.target.z - o.z;
    const l = Math.hypot(tx, tz) || 1;
    let vx = tx / l * max * 0.82, vz = tz / l * max * 0.82;
    const inFront = me.z < o.z && gap < 3.4 && me.state === 'idle';
    if (inFront && o.cool <= 0 && this.type === 'duel') {
      o.cool = 1.8; o.feintT = 0.5;
      o.side = o.x > me.x ? 1 : -1;
      if (this.rng() < 0.4) o.side *= -1;
      this.events.push({ type: 'kick', power: 0.1 });
    }
    if (o.feintT > 0) { vx = o.side * max * 1.05; vz = -max * 0.6; o.state = 'idle'; }
    accel(o, vx, vz, 14, dt);
    o.x = clamp(o.x + o.vx * dt, -30, 30); o.z += o.vz * dt;
    turn(o, headingTo(o.vx, o.vz), dt * 10);
    // omuz omuza: topu savunmacının ayağına kaptırabilir
    if (me.state === 'idle' && me.cool <= 0 && dist(me, this.ball.p) < 0.55 && this.time > 0.8) {
      me.cool = 0.9;
      if (this.rng() < 0.3 + (this.stats.kuvvet - o.str) / 200) { this.owner = me; this.won = this.time; o.state = 'stumble'; o.st = 0.3; this.events.push({ type: 'won-duel' }); return; }
    }
    const mate = this.defs.find(q => q.job === 'support');
    if (mate && gap < 2.4 && o.think <= 0 && o.z < 24) {
      o.think = 1.2;
      if (this.rng() < 0.3) return this.opponentPasses(o, mate);
    }
    if (o.z < 16 || this.time > 9) this.opponentShoots(o);
  }

  /** Havadaki ya da önüne gelen topa rakibin ilk vuruşu. */
  strikeCheck() {
    if (this.owner || this.holder || this.type === 'midfield' || !this.shot) return;
    if (!this.shot.cross) return;
    const b = this.ball.p;
    for (const o of this.defs) {
      if (o === this.winger || o.noCtl > 0 || o.state === 'stumble' || o.state === 'down') continue;
      if (dist(o, b) < 1.45 && b.y < 2.3 && this.time - this.shot.at > 0.45) return this.opponentShoots(o, 0.18);
    }
  }

  moveMates(dt) {
    const b = this.ball.p;
    for (const m of this.mates) {
      if (this.result) { this.afterResult(m, dt); continue; }
      const max = 4 + m.str * 0.022;
      if (this.owner === m) { m.vx *= 1 - dt * 3; m.vz *= 1 - dt * 3; m.x += m.vx * dt; m.z += m.vz * dt; continue; }
      if (m.receiving) {
        const path = predict(this.ball, 2.5);
        const pt = path.find(q => q.y < 1.9 && Math.hypot(q.x - m.x, q.z - m.z) / max <= q.t + 0.1) || path[path.length - 1];
        this.steer(m, pt.x, pt.z, max * 1.1, 14, dt);
      } else if (m.job === 'mark') this.steer(m, m.mark.x * 0.92, m.mark.z - 1.4, max * 0.85, 9, dt);
      else if (m.job === 'run') this.steer(m, m.run.x, m.run.z, max * 0.7, 8, dt);
      else this.steer(m, clamp(b.x * 0.3 + m.x * 0.7, -20, 20), m.z, max * 0.4, 6, dt);
    }
  }

  deliverCross() {
    super.deliverCross();
    this.winger.state = 'kick';
  }

  onBodyHit(ev, speed) {
    if (ev.ref.role === 'gk') return super.onBodyHit(ev, speed);
    ev.ref.noCtl = 0.35;
    if (ev.ref === this.me) this.touched = this.time;
    this.events.push({ type: 'thud', speed: ev.speed });
  }

  onGoal() {
    this.events.push({ type: 'concede' });
    this.finish('conceded');
  }

  tryControl() {
    const b = this.ball;
    if (b.scored || b.p.y > 1.4 || this.pending) return;
    const sp = speedOf(b);
    for (const e of this.ents) {
      if (e.role === 'gk' || e.noCtl > 0 || e.state === 'down' || e.state === 'stumble' || e === this.winger) continue;
      const mine = e === this.me;
      const reach = e.receiving ? 1.1 : mine ? 0.95 : 0.65;
      const limit = e.receiving ? 28 : mine ? 14 + this.stats.dripling * 0.06 : 9;
      if (dist(e, b.p) > reach || sp > limit) continue;
      if (mine && this.shot?.cross && b.p.y > 0.4) continue;
      const passed = this.shot?.by === this.me;
      this.owner = e;
      this.holder = null;
      e.receiving = false;
      if (mine) {
        if (this.type === 'intercept' && this.shot?.pass) this.events.push({ type: 'won-duel' });
        this.won = this.time; this.shot = null; this.gk.plan = null;
      } else if (e.role === 'mate') {
        this.events.push({ type: 'control' });
        this.finish(this.type === 'midfield' ? 'buildup' : passed || this.won != null ? (this.type === 'intercept' ? 'intercepted' : 'won') : 'cleared');
      } else {
        e.think = this.type === 'intercept' ? this.rand(0.55, 0.95) : 0.45;
        this.shot = null;
      }
      return;
    }
  }

  checkEnd(dt) {
    if (this.result) { this.endT += dt; return; }
    const b = this.ball;
    if (b.scored || b.out) return;
    const mine = this.shot?.by === this.me;
    // kazanılan top: elinde tutarsan ya da sahadan çıkarırsan sahne biter
    if (this.owner === this.me && this.time - (this.won ?? this.time) > 3.2) return this.finish(this.winKind());
    if (mine && !this.owner) {
      if (this.flip && (b.p.z > 34 || Math.abs(b.p.x) > 26)) return this.finish('cleared');
      if (this.time - this.shot.at > 2.6) return this.finish(this.flip && b.p.z > 16 ? 'cleared' : this.type === 'midfield' ? 'buildup' : 'won');
    }
    if (this.type === 'midfield') {
      if (this.owner?.role === 'def') {
        this.heldT = (this.heldT || 0) + dt;
        if (this.heldT > 2.6) return this.finish('lost');
      } else this.heldT = 0;
    }
    if (this.shot && !this.owner && !this.shot.cross && !this.shot.loose && !mine) {
      if (speedOf(b) < 3 || this.saved) this.looseT += dt; else this.looseT = 0;
      if (this.looseT > 1.4) return this.finish(this.saved ? 'gksave' : 'cleared');
    }
    if (this.shot?.cross && !this.owner && this.time - this.shot.at > 3.4) return this.finish('cleared');
    if (this.time > 16) this.finish(this.owner?.role === 'def' ? 'lost' : this.winKind());
  }

  winKind() { return this.type === 'intercept' ? 'intercepted' : 'won'; }

  finish(kind) {
    if (this.result) return;
    if (kind === 'save') kind = 'gksave';
    else if (kind === 'miss' || kind === 'post' || kind === 'block') {
      kind = this.shot?.by === this.me ? 'cleared' : 'oppmiss';
    } else if (kind === 'intercept') kind = 'lost';
    super.finish(kind);
    if (kind === 'conceded') {
      const s = this.shot?.by?.role === 'def' ? this.shot.by : this.nearestFoe(this.me) || this.defs[0];
      this.scorer = s;
      this.celebrateAt = { x: (s.x >= 0 ? 1 : -1) * 22, z: 9 };
    }
  }
}

/** Sahne türüne göre doğru sınıfı kurar. */
export function createMoment(opts) {
  return DEFENSE_TYPES.includes(opts.type) ? new DefenseMoment(opts) : new Moment(opts);
}
