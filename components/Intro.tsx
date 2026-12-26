"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";

export default function Intro() {
  const el = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The intro plays once per visit; returning in the same session goes straight to the page.
    let seen = false;
    try {
      seen = sessionStorage.getItem("aerion-intro") === "1";
      sessionStorage.setItem("aerion-intro", "1");
    } catch {}
    if (reduce || seen) {
      setDone(true);
      return;
    }
    const tl = gsap.timeline({ onComplete: () => setDone(true) });
    // A click, tap or key press skips it.
    const skip = () => tl.progress(1);
    window.addEventListener("pointerdown", skip, { once: true });
    window.addEventListener("keydown", skip, { once: true });
    tl.from("[data-intro-letter]", { yPercent: 120, opacity: 0, stagger: 0.05, duration: 0.7, ease: "expo.out" })
      .to("[data-intro-bar]", { scaleX: 1, duration: 0.9, ease: "power2.inOut" }, "<0.1")
      .to(
        "[data-intro-letter]",
        { yPercent: -120, opacity: 0, stagger: 0.03, duration: 0.5, ease: "expo.in" },
        "+=0.15",
      )
      .to(el.current, { clipPath: "inset(0 0 100% 0)", duration: 0.8, ease: "expo.inOut" }, "-=0.2");
    return () => {
      window.removeEventListener("pointerdown", skip);
      window.removeEventListener("keydown", skip);
      tl.kill();
    };
  }, []);

  if (done) return null;
  return (
    <div
      ref={el}
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-ink"
      style={{ clipPath: "inset(0 0 0% 0)" }}
      aria-hidden
    >
      <div className="flex overflow-hidden font-display text-5xl font-semibold tracking-tight md:text-7xl">
        {"AERION".split("").map((c, i) => (
          <span key={i} data-intro-letter className="inline-block">
            {c}
          </span>
        ))}
      </div>
      <div className="mt-6 h-px w-48 origin-left scale-x-0 bg-gradient-to-r from-violet to-cyan" data-intro-bar />
    </div>
  );
}
