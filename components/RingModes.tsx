"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { getFinish, setRingMode, store, subscribe, type RingMode } from "@/lib/store";
import { getAnalyser, onAudioChange, startBeat, stopBeat } from "@/lib/audio";

const modes: { id: RingMode; name: string; text: string }[] = [
  { id: "pulse", name: "Pulse", text: "Beats light the ring in time with the kick drum." },
  { id: "aurora", name: "Aurora", text: "Slow colour drifts that follow the mood of the track." },
  { id: "calm", name: "Calm", text: "A soft breathing glow for late nights." },
];

export default function RingModes() {
  const mode = useSyncExternalStore(subscribe, () => store.ringMode, () => "pulse" as RingMode);
  const canvas = useRef<HTMLCanvasElement>(null);
  const playing = useSyncExternalStore(onAudioChange, () => store.audioOn, () => false);
  useEffect(() => () => stopBeat(), []);

  // A small audio-visualiser drawn on a 2D canvas. Bars react to the pointer
  // and to the chosen mode.
  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    let raf = 0;
    let px = 0.5;
    const onMove = (e: PointerEvent) => {
      const r = c.getBoundingClientRect();
      px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    };
    c.addEventListener("pointermove", onMove);
    const bars = 48;
    const heights = new Array(bars).fill(0);
    const freq = new Uint8Array(128);
    const draw = (t: number) => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== w * dpr) {
        c.width = w * dpr;
        c.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const accent = getFinish().accent;
      const time = t / 1000;
      const bw = w / bars;
      const an = getAnalyser();
      if (an) an.getByteFrequencyData(freq);
      for (let i = 0; i < bars; i++) {
        const x = i / bars;
        const near = Math.exp(-Math.pow((x - px) * 6, 2));
        let target: number;
        if (an) {
          // Real spectrum from the demo beat.
          const bin = Math.floor(Math.pow(x, 1.6) * 90) + 1;
          target = freq[bin] / 255;
        } else if (store.ringMode === "pulse") {
          const kick = Math.pow(Math.max(0, Math.sin(time * 4.2)), 6);
          target = 0.15 + kick * (0.6 - Math.abs(x - 0.5)) + Math.abs(Math.sin(i * 1.7 + time * 6)) * 0.2;
        } else if (store.ringMode === "aurora") {
          target = 0.3 + 0.25 * Math.sin(i * 0.25 + time * 1.4) + 0.15 * Math.sin(i * 0.6 - time * 0.8);
        } else {
          target = 0.18 + 0.08 * Math.sin(time * 0.8 + i * 0.1);
        }
        target = Math.min(1, target + near * 0.45);
        heights[i] += (target - heights[i]) * 0.18;
        const bh = Math.max(3, heights[i] * h * 0.9);
        const grad = ctx.createLinearGradient(0, h, 0, h - bh);
        grad.addColorStop(0, accent + "33");
        grad.addColorStop(1, accent);
        ctx.fillStyle = grad;
        const r = Math.min(4, bw / 3);
        ctx.beginPath();
        ctx.roundRect(i * bw + bw * 0.18, h - bh, bw * 0.64, bh, r);
        ctx.fill();
      }
      raf = visible ? requestAnimationFrame(draw) : 0;
    };
    // Only animate while the visualiser is on screen, to save battery.
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(draw);
    });
    io.observe(c);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      c.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className="glass rounded-3xl p-5 md:p-7">
      <div role="tablist" aria-label="Light ring mode" className="flex gap-2 rounded-full bg-white/5 p-1">
        {modes.map((m) => (
          <button
            key={m.id}
            role="tab"
            aria-selected={mode === m.id}
            onClick={() => setRingMode(m.id)}
            className={`min-h-11 flex-1 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              mode === m.id ? "bg-white text-ink shadow" : "text-haze hover:text-white"
            }`}
          >
            {m.name}
          </button>
        ))}
      </div>
      <p className="mt-4 min-h-12 text-haze" aria-live="polite">
        {modes.find((m) => m.id === mode)!.text}
      </p>
      <button
        onClick={() => (playing ? stopBeat() : startBeat())}
        aria-pressed={playing}
        className={`mt-1 inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${
          playing ? "border-cyan/60 bg-cyan/10 text-white" : "border-white/15 text-haze hover:text-white"
        }`}
      >
        <span aria-hidden className={`h-2 w-2 rounded-full ${playing ? "animate-pulse bg-cyan" : "bg-white/40"}`} />
        {playing ? "Stop the demo beat" : "Play a demo beat (sound on)"}
      </button>
      <canvas ref={canvas} role="img" className="mt-3 h-36 w-full cursor-crosshair" aria-label="Animated sound bars that follow the light ring mode and the demo beat" />
    </div>
  );
}
