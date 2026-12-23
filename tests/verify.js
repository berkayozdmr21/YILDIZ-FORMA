import assert from 'node:assert/strict';
import { LEAGUES, TEAMS } from '../www/js/data/leagues.js';
import { createBall, cloneBall, kick, stepBall, predict, GOAL_HALF, GOAL_H } from '../www/js/physics.js';
import { Moment, headingTo, SKILLS } from '../www/js/match.js';
import { createMoment, DEFENSE_TYPES, DEFENSE_WINS } from '../www/js/defense.js';
import * as K from '../www/js/career.js';

let seed = 7;
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
Math.random = rng;
const test = (name, fn) => { fn(); console.log('✓', name); };

test('12 lig, 236 takım, renk ve isimler geçerli', () => {
  assert.equal(LEAGUES.length, 12);
  assert.equal(TEAMS.size, 236);
  assert.deepEqual(LEAGUES.map(l => l.teams.length), [20, 24, 20, 22, 18, 18, 20, 20, 18, 18, 18, 20]);
  for (const t of TEAMS.values()) {
    assert.match(t.c1, /^#[0-9A-F]{6}$/i, t.name); assert.match(t.c2, /^#[0-9A-F]{6}$/i, t.name);
    assert.match(t.pattern, /^[dshykcb]$/, t.name); assert.ok(t.str >= 40 && t.str <= 92, t.name);
  }
  assert.equal(new Set([...TEAMS.values()].map(t => t.name)).size, 236);
});

const shot = opts => { const b = createBall(0, 25); kick(b, { yaw: 0, power: 0.7, contactY: -0.2, ...opts }); return b; };

test('top düşer, seker ve durur', () => {
  const b = shot({ contactY: -1, power: 0.5 });
  const events = [];
  for (let i = 0; i < 900; i++) stepBall(b, 1 / 60, { events });
  assert.ok(events.some(e => e.type === 'bounce'));
  assert.ok(Math.hypot(b.v.x, b.v.z) < 3);
});

test('falso topu istenen yöne büker', () => {
  const at = curve => predict(shot({ curve }), 0.9).at(-1).x;
  assert.ok(at(1) > 1.2, 'sağa: ' + at(1));
  assert.ok(at(-1) < -1.2, 'sola: ' + at(-1));
  assert.ok(Math.abs(at(0)) < 0.05);
});

test('alt vuruş topu kaldırır, direk geri sektirir, gol sayılır', () => {
  const peak = y => Math.max(...predict(shot({ contactY: y }), 1.5).map(p => p.y));
  assert.ok(peak(-1) > peak(0) + 1);
  const post = createBall(3.66, 6); post.v = { x: 0, y: 1.5, z: -20 };
  const ev = [];
  for (let i = 0; i < 40; i++) stepBall(post, 1 / 60, { events: ev });
  assert.ok(ev.some(e => e.type === 'post'));
  const goal = createBall(1, 8); goal.v = { x: 0, y: 3, z: -22 };
  const ev2 = [];
  for (let i = 0; i < 120; i++) stepBall(goal, 1 / 60, { events: ev2 });
  assert.ok(ev2.some(e => e.type === 'goal') && ev2.some(e => e.type === 'net'));
  assert.ok(goal.p.z > -2 && goal.p.z < 0.2);
});

const stats = v => Object.fromEntries(Object.keys(K.ATTRS).map(k => [k, v]));

function play(type, skill, oppStr, n = 300) {
  const tally = {};
  for (let i = 0; i < n; i++) {
    const m = new Moment({ type, stats: stats(skill), oppStr, teamStr: 70, rng });
    let shotDone = false;
    for (let f = 0; f < 1800 && !m.result; f++) {
      const near = Math.hypot(m.me.x - m.ball.p.x, m.me.z - m.ball.p.z);
      const input = {};
      if (type === 'cross' && m.landing) { input.mx = (m.landing.x - m.me.x) / 2; input.mz = (m.landing.z - m.me.z) / 2; }
      if (type === 'run' || type === 'through') input.mz = -0.8;
      const ready = type === 'cross' ? m.shot?.cross && m.canKick && near < 1.5 : f > (type === 'through' ? 40 : 55) && m.canKick;
      if (!shotDone && ready) {
        const b = m.ball.p;
        let yaw, power = 0.75, contactY = type === 'freekick' ? -0.55 : -0.15;
        if (type === 'through') { const t = m.mates[0]; yaw = headingTo(t.x - b.x, t.z - 3 - b.z); power = 0.4; }
        else {
          const side = rng() < 0.5 ? -1 : 1;
          yaw = headingTo(side * 2.8 - b.x, -b.z);
          if (type === 'penalty') power = 0.65;
        }
        shotDone = m.shoot({ yaw, power, contactX: 0, contactY, curve: 0 });
      }
      m.update(1 / 60, input);
      for (const e of m.ents) assert.ok(Number.isFinite(e.x + e.z), 'oyuncu konumu bozuk');
      assert.ok(Number.isFinite(m.ball.p.x + m.ball.p.y + m.ball.p.z), 'top konumu bozuk');
    }
    const k = m.result?.kind || 'yok';
    tally[k] = (tally[k] || 0) + 1;
  }
  return tally;
}

test('pozisyonlar sonuçlanır ve zorluk mantıklı', () => {
  for (const type of ['run', 'through', 'freekick', 'penalty', 'cross']) {
    const weak = play(type, 45, 85), strong = play(type, 90, 60);
    console.log('  ', type.padEnd(9), 'zayıf', JSON.stringify(weak), '\n              güçlü', JSON.stringify(strong));
    assert.ok(!weak.yok && !strong.yok, 'sonuçlanmayan pozisyon var');
  }
});

test('bütün çalımlar yapılır, top oyuncuda kalır', () => {
  for (const id of Object.keys(SKILLS)) {
    const m = new Moment({ type: 'run', stats: stats(75), oppStr: 70, rng });
    m.defs.length = 0; m.ents = m.ents.filter(e => e.role !== 'def');
    assert.ok(m.skill(id), id);
    let high = 0;
    for (let i = 0; i < 90; i++) { m.update(1 / 60, {}); high = Math.max(high, m.ball.p.y); }
    assert.equal(m.me.skill, null, id);
    assert.equal(m.owner, m.me, id);
    assert.ok(Math.hypot(m.ball.p.x - m.me.x, m.ball.p.z - m.me.z) < 1.6, id);
    if (id === 'gokkusagi') assert.ok(high > 2);
  }
});

test('savunma ve orta saha sahneleri sonuçlanır', () => {
  for (const type of DEFENSE_TYPES) {
    for (const [skill, oppStr, label] of [[50, 85, 'zayıf'], [90, 60, 'güçlü']]) {
      const tally = {};
      for (let i = 0; i < 300; i++) {
        const m = createMoment({ type, stats: stats(skill), oppStr, teamStr: 70, rng });
        for (let f = 0; f < 1500 && !m.result; f++) {
          // basit oyuncu: topa (ya da düşeceği yere) koşar, yaklaşınca müdahale eder, alınca ileri atar
          const goal = m.type === 'clear' && !m.shot?.by?.role !== 'me' && m.landing ? m.landing : m.ball.p;
          const input = { mx: (goal.x - m.me.x) / 1.5, mz: (goal.z - m.me.z) / 1.5 };
          if (m.owner?.role === 'def' && m.owner !== m.winger && Math.hypot(m.me.x - m.ball.p.x, m.me.z - m.ball.p.z) < 1.7) m.action();
          if (m.canKick && (m.ball.p.y > 0.5 || m.owner === m.me)) {
            m.shoot({ yaw: type === 'midfield' ? headingTo(m.mates[0].x - m.ball.p.x, m.mates[0].z - m.ball.p.z) : Math.PI, power: type === 'midfield' ? 0.5 : 0.9, contactX: 0, contactY: -0.5, curve: 0 });
          }
          m.update(1 / 60, input);
          assert.ok(Number.isFinite(m.ball.p.x + m.ball.p.y + m.ball.p.z + m.me.x), type);
        }
        const k = m.result?.kind || 'yok';
        tally[k] = (tally[k] || 0) + 1;
      }
      console.log('  ', type.padEnd(9), label, JSON.stringify(tally));
      assert.ok(!tally.yok, type + ' sonuçlanmadı');
      assert.ok(DEFENSE_WINS.some(k => tally[k]), type + ' hiç kazanılamıyor');
    }
  }
});

test('her maçta 6-11 sahne, savunma ve orta saha dahil', () => {
  for (const position of ['ST', 'LW', 'AM']) for (let n = 6; n <= 11; n++) for (let i = 0; i < 50; i++) {
    const list = K.momentTypes(position, n, rng);
    assert.equal(list.length, n);
    assert.ok(list.includes('midfield'));
    assert.ok(list.some(x => x === 'duel' || x === 'clear' || x === 'intercept'));
    assert.ok(list.filter(x => x === 'penalty').length <= 1);
  }
});

test('şut tuşu: nişan kaleyi bulur, pas arkadaşa gider', () => {
  const tally = {};
  for (const type of ['run', 'freekick', 'penalty', 'through']) {
    for (let i = 0; i < 300; i++) {
      const m = new Moment({ type, stats: stats(75), oppStr: 72, rng });
      for (let f = 0; f < 36; f++) m.update(1 / 60, {});
      assert.equal(m.kickKind, 'shot');
      if (type === 'through') m.pressPass();
      else if (m.canKick) m.shoot(m.buttonAim({ x: 0, z: 0 }, type === 'run' ? 0.5 : 0.6));
      for (let f = 0; f < 1200 && !m.result; f++) m.update(1 / 60, {});
      const k = m.result?.kind || 'yok';
      (tally[type] ||= {})[k] = (tally[type][k] || 0) + 1;
    }
    console.log('  ', type.padEnd(9), JSON.stringify(tally[type]));
  }
  // rakip yokken şut her zaman çerçeveyi bulmalı
  let off = [];
  for (let i = 0; i < 100; i++) {
    const m = new Moment({ type: 'run', stats: stats(99), rng });
    const aim = m.buttonAim({ x: i % 2 ? 1 : -1, z: 0 }, (i % 11) / 10);
    const ball = cloneBall(m.ball);
    kick(ball, { ...aim, shotPower: 99, curveSkill: 99 });
    const path = predict(ball, 3, q => q.p.z <= 0);
    const end = path[path.length - 1];
    if (!(end.z <= 0.05 && Math.abs(end.x) < GOAL_HALF && end.y < GOAL_H)) off.push([end.x, end.y, end.z].map(n => n.toFixed(2)).join(' '));
  }
  assert.deepEqual(off, []);
  assert.ok((tally.penalty.goal || 0) > 150, 'penaltı');
  assert.ok((tally.freekick.goal || 0) > 30, 'frikik');
  assert.ok((tally.run.goal || 0) > 30, 'şut');
  assert.ok((tally.through.assist || 0) + (tally.through.teamgoal || 0) > 30, 'pas');
});

test('atak sürer: pas iste, seken top, savunmadan geri alma, uzaklaştırma', () => {
  const run = (m, frames) => { for (let f = 0; f < frames && !m.result; f++) m.update(1 / 60, {}); };
  // savunmacıları kenarda yerde tut (ofsayt çizgisi için sahada kalsınlar)
  const clearPitch = m => { for (const d of m.defs) Object.assign(d, { x: 32, z: 2, state: 'stumble', st: -100 }); };
  // pas ver, geri iste
  let m = new Moment({ type: 'run', stats: stats(90), rng });
  clearPitch(m);
  assert.equal(m.passLabel, 'PAS');
  assert.ok(m.pressPass());
  for (let f = 0; f < 120 && m.owner?.role !== 'mate'; f++) m.update(1 / 60, {});
  assert.equal(m.owner?.role, 'mate', 'pas arkadaşa ulaşmadı');
  assert.equal(m.passLabel, 'PAS İSTE');
  assert.ok(m.pressPass());
  for (let f = 0; f < 240 && m.owner !== m.me && !m.result; f++) m.update(1 / 60, {});
  assert.equal(m.owner, m.me, 'pas geri gelmedi ' + m.result?.kind);
  // direkten dönen topu geri alınca atak sürer
  m = new Moment({ type: 'run', stats: stats(90), rng });
  clearPitch(m);
  m.mates.length = 0; m.ents = m.ents.filter(e => e.role !== 'mate');
  m.me.x = 0; m.me.z = 14; m.ball.p.x = 0; m.ball.p.z = 13.4;
  m.shoot({ yaw: headingTo(GOAL_HALF, -13.4), power: 0.6, contactY: -0.1, curve: 0, lift: 0, to: null });
  let posted = false;
  for (let f = 0; f < 600 && !m.result && m.owner !== m.me; f++) {
    m.update(1 / 60, posted ? { mx: (m.ball.p.x - m.me.x) / 1.5, mz: (m.ball.p.z - m.me.z) / 1.5 } : {});
    posted ||= m.events.splice(0).some(e => e.type === 'post' || e.type === 'save');
  }
  assert.ok(m.result?.kind !== 'miss' || !posted, 'direkten dönen topta atak bitti');
  // savunma topu alır; müdahaleyle geri alınabilir, alınmazsa ileri vurur
  let back = 0, away = 0;
  for (let i = 0; i < 200; i++) {
    m = new Moment({ type: 'run', stats: stats(75), oppStr: 70, rng });
    const d = m.defs[0];
    m.me.x = 0; m.me.z = 24; d.x = 0.6; d.z = 22.6; m.ball.p.x = 0.5; m.ball.p.z = 23;
    m.takeByDef(d);
    assert.ok(!m.result, 'savunma alınca atak hemen bitmemeli');
    const chase = i % 2 === 0;
    for (let f = 0; f < 600 && !m.result && !(chase && m.owner === m.me); f++) {
      if (chase && m.owner === d && Math.hypot(m.me.x - m.ball.p.x, m.me.z - m.ball.p.z) < 2) m.action();
      m.update(1 / 60, chase ? { mx: (m.ball.p.x - m.me.x), mz: (m.ball.p.z - m.me.z) } : {});
    }
    if (chase && m.owner === m.me) back++;
    if (!chase && m.result?.kind === 'away') away++;
  }
  console.log('   geri alma', back, '/ 100, uzaklaştırma', away, '/ 100');
  assert.ok(back > 30, 'top geri alınamıyor');
  assert.ok(away > 70, 'savunma uzaklaştırmıyor');
});

test('tam kariyer: 25 sezon boyunca tutarlı kalır', () => {
  const look = { height: 182, weight: 77, muscle: 55 };
  const team = LEAGUES.find(l => l.id === 'tur2').teams[3];
  const c = K.createCareer({ name: 'Test Oyuncu', nation: 'TUR', position: 'ST', foot: 'R', number: 9, look, archetype: 'golcu', personality: 'pro', teamId: team.id });
  for (let season = 0; season < 25; season++) {
    while (K.nextFixture(c)) {
      K.train(c, 'sut') || K.rest(c);
      const plan = K.planMatch(c, rng);
      if (!plan.goals) assert.ok(plan.moments.length >= 6 && plan.moments.length <= 11);
      const goals = plan.moments.filter(() => rng() < 0.3).length;
      const own = plan.goals ? plan.goals[0] : plan.events.filter(e => e.side === 0).length + goals;
      const their = plan.goals ? plan.goals[1] : plan.events.filter(e => e.side === 1).length;
      K.finishMatch(c, { score: [own, their], goals, assists: 0, chances: plan.moments.length, good: 1, bad: 1, status: plan.status, fx: plan.fx, energyLeft: 50 }, rng);
    }
    const rows = K.standings(c);
    assert.ok(rows.every(r => r.P === K.totalRounds(c)), 'her takım tüm maçları oynamalı');
    const s = K.endSeason(c, rng);
    for (const lg of LEAGUES) assert.equal(c.members[lg.id].length, lg.teams.length, lg.id);
    assert.equal(new Set(Object.values(c.members).flat()).size, 236);
    if (season < 3 || s.retired) console.log('  ', s.label, s.stats.team, s.rank + '.', s.stats.goals, 'gol, güç', K.overall(c));
    if (s.retired) break;
    if (s.offers[0] && rng() < 0.6) K.transfer(c, s.offers[0]);
    JSON.parse(JSON.stringify(c));
  }
});
