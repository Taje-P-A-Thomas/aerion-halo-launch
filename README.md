# Aerion Halo — concept product launch page

A scroll-driven launch page for **Aerion Halo**, a fictional 360° smart speaker with a living light ring. Aerion is not a real company: this is a concept project by **Taje Thomas** to show modern front-end craft beyond WordPress.

## What it shows

- **Real-time 3D built in code.** The speaker (fabric shell, woven texture, glass crown, light ring, drivers, chip, battery, base) is generated at runtime with Three.js / React Three Fiber. No downloaded 3D model or HDR file.
- **Scroll choreography.** Each section tells the scene where the speaker should be; GSAP ScrollTrigger and Lenis smooth scrolling ease it between states.
- **Exploded view scrubbed by scroll.** The sphere opens into six layers while the matching parts list lights up.
- **Live interaction.** Pick a finish and the speaker re-dyes; pick a light mode (Pulse, Aurora, Calm) and the ring and a canvas visualiser change.
- **Real, audio-reactive light.** A demo beat is synthesised live with the Web Audio API; the light ring and the visualiser follow its actual loudness and frequency spectrum.
- **Drag to spin.** Grab the speaker in the hero and flick it; it keeps a little momentum.
- **Working reservation flow.** Finish, quantity and stereo-pair pricing, a reservation code and ticket animation. It's a demo: nothing is charged and nothing leaves the browser (saved in localStorage).
- **Phone-first and accessible.** The 3D scene re-frames for small screens, pixel density is capped, and `prefers-reduced-motion` turns the motion off.
- **Fast first view.** A still picture of the speaker paints at once; the 3D scene is built the moment you move, scroll, tap or type, so it never holds up the page (Lighthouse: 93–94 mobile, 98 desktop, 100 accessibility). The intro plays once per visit and a tap skips it.
- **Works everywhere.** Where a browser can't draw 3D (graphics acceleration off, older devices, some in-app browsers), the page shows a still picture of the speaker instead of crashing, and everything else, including the demo beat and the reservation, still works.

## Stack

Next.js 16 (App Router, static export-ready) · React 19 · TypeScript · Web Audio API · Three.js · React Three Fiber · drei · GSAP (ScrollTrigger, SplitText) · Lenis · Tailwind CSS 4

## Architecture

```
Browser
 ├─ Next.js page (server-rendered HTML for every section)
 ├─ ScrollSetup (client): Lenis → GSAP ScrollTrigger → writes targets to a tiny shared store
 └─ Scene (client, lazy): React Three Fiber canvas → Halo model reads the store each frame and eases toward it
Hosting: Vercel (static)
```

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```
