// Procedural sound: every effect is synthesized with WebAudio — no audio files.
// The context starts on the first user gesture, as browsers require; until then
// every call is a silent no-op (which is also what screenshot mode wants).

let ctx = null;
let master = null;
let fireGain = null;
let rainGain = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startLoop('fire');
  startLoop('rain');
}

function noiseBuffer() {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function startLoop(kind) {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer();
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = kind === 'fire' ? 'lowpass' : 'bandpass';
  filter.frequency.value = kind === 'fire' ? 420 : 1400;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  if (kind === 'fire') fireGain = gain;
  else rainGain = gain;
}

// Ambient levels follow the world: fire crackle near a campfire, rain patter in a storm.
export function setAmbience(fireLevel, rainLevel) {
  if (!ctx) return;
  const t = ctx.currentTime;
  if (fireGain) fireGain.gain.setTargetAtTime(Math.min(0.16, fireLevel * 0.16), t, 0.4);
  if (rainGain) rainGain.gain.setTargetAtTime(Math.min(0.12, rainLevel * 0.12), t, 0.6);
}

function blip(freqStart, freqEnd, seconds, type, volume) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t + seconds);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + seconds);
}

function thock(seconds, volume, cutoff) {
  if (!ctx) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = ctx.createGain();
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  source.connect(filter).connect(gain).connect(master);
  source.start(t);
  source.stop(t + seconds);
}

export function sfxChop() { thock(0.09, 0.5, 900); }
export function sfxMine() { thock(0.07, 0.45, 2400); }
export function sfxPick() { blip(660, 990, 0.09, 'sine', 0.25); }
export function sfxEat() { blip(220, 140, 0.16, 'triangle', 0.3); }
export function sfxCraft() { blip(440, 660, 0.12, 'triangle', 0.3); blip(660, 880, 0.14, 'sine', 0.2); }
export function sfxBuild() { thock(0.14, 0.55, 600); }
export function sfxHurt() { blip(180, 90, 0.2, 'sawtooth', 0.28); }
export function sfxSwing() { thock(0.06, 0.18, 3000); }
export function sfxWolf() { blip(140, 70, 0.5, 'sawtooth', 0.16); }
export function sfxCook() { blip(520, 780, 0.18, 'sine', 0.25); }
export function sfxDawn() { blip(392, 587, 0.35, 'sine', 0.2); }
