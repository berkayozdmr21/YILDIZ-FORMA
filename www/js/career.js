// Kariyer mantığı: oyuncu, fikstür, puan durumu, antrenman, maç planı, transfer, sezon sonu.
// Tamamen çizimden bağımsız; node ile test edilir. Durum (c) JSON olarak kaydedilir.
import { LEAGUES, TEAMS, COUNTRIES } from './data/leagues.js';
import { randomName } from './data/names.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const ATTRS = {
  sut: 'Şut', guc: 'Şut gücü', falso: 'Falso', pas: 'Pas', dripling: 'Dripling',
  hiz: 'Hız', kondisyon: 'Kondisyon', kuvvet: 'Kuvvet', kafa: 'Kafa',
};
export const POSITIONS = { ST: 'Santrfor', LW: 'Kanat', AM: 'Ofansif orta saha' };
export const ARCHETYPES = {
  golcu: { name: 'Doğal Golcü', desc: 'Ceza sahasında acımasız bitirici.', mods: { sut: 10, guc: 4, kafa: 4, pas: -4 } },
  roket: { name: 'Roket Kanat', desc: 'Açık alanda yakalanamaz.', mods: { hiz: 11, dripling: 6, kuvvet: -6, kafa: -5 } },
  maestro: { name: 'Maestro', desc: 'Oyunu görür, pası iğne deliğinden geçirir.', mods: { pas: 12, falso: 7, hiz: -3, kuvvet: -3 } },
  tank: { name: 'Hedef Adam', desc: 'Güçlü, uzun toplarda kral.', mods: { kuvvet: 12, kafa: 10, guc: 5, hiz: -6, dripling: -5 } },
  sokak: { name: 'Sokak Cambazı', desc: 'Çalım ve falso ustası.', mods: { dripling: 12, falso: 8, kondisyon: -4, kafa: -5 } },
  motor: { name: 'Tükenmez Motor', desc: '90 dakika aynı tempoda.', mods: { kondisyon: 13, hiz: 4, pas: 3, falso: -5 } },
};
export const PERSONALITIES = {
  pro: { name: 'Profesyonel', desc: 'Antrenmanda daha hızlı gelişir.' },
  lider: { name: 'Lider', desc: 'Hoca ve takım güveni daha hızlı artar.' },
  showman: { name: 'Şovmen', desc: 'Taraftar sevgisi ve sponsor geliri yüksek.' },
  sogukkanli: { name: 'Soğukkanlı', desc: 'Büyük maçlarda reyting düşmez.' },
};
export const SHOP = {
  krampon1: { name: 'Hafif krampon', price: 4000, desc: 'Hız +2', attrs: { hiz: 2 } },
  krampon2: { name: 'Falso kramponu', price: 15000, desc: 'Falso +4, Şut +1', attrs: { falso: 4, sut: 1 } },
  krampon3: { name: 'Usta işi krampon', price: 90000, desc: 'Şut +3, Güç +3', attrs: { sut: 3, guc: 3 } },
  antrenor: { name: 'Özel antrenör', price: 60000, desc: 'Antrenman kazancı %30 artar' },
  fizyo: { name: 'Kişisel fizyoterapist', price: 40000, desc: 'Enerji daha hızlı yenilenir, sakatlık azalır' },
  araba: { name: 'Spor araba', price: 250000, desc: 'Taraftar ve moral artar', fans: 8, morale: 10 },
  ev: { name: 'Deniz manzaralı ev', price: 900000, desc: 'Her hafta ek moral', fans: 5 },
};

export const leagueById = id => LEAGUES.find(l => l.id === id);

/** Fizik ölçülerinin yeteneklere etkisi. */
export function physiqueMods({ height, weight, muscle }) {
  const h = height - 180, w = weight - (height - 104), m = muscle - 50;
  return {
    kafa: Math.round(h * 0.45),
    hiz: Math.round(-h * 0.14 - w * 0.28),
    dripling: Math.round(-h * 0.18),
    kuvvet: Math.round(w * 0.45 + m * 0.16 + h * 0.1),
    guc: Math.round(m * 0.12 + w * 0.1),
    kondisyon: Math.round(-m * 0.08 - Math.max(0, w) * 0.2),
  };
}

export function baseAttrs(archetype, look, position) {
  const a = Object.fromEntries(Object.keys(ATTRS).map(k => [k, 52]));
  const posMods = { ST: { sut: 4, kafa: 3 }, LW: { hiz: 4, dripling: 3 }, AM: { pas: 5, falso: 3 } }[position];
  for (const src of [posMods, ARCHETYPES[archetype].mods, physiqueMods(look)]) {
    for (const [k, v] of Object.entries(src || {})) a[k] = clamp(a[k] + v, 25, 80);
  }
  return a;
}

/** Ekipman dahil oyunda kullanılan değerler. */
export function effectiveAttrs(c) {
  const a = { ...c.attrs };
  for (const id of c.owned) for (const [k, v] of Object.entries(SHOP[id]?.attrs || {})) a[k] = clamp(a[k] + v, 1, 99);
  return a;
}

export function overall(c) {
  const w = {
    ST: { sut: 3, guc: 2, hiz: 1.5, kafa: 1.5, dripling: 1.5, kuvvet: 1, kondisyon: 0.7, pas: 0.6, falso: 0.6 },
    LW: { hiz: 3, dripling: 3, sut: 1.8, falso: 1.2, pas: 1.3, kondisyon: 1, guc: 0.8, kuvvet: 0.4, kafa: 0.2 },
    AM: { pas: 3, dripling: 2.2, falso: 1.8, sut: 1.5, guc: 1, hiz: 1, kondisyon: 1, kuvvet: 0.5, kafa: 0.2 },
  }[c.position];
  const a = effectiveAttrs(c);
  let s = 0, t = 0;
  for (const [k, v] of Object.entries(w)) { s += a[k] * v; t += v; }
  return Math.round(s / t);
}

export const marketValue = c => Math.round(Math.pow(Math.max(1, overall(c) - 40), 3.1) * 90 * (c.age < 24 ? 1.6 : c.age < 30 ? 1.2 : 0.5) / 1000) * 1000;
export const wageFor = (team, ovr) => {
  const country = COUNTRIES[leagueById(team.leagueId).country];
  return Math.round(Math.pow(Math.max(5, team.str - 40), 2.3) * 2.2 * country.wage * clamp(0.5 + (ovr - 50) / 40, 0.4, 1.8) / 100) * 100;
};

// ---- fikstür ve puan durumu ----
export function makeFixtures(n) {
  const ids = [...Array(n).keys()];
  const first = [];
  for (let r = 0; r < n - 1; r++) {
    const round = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ids[i], b = ids[n - 1 - i];
      round.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    first.push(round);
    ids.splice(1, 0, ids.pop());
  }
  return [...first, ...first.map(r => r.map(([a, b]) => [b, a]))];
}

const emptyRow = () => ({ P: 0, W: 0, D: 0, L: 0, GF: 0, GA: 0, Pts: 0 });

/** Ligdeki takım kimlikleri (yükselme/düşme sonrası değişebilir). */
export const leagueTeams = (c, leagueId) => c.members[leagueId].map(id => TEAMS.get(id));
export const teamLeague = (c, teamId) => Object.keys(c.members).find(l => c.members[l].includes(teamId));
export const myTeam = c => TEAMS.get(c.teamId);
export const myLeague = c => leagueById(teamLeague(c, c.teamId));

function startSeason(c) {
  const ids = c.members[teamLeague(c, c.teamId)];
  c.fixtures = makeFixtures(ids.length);
  // fikstür her sezon karışsın
  c.order = ids.slice().sort(() => Math.random() - 0.5);
  c.table = Object.fromEntries(ids.map(id => [id, emptyRow()]));
  c.round = 0;
  c.season = { apps: 0, goals: 0, assists: 0, ratingSum: 0, motm: 0 };
  c.energy = 100;
  c.trained = false;
}

export function createCareer({ name, nation, position, foot, number, look, archetype, personality, teamId }) {
  const c = {
    version: 1, name, nation, position, foot, number, look, archetype, personality,
    age: 17, year: 2026, attrs: baseAttrs(archetype, look, position), xp: {},
    teamId, members: Object.fromEntries(LEAGUES.map(l => [l.id, l.teams.map(t => t.id)])),
    money: 2500, fans: 5, trust: 45, team: 50, morale: 70, injury: 0, owned: [], caps: 0, intGoals: 0,
    totals: { apps: 0, goals: 0, assists: 0, trophies: [] }, news: [], history: [], form: [],
  };
  c.wage = wageFor(TEAMS.get(teamId), overall(c));
  startSeason(c);
  addNews(c, `${name}, ${TEAMS.get(teamId).name} ile ilk profesyonel sözleşmesini imzaladı.`);
  return c;
}

export function addNews(c, text) { c.news.unshift(text); c.news.length = Math.min(c.news.length, 12); }

export const totalRounds = c => c.fixtures.length;
export function nextFixture(c) {
  if (c.round >= totalRounds(c)) return null;
  const me = c.order.indexOf(c.teamId);
  const pair = c.fixtures[c.round].find(p => p.includes(me));
  const home = pair[0] === me;
  return { home, opp: TEAMS.get(c.order[home ? pair[1] : pair[0]]), round: c.round + 1 };
}

export function standings(c) {
  return Object.entries(c.table)
    .map(([id, r]) => ({ team: TEAMS.get(id), ...r }))
    .sort((a, b) => b.Pts - a.Pts || (b.GF - b.GA) - (a.GF - a.GA) || b.GF - a.GF || b.team.str - a.team.str);
}

function poisson(mean, rng) {
  const L = Math.exp(-mean);
  let k = 0, p = 1;
  do { k++; p *= rng(); } while (p > L);
  return k - 1;
}
const expected = (a, b, home) => clamp(1.3 * Math.exp((a - b) / 24) + (home ? 0.22 : -0.08), 0.2, 3.8);

function record(table, homeId, awayId, hg, ag) {
  const h = table[homeId], a = table[awayId];
  h.P++; a.P++; h.GF += hg; h.GA += ag; a.GF += ag; a.GA += hg;
  if (hg > ag) { h.W++; a.L++; h.Pts += 3; } else if (hg < ag) { a.W++; h.L++; a.Pts += 3; } else { h.D++; a.D++; h.Pts++; a.Pts++; }
}

// ---- antrenman ve dinlenme ----
export function trainingGain(c, attr) {
  const v = c.attrs[attr];
  const ageK = c.age <= 20 ? 1.35 : c.age <= 25 ? 1.1 : c.age <= 30 ? 0.75 : 0.4;
  const bonus = (c.owned.includes('antrenor') ? 1.3 : 1) * (c.personality === 'pro' ? 1.2 : 1);
  return Math.max(0.12, (96 - v) / 50) * ageK * bonus;
}

export function train(c, attr) {
  if (c.trained || c.energy < 25 || c.injury > 0) return null;
  c.trained = true;
  c.energy -= 25;
  const gain = trainingGain(c, attr);
  const gained = addXp(c, attr, gain);
  c.trust = clamp(c.trust + (c.personality === 'lider' ? 2 : 1), 0, 100);
  return { gain, gained };
}

export function addXp(c, attr, amount) {
  c.xp[attr] = (c.xp[attr] || 0) + amount;
  let up = 0;
  while (c.xp[attr] >= 1 && c.attrs[attr] < 99) { c.xp[attr] -= 1; c.attrs[attr]++; up++; }
  return up;
}

export function rest(c) {
  if (c.trained) return false;
  c.trained = true;
  c.energy = clamp(c.energy + 30, 0, 100);
  c.morale = clamp(c.morale + 5, 0, 100);
  return true;
}

export function buy(c, id) {
  const item = SHOP[id];
  if (c.owned.includes(id) || c.money < item.price) return false;
  c.money -= item.price;
  c.owned.push(id);
  c.fans = clamp(c.fans + (item.fans || 0), 0, 100);
  c.morale = clamp(c.morale + (item.morale || 0), 0, 100);
  return true;
}

// ---- maç ----
const ATTACK = {
  ST: { run: 4, cross: 3, through: 0.8, freekick: 0.6, penalty: 0.4 },
  LW: { run: 5, cross: 1.2, through: 2.5, freekick: 0.8, penalty: 0.3 },
  AM: { run: 2.5, cross: 0.8, through: 4, freekick: 1.4, penalty: 0.35 },
};
const DEFEND = { duel: 3, clear: 2, intercept: 2 };
// sahnelerin hücum / savunma / orta saha payı
const SHARE = { ST: [0.6, 0.2, 0.2], LW: [0.55, 0.2, 0.25], AM: [0.45, 0.25, 0.3] };

function weighted(weights, rng) {
  let r = rng() * Object.values(weights).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(weights)) if ((r -= w) <= 0) return k;
  return Object.keys(weights)[0];
}

/** Her maçta en az bir savunma ve bir orta saha sahnesi; frikik ve penaltı en fazla bir kez. */
export function momentTypes(position, count, rng) {
  const [att, def] = SHARE[position];
  const nDef = Math.max(1, Math.round(count * def));
  const nMid = Math.max(1, Math.round(count * (1 - att - def)));
  const list = [];
  const once = new Set();
  while (list.length < count - nDef - nMid) {
    const t = weighted(ATTACK[position], rng);
    // aynı sahne bir maçta en çok üç kez
    if ((t === 'penalty' || t === 'freekick') && once.has(t)) continue;
    if (list.filter(x => x === t).length >= 3) continue;
    once.add(t);
    list.push(t);
  }
  for (let i = 0; i < nDef; i++) list.push(weighted(DEFEND, rng));
  for (let i = 0; i < nMid; i++) list.push('midfield');
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  return list;
}

export function planMatch(c, rng = Math.random) {
  const fx = nextFixture(c);
  const mine = myTeam(c);
  const ovr = overall(c);
  if (c.injury > 0) {
    return { fx, status: 'injured', from: 90, moments: [], goals: [poisson(expected(mine.str, fx.opp.str, fx.home), rng), poisson(expected(fx.opp.str, mine.str, !fx.home), rng)] };
  }
  const score = c.trust + (ovr - (mine.str - 10)) * 2.2;
  const status = score >= 30 && c.energy >= 30 ? 'starter' : 'sub';
  const from = status === 'starter' ? 0 : 50 + Math.floor(rng() * 16);
  const count = status === 'sub' ? 6 + (rng() < 0.4 ? 1 : 0) : 8 + Math.floor(rng() * 4);
  const types = momentTypes(c.position, count, rng);
  const span = 90 - from;
  const moments = types.map((type, i) => ({ minute: Math.max(1, Math.round(from + span * (i + 0.2 + rng() * 0.6) / count)), type }));
  // senin dışındaki goller: senin anların olduğu için takım beklentisi biraz düşük tutulur
  const times = n => Array.from({ length: n }, () => 1 + Math.floor(rng() * 90));
  const own = times(poisson(expected(mine.str, fx.opp.str, fx.home) * 0.3, rng));
  const their = times(poisson(expected(fx.opp.str, mine.str, !fx.home) * 0.7, rng));
  const events = [
    ...own.map(minute => ({ minute, side: 0, scorer: randomName(leagueById(mine.leagueId).country, rng) })),
    ...their.map(minute => ({ minute, side: 1, scorer: randomName(leagueById(fx.opp.leagueId).country, rng) })),
  ].sort((a, b) => a.minute - b.minute);
  return { fx, status, from, moments, events };
}

export function matchRating({ goals, assists, chances, good, bad, won, lost }) {
  let r = 6.0 + goals * 1.0 + assists * 0.7 + good * 0.14 - bad * 0.14 + (won ? 0.4 : lost ? -0.35 : 0);
  if (!chances) r = 6.0 + (won ? 0.2 : lost ? -0.2 : 0);
  return clamp(Math.round(r * 10) / 10, 3, 10);
}

/** res: {score:[bizim, rakip], goals, assists, chances, good, bad, status, energyLeft, fx} */
export function finishMatch(c, res, rng = Math.random) {
  const { fx, score, status } = res;
  const played = status === 'starter' || status === 'sub';
  const won = score[0] > score[1], lost = score[0] < score[1];
  let rating = null;
  if (played) {
    rating = matchRating({ ...res, won, lost });
    if (c.personality === 'sogukkanli' && fx.opp.str > myTeam(c).str + 5 && rating < 6) rating = 6;
    c.season.apps++; c.totals.apps++;
    c.season.goals += res.goals; c.totals.goals += res.goals;
    c.season.assists += res.assists; c.totals.assists += res.assists;
    c.season.ratingSum += rating;
    if (rating >= 8.3) c.season.motm++;
    c.form.push(rating); if (c.form.length > 5) c.form.shift();
    const lead = c.personality === 'lider' ? 1.4 : 1;
    c.trust = clamp(c.trust + (rating - 6.3) * 5 * lead, 0, 100);
    c.team = clamp(c.team + (rating - 6.4) * 2.5 * lead + res.assists * 2, 0, 100);
    c.fans = clamp(c.fans + ((rating - 6.5) * 2 + res.goals * 1.5) * (c.personality === 'showman' ? 1.5 : 1), 0, 100);
    c.morale = clamp(c.morale + (rating - 6.3) * 6 + (won ? 3 : lost ? -4 : 0), 0, 100);
    // maç tecrübesi
    const k = c.age <= 21 ? 1.2 : c.age <= 28 ? 0.8 : 0.3;
    const gain = (attr, amt) => addXp(c, attr, amt * k * Math.max(0.15, (96 - c.attrs[attr]) / 45));
    gain('sut', res.goals * 0.25 + 0.05); gain('pas', res.assists * 0.3 + 0.05);
    gain('dripling', res.good * 0.05 + 0.04); gain('kondisyon', status === 'starter' ? 0.15 : 0.05);
  } else {
    c.morale = clamp(c.morale - 4, 0, 100);
    c.trust = clamp(c.trust + 2, 0, 100);
  }
  const bonus = played ? Math.round((res.goals * 0.25 + res.assists * 0.15 + (won ? 0.2 : 0)) * c.wage) : 0;
  const sponsor = Math.round(c.fans ** 2 * (c.personality === 'showman' ? 1.6 : 1));
  const pay = c.wage + bonus + sponsor;
  c.money += pay;

  // diğer maçlar
  const me = c.order.indexOf(c.teamId);
  for (const [a, b] of c.fixtures[c.round]) {
    const h = TEAMS.get(c.order[a]), w = TEAMS.get(c.order[b]);
    if (a === me) record(c.table, h.id, w.id, score[0], score[1]);
    else if (b === me) record(c.table, h.id, w.id, score[1], score[0]);
    else record(c.table, h.id, w.id, poisson(expected(h.str, w.str, true), rng), poisson(expected(w.str, h.str, false), rng));
  }
  c.round++;
  c.trained = false;

  // toparlanma ve sakatlık
  const fizyo = c.owned.includes('fizyo');
  if (played) c.energy = clamp(res.energyLeft ?? c.energy - 30, 0, 100);
  c.energy = clamp(c.energy + (fizyo ? 48 : 36) + (c.attrs.kondisyon - 55) * 0.3, 0, 100);
  if (c.owned.includes('ev')) c.morale = clamp(c.morale + 3, 0, 100);
  if (c.injury > 0) c.injury--;
  else if (played && rng() < (fizyo ? 0.012 : 0.028) * (res.energyLeft < 25 ? 2.5 : 1)) {
    c.injury = 1 + Math.floor(rng() * 4);
    addNews(c, `Kötü haber: ${c.injury} hafta sakatsın.`);
  }

  if (played && res.goals >= 3) addNews(c, `${c.name} ${fx.opp.name} karşısında hat-trick yaptı!`);
  else if (rating >= 8.3) addNews(c, `${c.name} maçın adamı seçildi (${rating.toFixed(1)}).`);

  // milli takım
  let callUp = false;
  const avg = c.season.apps ? c.season.ratingSum / c.season.apps : 0;
  if (c.round % 8 === 0 && overall(c) >= 70 && avg >= 6.8 && c.injury === 0) {
    callUp = true;
    c.caps++;
    const scored = rng() < 0.35 ? 1 : 0;
    c.intGoals += scored;
    c.fans = clamp(c.fans + 4 + scored * 3, 0, 100);
    addNews(c, `Milli takım: ${c.caps}. kez milli formayı giydin${scored ? ' ve gol attın' : ''}.`);
  }
  return { rating, pay, bonus, sponsor, callUp };
}

// ---- transfer ----
export function transferOffers(c, rng = Math.random, count = 3) {
  const ovr = overall(c);
  const avg = c.season.apps ? c.season.ratingSum / c.season.apps : 6;
  const target = ovr + 8 + (avg - 6.5) * 7 + c.fans * 0.04;
  const pool = [...TEAMS.values()].filter(t => t.id !== c.teamId && t.str <= target + 3 && t.str >= target - 14);
  const fallback = [...TEAMS.values()].filter(t => t.id !== c.teamId).sort((a, b) => Math.abs(a.str - target) - Math.abs(b.str - target)).slice(0, 12);
  const list = (pool.length >= count ? pool : fallback).slice();
  const offers = [];
  while (offers.length < count && list.length) {
    const t = list.splice(Math.floor(rng() * list.length), 1)[0];
    const role = t.str > ovr + 14 ? 'Yedek adayı' : t.str > ovr + 7 ? 'Rotasyon oyuncusu' : 'İlk 11 oyuncusu';
    offers.push({ teamId: t.id, wage: wageFor(t, ovr), role, trust: t.str > ovr + 14 ? 30 : t.str > ovr + 7 ? 45 : 65 });
  }
  return offers.sort((a, b) => TEAMS.get(b.teamId).str - TEAMS.get(a.teamId).str);
}

// ---- sezon sonu ----
const isReserve = id => /( B| Fortuna)$/.test(TEAMS.get(id).name);

function simulateTable(ids, rng) {
  const table = Object.fromEntries(ids.map(id => [id, emptyRow()]));
  for (const round of makeFixtures(ids.length)) for (const [a, b] of round) {
    const h = TEAMS.get(ids[a]), w = TEAMS.get(ids[b]);
    record(table, h.id, w.id, poisson(expected(h.str, w.str, true), rng), poisson(expected(w.str, h.str, false), rng));
  }
  return ids.slice().sort((x, y) => table[y].Pts - table[x].Pts || (table[y].GF - table[y].GA) - (table[x].GF - table[x].GA));
}

export function endSeason(c, rng = Math.random) {
  const league = myLeague(c);
  const final = standings(c);
  const rank = final.findIndex(r => r.team.id === c.teamId) + 1;
  const avg = c.season.apps ? c.season.ratingSum / c.season.apps : 0;
  const trophies = [];
  const label = `${c.year}-${String(c.year + 1).slice(2)}`;
  if (rank === 1) trophies.push(`${league.name} şampiyonluğu`);
  const bestOther = 24 + Math.floor(rng() * 20);
  if (c.season.goals > bestOther) trophies.push(`${league.name} gol kralı`);
  if (avg >= 7.6 && c.season.apps >= 20) trophies.push(`${league.name} yılın oyuncusu`);
  if (avg >= 8 && c.season.apps >= 25 && league.tier === 1 && overall(c) >= 85) trophies.push('Altın Top');
  for (const t of trophies) c.totals.trophies.push(`${label} ${t}`);
  c.history.push({ label, team: myTeam(c).name, league: league.name, rank, ...c.season, avg: Math.round(avg * 10) / 10 });

  // yükselme ve düşme (her ülkede 3 takım)
  const moves = [];
  for (const country of Object.keys(COUNTRIES)) {
    const [top, low] = LEAGUES.filter(l => l.country === country).sort((a, b) => a.tier - b.tier);
    const order = lg => lg.id === league.id ? final.map(r => r.team.id) : simulateTable(c.members[lg.id], rng);
    const down = order(top).slice(-3);
    const up = order(low).filter(id => !isReserve(id)).slice(0, 3);
    c.members[top.id] = [...c.members[top.id].filter(id => !down.includes(id)), ...up];
    c.members[low.id] = [...c.members[low.id].filter(id => !up.includes(id)), ...down];
    if (up.includes(c.teamId)) moves.push('Takımın bir üst lige yükseldi!');
    if (down.includes(c.teamId)) moves.push('Takımın alt lige düştü.');
  }

  // yaş ve gelişim
  c.age++;
  c.year++;
  const decline = [];
  if (c.age > 31) {
    for (const k of ['hiz', 'kondisyon', 'dripling']) { const d = Math.min(c.attrs[k] - 25, 1 + Math.floor((c.age - 31) / 2)); c.attrs[k] -= d; }
    decline.push('Yaş ilerliyor: hız ve kondisyon düştü.');
  }
  const offers = c.age >= 39 ? [] : transferOffers(c, rng);
  const summary = { label, rank, teams: final.length, trophies, moves, decline, stats: c.history.at(-1), offers, retired: c.age >= 39 };
  startSeason(c);
  return summary;
}

export function transfer(c, offer) {
  c.teamId = offer.teamId;
  c.wage = offer.wage;
  c.trust = offer.trust;
  c.team = 45;
  addNews(c, `Transfer: artık ${TEAMS.get(offer.teamId).name} forması giyiyorsun.`);
  const keep = c.season;
  startSeasonAt(c, c.round);
  c.season = keep;
}

/** Sezon ortasında transfer: yeni ligde aynı haftaya kadar maçlar simüle edilir. */
function startSeasonAt(c, round) {
  startSeason(c);
  const rounds = Math.min(round, c.fixtures.length - 1);
  for (let r = 0; r < rounds; r++) for (const [a, b] of c.fixtures[r]) {
    const h = TEAMS.get(c.order[a]), w = TEAMS.get(c.order[b]);
    record(c.table, h.id, w.id, poisson(expected(h.str, w.str, true), Math.random), poisson(expected(w.str, h.str, false), Math.random));
  }
  c.round = rounds;
}

// ---- hafta arası olaylar ----
export const EVENTS = [
  { text: 'Basın: "Hoca seni yedek bırakırsa ne yaparsın?"', options: [
    { label: 'Daha çok çalışırım', fx: { trust: 6 } }, { label: 'Yerim ilk 11', fx: { fans: 5, trust: -6 } }] },
  { text: 'Takım arkadaşların maçtan önceki gece dışarı çağırıyor.', options: [
    { label: 'Git, takımla kaynaş', fx: { team: 9, energy: -20, morale: 6 } }, { label: 'Erken yat', fx: { energy: 10, team: -3 } }] },
  { text: 'Bir marka reklam çekimi teklif etti.', options: [
    { label: 'Kabul et', fx: { money: 'wage', energy: -15, fans: 4 } }, { label: 'Futbola odaklan', fx: { trust: 4 } }] },
  { text: 'Küçük bir taraftar antrenman çıkışı seni bekliyor.', options: [
    { label: 'Forma imzala, sohbet et', fx: { fans: 6, morale: 4 } }, { label: 'Acelen var', fx: { fans: -4 } }] },
  { text: 'Antrenmanda forma rakibin sana sert girdi.', options: [
    { label: 'Sakin kal', fx: { trust: 4, team: 2 } }, { label: 'Üstüne yürü', fx: { team: -8, morale: 5, fans: 3 } }] },
  { text: 'Hoca ekstra bireysel çalışma istiyor.', options: [
    { label: 'Sahada kal', fx: { energy: -15, trust: 7, xp: 'sut' } }, { label: 'Yorgunum hocam', fx: { trust: -5, energy: 5 } }] },
  { text: 'Kaptan seni kanatları altına almak istiyor.', options: [
    { label: 'Dinle ve öğren', fx: { team: 5, xp: 'pas' } }, { label: 'Kendi yolumu çizerim', fx: { morale: 3, team: -4 } }] },
];

export function applyEvent(c, fx) {
  for (const [k, v] of Object.entries(fx)) {
    if (k === 'money') c.money += c.wage * 2;
    else if (k === 'xp') addXp(c, v, 0.7);
    else c[k] = clamp(c[k] + v, 0, 100);
  }
}
