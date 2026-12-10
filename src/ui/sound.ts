// Sound, built from oscillators rather than files: no assets to load, nothing to
// license, and every effect is a couple of numbers the table can tune.

type Wave = OscillatorType;

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let noise: AudioBuffer | null = null;
let muted = false;

const AudioCtor = (): typeof AudioContext | null => {
  if (typeof window === 'undefined') return null;
  const ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return ctor ?? null;
};

/** Opens (or resumes) the audio graph. Must be called from a user gesture. */
export function resumeAudio(): void {
  const Ctor = AudioCtor();
  if (!Ctor) return;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
}

export const isMuted = (): boolean => muted;

export const setMuted = (value: boolean): void => {
  muted = value;
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.42, ctx.currentTime, 0.02);
};

/** A short noise bed, reused by the impact and blast voices. */
function noiseBuffer(active: AudioContext): AudioBuffer {
  if (noise) return noise;
  const buffer = active.createBuffer(1, Math.floor(active.sampleRate * 0.5), active.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noise = buffer;
  return noise;
}

function tone(args: {
  type: Wave;
  from: number;
  to: number;
  seconds: number;
  gain: number;
  delay?: number;
}): void {
  if (muted) return;
  resumeAudio();
  if (!ctx || !master) return;
  const start = ctx.currentTime + (args.delay ?? 0);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = args.type;
  osc.frequency.setValueAtTime(args.from, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, args.to), start + args.seconds);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(args.gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + args.seconds);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + args.seconds + 0.02);
}

function burst(args: { seconds: number; gain: number; cutoff: number; delay?: number }): void {
  if (muted) return;
  resumeAudio();
  if (!ctx || !master) return;
  const start = ctx.currentTime + (args.delay ?? 0);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(args.cutoff, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(120, args.cutoff / 4), start + args.seconds);
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(args.gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + args.seconds);
  source.connect(filter).connect(amp).connect(master);
  source.start(start);
  source.stop(start + args.seconds + 0.02);
}

export const audio = {
  /** Your weapon: a hot capacitor snap. */
  shot: (heat = 0) => {
    tone({ type: 'sawtooth', from: 460 + heat * 40, to: 90, seconds: 0.18, gain: 0.16 });
    burst({ seconds: 0.1, gain: 0.1, cutoff: 3200 });
  },
  /** A hit landing on armour. */
  hit: () => {
    tone({ type: 'sine', from: 120, to: 44, seconds: 0.24, gain: 0.22 });
    burst({ seconds: 0.16, gain: 0.12, cutoff: 1400 });
  },
  /** Incoming fire: lower, further away. */
  volley: () => {
    tone({ type: 'square', from: 220, to: 70, seconds: 0.2, gain: 0.1 });
    burst({ seconds: 0.18, gain: 0.07, cutoff: 900, delay: 0.02 });
  },
  /** Reactor trouble. */
  alarm: () => {
    tone({ type: 'square', from: 620, to: 600, seconds: 0.1, gain: 0.08 });
    tone({ type: 'square', from: 470, to: 450, seconds: 0.12, gain: 0.08, delay: 0.14 });
  },
  /** The reactor coming back online. */
  reboot: () => {
    tone({ type: 'triangle', from: 150, to: 320, seconds: 0.32, gain: 0.09 });
  },
  /** A control press. */
  click: () => tone({ type: 'triangle', from: 300, to: 240, seconds: 0.05, gain: 0.05 }),
};
