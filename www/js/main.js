// Menüler ve oyun döngüsü.
import { LEAGUES, TEAMS, COUNTRIES } from './data/leagues.js';
import * as K from './career.js';
import { Scene3D } from './render/scene.js';
import { MatchView } from './matchview.js';
import { SKINS, HAIR_COLORS, HAIR_STYLES, BEARDS, BOOTS, FACES } from './render/player3d.js';
import { unlockAudio } from './audio.js';

const SAVE = 'yildiz-forma-v1';
const $ = id => document.getElementById(id);
const ui = $('ui');
const s3d = new Scene3D($('gl'));
const match = new MatchView(s3d);
let c = load();
let screen = 'title';
let draft, tab = { country: 'TUR', tier: 1 };

function load() {
  try { const d = JSON.parse(localStorage.getItem(SAVE)); return d?.version === 1 ? d : null; } catch { return null; }
}
const save = () => { if (c) localStorage.setItem(SAVE, JSON.stringify(c)); };

const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const money = v => v >= 1e6 ? `€${(v / 1e6).toFixed(1)} mn` : v >= 1e3 ? `€${(v / 1e3).toFixed(v < 1e4 ? 1 : 0)} bin` : `€${v}`;
const kit = (t, big = '') => {
  const bg = { s: `repeating-linear-gradient(90deg,${t.c1} 0 25%,${t.c2} 25% 50%)`, h: `repeating-linear-gradient(${t.c1} 0 25%,${t.c2} 25% 50%)`,
    y: `linear-gradient(90deg,${t.c1} 50%,${t.c2} 50%)`, c: `linear-gradient(135deg,${t.c1} 40%,${t.c2} 40% 60%,${t.c1} 60%)`,
    b: `linear-gradient(${t.c1} 35%,${t.c2} 35% 65%,${t.c1} 65%)`, k: `linear-gradient(90deg,${t.c2} 22%,${t.c1} 22% 78%,${t.c2} 78%)`,
    d: `linear-gradient(${t.c1} 78%,${t.c2} 78%)` }[t.pattern];
  return `<i class="kit ${big}" style="background:${bg}"></i>`;
};
const bar = (v, color = 'var(--green)') => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v))}%;background:${color}"></i></div>`;
const stat = (label, v, color) => `<div class="stat"><span>${label}</span>${bar(v, color)}<b>${Math.round(v)}</b></div>`;
const wrap = html => `<div class="wrap">${html}</div>`;
const header = (title, back = 'hub') => `<div class="between"><h2>${title}</h2><button class="ghost" data-act="${back}">✕</button></div>`;

function modal(html) { $('modal').innerHTML = `<div class="card">${html}</div>`; $('modal').hidden = false; }
function closeModal() { $('modal').hidden = true; }

function show(name, keepScroll = false) {
  screen = name;
  ui.classList.toggle('solid', !(name === 'title' || (name === 'create' && draft.step < 3)));
  const y = ui.scrollTop;
  ui.innerHTML = wrap(SCREENS[name]());
  ui.scrollTop = keepScroll ? y : 0;
}
const redraw = () => show(screen, true);

function titlePreview() {
  s3d.showPreview({
    team: c ? K.myTeam(c) : { c1: '#10213f', c2: '#ffd23f', pattern: 'b' },
    look: c ? c.look : newDraft().look, number: c ? c.number : 10, name: c ? c.name.split(' ').at(-1) : 'YILDIZ',
  });
}
function goTitle() { closeModal(); s3d.previewFocus = 'body'; show('title'); titlePreview(); }

// ---------- karakter oluşturma ----------
const newDraft = () => ({
  step: 0, name: '', nation: 'TUR', position: 'ST', foot: 'R', number: 9, personality: 'pro', archetype: 'golcu', teamId: null,
  look: { skin: 2, hair: 2, hairColor: 0, beard: 0, boots: 1, height: 180, weight: 76, muscle: 50, face: 0, eye: 0 },
});

function previewPlayer() {
  const team = draft.teamId ? TEAMS.get(draft.teamId) : { c1: '#10213f', c2: '#ffd23f', pattern: 'b' };
  s3d.showPreview({ team, look: draft.look, number: draft.number, name: (draft.name || 'YILDIZ').split(' ').at(-1) });
}

const choice = (key, options, current) => Object.entries(options).map(([k, v]) =>
  `<button class="${String(current) === k ? 'on' : ''}" data-act="set" data-key="${key}" data-val="${k}">${v}</button>`).join('');
const swatches = (key, colors, current) => colors.map((col, i) =>
  `<button class="swatch ${current === i ? 'on' : ''}" style="background:${col}" data-act="set" data-key="${key}" data-val="${i}" aria-label="${key} ${i + 1}"></button>`).join('');
const slider = (key, label, min, max, unit) =>
  `<label>${label}: <b id="v_${key}">${draft.look[key]}</b> ${unit}</label><input type="range" min="${min}" max="${max}" value="${draft.look[key]}" data-range="${key}">`;

function attrPreview() {
  const a = K.baseAttrs(draft.archetype, draft.look, draft.position);
  return Object.entries(K.ATTRS).map(([k, l]) => stat(l, a[k])).join('');
}

const STEPS = [
  () => `<div class="card"><label>Adın soyadın</label><input type="text" maxlength="22" value="${esc(draft.name)}" data-field="name" placeholder="Örn. Arda Demir">
    <label>Ülken</label><div class="grid3">${choice('nation', Object.fromEntries(Object.entries(COUNTRIES).map(([k, v]) => [k, v.name])), draft.nation)}</div>
    <label>Mevki</label><div class="grid3">${choice('position', K.POSITIONS, draft.position)}</div>
    <label>Güçlü ayak</label><div class="grid2">${choice('foot', { R: 'Sağ', L: 'Sol' }, draft.foot)}</div>
    <label>Forma numarası</label><input type="number" min="1" max="99" value="${draft.number}" data-field="number">
    <label>Kişilik</label><div class="grid2">${choice('personality', Object.fromEntries(Object.entries(K.PERSONALITIES).map(([k, v]) => [k, v.name])), draft.personality)}</div>
    <p class="dim">${K.PERSONALITIES[draft.personality].desc}</p></div>`,
  () => `<div class="card">${slider('height', 'Boy', 162, 202, 'cm')}${slider('weight', 'Kilo', 55, 100, 'kg')}${slider('muscle', 'Kas', 0, 100, '')}
    <label>Ten rengi</label><div class="row">${swatches('skin', SKINS, draft.look.skin)}</div>
    <label>Yüz şekli</label><div class="grid2">${choice('face', Object.fromEntries(FACES.map((v, i) => [i, v])), draft.look.face)}</div>
    <label>Göz rengi</label><div class="row">${swatches('eye', ['#4a2c17', '#3a2414', '#5b3a1e', '#4f6b3a', '#41688c'], draft.look.eye)}</div>
    <label>Saç modeli</label><div class="grid3">${choice('hair', Object.fromEntries(HAIR_STYLES.map((v, i) => [i, v])), draft.look.hair)}</div>
    <label>Saç rengi</label><div class="row">${swatches('hairColor', HAIR_COLORS, draft.look.hairColor)}</div>
    <label>Sakal</label><div class="grid3">${choice('beard', Object.fromEntries(BEARDS.map((v, i) => [i, v])), draft.look.beard)}</div>
    <label>Krampon rengi</label><div class="row">${swatches('boots', BOOTS, draft.look.boots)}</div></div>`,
  () => `<div class="card"><h3>Karakter tipi</h3><div class="grid2">${choice('archetype', Object.fromEntries(Object.entries(K.ARCHETYPES).map(([k, v]) => [k, v.name])), draft.archetype)}</div>
    <p class="dim" style="margin:8px 0">${K.ARCHETYPES[draft.archetype].desc} Boy, kilo ve kas değerlerin de yetenekleri etkiler.</p><div id="attrs">${attrPreview()}</div></div>`,
  () => {
    const lg = LEAGUES.find(l => l.country === tab.country && l.tier === tab.tier);
    return `<div class="card"><h3>İlk kulübün</h3><div class="grid3">${Object.entries(COUNTRIES).map(([k, v]) => `<button class="${tab.country === k ? 'on' : ''}" data-act="country" data-val="${k}">${v.name}</button>`).join('')}</div>
      <div class="grid2" style="margin-top:8px">${LEAGUES.filter(l => l.country === tab.country).map(l => `<button class="${tab.tier === l.tier ? 'on' : ''}" data-act="tier" data-val="${l.tier}">${l.tier}. seviye</button>`).join('')}</div>
      <p class="dim" style="margin:8px 0">${lg.name}. 17 yaşındasın: büyük kulüpte başlarsan uzun süre yedek kalırsın.</p>
      <div class="grid2">${lg.teams.map(t => `<button class="team ${draft.teamId === t.id ? 'on' : ''}" data-act="set" data-key="teamId" data-val="${t.id}">${kit(t)}<b>${t.name}</b><span class="gold">${t.str}</span></button>`).join('')}</div></div>`;
  },
];

// ---------- ekranlar ----------
const SCREENS = {
  title: () => `<h1>YILDIZ<em>FORMA</em></h1>
    <p class="dim">Altyapıdan dünya yıldızlığına futbolcu kariyeri.<br>6 ülke, 12 lig, ${TEAMS.size} takım.</p><div class="spacer" id="turn"></div>
    ${c ? `<button class="primary" data-act="hub">Devam et: ${esc(c.name)}</button>` : ''}
    <button class="${c ? '' : 'primary'}" data-act="new">Yeni kariyer</button>`,

  create: () => `<div class="between"><h2>${['Kimlik', 'Görünüm ve fizik', 'Karakter tipi', 'Kulüp seçimi'][draft.step]}</h2><span class="dim">${draft.step + 1}/4</span></div>
    ${draft.step < 3 ? '<div class="spacer" id="turn"></div>' : ''}${STEPS[draft.step]()}
    <div class="row fill"><button data-act="prev">Geri</button><button class="primary" data-act="next" ${draft.step === 3 && !draft.teamId ? 'disabled' : ''}>${draft.step === 3 ? 'Kariyere başla' : 'Devam'}</button></div>`,

  hub: () => {
    const t = K.myTeam(c), fx = K.nextFixture(c), rank = K.standings(c).findIndex(r => r.team.id === t.id) + 1;
    return `<div class="card between">${kit(t, 'big')}<div style="flex:1"><h2>${esc(c.name)}</h2><div class="dim">${t.name} · ${K.POSITIONS[c.position]} · ${c.age} yaş</div></div><div class="ovr">${K.overall(c)}<small>GÜÇ</small></div></div>
    <div class="card"><div class="between"><span>Para <b class="gold">${money(c.money)}</b></span><span class="dim">Maaş ${money(c.wage)}/hafta · Değer ${money(K.marketValue(c))}</span></div>
      ${stat('Enerji', c.energy, c.energy < 35 ? 'var(--red)' : 'var(--green)')}${stat('Hoca güveni', c.trust, 'var(--blue)')}${stat('Takım', c.team, 'var(--blue)')}${stat('Taraftar', c.fans, 'var(--gold)')}${stat('Moral', c.morale)}</div>
    ${fx ? `<div class="card"><h3>${K.myLeague(c).name} · ${fx.round}/${K.totalRounds(c)}. hafta · ${rank}. sıra</h3>
      <div class="between">${kit(fx.opp, 'big')}<div style="flex:1"><b>${fx.opp.name}</b><div class="dim">${fx.home ? 'İç saha' : 'Deplasman'} · Güç ${fx.opp.str}</div></div></div>
      ${c.injury ? `<p style="color:var(--red);margin-top:8px">Sakatsın: ${c.injury} hafta.</p>` : ''}
      <button class="primary" data-act="prematch" style="width:100%;margin-top:10px">${c.injury ? 'Haftayı geç' : 'Maça çık'}</button></div>`
    : `<button class="primary" data-act="seasonEnd">Sezonu bitir</button>`}
    <div class="grid3"><button data-act="training">Antrenman</button><button data-act="table">Puan durumu</button><button data-act="profile">Oyuncu</button>
      <button data-act="shop">Mağaza</button><button data-act="title">Ana menü</button></div>
    <div class="card"><h3>Haberler</h3>${c.news.slice(0, 5).map(n => `<div class="news">${esc(n)}</div>`).join('')}</div>`;
  },

  training: () => `${header('Antrenman')}<div class="card"><p class="dim">Haftada bir seçim yapabilirsin. Antrenman 25 enerji harcar.</p>${stat('Enerji', c.energy)}
    ${c.trained ? '<p class="gold">Bu haftaki seçimini yaptın.</p>' : ''}</div>
    <div class="card">${Object.entries(K.ATTRS).map(([k, l]) => `<div class="stat" style="grid-template-columns:96px 1fr 30px 74px">
      <span>${l}</span>${bar(c.attrs[k])}<b>${c.attrs[k]}</b><button data-act="train" data-val="${k}" ${c.trained || c.energy < 25 || c.injury ? 'disabled' : ''}>Çalış</button></div>
      <div style="margin:-2px 0 6px 104px;width:40%">${bar((c.xp[k] || 0) * 100, 'var(--gold)')}</div>`).join('')}</div>
    <button data-act="rest" ${c.trained ? 'disabled' : ''}>Dinlen (+30 enerji, +moral)</button>`,

  table: () => {
    const lg = K.myLeague(c), rows = K.standings(c);
    return `${header(lg.name)}<div class="card"><table><tr><th>#</th><th>Takım</th><th>O</th><th>G</th><th>B</th><th>M</th><th>Av</th><th>P</th></tr>
      ${rows.map((r, i) => `<tr class="${r.team.id === c.teamId ? 'me' : ''} ${lg.tier === 2 && i < 3 ? 'up' : ''} ${lg.tier === 1 && i >= rows.length - 3 ? 'down' : ''}"><td>${i + 1}</td><td>${r.team.name}</td><td>${r.P}</td><td>${r.W}</td><td>${r.D}</td><td>${r.L}</td><td>${r.GF - r.GA}</td><td><b>${r.Pts}</b></td></tr>`).join('')}</table></div>`;
  },

  profile: () => {
    const a = K.effectiveAttrs(c), s = c.season, avg = s.apps ? (s.ratingSum / s.apps).toFixed(1) : '-';
    return `${header('Oyuncu')}<div class="card"><div class="between"><div><h2>${esc(c.name)} #${c.number}</h2><div class="dim">${COUNTRIES[c.nation].name} · ${c.look.height} cm · ${c.look.weight} kg · ${c.foot === 'R' ? 'Sağ' : 'Sol'} ayak<br>${K.ARCHETYPES[c.archetype].name} · ${K.PERSONALITIES[c.personality].name}</div></div><div class="ovr">${K.overall(c)}<small>GÜÇ</small></div></div></div>
      <div class="card">${Object.entries(K.ATTRS).map(([k, l]) => stat(l, a[k])).join('')}</div>
      <div class="card"><h3>Bu sezon</h3><div>Maç ${s.apps} · Gol ${s.goals} · Asist ${s.assists} · Ort. reyting ${avg} · Maçın adamı ${s.motm}</div>
        <h3 style="margin-top:12px">Kariyer</h3><div>Maç ${c.totals.apps} · Gol ${c.totals.goals} · Asist ${c.totals.assists} · Milli maç ${c.caps} (${c.intGoals} gol)</div>
        ${c.totals.trophies.map(t => `<div class="news gold">🏆 ${t}</div>`).join('')}
        ${c.history.slice().reverse().map(h => `<div class="news">${h.label} · ${h.team} · ${h.rank}. · ${h.apps} maç ${h.goals} gol ${h.assists} asist</div>`).join('')}</div>`;
  },

  shop: () => `${header('Mağaza')}<div class="card">Para: <b class="gold">${money(c.money)}</b></div>
    ${Object.entries(K.SHOP).map(([id, it]) => `<div class="card between"><div><b>${it.name}</b><div class="dim">${it.desc}</div></div>
      <button data-act="buy" data-val="${id}" ${c.owned.includes(id) || c.money < it.price ? 'disabled' : ''}>${c.owned.includes(id) ? 'Alındı' : money(it.price)}</button></div>`).join('')}`,
};

// ---------- maç öncesi / sonrası ----------
let plan;
function prematch() {
  plan = K.planMatch(c);
  const status = { starter: 'İlk 11\'desin!', sub: `Yedeksin, ${plan.from}. dakikada gireceksin.`, bench: 'Bu maç kulübede kalacaksın.', injured: 'Sakatlığın yüzünden kadroda yoksun.' }[plan.status];
  modal(`<h3>Hoca kararı</h3><h2>${status}</h2><p class="dim">${K.myTeam(c).name} — ${plan.fx.opp.name}</p>
    ${plan.moments.length ? '<button class="primary" data-act="kickoff">Sahaya çık</button>' : '<button class="primary" data-act="simulate">Maç sonucunu gör</button>'}
    <button class="ghost" data-act="closeModal">Vazgeç</button>`);
}

function simulateOnly() {
  closeModal();
  const score = plan.goals ? plan.goals : [plan.events.filter(e => e.side === 0).length, plan.events.filter(e => e.side === 1).length];
  afterMatch({ score, goals: 0, assists: 0, chances: 0, good: 0, bad: 0, status: plan.status, fx: plan.fx, energyLeft: c.energy });
}

function afterMatch(res) {
  const out = K.finishMatch(c, res);
  save();
  screen = 'result';
  ui.classList.add('solid');
  const [a, b] = res.fx.home ? res.score : [res.score[1], res.score[0]];
  const names = [K.myTeam(c).name, res.fx.opp.name];
  if (!res.fx.home) names.reverse();
  ui.innerHTML = wrap(`<div style="height:8vh"></div><div class="card"><h3>Maç sonu</h3><div class="big">${a} - ${b}</div>
    <div class="dim" style="text-align:center">${names[0]} — ${names[1]}</div></div>
    ${out.rating ? `<div class="card between"><div><b>Reytingin</b><div class="dim">${res.goals} gol · ${res.assists} asist</div></div><div class="ovr">${out.rating.toFixed(1)}</div></div>` : ''}
    <div class="card">Haftalık kazanç <b class="gold">${money(out.pay)}</b><div class="dim">Maaş + prim ${money(out.bonus)} + sponsor ${money(out.sponsor)}</div>
    ${out.callUp ? '<p class="gold">Milli takıma çağrıldın!</p>' : ''}</div>
    <button class="primary" data-act="continue">Devam</button>`);
  s3d.clear();
}

function afterContinue() {
  show('hub');
  const s = c.season;
  if (c.round === Math.floor(K.totalRounds(c) / 2) && s.apps && s.ratingSum / s.apps >= 7) return offerModal(K.transferOffers(c, Math.random, 2), 'Ara transfer dönemi');
  if (Math.random() < 0.4 && K.nextFixture(c)) {
    const i = Math.floor(Math.random() * K.EVENTS.length), e = K.EVENTS[i];
    modal(`<h3>Hafta arası</h3><h2 style="font-size:17px">${e.text}</h2>${e.options.map((o, j) => `<button data-act="event" data-e="${i}" data-val="${j}">${o.label}</button>`).join('')}`);
  }
}

let offers = [];
function offerModal(list, title) {
  offers = list;
  modal(`<h3>${title}</h3><h2>Teklifler</h2>${list.map((o, i) => {
    const t = TEAMS.get(o.teamId);
    return `<button class="team" data-act="accept" data-val="${i}">${kit(t)}<b>${t.name}<div class="dim">${K.leagueById(K.teamLeague(c, t.id)).name}<br>${o.role} · ${money(o.wage)}/hafta</div></b><span class="gold">${t.str}</span></button>`;
  }).join('')}<button class="primary" data-act="closeModal">Kulübümde kalıyorum</button>`);
}

function seasonEnd() {
  const s = K.endSeason(c);
  save();
  screen = 'season';
  ui.classList.add('solid');
  ui.innerHTML = wrap(`<h2>${s.label} sezonu bitti</h2><div class="card"><div class="big">${s.rank}.</div><div class="dim" style="text-align:center">${s.stats.team} · ${s.stats.league}</div>
    <p style="margin-top:8px">${s.stats.apps} maç · ${s.stats.goals} gol · ${s.stats.assists} asist · ortalama ${s.stats.avg}</p>
    ${[...s.trophies.map(t => '🏆 ' + t), ...s.moves, ...s.decline].map(t => `<div class="news gold">${t}</div>`).join('')}
    ${s.retired ? '<p>39 yaşında futbolu bıraktın. Kariyerin profilinde kayıtlı.</p>' : ''}</div>
    <button class="primary" data-act="${s.retired ? 'title' : 'hub'}">Yeni sezon</button>`);
  if (s.offers.length) offerModal(s.offers, 'Transfer dönemi');
}

// ---------- olaylar ----------
const ACT = {
  title: goTitle,
  hub: () => { s3d.clear(); s3d.disposePreview(); show('hub'); },
  new: () => {
    if (c) return modal(`<h2>Yeni kariyer?</h2><p>${esc(c.name)} kariyeri, yeni kariyeri başlattığında silinecek.</p><button class="primary" data-act="startNew">Devam et</button><button data-act="closeModal">Vazgeç</button>`);
    ACT.startNew();
  },
  startNew: () => { closeModal(); draft = newDraft(); show('create'); previewPlayer(); },
  set: el => {
    const { key, val } = el.dataset;
    const num = ['skin', 'hair', 'hairColor', 'beard', 'boots', 'face', 'eye'];
    // yüzle ilgili seçimlerde kamera yakınlaşır
    s3d.previewFocus = num.includes(key) && key !== 'boots' ? 'face' : 'body';
    if (num.includes(key)) draft.look[key] = Number(val); else draft[key] = val;
    redraw();
    if (draft.step < 3 && (num.includes(key))) previewPlayer();
  },
  country: el => { tab.country = el.dataset.val; redraw(); },
  tier: el => { tab.tier = Number(el.dataset.val); redraw(); },
  prev: () => {
    s3d.previewFocus = 'body';
    if (!draft.step) return ACT.title();
    draft.step--; show('create'); previewPlayer();
  },
  next: () => {
    if (draft.step < 3) {
      s3d.previewFocus = 'body';
      draft.step++; show('create');
      if (draft.step === 3) { s3d.clear(); s3d.disposePreview(); }
      return;
    }
    const name = draft.name.trim() || 'Arda Yıldız';
    const { step, ...data } = draft;
    c = K.createCareer({ ...data, name });
    save(); show('hub');
  },
  training: () => show('training'), table: () => show('table'), profile: () => show('profile'), shop: () => show('shop'),
  train: el => { K.train(c, el.dataset.val); save(); redraw(); },
  rest: () => { K.rest(c); save(); redraw(); },
  buy: el => { K.buy(c, el.dataset.val); save(); redraw(); },
  prematch,
  closeModal,
  kickoff: () => { closeModal(); s3d.clear(); ui.innerHTML = ''; ui.classList.remove('solid'); screen = 'match'; match.start(c, plan, afterMatch); },
  simulate: simulateOnly,
  continue: afterContinue,
  event: el => { K.applyEvent(c, K.EVENTS[el.dataset.e].options[el.dataset.val].fx); save(); closeModal(); redraw(); },
  accept: el => { K.transfer(c, offers[el.dataset.val]); save(); closeModal(); show('hub'); },
  seasonEnd,
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  unlockAudio();
  ACT[el.dataset.act]?.(el);
});
document.addEventListener('input', e => {
  const { field, range } = e.target.dataset;
  if (field === 'name') draft.name = e.target.value;
  if (field === 'number') draft.number = Math.max(1, Math.min(99, parseInt(e.target.value, 10) || 9));
  if (range) { s3d.previewFocus = 'body'; draft.look[range] = Number(e.target.value); $('v_' + range).textContent = e.target.value; previewPlayer(); }
});
document.addEventListener('change', e => { if (e.target.dataset.field) previewPlayer(); });

// önizlemede oyuncuyu parmakla döndürme
let turning = null;
document.addEventListener('pointerdown', e => { if (e.target.id === 'turn') turning = e.clientX; });
document.addEventListener('pointermove', e => { if (turning !== null) { s3d.previewYaw += (e.clientX - turning) * 0.012; turning = e.clientX; } });
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => { turning = null; });

window.addEventListener('resize', () => s3d.resize());

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (match.active) { match.update(dt); s3d.render(dt); }
  else if (screen === 'title' || (screen === 'create' && draft.step < 3)) s3d.renderPreview(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
goTitle();

// hata ayıklama ve otomatik test için
window.__game = { get career() { return c; }, match, s3d };
