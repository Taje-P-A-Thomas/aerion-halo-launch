import type { RingMode } from "./store";

export const ringModes: { id: RingMode; name: string; text: string }[] = [
  { id: "pulse", name: "Pulse", text: "Beats light the ring in time with the kick drum." },
  { id: "aurora", name: "Aurora", text: "Slow colour drifts that follow the mood of the track." },
  { id: "calm", name: "Calm", text: "A soft breathing glow for late nights." },
];

// Height (0..1) a visualiser bar eases toward when no demo beat is playing.
// i is the bar index, time is in seconds.
export function idleBarTarget(mode: RingMode, i: number, bars: number, time: number) {
  const x = i / bars;
  if (mode === "pulse") {
    const kick = Math.pow(Math.max(0, Math.sin(time * 4.2)), 6);
    return 0.15 + kick * (0.6 - Math.abs(x - 0.5)) + Math.abs(Math.sin(i * 1.7 + time * 6)) * 0.2;
  }
  if (mode === "aurora") {
    return 0.3 + 0.25 * Math.sin(i * 0.25 + time * 1.4) + 0.15 * Math.sin(i * 0.6 - time * 0.8);
  }
  return 0.18 + 0.08 * Math.sin(time * 0.8 + i * 0.1);
}

// Bars near the pointer (px, 0..1 across the canvas) rise; the result is capped at 1.
export function withPointer(target: number, x: number, px: number) {
  const near = Math.exp(-Math.pow((x - px) * 6, 2));
  return Math.min(1, target + near * 0.45);
}

// Frequency bin of the analyser to read for a bar at x (0..1), weighted toward the bass.
export function binFor(x: number) {
  return Math.floor(Math.pow(x, 1.6) * 90) + 1;
}
