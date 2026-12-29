"use client";

import { useState } from "react";
import { paypalEnabled } from "../PayPalButtons";
import DepositPanel from "./DepositPanel";
import { noteClass, type Note } from "./types";
import { usd, useLocaleTag } from "@/lib/locale";
import { cancelReservation, payDeposit } from "@/lib/reserveClient";
import { useSession } from "@/lib/session";
import { stillFor } from "@/lib/store";
import { fromServer, type Ticket } from "@/lib/ticket";

type Props = {
  ticket: Ticket;
  note: Note | null;
  payNow: boolean;
  onChange: (t: Ticket, note?: Note) => void;
  onNew: () => void;
};

function statusChip(t: Ticket) {
  if (t.status === "cancelled") return { cls: "chip-neutral", text: "Cancelled" };
  if (t.depositStatus === "paid") return { cls: "chip-success", text: "Reserved · test deposit paid" };
  if (t.depositStatus === "unverified") return { cls: "chip-pending", text: "Reserved · deposit not confirmed yet" };
  return { cls: "chip-success", text: "Reserved · nothing charged" };
}

// The reservation ticket: code, what's reserved, deposit state, and the actions that still make sense.
export default function TicketCard({ ticket: t, note, payNow, onChange, onNew }: Props) {
  const tag = useLocaleTag();
  const session = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chip = statusChip(t);
  const active = t.status === "active";
  const canPay = paypalEnabled && t.source === "server" && active && t.depositStatus !== "paid";
  const day = new Date(t.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  async function cancel() {
    setError("");
    if (t.source === "device") {
      setConfirming(false);
      return onChange({ ...t, status: "cancelled" }, { tone: "neutral", text: "Cancelled on this device." });
    }
    setBusy(true);
    const r = await cancelReservation(t.code, t.email, session?.token ?? null);
    setBusy(false);
    setConfirming(false);
    if (r.ok)
      return onChange(fromServer(r.data.reservation), {
        tone: "neutral",
        text: "Cancelled. Its speakers are back on sale.",
      });
    setError(r.offline ? "Cancelling needs a connection. Please try again in a moment." : r.error);
  }

  return (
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
        className={`relative w-full max-w-md rounded-3xl border border-white/15 bg-gradient-to-br p-7 ${
          active ? "from-violet/30 to-cyan/10" : "from-white/5 to-white/0"
        }`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={stillFor(t.finish)}
          alt={`Aerion Halo in ${t.finishName}`}
          width={96}
          height={99}
          className={`halo-swatch mx-auto mb-4 h-24 w-24 object-contain ${active ? "" : "opacity-50 grayscale"}`}
        />
        <p className="text-sm uppercase tracking-[0.25em] text-haze" role="status">
          {active ? "You're on the list" : "Reservation cancelled"}
        </p>
        <p className="mt-3 font-display text-4xl font-semibold tracking-wider">{t.code}</p>
        <p className="mt-3">
          <span className={`chip ${chip.cls}`}>{chip.text}</span>
        </p>
        <p className="mt-3 text-haze">
          {t.units} × Halo in {t.finishName} · {usd(t.total, tag)}
          {t.depositStatus === "paid" && ` · ${usd(t.total - t.depositPaid, tag)} due when it ships`}
        </p>
        {t.paypalOrderId && (
          <p className="mt-2 text-xs text-haze">
            PayPal sandbox order <span className="font-mono text-white">{t.paypalOrderId}</span>
            {t.depositStatus === "unverified" && " couldn't be checked with PayPal yet, so the deposit isn't counted"}.
            Test money only.
          </p>
        )}
        <p className="mt-3 text-xs text-haze">
          Reserved {day}
          {t.source === "server"
            ? `. Find it again with this code and ${t.email || "your email"}.`
            : ". Saved on this device only. Keep this code to claim your Halo at launch."}
        </p>
      </div>

      {note && (
        <p className={`mt-5 max-w-md text-sm ${noteClass[note.tone]}`} role="status">
          {note.text}
        </p>
      )}

      {canPay && (
        <div className="mt-6 w-full max-w-md text-left">
          <DepositPanel
            units={t.units}
            total={t.total}
            finishName={t.finishName}
            title="Pay the {deposit} test deposit"
            startOpen={payNow}
            prepare={async () => true}
            onPaid={async (orderId) => {
              const r = await payDeposit(t.code, t.email, orderId);
              if (r.ok) {
                const paid = r.data.payment === "verified";
                onChange(
                  fromServer(r.data.reservation),
                  paid
                    ? { tone: "success", text: "Test deposit paid and confirmed with PayPal." }
                    : { tone: "pending", text: "PayPal couldn't be asked yet, so the deposit isn't counted as paid." },
                );
                return null;
              }
              if (r.offline) return "Our server couldn't record the deposit right now. Your reservation is still held.";
              return r.error;
            }}
          />
        </div>
      )}

      {error && (
        <p className="mt-4 text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        {active && !confirming && (
          <button className="btn-danger" onClick={() => setConfirming(true)}>
            Cancel reservation
          </button>
        )}
        {confirming && (
          <div className="flex flex-col items-center gap-3" role="group" aria-label="Confirm cancelling">
            <p className="text-sm text-haze">Cancel {t.code}? Its speakers go back on sale.</p>
            <div className="flex gap-3">
              <button className="btn-danger" onClick={cancel} disabled={busy} aria-busy={busy}>
                {busy ? "Cancelling…" : "Yes, cancel it"}
              </button>
              <button className="btn-ghost" onClick={() => setConfirming(false)} disabled={busy}>
                Keep it
              </button>
            </div>
          </div>
        )}
        {!confirming && (
          <button className="btn-ghost" onClick={onNew}>
            Start a new reservation
          </button>
        )}
      </div>
    </div>
  );
}
