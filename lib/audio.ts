"use client";

import { store } from "./store";

// A tiny synthesised beat (kick, hats and a warm pad) made with the Web Audio
// API, so the light ring can react to real sound. No audio files are loaded.
type Engine = {
  ctx: AudioContext;
  analyser: AnalyserNode;
  master: GainNode;
  timer: number;
  raf: number;
  nextTime: number;
  step: number;
};
let engine: Engine | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const onAudioChange = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export const getAnalyser = () => engine?.analyser ?? null;

const BPM = 104;
const STEP = 60 / BPM / 4; // sixteenth notes
const chords = [
  [220, 277.18, 329.63, 415.3], // A maj7
  [185, 220, 277.18, 329.63], // F#m7
  [146.83, 185, 220, 277.18], // D maj7
  [164.81, 207.65, 246.94, 329.63], // E
];

function kick(ctx: AudioContext, out: AudioNode, t: number) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.18);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.4);
}

let noiseBuf: AudioBuffer | null = null;
function hat(ctx: AudioContext, out: AudioNode, t: number, open = false) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7000;
  const g = ctx.createGain();
  const len = open ? 0.22 : 0.05;
  g.gain.setValueAtTime(open ? 0.12 : 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  src.connect(hp).connect(g).connect(out);
  src.start(t);
  src.stop(t + len + 0.02);
}

function pad(ctx: AudioContext, out: AudioNode, t: number, notes: number[], dur: number) {
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(600, t);
  lp.frequency.linearRampToValueAtTime(1400, t + dur * 0.5);
  lp.frequency.linearRampToValueAtTime(700, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.06, t + 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  lp.connect(g).connect(out);
  for (const f of notes) {
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
}

function schedule() {
  if (!engine) return;
  const { ctx, master } = engine;
  while (engine.nextTime < ctx.currentTime + 0.12) {
    const s = engine.step % 64;
    const t = engine.nextTime;
    if (s % 4 === 0) kick(ctx, master, t);
    if (s % 16 === 10) kick(ctx, master, t);
    if (s % 2 === 1) hat(ctx, master, t, s % 8 === 7);
    if (s % 16 === 0) pad(ctx, master, t, chords[Math.floor(s / 16)], STEP * 16);
    engine.nextTime += STEP;
    engine.step++;
  }
}

export async function startBeat() {
  if (engine) return;
  const Ctx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new Ctx();
  await ctx.resume();
  const master = ctx.createGain();
  master.gain.value = 0.35;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.6;
  master.connect(analyser).connect(ctx.destination);
  engine = { ctx, analyser, master, timer: 0, raf: 0, nextTime: ctx.currentTime + 0.05, step: 0 };
  engine.timer = window.setInterval(schedule, 25);
  const buf = new Uint8Array(analyser.fftSize);
  const meter = () => {
    if (!engine) return;
    analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / buf.length);
    store.audioLevel = Math.min(1, store.audioLevel * 0.7 + Math.min(1, rms * 3.2) * 0.3);
    engine.raf = requestAnimationFrame(meter);
  };
  meter();
  store.audioOn = true;
  notify();
}

export function stopBeat() {
  if (!engine) return;
  const e = engine;
  engine = null;
  clearInterval(e.timer);
  cancelAnimationFrame(e.raf);
  e.master.gain.setTargetAtTime(0, e.ctx.currentTime, 0.05);
  setTimeout(() => e.ctx.close(), 300);
  store.audioOn = false;
  store.audioLevel = 0;
  notify();
}
