// Ses dosyası kullanmadan, WebAudio ile üretilen efektler.
let ctx, master, crowdGain, noiseBuf;

export function unlockAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.7; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = last * 0.6 + (Math.random() * 2 - 1) * 0.4; d[i] = last * 1.8; }
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.5;
  crowdGain = ctx.createGain(); crowdGain.gain.value = 0;
  src.connect(f).connect(crowdGain).connect(master); src.start();
}

export function crowd(level, time = 0.6) { if (ctx) crowdGain.gain.setTargetAtTime(level, ctx.currentTime, time / 3); }

function tone(freq, dur, type = 'sine', vol = 0.3, slide = 0) {
  if (!ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}

function burst(freq, dur, vol) {
  if (!ctx) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur);
}

export const sfx = {
  kick: p => { tone(150, 0.12, 'sine', 0.35 + p * 0.3, -90); burst(1400, 0.07, 0.3 + p * 0.4); },
  thud: () => burst(600, 0.1, 0.5),
  bounce: s => { if (s > 2) tone(110, 0.08, 'sine', Math.min(0.25, s * 0.02), -50); },
  post: () => { tone(740, 0.6, 'triangle', 0.45); tone(1490, 0.35, 'sine', 0.18); },
  net: () => burst(3200, 0.3, 0.3),
  whistle: (long) => { tone(2250, long ? 0.7 : 0.25, 'square', 0.09); tone(2420, long ? 0.7 : 0.25, 'square', 0.07); },
  goal: () => { crowd(0.95, 0.2); setTimeout(() => crowd(0.16, 3), 2800); },
  ooh: () => { crowd(0.5, 0.15); setTimeout(() => crowd(0.14, 2), 700); },
};
