// Derbi Senja v4 — every sound is synthesised with WebAudio: boot on ball,
// whistle, and a crowd that murmurs along and erupts when the ball crosses
// the line. No audio files, no network.

let ctx = null;
let crowdGain = null;

export function initAudio() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // The crowd bed: looped filtered noise at a low murmur.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.015;
    src.connect(filter).connect(crowdGain).connect(ctx.destination);
    src.start();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function kickSound(power) {
  tone(120 + power * 60, 0.09, 'sine', 0.18, 40);
}

export function whistleSound(times) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    setTimeout(() => tone(2350, 0.16, 'square', 0.05, 2100), i * 210);
  }
}

// Swell the crowd for a few seconds (a goal, a near miss).
export function crowdSwell(strength) {
  if (!ctx || !crowdGain) return;
  const now = ctx.currentTime;
  crowdGain.gain.cancelScheduledValues(now);
  crowdGain.gain.setValueAtTime(crowdGain.gain.value, now);
  crowdGain.gain.linearRampToValueAtTime(0.015 + strength * 0.11, now + 0.25);
  crowdGain.gain.exponentialRampToValueAtTime(0.015, now + 3.2);
}

export function setCrowdBase(excitement) {
  if (!ctx || !crowdGain) return;
  const target = 0.015 + excitement * 0.02;
  crowdGain.gain.setTargetAtTime(target, ctx.currentTime, 0.6);
}
