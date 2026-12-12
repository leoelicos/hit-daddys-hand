/** Sound effects made live with the Web Audio API. Nothing is downloaded. */

let ctx: AudioContext | undefined;
let master: GainNode | undefined;
let noise: AudioBuffer | undefined;
let muted = false;

export function getContext(): AudioContext | undefined {
  return ctx;
}

export function getOutput(): AudioNode | undefined {
  return master;
}

/** Call from a user gesture (the Play button). Browsers keep audio locked until then. */
export function unlock(): void {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
  }
  if (ctx.state !== "running") void ctx.resume();
}

export function setMuted(value: boolean): void {
  muted = value;
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.7, ctx.currentTime, 0.02);
}

export function isMuted(): boolean {
  return muted;
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Run a sound recipe if audio is ready. Failing quietly is better than breaking the game. */
function make(fn: (c: AudioContext, out: AudioNode, t: number) => void): void {
  if (!ctx || !master || muted) return;
  try {
    fn(ctx, master, ctx.currentTime);
  } catch {
    /* ignore */
  }
}

function envelope(c: AudioContext, out: AudioNode, t: number, peak: number, attack: number, decay: number): GainNode {
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  g.connect(out);
  return g;
}

function tone(c: AudioContext, out: AudioNode, t: number, type: OscillatorType, from: number, to: number, dur: number, peak: number): void {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  o.connect(envelope(c, out, t, peak, 0.01, dur));
  o.start(t);
  o.stop(t + dur + 0.05);
}

/** A cartoon slap: a crack of noise with a soft thump. */
export function slap(power = 1): void {
  make((c, out, t) => {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 1800 + power * 400;
    f.Q.value = 0.8;
    n.connect(f);
    f.connect(envelope(c, out, t, 0.9, 0.003, 0.09 + power * 0.02));
    n.start(t);
    n.stop(t + 0.3);
    tone(c, out, t, "sine", 220, 60, 0.16, 0.8);
  });
}

/** A springy boing. Higher and longer with every hit. */
export function boing(power = 1): void {
  make((c, out, t) => {
    const o = c.createOscillator();
    o.type = "sine";
    const base = 180 + power * 40;
    o.frequency.setValueAtTime(base, t);
    o.frequency.exponentialRampToValueAtTime(base * 3.2, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(base * 1.1, t + 0.45);
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.value = 22;
    lfoGain.gain.value = 40 + power * 15;
    lfo.connect(lfoGain);
    lfoGain.connect(o.frequency);
    o.connect(envelope(c, out, t + 0.03, 0.35, 0.01, 0.4 + power * 0.1));
    o.start(t + 0.03);
    lfo.start(t + 0.03);
    o.stop(t + 0.8);
    lfo.stop(t + 0.8);
  });
}

/** Soft whoosh for the hand flipping. */
export function whoosh(): void {
  make((c, out, t) => {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c);
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(2200, t + 0.18);
    n.connect(f);
    f.connect(envelope(c, out, t, 0.18, 0.04, 0.16));
    n.start(t);
    n.stop(t + 0.3);
  });
}

/** Daddy's cheeky giggle: little rising blips. */
export function giggle(): void {
  make((c, out, t) => {
    for (let i = 0; i < 4; i++) {
      const f = 620 + Math.random() * 260 + i * 40;
      tone(c, out, t + i * 0.085, "triangle", f, f * 1.25, 0.07, 0.25);
    }
  });
}

/** A twinkle for impact stars and the start button. */
export function sparkle(): void {
  make((c, out, t) => {
    [1318, 1760, 2093, 2637].forEach((f, i) => tone(c, out, t + i * 0.06, "sine", f, f * 1.01, 0.18, 0.18));
  });
}

/** Daddy flops over. */
export function flop(): void {
  make((c, out, t) => {
    tone(c, out, t, "sine", 420, 55, 0.55, 0.5);
    tone(c, out, t + 0.5, "sine", 140, 50, 0.2, 0.7);
  });
}

/** Big happy fanfare for the win. */
export function fanfare(): void {
  make((c, out, t) => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      tone(c, out, t + i * 0.13, "triangle", f, f, 0.22, 0.4);
      tone(c, out, t + i * 0.13, "square", f / 2, f / 2, 0.22, 0.08);
    });
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f) => tone(c, out, t + 0.6, "triangle", f, f, 0.9, 0.22));
    [1568, 2093, 2637, 3136].forEach((f, i) => tone(c, out, t + 0.75 + i * 0.09, "sine", f, f, 0.3, 0.12));
  });
}
