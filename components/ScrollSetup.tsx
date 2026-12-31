"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { store, type SceneTarget } from "@/lib/store";
import { sceneSide, sectionAtView } from "@/lib/sceneView";

gsap.registerPlugin(ScrollTrigger, SplitText);

// Each section carries data-scene (JSON) describing where the speaker should
// be while that section is on screen. data-mobile overrides it on phones.
function readTarget(el: HTMLElement): Partial<SceneTarget> & { scrub?: string } {
  const raw = (store.isMobile && el.dataset.mobile) || el.dataset.scene || "{}";
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export default function ScrollSetup() {
  useEffect(() => {
    store.isMobile = window.matchMedia("(max-width: 767px)").matches;
    store.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let lenis: Lenis | null = null;
    if (!store.reducedMotion) {
      lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
      lenis.on("scroll", (l: Lenis) => {
        store.scrollVelocity = l.velocity;
        ScrollTrigger.update();
      });
      gsap.ticker.add((time) => lenis?.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }

    // Anchor links go through Lenis for a smooth glide.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a) return;
      const id = a.getAttribute("href")!;
      const el = id.length > 1 ? document.querySelector(id) : null;
      if (!el) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(el as HTMLElement, { offset: -60 });
      else el.scrollIntoView();
    };
    document.addEventListener("click", onClick);

    let syncToView = () => {};
    const ctx = gsap.context(() => {
      // Scene targets per section.
      const sections = gsap.utils.toArray<HTMLElement>("[data-scene]");
      const apply = (el: HTMLElement) => {
        const t = readTarget(el);
        Object.assign(store.target, {
          x: t.x ?? 0,
          y: t.y ?? 0,
          scale: t.scale ?? 1,
          rotX: t.rotX ?? 0.12,
          spin: t.spin ?? 0,
          explode: t.scrub === "explode" ? store.target.explode : (t.explode ?? 0),
        });
        // The still picture (shown until the 3D scene loads) moves to the same side; see globals.css.
        document.documentElement.dataset.sceneSide = sceneSide(store.target.x);
      };
      sections.forEach((el) => {
        ScrollTrigger.create({
          trigger: el,
          start: "top 55%",
          end: "bottom 45%",
          onEnter: () => apply(el),
          onEnterBack: () => apply(el),
          onUpdate: (self) => {
            if (readTarget(el).scrub === "explode") {
              // Open over the first 60% of the section, hold, close at the end.
              const p = self.progress;
              store.target.explode = p < 0.6 ? p / 0.6 : p > 0.9 ? (1 - p) / 0.1 : 1;
              const steps = el.querySelectorAll<HTMLElement>("[data-part]");
              const active = Math.min(steps.length - 1, Math.floor(Math.min(p / 0.6, 0.999) * steps.length));
              steps.forEach((s, i) => s.classList.toggle("is-active", i <= active && p > 0.03));
            }
          },
        });
      });
      // After every layout refresh (load, fonts, resize), follow the section actually on screen, so a
      // page opened at an anchor like /#reserve puts the speaker beside that section, not behind it.
      syncToView = () => {
        const i = sectionAtView(
          sections.map((el) => el.getBoundingClientRect()),
          window.innerHeight,
        );
        if (i >= 0) apply(sections[i]);
      };
      ScrollTrigger.addEventListener("refresh", syncToView);
      syncToView();

      // Marquee speeds up with scroll velocity.
      const marquee = document.querySelector<HTMLElement>("[data-marquee]");
      if (marquee && !store.reducedMotion) {
        const tween = gsap.to(marquee, { xPercent: -50, ease: "none", duration: 28, repeat: -1 });
        ScrollTrigger.create({
          onUpdate: (self) => {
            gsap.to(tween, {
              timeScale: 1 + Math.min(Math.abs(self.getVelocity()) / 400, 5),
              duration: 0.2,
              overwrite: true,
            });
            gsap.to(tween, { timeScale: 1, duration: 1.2, delay: 0.25 });
          },
        });
      }

      // Progress bar.
      gsap.to("[data-progress]", { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
    });

    // Below-the-fold effects are set up in small pieces while the browser is idle,
    // so the first view is ready to use straight away.
    const jobs: (() => void)[] = [];
    const hero = document.querySelector<HTMLElement>("[data-split]");
    const splitOne = (el: HTMLElement) => {
      // autoSplit re-measures the lines once the display font loads and when the
      // width changes, so no word is ever left outside its line mask.
      let played = false;
      SplitText.create(el, {
        type: "lines,words",
        mask: "lines",
        linesClass: "split-line",
        autoSplit: true,
        onSplit: (split) => {
          if (played) return;
          return gsap.from(split.words, {
            yPercent: 125,
            opacity: 0,
            duration: 1,
            ease: "expo.out",
            stagger: 0.04,
            scrollTrigger: { trigger: el, start: "top 85%", once: true },
            onComplete: () => {
              played = true;
            },
          });
        },
      });
    };
    if (hero) ctx.add(() => splitOne(hero));
    gsap.utils.toArray<HTMLElement>("[data-split]").forEach((el) => {
      if (el !== hero) jobs.push(() => ctx.add(() => splitOne(el)));
    });
    gsap.utils.toArray<HTMLElement>("[data-reveal-group]").forEach((group) => {
      jobs.push(() =>
        ctx.add(() => {
          gsap.from(group.querySelectorAll("[data-reveal]"), {
            y: 40,
            opacity: 0,
            duration: 0.9,
            ease: "power3.out",
            stagger: 0.08,
            scrollTrigger: { trigger: group, start: "top 80%" },
          });
        }),
      );
    });
    // Counters show their real number in the page; they count up from zero when seen.
    gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
      jobs.push(() =>
        ctx.add(() => {
          const end = Number(el.dataset.count);
          const obj = { v: 0 };
          ScrollTrigger.create({
            trigger: el,
            start: "top 85%",
            once: true,
            onEnter: () => {
              if (store.reducedMotion) return;
              gsap.fromTo(
                obj,
                { v: 0 },
                {
                  v: end,
                  duration: 1.8,
                  ease: "power2.out",
                  onUpdate: () => {
                    el.textContent = Math.round(obj.v).toLocaleString(navigator.language || "en-US");
                  },
                },
              );
            },
          });
        }),
      );
    });
    type IdleCb = (cb: (d: { timeRemaining: () => number }) => void, o?: { timeout: number }) => number;
    const ric: IdleCb =
      (window as unknown as { requestIdleCallback?: IdleCb }).requestIdleCallback ??
      ((cb) => window.setTimeout(() => cb({ timeRemaining: () => 8 }), 120));
    let cancelled = false;
    const pump = (d: { timeRemaining: () => number }) => {
      if (cancelled) return;
      while (jobs.length && d.timeRemaining() > 4) jobs.shift()!();
      if (jobs.length) ric(pump, { timeout: 600 });
      else ScrollTrigger.refresh();
    };
    ric(pump, { timeout: 600 });

    const onResize = () => {
      store.isMobile = window.matchMedia("(max-width: 767px)").matches;
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      cancelled = true;
      ScrollTrigger.removeEventListener("refresh", syncToView);
      ctx.revert();
      lenis?.destroy();
      document.removeEventListener("click", onClick);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return null;
}
