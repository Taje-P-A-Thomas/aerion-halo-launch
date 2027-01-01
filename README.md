# Aerion Halo — concept product launch page

![CI](https://github.com/Taje-P-A-Thomas/aerion-halo-launch/actions/workflows/ci.yml/badge.svg)

A scroll-driven launch page for **Aerion Halo**, a fictional 360° smart speaker with a living light ring. Aerion is not a real company: this is a concept project to show modern front-end craft beyond WordPress. Designed and Developed by Tajé Pierre André Thomas.

**Live demo:** https://aerion-halo-launch.vercel.app

## Screenshots

From the live web version, December 2026.

| Home                                                             | Reserve                                                                           |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| ![Hero with the real-time 3D speaker](docs/screenshots/home.jpg) | ![Reserve with live stock per finish from Postgres](docs/screenshots/reserve.jpg) |
| Hero with the real-time 3D speaker                               | Reserve with live stock per finish from Postgres                                  |

| Owner view                                                                                                          | Account                                                               |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| ![Owner view (read-only demo): reservations, value, deposits and stock per finish](docs/screenshots/owner-view.jpg) | ![Your account: signed-in reservations](docs/screenshots/account.jpg) |
| Owner view (read-only demo): reservations, value, deposits and stock per finish                                     | Your account: signed-in reservations                                  |

## What it shows

- **Real-time 3D built in code.** The speaker (fabric shell, woven texture, glass crown, light ring, drivers, chip, battery, base) is generated at runtime with Three.js / React Three Fiber. No downloaded 3D model or HDR file.
- **Scroll choreography.** Each section tells the scene where the speaker should be; GSAP ScrollTrigger and Lenis smooth scrolling ease it between states.
- **Exploded view scrubbed by scroll.** The sphere opens into six layers while the matching parts list lights up.
- **Live interaction.** Pick a finish and the speaker re-dyes (the 3D model, the still picture and the reservation swatch all follow it); pick a light mode (Pulse, Aurora, Calm) and the ring and a canvas visualiser change.
- **Real, audio-reactive light.** A demo beat is synthesised live with the Web Audio API; the light ring and the visualiser follow its actual loudness and frequency spectrum.
- **Drag to spin.** Grab the speaker in the hero and flick it; it keeps a little momentum.
- **Full-stack reservations.** Finish, quantity and stereo-pair pricing, a reservation code and ticket animation, saved in Postgres. The server prices every order itself and keeps a live launch-stock count per finish: each finish shows how many are left (green, amber when almost gone), a sold-out finish is refused and offers a **waitlist** with your place in the queue, and two visitors can never buy the last unit.
- **Find, pay or cancel later, no account needed.** "Find my reservation" takes the ticket's code and the email it was made with. From the ticket you can pay the test deposit or cancel (the units go back on sale).
- **Optional account.** Email and password sign-up, or one tap into the demo account. Signed-in reservations are listed under **Your account** (`/account`).
- **Owner view** (`/owner`). Totals per finish (left in the batch, active reservations, reserved value, test deposits, waitlist), every reservation with filters and pages, **CSV export** and restocking. The demo account opens it read-only with customer emails masked.
- **Works offline too.** If the server or its database can't be reached, the page says so and reserves on the device exactly as before (localStorage), so nothing breaks.
- **Optional PayPal (sandbox) test deposit.** When a PayPal sandbox client ID is set, the Reserve section adds "Pay deposit now": a $50-per-speaker deposit (shown up front, taken off the total at shipping) paid through PayPal's test sandbox, clearly marked as a test with no real money. The server then asks PayPal itself whether the order really paid that deposit before the ticket calls it paid. Without the client ID, the page reserves exactly as before.
- **Phone-first and accessible.** The 3D scene re-frames for small screens, pixel density is capped, and `prefers-reduced-motion` turns the motion off.
- **Fast first view.** A still picture of the speaker paints at once; the 3D scene is built the moment you move, scroll, tap or type, so it never holds up the page (Lighthouse: 93–94 mobile, 98 desktop, 100 accessibility). The intro plays once per visit and a tap skips it.
- **Works everywhere.** Where a browser can't draw 3D (graphics acceleration off, older devices, some in-app browsers), the page shows a still picture of the speaker, in whichever finish you pick, instead of crashing, and everything else, including the demo beat and the reservation, still works.

## Stack

Next.js 16 (App Router + route handlers) · React 19 · TypeScript · PostgreSQL (Neon) with `pg` · Web Audio API · Three.js · React Three Fiber · drei · GSAP (ScrollTrigger, SplitText) · Lenis · Tailwind CSS 4

## Architecture

```
Browser
 ├─ Next.js page (server-rendered HTML for every section)
 ├─ ScrollSetup (client): Lenis → GSAP ScrollTrigger → writes targets to a tiny shared store
 ├─ Scene (client, lazy): React Three Fiber canvas → Halo model reads the store each frame and eases toward it
 ├─ Reserve (client): form · ticket · find my reservation · waitlist → lib/api.ts (same origin, 8 s timeouts)
 │     └─ offline (network error or 503) → reserve on the device (localStorage), say so
 ├─ /account (client): sign in / sign up / demo, your reservations
 └─ /owner (client): totals per finish, reservation list, CSV export, restock
        │  JSON over HTTPS, Authorization: Bearer <session token>
Vercel serverless functions (app/api/**/route.ts)
 ├─ lib/server/*: validation, auth (scrypt, hashed sessions), rate limits, stock rules, deposits, owner view
 └─ /api/deposit → PayPal sandbox API (checks each order before it counts)
        │  pg Pool (max 3, TLS)
PostgreSQL (Neon): users · sessions · rate_hits · launch_stock · reservations · waitlist
```

The schema is created on first use (`CREATE TABLE IF NOT EXISTS`) and the launch stock is seeded once. Every query is parameterised.

## Data model

| Table          | What it holds                                                                                                                                                                                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users`        | email (unique, any case), name, scrypt salt + hash, role `customer` / `owner` / `demo`                                                                                                             |
| `sessions`     | SHA-256 of each session token (the token itself is never stored), user, 30-day expiry                                                                                                              |
| `rate_hits`    | hashed IP + action, for sliding-window limits (sign-in 10 per 10 min, look-ups 30 per 10 min, reservations 20 an hour)                                                                             |
| `launch_stock` | per finish: name, price, batch size, units sold before this site                                                                                                                                   |
| `reservations` | code (unique), finish, qty, stereo, units, unit price, total, deposit due, email, user (optional), status `active` / `cancelled`, deposit `none` / `paid` / `unverified`, PayPal order id (unique) |
| `waitlist`     | finish + email (one place per email per finish)                                                                                                                                                    |

Rules the server enforces: prices and totals come from `launch_stock`; stock is checked under a row lock, so the last unit can't be sold twice; remaining = batch − sold before − active reservations; at most 3 active reservations per email (the shared demo account recycles its oldest instead); a reservation is read or cancelled only with its code + email or by the account that made it; one PayPal order pays for one reservation; the owner can't set a batch below what's already spoken for.

## API

| Method and path                                                                                        | Who                        | What                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/stock`                                                                                       | anyone                     | live stock per finish                                                                                                                                      |
| `POST /api/reservations`                                                                               | anyone (account optional)  | `{ finish, qty, stereo, email }` → reservation + new stock; 409 `sold_out` / `not_enough` / `too_many`                                                     |
| `GET /api/reservations`                                                                                | signed in                  | your reservations                                                                                                                                          |
| `POST /api/reservations/find`                                                                          | anyone                     | `{ code, email }` → reservation                                                                                                                            |
| `POST /api/reservations/cancel`                                                                        | code + email, or signed in | cancels, gives the units back                                                                                                                              |
| `POST /api/deposit`                                                                                    | anyone                     | `{ code, email, orderId }` checks the PayPal sandbox order and marks the deposit paid (without `code`, the on-device check: verifies only, stores nothing) |
| `POST /api/waitlist`                                                                                   | anyone                     | `{ finish, email }` → your place, for sold-out finishes                                                                                                    |
| `POST /api/auth/signup`, `/signin`, `/demo`, `/signout`, `GET /api/auth/me`                            | —                          | accounts and sessions                                                                                                                                      |
| `GET /api/owner/summary`, `GET /api/owner/reservations?finish=&status=&page=`, `GET /api/owner/export` | owner or demo              | totals, list (25 a page), CSV                                                                                                                              |
| `POST /api/owner/stock`                                                                                | owner                      | `{ finish, total }` sets the batch size                                                                                                                    |

Errors are JSON `{ error, code }` with a message that can be shown as is. Without `DATABASE_URL` (or when the database can't be reached) every route answers 503 `offline`.

## Environment variables

| Name                           | Where                         |                                                                                                              |
| ------------------------------ | ----------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                 | server                        | Postgres connection string (set on Vercel). Without it the page runs on-device only.                         |
| `OWNER_EMAILS`                 | server, optional              | comma-separated emails that get the full owner view. Sign up with the email first, then add it and redeploy. |
| `NEXT_PUBLIC_PAYPAL_CLIENT_ID` | built into the page, optional | switches on the PayPal sandbox test deposit                                                                  |
| `PAYPAL_CLIENT_SECRET`         | server, optional              | lets the server confirm each deposit with PayPal                                                             |
| `PAYPAL_ENV`                   | server                        | leave unset (sandbox)                                                                                        |
| `TEST_DATABASE_URL`            | tests only                    | a local Postgres for the server tests                                                                        |

## Run it

```bash
npm install
cp .env.example .env.local   # then set DATABASE_URL to a local or Neon Postgres (or leave it empty for on-device mode)
npm run dev                  # http://localhost:3000, /account and /owner
npm run build && npm start
```

A local database for development: `createdb aerion_halo` and `DATABASE_URL=postgres://localhost:5432/aerion_halo`. The tables appear on the first request.

## Checks

`npm test` runs the unit tests (pricing, codes, finishes, light ring modes, PayPal order building, the server's PayPal check, tickets) and, with `TEST_DATABASE_URL` set, the server tests against a real Postgres: accounts and sessions, rate limits, stock and the last-unit race, find and cancel, deposits, the waitlist, the owner view and CSV, and the route handlers end to end. Each test file uses its own schema. Without `TEST_DATABASE_URL` the database tests are skipped.

```bash
TEST_DATABASE_URL=postgres://postgres:pg@localhost:5432/aerion_halo_test npm test
```

`npm run lint`, `npm run format:check` and `npm run typecheck` check the code. GitHub Actions runs all four plus `npm run build` on every push to main and every pull request, with a Postgres 16 service so the database tests run there too.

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

"Reserve and pay deposit" makes the reservation first, then opens PayPal on the ticket. After PayPal captures the order in the browser, the page sends the reservation code, its email and the order id to `POST /api/deposit`. The server takes the deposit from the stored reservation (it never takes the amount from the browser) and asks PayPal's sandbox API (`https://api-m.sandbox.paypal.com`) for the order. Code: `lib/paypalVerify.ts`, `lib/server/deposits.ts`, and `lib/depositCheck.ts` for on-device mode.

- **Confirmed:** PayPal says the order is `COMPLETED`, in US dollars, for exactly that deposit. The ticket shows the deposit as paid.
- **Not confirmed yet:** `PAYPAL_CLIENT_SECRET` isn't set, or PayPal can't be reached. The reservation is kept, but the ticket says the deposit isn't confirmed and the full total stays due.
- **Refused:** PayPal answers that the order doesn't exist or doesn't pay this deposit. Nothing is recorded and the page says so.

Each PayPal order id pays for one reservation: it's a unique column in Postgres, so this holds across server instances and restarts. In on-device mode (no database) the server stores nothing and remembers used ids only while an instance is running.

To switch the check on, add `PAYPAL_CLIENT_SECRET` (the same sandbox app's **Secret**) in the Vercel project's environment variables, as a server-only value, then redeploy. Leave `PAYPAL_ENV` unset to stay on the sandbox.

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
