"use client";

import { useEffect, useMemo, useState } from "react";
import gsap from "gsap";
import FinishPicker, { useFinish } from "./FinishPicker";
import { finishes } from "@/lib/store";

type Reservation = { code: string; finish: string; qty: number; total: number; at: string };

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "HALO-";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

export default function Reserve() {
  const finishId = useFinish();
  const finish = finishes.find((f) => f.id === finishId)!;
  const [qty, setQty] = useState(1);
  const [stereo, setStereo] = useState(false);
  const [saved, setSaved] = useState<Reservation | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("aerion-reservation");
      if (raw) setSaved(JSON.parse(raw));
    } catch {}
  }, []);

  const units = stereo ? qty * 2 : qty;
  const total = useMemo(() => units * finish.price - (stereo ? qty * 40 : 0), [units, finish.price, stereo, qty]);

  function reserve() {
    const r: Reservation = { code: makeCode(), finish: finish.name, qty: units, total, at: new Date().toISOString() };
    localStorage.setItem("aerion-reservation", JSON.stringify(r));
    setSaved(r);
    requestAnimationFrame(() => {
      gsap.fromTo("[data-burst]", { scale: 0, opacity: 1 }, { scale: 1, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.02 });
      gsap.from("[data-ticket]", { y: 30, opacity: 0, rotate: -3, duration: 0.8, ease: "back.out(1.6)" });
    });
  }

  return (
    <div className="glass relative overflow-hidden rounded-[2rem] p-6 md:p-10">
      {!saved ? (
        <div className="grid gap-8">
          <div>
            <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">1 · Finish</p>
            <FinishPicker />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">2 · Quantity</p>
              <div className="inline-flex items-center rounded-full border border-white/15">
                <button className="h-11 w-11 text-xl" aria-label="Fewer" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                  −
                </button>
                <span className="w-10 text-center font-display text-xl" aria-live="polite">
                  {qty}
                </span>
                <button className="h-11 w-11 text-xl" aria-label="More" onClick={() => setQty((q) => Math.min(4, q + 1))}>
                  +
                </button>
              </div>
            </div>
            <div>
              <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">3 · Stereo pair</p>
              <label className="flex cursor-pointer items-center gap-3">
                <span className={`relative h-7 w-12 rounded-full transition-colors ${stereo ? "bg-violet" : "bg-white/15"}`}>
                  <input type="checkbox" className="sr-only" checked={stereo} onChange={(e) => setStereo(e.target.checked)} />
                  <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${stereo ? "left-6" : "left-1"}`} />
                </span>
                <span className="text-haze">Two per order, $40 off each pair</span>
              </label>
            </div>
          </div>
          <div className="flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm text-haze">
                {units} × Halo in {finish.name}
              </p>
              <p className="font-display text-4xl font-semibold">${total.toLocaleString()}</p>
            </div>
            <button className="btn-primary" onClick={reserve}>
              Reserve, pay nothing today
            </button>
          </div>
          <p className="text-xs text-haze">
            Concept demo: no payment is taken and nothing leaves your browser. Your reservation is saved on this device only.
          </p>
        </div>
      ) : (
        <div className="relative flex flex-col items-center py-6 text-center">
          {Array.from({ length: 14 }).map((_, i) => (
            <span
              key={i}
              data-burst
              className="pointer-events-none absolute left-1/2 top-16 h-40 w-40 rounded-full border"
              style={{ borderColor: i % 2 ? "#8b5cf6" : "#22d3ee", transform: "scale(0)", marginLeft: -80, opacity: 0 }}
            />
          ))}
          <div data-ticket className="relative w-full max-w-md rounded-3xl border border-white/15 bg-gradient-to-br from-violet/30 to-cyan/10 p-7">
            <p className="text-sm uppercase tracking-[0.25em] text-haze">You&apos;re on the list</p>
            <p className="mt-3 font-display text-4xl font-semibold tracking-wider">{saved.code}</p>
            <p className="mt-3 text-haze">
              {saved.qty} × Halo in {saved.finish} · ${saved.total.toLocaleString()} held, not charged
            </p>
          </div>
          <button
            className="btn-ghost mt-8"
            onClick={() => {
              localStorage.removeItem("aerion-reservation");
              setSaved(null);
            }}
          >
            Start a new reservation
          </button>
        </div>
      )}
    </div>
  );
}
