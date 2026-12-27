"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usd, useLocaleTag } from "@/lib/locale";
import gsap from "gsap";
import FinishPicker, { useFinish } from "./FinishPicker";
import PayPalButtons, { paypalEnabled } from "./PayPalButtons";
import { finishes, stillFor } from "@/lib/store";
import { clampQty, DEPOSIT_PER_UNIT, depositFor, makeCode, totalFor, unitsFor } from "@/lib/reserve";
import type { PaymentStatus } from "@/lib/paypalVerify";

// deposit and paypalOrderId are set only when a deposit was paid with PayPal (sandbox).
// paymentStatus is the server's word on that deposit: "verified" when PayPal confirmed it,
// "unverified" when the server couldn't ask PayPal (the reservation is kept, the deposit isn't counted).
type Reservation = {
  code: string;
  finish: string;
  qty: number;
  total: number;
  at: string;
  deposit?: number;
  paypalOrderId?: string;
  paymentStatus?: PaymentStatus;
};

type DepositReply = { payment?: PaymentStatus; units?: number; deposit?: number; error?: string };

// Asks this site's server to check the PayPal order with PayPal. A network failure counts as "unverified".
async function confirmDeposit(orderId: string, qty: number, stereo: boolean): Promise<DepositReply> {
  try {
    const res = await fetch("/api/deposit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, qty, stereo }),
    });
    const reply = (await res.json().catch(() => ({}))) as DepositReply;
    if (res.ok) return reply;
    if (res.status >= 500) return { payment: "unverified" };
    return { error: reply.error || "PayPal did not confirm this payment." };
  } catch {
    return { payment: "unverified" };
  }
}

export default function Reserve() {
  const finishId = useFinish();
  const finish = finishes.find((f) => f.id === finishId)!;
  const [qty, setQty] = useState(1);
  const [stereo, setStereo] = useState(false);
  const [saved, setSaved] = useState<Reservation | null>(null);
  const tag = useLocaleTag();
  const [paying, setPaying] = useState(false);
  const [payMsg, setPayMsg] = useState<"" | "error" | "cancelled" | "checking" | "rejected">("");
  // The quantity and stereo choice when the PayPal order was made, so a change mid-payment can't skew the check.
  const ordered = useRef({ qty: 1, stereo: false });

  useEffect(() => {
    try {
      const raw = localStorage.getItem("aerion-reservation");
      if (raw) setSaved(JSON.parse(raw));
    } catch {}
  }, []);

  const units = unitsFor(qty, stereo);
  const total = useMemo(() => totalFor(qty, stereo, finish.price), [finish.price, stereo, qty]);
  const deposit = depositFor(units);

  function reserve(paid?: { orderId: string; deposit: number; status: PaymentStatus; units: number; total: number }) {
    const r: Reservation = { code: makeCode(), finish: finish.name, qty: units, total, at: new Date().toISOString() };
    if (paid) {
      r.qty = paid.units;
      r.total = paid.total;
      r.deposit = paid.deposit;
      r.paypalOrderId = paid.orderId;
      r.paymentStatus = paid.status;
    }
    localStorage.setItem("aerion-reservation", JSON.stringify(r));
    setSaved(r);
    setPaying(false);
    setPayMsg("");
    requestAnimationFrame(() => {
      gsap.fromTo(
        "[data-burst]",
        { scale: 0, opacity: 1 },
        { scale: 1, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.02 },
      );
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
            <button className="btn-primary" onClick={() => reserve()}>
              Reserve, pay nothing today
            </button>
          </div>
          {paypalEnabled && (
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <p className="font-display text-lg font-semibold">Or pay a {usd(deposit, tag)} test deposit now</p>
                  <p className="text-sm text-haze">
                    {usd(DEPOSIT_PER_UNIT, tag)} per speaker × {units}, taken off the {usd(total, tag)} total when it
                    ships.
                  </p>
                  <p className="mt-2 inline-block rounded-full border border-amber-300/40 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-100">
                    Test only: PayPal sandbox, no real money. Pay with a PayPal sandbox test account.
                  </p>
                </div>
                {!paying && (
                  <button
                    className="btn-ghost shrink-0"
                    onClick={() => {
                      setPaying(true);
                      setPayMsg("");
                    }}
                  >
                    Pay deposit now
                  </button>
                )}
              </div>
              {paying && (
                <div className="mt-5">
                  <PayPalButtons
                    amount={deposit}
                    description={`Aerion Halo deposit · ${units} × ${finish.name} (concept, sandbox)`}
                    beforeCreate={async () => {
                      ordered.current = { qty, stereo };
                      return true;
                    }}
                    onPaid={async (orderId) => {
                      setPayMsg("checking");
                      const { qty: q, stereo: s } = ordered.current;
                      const reply = await confirmDeposit(orderId, q, s);
                      if (reply.error) {
                        setPayMsg("rejected");
                        return;
                      }
                      reserve({
                        orderId,
                        status: reply.payment === "verified" ? "verified" : "unverified",
                        units: unitsFor(q, s),
                        deposit: depositFor(unitsFor(q, s)),
                        total: totalFor(q, s, finish.price),
                      });
                    }}
                    onError={() => setPayMsg("error")}
                    onCancel={() => setPayMsg("cancelled")}
                    loadingText="Loading PayPal…"
                    failedText="PayPal couldn't load right now. You can still reserve and pay nothing today."
                  />
                  {payMsg === "error" && (
                    <p className="mt-3 text-sm text-rose-200">
                      PayPal didn&apos;t finish the payment, so nothing was charged. Try again or reserve without a
                      deposit.
                    </p>
                  )}
                  {payMsg === "checking" && (
                    <p className="mt-3 text-sm text-haze" role="status">
                      Checking the payment with PayPal…
                    </p>
                  )}
                  {payMsg === "rejected" && (
                    <p className="mt-3 text-sm text-rose-200" role="alert">
                      PayPal didn&apos;t confirm this payment for this deposit, so it wasn&apos;t recorded. It was a
                      sandbox test, so no real money moved. Try again or reserve without a deposit.
                    </p>
                  )}
                  {payMsg === "cancelled" && (
                    <p className="mt-3 text-sm text-haze">PayPal window closed. Nothing was charged.</p>
                  )}
                  <button
                    className="mt-3 text-sm text-haze underline underline-offset-4 hover:text-white"
                    onClick={() => {
                      setPaying(false);
                      setPayMsg("");
                    }}
                  >
                    Not now
                  </button>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-haze">
            {paypalEnabled
              ? "Concept demo: deposits are PayPal sandbox tests, so no real money moves. The server checks each one with PayPal; your reservation is saved on this device only."
              : "Concept demo: reserving takes no payment and nothing leaves your browser. You get a reservation code straight away, saved on this device."}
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
          <div
            data-ticket
            className="relative w-full max-w-md rounded-3xl border border-white/15 bg-gradient-to-br from-violet/30 to-cyan/10 p-7"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={stillFor(finishes.find((f) => f.name === saved.finish)?.id ?? "graphite")}
              alt={`Aerion Halo in ${saved.finish}`}
              width={96}
              height={99}
              className="halo-swatch mx-auto mb-4 h-24 w-24 object-contain"
            />
            <p className="text-sm uppercase tracking-[0.25em] text-haze" role="status">
              You&apos;re on the list
            </p>
            <p className="mt-3 font-display text-4xl font-semibold tracking-wider">{saved.code}</p>
            {saved.paypalOrderId && saved.deposit && saved.paymentStatus === "verified" ? (
              <>
                <p className="mt-3 text-haze">
                  {saved.qty} × Halo in {saved.finish} · {usd(saved.deposit, tag)} test deposit paid with PayPal
                  (sandbox, confirmed with PayPal) · {usd(saved.total - saved.deposit, tag)} due when it ships
                </p>
                <p className="mt-3 text-xs text-haze">
                  PayPal sandbox order <span className="font-mono text-white">{saved.paypalOrderId}</span>. Test money
                  only.
                </p>
              </>
            ) : saved.paypalOrderId && saved.deposit ? (
              <>
                <p className="mt-3 text-haze">
                  {saved.qty} × Halo in {saved.finish} · {usd(saved.total, tag)} reserved · {usd(saved.deposit, tag)}{" "}
                  test deposit not confirmed yet
                </p>
                <p className="mt-3 text-xs text-haze">
                  The server couldn&apos;t check PayPal sandbox order{" "}
                  <span className="font-mono text-white">{saved.paypalOrderId}</span>, so the deposit isn&apos;t counted
                  as paid. Test money only.
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-haze">
                  {saved.qty} × Halo in {saved.finish} · {usd(saved.total, tag)} reserved, nothing charged
                </p>
                <p className="mt-3 text-xs text-haze">
                  Reserved{" "}
                  {new Date(saved.at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
                  Keep this code to claim your Halo at launch.
                </p>
              </>
            )}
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
