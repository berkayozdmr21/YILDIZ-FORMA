// Top fiziği. Birimler: metre, saniye. Kale çizgisi z=0, saha +z yönünde uzanır.
export const BALL_R = 0.11;
export const G = 9.81;
export const GOAL_HALF = 3.66;
export const GOAL_H = 2.44;
export const NET_D = 2.0;
export const POST_R = 0.06;

const DRAG = 0.0125;      // hava direnci (1/m)
const MAGNUS = 0.0052;    // falso kuvveti katsayısı
const BOUNCE = 0.62;      // çimde sekme
const MU = 0.45;          // çim sürtünmesi
const STEP = 1 / 240;

export function createBall(x = 0, z = 20, y = BALL_R) {
  return {
    p: { x, y, z }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 },
    knuckle: 0, t: 0, scored: false, out: false, touchedPost: false,
  };
}

export const cloneBall = b => ({ ...b, p: { ...b.p }, v: { ...b.v }, w: { ...b.w } });
export const speedOf = b => Math.hypot(b.v.x, b.v.y, b.v.z);

/**
 * Vuruş: yaw 0 = -z (kaleye doğru), artı yaw sağa.
 * contact: ayağın topa değdiği nokta (-1..1). Alt nokta topu kaldırır, üst nokta yere bastırır.
 * curve: artı değer topu sağa büker.
 */
export function kick(ball, { yaw, power, contactX = 0, contactY = -0.2, curve = 0, shotPower = 60, curveSkill = 60, lift = 0 }) {
  const top = 17 + 17 * (shotPower / 100);
  const speed = 7 + (top - 7) * Math.min(1, Math.max(0.05, power));
  const low = Math.max(0, -contactY), high = Math.max(0, contactY);
  const elev = (3 + low * 20 + power * 3 - high * 4 + lift) * Math.PI / 180;
  const dx = Math.sin(yaw), dz = -Math.cos(yaw);
  ball.v = { x: dx * speed * Math.cos(elev), y: speed * Math.sin(elev), z: dz * speed * Math.cos(elev) };
  const k = 30 + 45 * (curveSkill / 100);
  const side = Math.max(-1.2, Math.min(1.2, -curve + contactX * 0.6)); // artı = sola büker
  const top_ = high * 55 - low * 6 + Math.abs(side) * 30;              // artı = üst falso (kavisli vuruş dalar)
  ball.w = { x: -Math.cos(yaw) * top_, y: side * k, z: -Math.sin(yaw) * top_ };
  // Falsosuz sert vuruşta top havada yalpalar
  ball.knuckle = (Math.abs(side) < 0.12 && Math.abs(contactX) < 0.2 && power > 0.82 && low < 0.5) ? 1 : 0;
  ball.t = 0;
  ball.touchedPost = false;
  return ball;
}

function groundImpulse(b, vyIn) {
  const { v, w } = b;
  const ux = v.x + w.z * BALL_R;           // temas noktasının kayma hızı
  const uz = v.z - w.x * BALL_R;
  const slip = Math.hypot(ux, uz);
  if (slip < 1e-4) return;
  const need = slip * 0.4;                 // içi boş küre: kaymayı durduran hız değişimi
  const max = MU * (1 + BOUNCE) * vyIn;
  const s = Math.min(need, max) / slip;
  const dvx = -ux * s, dvz = -uz * s;
  v.x += dvx; v.z += dvz;
  w.x += -1.5 * dvz / BALL_R;
  w.z += 1.5 * dvx / BALL_R;
}

function collidePoint(b, cx, cy, cz, rad, e) {
  const nx = b.p.x - cx, ny = b.p.y - cy, nz = b.p.z - cz;
  const d = Math.hypot(nx, ny, nz), min = rad + BALL_R;
  if (d >= min || d < 1e-6) return 0;
  const ux = nx / d, uy = ny / d, uz = nz / d;
  b.p.x = cx + ux * min; b.p.y = cy + uy * min; b.p.z = cz + uz * min;
  const vn = b.v.x * ux + b.v.y * uy + b.v.z * uz;
  if (vn >= 0) return 0;
  b.v.x -= (1 + e) * vn * ux; b.v.y -= (1 + e) * vn * uy; b.v.z -= (1 + e) * vn * uz;
  b.w.x *= 0.5; b.w.y *= 0.5; b.w.z *= 0.5;
  b.knuckle = 0;
  return -vn;
}

function goalFrame(b, events) {
  if (Math.abs(b.p.z) > 0.5) return;
  for (const px of [-GOAL_HALF, GOAL_HALF]) {
    const hit = collidePoint(b, px, Math.min(Math.max(b.p.y, 0), GOAL_H), 0, POST_R, 0.72);
    if (hit) { b.touchedPost = true; events.push({ type: 'post', speed: hit }); }
  }
  const hit = collidePoint(b, Math.min(Math.max(b.p.x, -GOAL_HALF), GOAL_HALF), GOAL_H, 0, POST_R, 0.72);
  if (hit) { b.touchedPost = true; events.push({ type: 'post', speed: hit }); }
}

function netCollision(b, events) {
  const hit = (speed) => { if (speed > 1.5) events.push({ type: 'net', speed, x: b.p.x, y: b.p.y, z: b.p.z }); };
  const lx = GOAL_HALF - BALL_R;
  if (b.p.z < -NET_D + BALL_R) { b.p.z = -NET_D + BALL_R; hit(-b.v.z); b.v.z *= -0.08; b.v.x *= 0.35; b.v.y *= 0.35; }
  if (Math.abs(b.p.x) > lx) { hit(Math.abs(b.v.x)); b.p.x = Math.sign(b.p.x) * lx; b.v.x *= -0.1; b.v.z *= 0.4; }
  if (b.p.y > GOAL_H - BALL_R) { hit(b.v.y); b.p.y = GOAL_H - BALL_R; b.v.y *= -0.1; b.v.x *= 0.5; b.v.z *= 0.4; }
}

function substep(b, dt, events, noise) {
  const { p, v, w } = b;
  const sp = Math.hypot(v.x, v.y, v.z);
  const air = p.y > BALL_R + 0.03;
  let ax = -DRAG * sp * v.x, ay = -DRAG * sp * v.y - G, az = -DRAG * sp * v.z;
  if (air) {
    ax += MAGNUS * (w.y * v.z - w.z * v.y);
    ay += MAGNUS * (w.z * v.x - w.x * v.z);
    az += MAGNUS * (w.x * v.y - w.y * v.x);
    if (b.knuckle && sp > 14) {
      ax += noise * Math.sin(b.t * 17) * 4.5;
      ay += noise * Math.sin(b.t * 23 + 1) * 2.5;
    }
  }
  v.x += ax * dt; v.y += ay * dt; v.z += az * dt;
  const prevZ = p.z;
  p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
  b.t += dt;
  const decay = Math.exp(-dt / 5);
  w.x *= decay; w.y *= decay; w.z *= decay;

  if (p.y < BALL_R) {
    p.y = BALL_R;
    if (v.y < 0) {
      const vyIn = -v.y;
      if (vyIn > 0.8) { v.y = vyIn * BOUNCE; events.push({ type: 'bounce', speed: vyIn }); }
      else v.y = 0;
      b.knuckle = 0;
      groundImpulse(b, vyIn);
    }
  }
  if (p.y <= BALL_R + 0.005 && Math.abs(v.y) < 0.1) {
    const h = Math.hypot(v.x, v.z);
    if (h > 0) {
      const s = Math.max(0, h - (0.55 + 0.02 * h) * dt) / h;
      v.x *= s; v.z *= s;
      w.x *= s; w.z *= s; w.y *= 0.99;
    }
  }

  goalFrame(b, events);
  if (b.scored) netCollision(b, events);
  else {
    if (prevZ >= -BALL_R && p.z < -BALL_R && Math.abs(p.x) < GOAL_HALF - BALL_R && p.y < GOAL_H - BALL_R * 0.5) {
      b.scored = true;
      events.push({ type: 'goal' });
    }
    if (!b.scored && !b.out && (p.z < -0.6 || Math.abs(p.x) > 34.5 || p.z > 105)) {
      b.out = true;
      events.push({ type: 'out' });
    }
    if (p.z < -5) { p.z = -5; v.x *= 0.3; v.z *= -0.2; }
  }
}

/** obstacles: {x, z, y0, y1, r, vx, vz, ref, e} dikey kapsüller (küre için y0=y1) */
export function stepBall(b, dt, { events = [], obstacles = [], noise = 1 } = {}) {
  const n = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    substep(b, h, events, noise);
    for (const o of obstacles) {
      const cy = Math.min(Math.max(b.p.y, o.y0), o.y1);
      const dx = b.p.x - o.x, dz = b.p.z - o.z;
      if (dx * dx + dz * dz > 1) continue;
      b.v.x -= o.vx || 0; b.v.z -= o.vz || 0;
      const hit = collidePoint(b, o.x, cy, o.z, o.r, o.e ?? 0.35);
      b.v.x += o.vx || 0; b.v.z += o.vz || 0;
      if (hit) events.push({ type: 'body', speed: hit, ref: o.ref, part: o.part });
    }
  }
  return events;
}

/** Engelsiz yörünge tahmini (kaleci ve nişan çizgisi için). */
export function predict(ball, seconds, stop) {
  const b = cloneBall(ball);
  b.knuckle = 0;
  const pts = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    stepBall(b, 1 / 60);
    pts.push({ x: b.p.x, y: b.p.y, z: b.p.z, t: t + 1 / 60 });
    if (stop && stop(b)) break;
  }
  return pts;
}
