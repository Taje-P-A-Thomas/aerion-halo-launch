"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import FinishPicker, { useFinish, type FinishNote } from "../FinishPicker";
import { paypalEnabled } from "../PayPalButtons";
import DepositPanel from "./DepositPanel";
import EmailField from "./EmailField";
import StockLine from "./StockLine";
import WaitlistPanel from "./WaitlistPanel";
import { noteClass, type Note, type Reserved } from "./types";
import { OFFLINE_MESSAGE } from "@/lib/api";
import { usd, useLocaleTag } from "@/lib/locale";
import { checkDepositOnly, createReservation } from "@/lib/reserveClient";
import { clampQty, depositFor, isEmail, makeCode, totalFor, unitsFor } from "@/lib/reserve";
import { saveSession, useSession } from "@/lib/session";
import { useStock } from "@/lib/stockStore";
import { finishes, stillFor, type FinishId } from "@/lib/store";
import { fromServer, type Ticket } from "@/lib/ticket";

type Props = { onReserved: Reserved; onFind: () => void };

const OFFLINE_NOTE: Note = {
  tone: "neutral",
  text: `${OFFLINE_MESSAGE} The server couldn't be reached, so this reservation lives in this browser only.`,
};

export default function ReserveForm({ onReserved, onFind }: Props) {
  const finishId = useFinish();
  const finish = finishes.find((f) => f.id === finishId)!;
  const tag = useLocaleTag();
  const session = useSession();
  const stock = useStock();
  const [qty, setQty] = useState(1);
  const [stereo, setStereo] = useState(false);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [problem, setProblem] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  // The quantity and stereo choice when an on-device PayPal order was made, so a change mid-payment can't skew it.
  const ordered = useRef({ qty: 1, stereo: false });

  const units = unitsFor(qty, stereo);
  const live = stock.live || !stock.loaded;
  const offline = stock.loaded && !stock.live;
  const current = stock.byFinish[finish.id];
  const price = current?.price ?? finish.price;
  const total = totalFor(qty, stereo, price);
  const soldOut = current?.status === "sold_out";

  const notes = useMemo(() => {
    const out: Partial<Record<FinishId, FinishNote>> = {};
    for (const s of Object.values(stock.byFinish)) {
      if (!s) continue;
      out[s.id] =
        s.status === "sold_out"
          ? { text: "Sold out", tone: "out" }
          : { text: `${s.remaining} left`, tone: s.status === "low" ? "low" : "ok" };
    }
    return out;
  }, [stock.byFinish]);

  function deviceTicket(paid?: { orderId: string; verified: boolean; q: number; s: boolean }): Ticket {
    const u = paid ? unitsFor(paid.q, paid.s) : units;
    const deposit = paid ? depositFor(u) : 0;
    return {
      code: makeCode(),
      finish: finish.id,
      finishName: finish.name,
      units: u,
      total: paid ? totalFor(paid.q, paid.s, finish.price) : totalFor(qty, stereo, finish.price),
      createdAt: new Date().toISOString(),
      email: email.trim().toLowerCase(),
      depositDue: deposit,
      depositStatus: paid ? (paid.verified ? "paid" : "unverified") : "none",
      depositPaid: paid?.verified ? deposit : 0,
      paypalOrderId: paid?.orderId ?? null,
      status: "active",
      source: "device",
    };
  }

  /** Checks the email when the server needs one; focuses the field and says why when it's missing. */
  function emailOk() {
    if (session || offline) return true;
    if (isEmail(email)) return true;
    setEmailError(
      email.trim() ? "Enter a valid email address." : "Enter your email so you can find this reservation again.",
    );
    emailRef.current?.focus();
    return false;
  }

  async function reserve(payNow = false) {
    setProblem(null);
    setEmailError("");
    if (!emailOk()) return;
    if (offline) return onReserved(deviceTicket(), OFFLINE_NOTE);
    setBusy(true);
    const r = await createReservation({ finish: finish.id, qty, stereo, email: email.trim() }, session?.token ?? null);
    setBusy(false);
    if (r.ok) {
      return onReserved(
        fromServer(r.data.reservation),
        payNow
          ? { tone: "pending", text: "Reserved. Your test deposit is next: finish it with PayPal below." }
          : { tone: "success", text: "Saved. Find it any time with your code and email." },
        { payNow },
      );
    }
    if (r.offline) return onReserved(deviceTicket(), OFFLINE_NOTE);
    if (r.status === 401) saveSession(null);
    const tone = r.code === "sold_out" || r.code === "not_enough" || r.code === "too_many" ? "pending" : "error";
    setProblem({ tone, text: r.error });
  }

  return (
    <div className="grid gap-8">
      <div>
        <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">1 · Finish</p>
        <FinishPicker notes={notes} />
        <StockLine stock={current} offline={offline} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">2 · Quantity</p>
          <div className="inline-flex items-center rounded-full border border-white/15">
            <button
              className="h-11 w-11 text-xl"
              aria-label="Fewer speakers"
              onClick={() => setQty((q) => clampQty(q - 1))}
            >
              −
            </button>
            <span className="w-10 text-center font-display text-xl" aria-live="polite">
              {qty}
            </span>
            <button
              className="h-11 w-11 text-xl"
              aria-label="More speakers"
              onClick={() => setQty((q) => clampQty(q + 1))}
            >
              +
            </button>
          </div>
        </div>
        <div>
          <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">3 · Stereo pair</p>
          {/* One real switch: the track, the knob and the text all toggle it, by tap, Space or Enter. */}
          <button
            type="button"
            role="switch"
            aria-checked={stereo}
            onClick={() => setStereo((v) => !v)}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-full py-1 pr-2 text-left"
          >
            <span
              aria-hidden
              className={`pointer-events-none relative h-7 w-12 shrink-0 rounded-full transition-colors ${stereo ? "bg-violet" : "bg-white/15"}`}
            >
              <span
                className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${stereo ? "left-6" : "left-1"}`}
              />
            </span>
            <span className="text-haze">Two per order, $40 off each pair</span>
          </button>
        </div>
      </div>
      <div>
        <p className="mb-3 text-sm uppercase tracking-[0.2em] text-haze">4 · Your email</p>
        {session ? (
          <p className="text-haze">
            Reserving as <span className="text-white">{session.user.email}</span>.{" "}
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-white"
            >
              Your account
            </Link>
          </p>
        ) : (
          <EmailField
            ref={emailRef}
            value={email}
            onChange={(v) => {
              setEmail(v);
              if (emailError) setEmailError("");
            }}
            error={emailError}
            optional={offline}
          />
        )}
      </div>

      {soldOut && live ? (
        <WaitlistPanel
          finishId={finish.id}
          finishName={finish.name}
          email={session?.user.email ?? email}
          onNeedEmail={emailOk}
        />
      ) : (
        <>
          <div className="flex flex-col items-start justify-between gap-5 border-t border-white/10 pt-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={stillFor(finish.id)}
                alt={`Aerion Halo in ${finish.name}`}
                width={64}
                height={66}
                className="halo-swatch h-16 w-16 shrink-0 object-contain"
              />
              <div>
                <p className="text-sm text-haze">
                  {units} × Halo in {finish.name}
                </p>
                <p className="font-display text-4xl font-semibold" aria-live="polite">
                  {usd(total, tag)}
                </p>
              </div>
            </div>
            <button className="btn-primary" onClick={() => reserve()} disabled={busy} aria-busy={busy}>
              {busy ? "Reserving…" : "Reserve, pay nothing today"}
            </button>
          </div>
          {problem && (
            <p className={`-mt-4 text-sm ${noteClass[problem.tone]}`} role="alert">
              {problem.text}
            </p>
          )}
          {paypalEnabled && !offline && (
            <div className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:flex-row sm:items-center">
              <div>
                <p className="font-display text-lg font-semibold">
                  Or pay a {usd(depositFor(units), tag)} test deposit now
                </p>
                <p className="chip chip-pending mt-2">Test only: PayPal sandbox, no real money.</p>
              </div>
              <button className="btn-ghost shrink-0" onClick={() => reserve(true)} disabled={busy}>
                Reserve and pay deposit
              </button>
            </div>
          )}
          {paypalEnabled && offline && (
            <DepositPanel
              units={units}
              total={total}
              finishName={finish.name}
              title="Or pay a {deposit} test deposit now"
              prepare={async () => {
                ordered.current = { qty, stereo };
                return true;
              }}
              onPaid={async (orderId) => {
                const { qty: q, stereo: s } = ordered.current;
                const r = await checkDepositOnly(orderId, q, s);
                if (!r.ok && !r.offline && r.status < 500)
                  return "PayPal didn't confirm this payment for this deposit, so it wasn't recorded.";
                const verified = r.ok && r.data.payment === "verified";
                onReserved(deviceTicket({ orderId, verified, q, s }), OFFLINE_NOTE);
                return null;
              }}
            />
          )}
        </>
      )}

      <div className="flex flex-col gap-2 border-t border-white/10 pt-5 text-xs text-haze sm:flex-row sm:items-center sm:justify-between">
        <p>
          {offline
            ? "Concept demo: reserving takes no payment. The server can't be reached, so this one is saved on this device."
            : "Concept demo: reserving takes no payment. Reservations are saved on our server and on this device; deposits are PayPal sandbox tests."}
        </p>
        <button className="btn-ghost shrink-0 !py-2 text-sm" onClick={onFind}>
          Find my reservation
        </button>
      </div>
    </div>
  );
}
