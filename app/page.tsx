import SceneLoader from "@/components/SceneLoader";
import ScrollSetup from "@/components/ScrollSetup";
import Intro from "@/components/Intro";
import Nav from "@/components/Nav";
import FinishPicker from "@/components/FinishPicker";
import RingModes from "@/components/RingModes";
import Reserve from "@/components/Reserve";

const scene = (desktop: object, mobile: object) => ({
  "data-scene": JSON.stringify(desktop),
  "data-mobile": JSON.stringify(mobile),
});

const parts = [
  { name: "Glass crown", text: "Capacitive touch for play, volume and voice, under scratch-proof glass." },
  { name: "Halo ring", text: "96 addressable LEDs in a light guide that never shows a single dot." },
  { name: "Three-way drivers", text: "A 4-inch down-firing woofer and three tweeters at 120° for true 360° sound." },
  { name: "Aerion A2 chip", text: "Room tuning in under a second, on-device voice, Matter and Thread built in." },
  { name: "40-hour cell", text: "A 9,600 mAh pack that fast-charges to 50% in 25 minutes." },
  { name: "Isolation base", text: "A damped aluminium foot that stops buzz on glass and wood." },
];

const specs = [
  { n: 40, unit: "hrs", label: "Battery life at 50% volume" },
  { n: 360, unit: "°", label: "Sound field, no sweet spot" },
  { n: 96, unit: "LEDs", label: "In the halo light ring" },
  { n: 25, unit: "min", label: "To charge from empty to 50%" },
];

const faqs = [
  {
    q: "Is Aerion a real company?",
    a: "No. Aerion and the Halo are fictional. This is a concept launch page to show scroll-driven 3D and motion design in Next.js. Designed and Developed by Tajé Pierre André Thomas.",
  },
  {
    q: "Does reserving charge me?",
    a: "No. Reserving takes no payment. Your reservation is saved on Aerion's server with a code, so you can find or cancel it later with that code and your email (and on your device as a back-up). The optional deposit is a PayPal sandbox test with no real money.",
  },
  {
    q: "How was the 3D speaker made?",
    a: "Entirely in code with Three.js and React Three Fiber: the shell, fabric weave, light ring and internals are generated at runtime, with no downloaded 3D model.",
  },
  {
    q: "Is the sound real?",
    a: "Yes. The demo beat is synthesised live in your browser with the Web Audio API, and the light ring and the bars follow its actual loudness and spectrum.",
  },
  {
    q: "Will it work on my phone?",
    a: "Yes. The scene re-frames itself for small screens, caps pixel density for battery life and respects your reduced-motion setting.",
  },
];

export default function Home() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Intro />
      <ScrollSetup />
      <SceneLoader />
      <Nav />

      <main id="top" className="relative z-10">
        <span id="main" tabIndex={-1} className="sr-only" />
        {/* Hero */}
        <section
          data-drag-spin
          className="relative flex min-h-[100svh] items-end px-5 pb-16 pt-28 md:items-center md:px-10 md:pb-0"
          {...scene({ x: 1.45, y: -0.05, scale: 0.88 }, { x: 0, y: 0.85, scale: 0.5 })}
        >
          <div className="mx-auto w-full max-w-6xl">
            <div className="max-w-xl">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/15 px-3 py-1 text-xs uppercase tracking-[0.2em] text-haze">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-cyan" /> New · Aerion Halo
              </p>
              <h1
                data-split
                className="font-display text-5xl font-semibold leading-[0.95] tracking-tight sm:text-6xl md:text-7xl lg:text-8xl"
              >
                Sound, shaped <span className="text-gradient">like light.</span>
              </h1>
              <p className="mt-6 max-w-md text-lg text-haze">
                A 360° smart speaker with a living light ring that moves with your music. Hand-woven, room-tuned, and
                built to be the most beautiful thing on the shelf.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a href="#reserve" className="btn-primary">
                  Reserve yours <span aria-hidden>→</span>
                </a>
                <a href="#inside" className="btn-ghost">
                  Watch it open
                </a>
              </div>
            </div>
          </div>
          <div className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-xs text-haze md:flex">
            <span>
              <span className="drag-only">Drag to spin · </span>scroll to explore
            </span>
            <span className="h-10 w-px animate-pulse bg-gradient-to-b from-white/60 to-transparent" />
          </div>
        </section>

        {/* Marquee */}
        <div className="relative overflow-hidden border-y border-white/10 bg-black/30 py-5 backdrop-blur">
          <div
            data-marquee
            className="flex w-max gap-12 whitespace-nowrap font-display text-2xl text-white/80 md:text-4xl"
          >
            {Array.from({ length: 2 }).map((_, k) => (
              <div key={k} className="flex gap-12" aria-hidden={k === 1}>
                {[
                  "Spatial audio",
                  "40-hour battery",
                  "Matter-ready",
                  "Recycled woven fabric",
                  "Room tuning",
                  "Living light ring",
                ].map((t) => (
                  <span key={t} className="flex items-center gap-12">
                    {t} <span className="text-violet">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Design */}
        <section
          id="design"
          className="relative flex min-h-[120svh] items-end px-5 pb-20 md:items-center md:px-10"
          {...scene({ x: -1.5, spin: 1.6, rotX: 0.35, scale: 0.9 }, { x: 0, y: 0.9, scale: 0.5, spin: 1.6 })}
        >
          <div className="mx-auto flex w-full max-w-6xl justify-end">
            <div className="max-w-lg" data-reveal-group>
              <p data-reveal className="text-sm uppercase tracking-[0.25em] text-violet">
                Design
              </p>
              <h2 data-split className="mt-4 font-display text-4xl font-semibold leading-tight md:text-6xl">
                Every angle is the front.
              </h2>
              <p data-reveal className="mt-5 text-lg text-haze">
                No grille, no back panel, no cables in sight. A seamless sphere of recycled yarn, woven on one loom in a
                single pass, sits on a floating aluminium foot.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-3">
                {[
                  ["1.9 kg", "Weight"],
                  ["17 cm", "Diameter"],
                  ["100%", "Recycled yarn"],
                ].map(([v, l]) => (
                  <div data-reveal key={l} className="glass rounded-2xl p-4">
                    <p className="font-display text-2xl font-semibold">{v}</p>
                    <p className="text-sm text-haze">{l}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Inside: exploded view, scrubbed by scroll */}
        <section
          id="inside"
          className="relative h-[320svh] px-5 md:px-10"
          {...scene(
            { x: 1.25, scale: 0.62, rotX: 0.28, scrub: "explode" },
            { x: 0, y: 0.72, scale: 0.33, scrub: "explode" },
          )}
        >
          <div className="sticky top-0 flex h-[100svh] items-end pb-8 md:items-center md:pb-0">
            <div className="mx-auto w-full max-w-6xl">
              <div className="max-w-md">
                <p className="text-sm uppercase tracking-[0.25em] text-cyan">Inside</p>
                <h2 className="mt-3 font-display text-3xl font-semibold leading-tight md:text-5xl">
                  Six layers. One sphere.
                </h2>
                <ol className="mt-5 grid gap-1.5 md:mt-7 md:gap-2.5">
                  {parts.map((p, i) => (
                    <li key={p.name} data-part className="glass rounded-2xl border px-4 py-2.5 md:py-3">
                      <p className="flex items-baseline gap-3 font-medium">
                        <span className="font-display text-xs text-haze">0{i + 1}</span>
                        {p.name}
                      </p>
                      <p className="hidden text-sm text-haze md:block">{p.text}</p>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* Light */}
        <section
          id="light"
          className="relative flex min-h-[120svh] items-end px-5 pb-20 md:items-center md:px-10"
          {...scene({ x: -1.5, spin: 3.2, rotX: 0.6, scale: 0.85 }, { x: 0, y: 0.95, scale: 0.5, rotX: 0.6 })}
        >
          <div className="mx-auto flex w-full max-w-6xl justify-end">
            <div className="w-full max-w-lg" data-reveal-group>
              <p data-reveal className="text-sm uppercase tracking-[0.25em] text-violet">
                Living light
              </p>
              <h2 data-split className="mt-4 font-display text-4xl font-semibold leading-tight md:text-6xl">
                Your music, made visible.
              </h2>
              <p data-reveal className="mb-8 mt-5 text-lg text-haze">
                The halo reads the beat, key and energy of whatever&apos;s playing. Pick a mode and watch the speaker
                change.
              </p>
              <div data-reveal>
                <RingModes />
              </div>
            </div>
          </div>
        </section>

        {/* Finishes */}
        <section
          id="finishes"
          className="relative flex min-h-[110svh] items-end px-5 pb-20 md:items-center md:px-10"
          {...scene({ x: 1.5, spin: 4.8, scale: 0.9, rotX: 0.15 }, { x: 0, y: 0.9, scale: 0.5, spin: 4.8 })}
        >
          <div className="mx-auto w-full max-w-6xl">
            <div className="max-w-lg" data-reveal-group>
              <p data-reveal className="text-sm uppercase tracking-[0.25em] text-cyan">
                Finishes
              </p>
              <h2 data-split className="mt-4 font-display text-4xl font-semibold leading-tight md:text-6xl">
                Four colours. Each with its own glow.
              </h2>
              <p data-reveal className="mb-8 mt-5 text-lg text-haze">
                Tap a finish and the speaker re-dyes in real time. Every fabric is paired with a halo tint chosen to
                match.
              </p>
              <div data-reveal>
                <FinishPicker />
              </div>
            </div>
          </div>
        </section>

        {/* Specs */}
        <section
          id="specs"
          className="relative px-5 py-32 md:px-10"
          {...scene({ x: 0, y: 2.7, scale: 0.55, spin: 5.6 }, { x: 0, y: 2.6, scale: 0.4 })}
        >
          <div className="mx-auto max-w-6xl">
            <h2 data-split className="max-w-3xl font-display text-4xl font-semibold leading-tight md:text-6xl">
              Small sphere. Big numbers.
            </h2>
            <div className="mt-14 grid grid-cols-2 gap-4 md:grid-cols-4" data-reveal-group>
              {specs.map((s) => (
                <div data-reveal key={s.label} className="glass rounded-3xl p-6">
                  <p className="font-display text-5xl font-semibold md:text-6xl">
                    <span data-count={s.n}>{s.n.toLocaleString("en-US")}</span>
                    <span className="ml-1 text-2xl text-haze">{s.unit}</span>
                  </p>
                  <p className="mt-3 text-sm text-haze">{s.label}</p>
                </div>
              ))}
            </div>

            <div className="mt-24 grid gap-5 md:grid-cols-2" data-reveal-group>
              {[
                {
                  name: "Halo",
                  price: "from $349",
                  points: [
                    "360° three-way drivers",
                    "40-hour battery",
                    "96-LED halo ring",
                    "Stereo pairing",
                    "Matter, Thread, Wi-Fi 7",
                  ],
                  hot: true,
                },
                {
                  name: "Halo Mini",
                  price: "from $199",
                  points: [
                    "360° single driver",
                    "20-hour battery",
                    "48-LED halo ring",
                    "Stereo pairing",
                    "Matter, Wi-Fi 6E",
                  ],
                  hot: false,
                },
              ].map((m) => (
                <div
                  data-reveal
                  key={m.name}
                  className={`relative overflow-hidden rounded-3xl p-8 ${m.hot ? "border border-violet/50 bg-gradient-to-br from-violet/25 to-transparent" : "glass"}`}
                >
                  {m.hot && (
                    <span className="absolute right-6 top-6 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">
                      Most loved
                    </span>
                  )}
                  <h3 className="font-display text-3xl font-semibold">{m.name}</h3>
                  <p className="text-haze">{m.price}</p>
                  <ul className="mt-6 grid gap-3">
                    {m.points.map((p) => (
                      <li key={p} className="flex items-center gap-3">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-white/10 text-xs text-cyan">
                          ✓
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Reserve */}
        <section
          id="reserve"
          className="relative px-5 py-28 md:px-10"
          {...scene({ x: -1.55, y: 0, spin: 6.4, scale: 0.95 }, { x: 0, y: 2.6, scale: 0.4 })}
        >
          <div className="mx-auto grid max-w-6xl md:grid-cols-[1fr_1.2fr] md:gap-10">
            <div className="hidden md:block" />
            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-violet">Reserve</p>
              <h2 data-split className="mb-8 mt-4 font-display text-4xl font-semibold leading-tight md:text-6xl">
                Be first to hear it.
              </h2>
              <Reserve />
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          className="relative px-5 py-24 md:px-10"
          {...scene({ x: 0, y: 3, scale: 0.4 }, { x: 0, y: 3, scale: 0.4 })}
        >
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display text-3xl font-semibold md:text-5xl">Questions</h2>
            <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
              {faqs.map((f) => (
                <details key={f.q} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-medium">
                    {f.q}
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/15 transition-transform group-open:rotate-45">
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-haze">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-black/40 px-5 py-10 text-sm text-haze backdrop-blur md:px-10">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 md:flex-row">
          <p>
            Aerion is a fictional brand. A concept launch page.{" "}
            <span className="text-white">Designed and Developed by Tajé Pierre André Thomas</span>.
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <span>Next.js · Three.js · React Three Fiber · GSAP · Lenis · Postgres</span>
            <a href="/account" className="underline underline-offset-4 hover:text-white">
              Your account
            </a>
            <a href="/owner" className="underline underline-offset-4 hover:text-white">
              Owner view
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
