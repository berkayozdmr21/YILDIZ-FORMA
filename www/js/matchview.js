// Maç akışı: dakika anlatımı, oynanan pozisyonlar, dokunmatik kontroller ve gol tekrarı.
import * as THREE from '../vendor/three.module.js';
import { MOMENT_NAMES, headingTo } from './match.js';
import { createMoment, DEFENSE_NAMES, DEFENSE_WINS } from './defense.js';
import { myTeam, leagueById, effectiveAttrs } from './career.js';
import { sfx, crowd } from './audio.js';

const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const HINTS = {
  run: 'ŞUT: basılı tut, bırak. PAS verip PAS İSTE ile geri alabilirsin. Savunma uzaklaştırana kadar atak sürer.',
  through: 'Koşana PAS ver ya da kendin ŞUT çek. Ofsayta dikkat!',
  freekick: 'ŞUT tuşunu basılı tutup bırak ya da PAS ver. Seken topu kovala!',
  penalty: 'Çubukla köşeyi seç, ŞUT tuşunu basılı tutup bırak. Seken topu kovala!',
  cross: 'Kırmızı halkaya koş, top gelirken ŞUT ya da PAS tuşuna dokun.',
  duel: 'Rakibin önünü kes, yaklaşınca MÜDAHALE. Topu alınca UZAKLAŞTIR ya da PAS.',
  clear: 'Kırmızı halkaya koş, top gelirken UZAKLAŞTIR tuşuna dokun.',
  intercept: 'Pas yoluna gir ve topu kes. Kazanınca PAS ver.',
  midfield: 'Topa rakipten önce yetiş. Omuz için MÜDAHALE, sonra PAS ver.',
};
const KICK_LABELS = { shot: 'ŞUT', clear: 'UZAKLAŞTIR' };

const LINES = {
  goal: ['GOOOL!', 'Ağlar havalandı!'],
  assist: ['ASİST!', 'Harika pas, takım arkadaşın bitirdi'],
  teamgoal: ['GOL!', 'Takımın attı'],
  save: ['KURTARIŞ!', 'Kaleci izin vermedi'],
  post: ['DİREK!', 'Santimlerle kaçtı'],
  miss: ['AUT', 'Top dışarıda'],
  block: ['SAVUNMA', 'Şutun kesildi'],
  intercept: ['KESİLDİ', 'Savunma araya girdi'],
  tackled: ['TOP KAYBI', 'Müdahaleyi yedin'],
  foul: ['FAUL!', 'Seni indirdiler'],
  offside: ['OFSAYT', 'Yan hakem bayrağı kaldırdı'],
  'missed-cross': ['KAÇTI', 'Ortaya yetişemedin'],
  timeout: ['GEÇ KALDIN', 'Savunma yerleşti'],
  won: ['TOPU KAZANDIN!', 'Atak bitti'],
  cleared: ['UZAKLAŞTIRDIN!', 'Tehlike geçti'],
  intercepted: ['PAS ARASI!', 'Rakibin atağını kestin'],
  buildup: ['HARİKA!', 'Orta sahayı sen kazandın'],
  gksave: ['KALECİ KURTARDI', 'Ucuz atlattık'],
  oppmiss: ['AUT', 'Rakip kaçırdı'],
  conceded: ['GOL YEDİK', 'Rakip fileleri buldu'],
  foulconceded: ['FAUL', 'Müdahalen geç kaldı'],
  lost: ['TOP RAKİPTE', 'Mücadeleyi kaybettin'],
  away: ['UZAKLAŞTIRILDI', 'Savunma topu ileri vurdu'],
  claim: ['KALECİ ALDI', 'Atak bitti'],
  myfoul: ['FAUL', 'Rakibe faul yaptın'],
};

export class MatchView {
  constructor(scene3d) {
    this.s3d = scene3d;
    this.active = false;
    this.keys = {};
    this.stick = { x: 0, y: 0 };
    this.contact = { x: 0, y: -0.2 };
    this.swipe = null;
    this.charge = null;
    this.queued = 0;
    this.queuedKind = 'kick';
    this.bind();
  }

  bind() {
    const cv = this.s3d.renderer.domElement;
    cv.addEventListener('pointerdown', e => {
      if (!this.active || this.phase !== 'play' || this.swipe || this.charge || !this.moment.canKick) return;
      cv.setPointerCapture(e.pointerId);
      this.swipe = { id: e.pointerId, pts: [[e.clientX, e.clientY]] };
    });
    cv.addEventListener('pointermove', e => {
      if (this.swipe?.id !== e.pointerId) return;
      this.swipe.pts.push([e.clientX, e.clientY]);
    });
    const end = e => {
      if (this.swipe?.id !== e.pointerId) return;
      const aim = this.aimFrom(this.swipe.pts);
      this.swipe = null;
      this.s3d.showAim(this.moment, null);
      if (aim && e.type === 'pointerup') this.moment.shoot(aim);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    const drag = (el, move, stop) => {
      let id = null;
      el.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); move(e, el.getBoundingClientRect()); });
      el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e, el.getBoundingClientRect()); });
      for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { if (e.pointerId === id) { id = null; stop?.(); } });
    };
    const knob = $('knob');
    drag($('stick'), (e, r) => {
      let x = (e.clientX - r.left - r.width / 2) / (r.width * 0.36), y = (e.clientY - r.top - r.height / 2) / (r.height * 0.36);
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      this.stick = { x, y };
      knob.style.transform = `translate(${x * 37}px,${y * 37}px)`;
    }, () => { this.stick = { x: 0, y: 0 }; knob.style.transform = ''; });
    const kickButton = $('btnKick');
    let finger = null;
    kickButton.addEventListener('pointerdown', e => { e.preventDefault(); finger = e.pointerId; kickButton.setPointerCapture(finger); this.pressKick(); });
    kickButton.addEventListener('pointerup', e => { if (e.pointerId === finger) { finger = null; this.releaseKick(); } });
    kickButton.addEventListener('pointercancel', e => { if (e.pointerId === finger) { finger = null; this.cancelKick(); } });
    $('btnPass').addEventListener('pointerdown', e => { e.preventDefault(); this.pressPass(); });
    $('btnSkill').addEventListener('pointerdown', e => { e.preventDefault(); if (this.phase === 'play') this.moment?.action(); });
    $('btnSkip').addEventListener('click', () => this.skip());

    window.addEventListener('keydown', e => {
      this.keys[e.code] = true;
      if (this.active && this.phase === 'play' && e.code === 'Space' && !e.repeat) { e.preventDefault(); this.moment?.action(); }
      if (this.active && (e.code === 'KeyE' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); this.pressKick(); }
      if (this.active && e.code === 'KeyQ' && !e.repeat) this.pressPass();
    });
    window.addEventListener('keyup', e => {
      this.keys[e.code] = false;
      if (e.code === 'KeyE' || e.code === 'Enter') this.releaseKick();
    });
  }

  /** Kaydırarak vuruşta topa değme noktası (sahne türüne göre). */
  setContact(x, y) { this.contact = { x, y }; }

  /** Çubuk ve yön tuşları, kameraya göre sahadaki yöne çevrilmiş. */
  readStick() {
    const k = this.keys;
    const press = k.ShiftLeft || k.ShiftRight ? 1 : 0.88;
    let x = (k.KeyD || k.ArrowRight ? press : 0) - (k.KeyA || k.ArrowLeft ? press : 0);
    let z = (k.KeyS || k.ArrowDown ? press : 0) - (k.KeyW || k.ArrowUp ? press : 0);
    x += this.stick.x; z += this.stick.y;
    // savunmada kamera ters döner
    const turnAround = this.moment?.flip ? -1 : 1;
    return { x: x * turnAround, z: z * turnAround };
  }

  pressKick() {
    const m = this.moment;
    if (this.phase !== 'play' || !m || m.result || this.swipe) return;
    if (m.charges) { if (m.canKick) this.charge = { t: 0 }; return; }
    // top henüz ayağına gelmediyse vuruş hazır bekler
    this.queued = 1.6;
    this.queuedKind = 'kick';
    this.fireQueued();
  }

  pressPass() {
    const m = this.moment;
    if (this.phase !== 'play' || !m || m.result || this.swipe || !m.canPass) return;
    this.cancelKick();
    this.queued = 0;
    if (m.pressPass(this.readStick())) return;
    this.queued = 1.6;
    this.queuedKind = 'pass';
  }

  releaseKick() {
    const c = this.charge;
    if (!c) return;
    this.charge = null;
    const m = this.moment;
    this.s3d.showAim(m, null);
    if (this.phase === 'play' && m?.canKick) m.shoot(m.buttonAim(this.readStick(), this.chargeValue(c)));
  }

  cancelKick() {
    if (this.charge) this.s3d.showAim(this.moment, null);
    this.charge = null;
  }

  chargeValue(c) { return clamp(c.t / 0.9, 0, 1); }

  fireQueued() {
    const m = this.moment;
    if (this.queued <= 0 || !m.canKick) return;
    const done = this.queuedKind === 'pass' ? m.pressPass(this.readStick()) : m.shoot(m.buttonAim(this.readStick(), 0.6));
    if (done) this.queued = 0;
  }

  drawButtons() {
    const m = this.moment, pass = $('btnPass'), kick = $('btnKick');
    const write = (el, text) => { if (el.textContent !== text) el.textContent = text; };
    write(kick, KICK_LABELS[m.kickKind]);
    write(pass, m.passLabel);
    write($('btnSkill'), m.actionLabel);
    pass.hidden = !m.canPass;
    pass.classList.toggle('queued', this.queued > 0 && this.queuedKind === 'pass');
  }

  /** Vuruş düğmesinin dolumu, bekleyen vuruş ve yazısı. */
  updateKick(dt) {
    const m = this.moment, button = $('btnKick');
    if (this.charge) {
      if (!m.canKick) this.cancelKick();
      else {
        this.charge.t += dt;
        this.s3d.showAim(m, m.buttonAim(this.readStick(), this.chargeValue(this.charge)));
      }
    }
    if (this.queued > 0) {
      this.queued -= dt;
      this.fireQueued();
      if (m.result) this.queued = 0;
    }
    button.style.setProperty('--p', this.charge ? this.chargeValue(this.charge) : 0);
    button.classList.toggle('queued', this.queued > 0 && this.queuedKind === 'kick');
    this.drawButtons();
    $('hud').className = m.setPiece ? 'set' : '';
  }

  /** Ekrandaki parmak izini vuruşa çevirir: yön, güç (uzunluk) ve falso (kavis). */
  aimFrom(pts) {
    const [x0, y0] = pts[0], [x1, y1] = pts[pts.length - 1];
    const cx = x1 - x0, cy = y1 - y0, len = Math.hypot(cx, cy);
    if (len < 30 || cy > len * 0.55) return null;
    let dev = 0;
    for (const [x, y] of pts) {
      const d = ((x - x0) * -cy + (y - y0) * cx) / len; // artı: çizginin sağı
      if (Math.abs(d) > Math.abs(dev)) dev = d;
    }
    let bow = dev / len;
    if (Math.abs(bow) < 0.035) bow = 0;
    const yaw = this.screenYaw(cx / len, cy / len);
    return {
      yaw: yaw + clamp(bow, -0.3, 0.3) * 0.55,
      power: clamp(len / (window.innerHeight * 0.34), 0.08, 1),
      curve: clamp(-bow * 4.5, -1, 1),
      contactX: this.contact.x,
      contactY: this.contact.y,
    };
  }

  /** Ekran yönünü sahadaki yöne izdüşürür: parmak nereye giderse top oraya. */
  screenYaw(dx, dy) {
    const cam = this.s3d.camera, b = this.moment.ball.p;
    cam.updateMatrixWorld();
    const p = new THREE.Vector3(b.x, 0, b.z).project(cam);
    const w = window.innerWidth, h = window.innerHeight;
    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    for (let step = 50; step >= 6; step /= 2) {
      ray.setFromCamera(new THREE.Vector2(p.x + dx * step * 2 / w, p.y - dy * step * 2 / h), cam);
      const hit = ray.ray.intersectPlane(plane, new THREE.Vector3());
      if (hit && Math.hypot(hit.x - b.x, hit.z - b.z) < 40) return headingTo(hit.x - b.x, hit.z - b.z);
    }
    return headingTo(-b.x, -b.z);
  }

  start(career, plan, done) {
    this.c = career;
    this.plan = plan;
    this.done = done;
    this.active = true;
    this.stats = effectiveAttrs(career);
    this.queue = plan.moments.slice();
    this.events = plan.events.slice();
    this.minute = 0;
    this.score = [0, 0];
    this.res = { goals: 0, assists: 0, chances: 0, good: 0, bad: 0 };
    this.stamina = career.energy;
    this.feed = [];
    this.mine = myTeam(career);
    this.opp = plan.fx.opp;
    const host = plan.fx.home ? this.mine : this.opp;
    this.night = Math.random() < 0.6;
    this.s3d.setupStadium({ level: host.str >= 80 ? 3 : host.str >= 64 ? 2 : 1, home: host, night: this.night });
    $('hud').hidden = false;
    crowd(0.13, 1);
    sfx.whistle(true);
    this.say(`${host.name} stadında maç başladı.`);
    if (plan.status === 'sub') this.say(`Yedek kulübesindesin. ${plan.from}. dakikada oyuna gireceksin.`);
    this.toClock();
  }

  say(text) {
    this.feed.push(`<div class="news">${this.minute ? `<b class="gold">${this.minute}'</b> ` : ''}${text}</div>`);
    if (this.feed.length > 5) this.feed.shift();
    const el = $('feed');
    if (el) el.innerHTML = this.feed.join('');
  }

  drawScore() {
    const [a, b] = this.plan.fx.home ? [this.mine, this.opp] : [this.opp, this.mine];
    const [x, y] = this.plan.fx.home ? this.score : [this.score[1], this.score[0]];
    const kit = t => `<i class="kit" style="background:linear-gradient(135deg,${t.c1} 50%,${t.c2} 50%)"></i>`;
    $('score').innerHTML = `${kit(a)}<span>${a.name}</span><em>${x}-${y}</em><span>${b.name}</span>${kit(b)}<small>${Math.min(90, Math.floor(this.minute))}'</small>`;
  }

  toClock() {
    this.phase = 'clock';
    this.moment = null;
    $('hud').className = 'idle';
    $('hint').textContent = '';
    $('btnSkip').hidden = false;
    $('ui').innerHTML = `<div id="feed" class="card">${this.feed.join('')}</div>`;
    $('ui').style.pointerEvents = 'none';
    // atmosfer için santra görünümü
    this.s3d.clearActors();
    this.idleT = 0;
  }

  banner(title, sub = '', ms = 1500) {
    const el = $('banner');
    el.innerHTML = `${title}<small>${sub}</small>`;
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  startMoment(type) {
    const lg = leagueById(this.mine.leagueId);
    this.moment = createMoment({
      type, stats: this.stats, height: this.c.look.height, foot: this.c.foot,
      oppStr: this.opp.str, teamStr: Math.min(this.mine.str, lg.tier === 1 ? 95 : 80), stamina: Math.max(8, this.stamina),
    });
    this.s3d.setupMoment(this.moment, { myTeam: this.mine, oppTeam: this.opp, myLook: this.c.look, myNumber: this.c.number, myName: this.c.name.split(' ').at(-1) });
    this.res.chances++;
    this.charge = null;
    this.queued = 0;
    $('btnKick').style.setProperty('--p', 0);
    this.drawButtons();
    this.wasDefense = !!DEFENSE_NAMES[type];
    this.phase = 'intro';
    this.introT = 1.3;
    this.frames = [];
    this.netHits = [];
    this.setContact(0, type === 'freekick' ? -0.45 : type === 'clear' || type === 'duel' ? -0.55 : -0.2);
    $('hud').className = this.moment.setPiece ? 'set' : '';
    $('ui').innerHTML = '';
    $('btnSkip').hidden = true;
    $('hint').textContent = HINTS[type];
    this.banner(MOMENT_NAMES[type] || DEFENSE_NAMES[type], `${Math.floor(this.minute)}. dakika`, 1200);
    sfx.whistle(false);
    crowd(0.22);
  }

  update(dt) {
    if (!this.active) return;
    this.drawScore();
    if (this.phase === 'clock') return this.tickClock(dt);
    if (this.phase === 'replay') return this.tickReplay(dt);
    const m = this.moment;
    if (this.phase === 'intro') {
      this.introT -= dt;
      if (this.introT <= 0) this.phase = 'play';
      this.s3d.sync(m, dt, this.c.foot);
      this.s3d.updateCamera(m, dt);
      return;
    }
    const input = this.readStick();
    // nişan alırken ağır çekim; vizyon (pas) yüksekse daha yavaş
    const aiming = this.swipe || this.charge;
    const scale = aiming && m.type !== 'freekick' && m.type !== 'penalty' ? 0.42 - this.stats.pas * 0.0022 : 1;
    const step = dt * scale;
    m.update(step, { mx: input.x, mz: input.z });
    for (const ev of m.events.splice(0)) this.onEvent(ev);
    if (this.swipe) {
      if (!m.canKick) { this.swipe = null; this.s3d.showAim(m, null); }
      else this.s3d.showAim(m, this.aimFrom(this.swipe.pts));
    }
    this.updateKick(dt);
    this.s3d.sync(m, step, this.c.foot);
    this.s3d.updateCamera(m, dt);
    this.record(m);
    $('staminaBar').firstElementChild.style.width = `${clamp(m.stamina, 0, 100)}%`;
    if (m.result && m.endT > (m.scorer ? 3.6 : 1.9)) this.endMoment();
  }

  onEvent(ev) {
    if (ev.type === 'kick') sfx.kick(ev.power);
    else if (ev.type === 'post') { sfx.post(); sfx.ooh(); }
    else if (ev.type === 'bounce') sfx.bounce(ev.speed);
    else if (ev.type === 'thud' || ev.type === 'tackle') sfx.thud();
    else if (ev.type === 'save') { sfx.thud(); sfx.ooh(); }
    else if (ev.type === 'net') {
      this.s3d.stadium.net.hit(ev.x, ev.y, ev.z, ev.speed);
      this.netHits.push({ ...ev, at: this.moment.time });
      sfx.net();
    } else if (ev.type === 'call') this.banner('Pas!', '', 500);
    else if (ev.type === 'lostball') this.banner('Top savunmada!', 'MÜDAHALE ile geri al', 1100);
    else if (ev.type === 'regain') this.banner('Geri aldın!', 'Atak sürüyor', 900);
    else if (ev.type === 'skill') { sfx.kick(0.1); this.banner(ev.name, '', 650); }
    else if (ev.type === 'beaten') { this.res.good++; this.banner(`${ev.name}!`, 'Rakip geride kaldı', 900); sfx.ooh(); }
    else if (ev.type === 'won-duel') { sfx.ooh(); this.banner('Topu aldın!', 'Şimdi kaydır ya da sür', 900); }
    else if (ev.type === 'concede') sfx.ooh();
    else if (ev.type === 'result') this.onResult(ev.kind);
  }

  onResult(kind) {
    const [title, sub] = LINES[kind] || [kind, ''];
    this.banner(title, sub, 2200);
    const r = this.res;
    if (kind === 'goal') { r.goals++; this.score[0]++; this.say(`GOL! ${this.c.name} ağları buldu!`); }
    else if (kind === 'assist') { r.assists++; this.score[0]++; this.say(`Gol! ${this.c.name} asisti yaptı.`); }
    else if (kind === 'teamgoal') { this.score[0]++; r.good++; this.say('Takımın golü buldu.'); }
    else if (DEFENSE_WINS.includes(kind)) { r.good++; this.say(`${this.c.name}: ${sub.toLocaleLowerCase('tr')}.`); }
    else if (kind === 'gksave' || kind === 'oppmiss') this.say(`${sub}.`);
    else if (kind === 'conceded') { r.bad++; this.score[1]++; this.say(`Gol yedik. ${this.opp.name} öne çıktı.`); }
    else if (kind === 'foulconceded') {
      r.bad++;
      // ceza sahasındaki faul penaltıdır
      if (this.moment.inBox) {
        const scored = Math.random() < 0.76;
        if (scored) this.score[1]++;
        this.banner(scored ? 'PENALTI: GOL' : 'PENALTI KAÇTI!', 'Faulün pahalıya patladı', 2200);
        this.say(scored ? 'Faulünden doğan penaltı gol oldu.' : 'Rakip penaltıyı kaçırdı.');
      } else this.say(`${this.c.name} faul yaptı.`);
    }
    else {
      // kaleyi zorlayan atak, sonu gelmese de artı yazılır
      if (kind === 'save' || kind === 'post' || this.moment.threatened) r.good++;
      else if (kind !== 'foul') r.bad++;
      this.say(`${this.c.name}: ${sub.toLocaleLowerCase('tr')}.`);
    }
    if (this.moment.scorer && !this.wasDefense) { sfx.goal(); this.s3d.stadium.cheer(3.5); }
    if (kind === 'foul' || kind === 'offside' || kind === 'foulconceded') sfx.whistle(false);
  }

  record(m) {
    this.frames.push({
      t: m.time,
      ball: { ...m.ball.p },
      w: { ...m.ball.w },
      ents: m.ents.map(e => ({ x: e.x, y: e.y, z: e.z, vx: e.vx, vz: e.vz, heading: e.heading, state: e.state, st: e.st, role: e.role, skill: e.skill && { ...e.skill }, dive: e.dive && { dir: e.dive.dir, angle: e.dive.angle } })),
    });
    if (this.frames.length > 900) this.frames.shift();
  }

  endMoment() {
    const m = this.moment;
    // sahneler arasında biraz soluklanılır
    this.stamina = clamp(m.stamina + 3, 0, 100);
    const kind = m.result.kind;
    if ((kind === 'goal' || kind === 'assist') && !this.replayed) {
      const goalFrame = this.frames.findIndex(f => f.ball.z < -0.1);
      if (goalFrame > 0) {
        this.phase = 'replay';
        this.replayed = true;
        this.replayT = this.frames[goalFrame].t - 1.8;
        this.replayEnd = this.frames[goalFrame].t + 0.9;
        this.netHits.forEach(h => { h.done = false; });
        this.replaySide = this.frames[goalFrame].ball.x > 0 ? -1 : 1;
        $('hud').className = 'idle';
        $('hint').textContent = 'TEKRAR';
        $('btnSkip').hidden = false;
        return;
      }
    }
    this.replayed = false;
    if (kind === 'foul') this.queue.unshift({ minute: Math.floor(this.minute), type: m.foul });
    this.toClock();
  }

  tickReplay(dt) {
    this.replayT += dt * 0.45;
    const f = this.frames.find(x => x.t >= this.replayT);
    if (!f || this.replayT > this.replayEnd) return this.endMoment();
    const fake = { type: this.moment.type, ents: f.ents, ball: { p: f.ball, w: f.w }, me: f.ents[0], result: {}, canKick: false };
    this.s3d.sync(fake, dt * 0.45, this.c.foot);
    for (const h of this.netHits) if (!h.done && this.replayT >= h.at) { h.done = true; this.s3d.stadium.net.hit(h.x, h.y, h.z, h.speed); }
    this.s3d.replayCamera(f.ball, this.replaySide, dt);
  }

  skip() {
    if (this.phase === 'replay') return this.endMoment();
    if (this.phase === 'clock') {
      const next = this.queue[0]?.minute ?? 90;
      this.advanceTo(next);
      if (this.queue[0] && this.minute >= this.queue[0].minute) this.startMoment(this.queue.shift().type);
      else this.finish();
    }
  }

  advanceTo(minute) {
    this.minute = Math.max(this.minute, minute);
    while (this.events.length && this.events[0].minute <= this.minute) {
      const e = this.events.shift();
      this.score[e.side]++;
      const keep = this.minute;
      this.minute = e.minute;
      this.say(e.side === 0 ? `GOL! ${this.mine.name}: ${e.scorer}` : `Gol yedik. ${this.opp.name}: ${e.scorer}`);
      this.minute = keep;
      if (e.side === 0) sfx.goal(); else sfx.ooh();
    }
  }

  tickClock(dt) {
    // saha üzerinde yavaş kamera turu
    this.idleT += dt;
    const cam = this.s3d.camera;
    cam.position.set(Math.sin(this.idleT * 0.12) * 26, 17, 48 + Math.cos(this.idleT * 0.12) * 8);
    cam.lookAt(0, 0, 14);
    this.s3d.camPos.copy(cam.position);
    this.advanceTo(this.minute + dt * 11);
    if (this.queue[0] && this.minute >= this.queue[0].minute) this.startMoment(this.queue.shift().type);
    else if (this.minute >= 90 && !this.queue.length) this.finish();
  }

  finish() {
    this.advanceTo(90);
    this.active = false;
    this.moment = null;
    $('hud').hidden = true;
    $('ui').style.pointerEvents = '';
    sfx.whistle(true);
    crowd(0, 2);
    this.done({ ...this.res, score: this.score, status: this.plan.status, fx: this.plan.fx, energyLeft: this.plan.status === 'bench' ? this.c.energy : clamp(this.stamina - (this.plan.status === 'starter' ? 12 : 6), 0, 100) });
  }
}
