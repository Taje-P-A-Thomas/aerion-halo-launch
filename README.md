# Aerion Halo — concept product launch page

![CI](https://github.com/Taje-P-A-Thomas/aerion-halo-launch/actions/workflows/ci.yml/badge.svg)

A scroll-driven launch page for **Aerion Halo**, a fictional 360° smart speaker with a living light ring. Aerion is not a real company: this is a concept project by **Taje Thomas** to show modern front-end craft beyond WordPress.

**Live demo:** https://aerion-halo-launch.vercel.app

## What it shows

- **Real-time 3D built in code.** The speaker (fabric shell, woven texture, glass crown, light ring, drivers, chip, battery, base) is generated at runtime with Three.js / React Three Fiber. No downloaded 3D model or HDR file.
- **Scroll choreography.** Each section tells the scene where the speaker should be; GSAP ScrollTrigger and Lenis smooth scrolling ease it between states.
- **Exploded view scrubbed by scroll.** The sphere opens into six layers while the matching parts list lights up.
- **Live interaction.** Pick a finish and the speaker re-dyes (the 3D model, the still picture and the reservation swatch all follow it); pick a light mode (Pulse, Aurora, Calm) and the ring and a canvas visualiser change.
- **Real, audio-reactive light.** A demo beat is synthesised live with the Web Audio API; the light ring and the visualiser follow its actual loudness and frequency spectrum.
- **Drag to spin.** Grab the speaker in the hero and flick it; it keeps a little momentum.
- **Working reservation flow.** Finish, quantity and stereo-pair pricing, a reservation code and ticket animation. It's a demo: nothing is charged and nothing leaves the browser (saved in localStorage).
- **Optional PayPal (sandbox) test deposit.** When a PayPal sandbox client ID is set, the Reserve section adds "Pay deposit now": a $50-per-speaker deposit (shown up front, taken off the total at shipping) paid through PayPal's test sandbox, clearly marked as a test with no real money. The server then asks PayPal itself whether the order really paid that deposit before the ticket calls it paid. Without the client ID, the page reserves exactly as before.
- **Phone-first and accessible.** The 3D scene re-frames for small screens, pixel density is capped, and `prefers-reduced-motion` turns the motion off.
- **Fast first view.** A still picture of the speaker paints at once; the 3D scene is built the moment you move, scroll, tap or type, so it never holds up the page (Lighthouse: 93–94 mobile, 98 desktop, 100 accessibility). The intro plays once per visit and a tap skips it.
- **Works everywhere.** Where a browser can't draw 3D (graphics acceleration off, older devices, some in-app browsers), the page shows a still picture of the speaker, in whichever finish you pick, instead of crashing, and everything else, including the demo beat and the reservation, still works.

## Stack

Next.js 16 (App Router, static export-ready) · React 19 · TypeScript · Web Audio API · Three.js · React Three Fiber · drei · GSAP (ScrollTrigger, SplitText) · Lenis · Tailwind CSS 4

## Architecture

```
Browser
 ├─ Next.js page (server-rendered HTML for every section)
 ├─ ScrollSetup (client): Lenis → GSAP ScrollTrigger → writes targets to a tiny shared store
 └─ Scene (client, lazy): React Three Fiber canvas → Halo model reads the store each frame and eases toward it
 └─ Reserve (client): optional PayPal sandbox buttons → POST /api/deposit
Server
 └─ /api/deposit: works out the deposit, asks PayPal's sandbox API about the order, answers verified / unverified / refused
Hosting: Vercel (static page + one serverless route)
```

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

## Checks

`npm test` runs the unit tests (pricing, codes, finishes, light ring modes, PayPal order building, the server's PayPal check); `npm run lint`, `npm run format:check` and `npm run typecheck` check the code.
GitHub Actions runs all four plus `npm run build` on every push to main and every pull request.

## PayPal sandbox (optional)

Without `NEXT_PUBLIC_PAYPAL_CLIENT_ID` the Reserve section works as before ("Reserve, pay nothing today"), gives a reservation code at once and never mentions PayPal. To switch on the deposit:

1. Sign in at [developer.paypal.com](https://developer.paypal.com) and open **Apps & Credentials**.
2. Make sure the **Sandbox** toggle is selected, then **Create App** (type: Merchant).
3. Copy the app's **Client ID** (not the secret).
4. In the Vercel project: **Settings → Environment Variables**, add `NEXT_PUBLIC_PAYPAL_CLIENT_ID` with that Client ID.
5. **Redeploy** (the value is built into the page, so a new deployment is needed).
6. Test with a **sandbox personal account** from **Testing Tools → Sandbox Accounts** in the PayPal developer dashboard. No real money moves.

The PayPal SDK loads only after "Pay deposit now" is pressed, so it never slows the first view. Everything runs against PayPal's **sandbox**: the checkout says it's a test, and only sandbox test accounts can pay.

### Server check of each deposit

After PayPal captures the order in the browser, the page sends the order id, the quantity and the stereo choice to `POST /api/deposit`. The server works out the deposit itself (it never takes the amount from the browser) and asks PayPal's sandbox API (`https://api-m.sandbox.paypal.com`) for the order. Code: `lib/paypalVerify.ts` and `lib/depositCheck.ts`.

- **Confirmed:** PayPal says the order is `COMPLETED`, in US dollars, for exactly that deposit. The ticket shows the deposit as paid.
- **Not confirmed yet:** `PAYPAL_CLIENT_SECRET` isn't set, or PayPal can't be reached. The reservation is kept, but the ticket says the deposit isn't confirmed and the full total stays due.
- **Refused:** PayPal answers that the order doesn't exist or doesn't pay this deposit. Nothing is recorded and the page says so.

Each PayPal order id is accepted once. This site has no database (reservations stay in the visitor's browser), so the server stores nothing: it remembers used order ids only while a server instance is running, which stops an id being reused straight away but not after a restart.

To switch the check on, add `PAYPAL_CLIENT_SECRET` (the same sandbox app's **Secret**) in the Vercel project's environment variables, as a server-only value, then redeploy. Leave `PAYPAL_ENV` unset to stay on the sandbox.

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
