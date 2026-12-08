// Senja Soccer — all sound is synthesised with WebAudio, no audio files.
// Every call is guarded: with no user gesture yet (or in a screenshot run)
// there is no AudioContext and the call is a silent no-op.
let ctx = null;
let master = null;
let muted = false;

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensure();
  if (!c || !master) return;
  try {
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(master);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  } catch { /* sound is decoration, never fatal */ }
}

function noise(dur, vol, filterFreq) {
  const c = ensure();
  if (!c || !master) return;
  try {
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    f.Q.value = 0.7;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(master);
    src.start();
  } catch { /* sound is decoration, never fatal */ }
}

/** Boot / kick thump: power 0..1 scales the thump. */
export function kickSound(power = 0.5) {
  tone(150 + power * 60, 0.09, 'sine', 0.5 + power * 0.4, 55);
  noise(0.05, 0.25, 900);
}

/** Referee whistle: 'short' for kick-off/foul, 'long' for full time. */
export function whistleSound(kind = 'short') {
  const c = ensure();
  if (!c) return;
  if (kind === 'long') {
    tone(2350, 0.55, 'square', 0.16);
    setTimeout(() => tone(2350, 0.7, 'square', 0.16), 650);
  } else {
    tone(2350, 0.16, 'square', 0.16);
    setTimeout(() => tone(2350, 0.16, 'square', 0.14), 190);
  }
}

/** Crowd roar after a goal: noise swell plus a rising horn. */
export function cheerSound() {
  noise(1.6, 0.5, 1200);
  tone(392, 0.9, 'sawtooth', 0.1, 523);
  tone(523, 0.9, 'sawtooth', 0.08, 659);
}

/** UI blip for menu / restart. */
export function blipSound() {
  tone(660, 0.07, 'triangle', 0.2, 880);
}
