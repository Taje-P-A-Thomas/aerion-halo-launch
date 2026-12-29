"use client";

import { useState } from "react";
import PayPalButtons from "../PayPalButtons";
import { DEPOSIT_PER_UNIT } from "@/lib/reserve";
import { usd, useLocaleTag } from "@/lib/locale";

type Props = {
  units: number;
  total: number;
  finishName: string;
  title: string;
  /** Runs before PayPal makes the order; false stops it (e.g. the finish just sold out). */
  prepare: () => Promise<boolean>;
  /** Records the captured order. Returns a message to show when it wasn't accepted, or null. */
  onPaid: (orderId: string) => Promise<string | null>;
  /** Called when the PayPal window closes or fails; return true when the parent has handled it. */
  onStopped?: (why: "cancelled" | "error") => boolean;
  /** Opens straight onto the PayPal buttons (after "Reserve and pay deposit"). */
  startOpen?: boolean;
};

type Msg = "" | "error" | "cancelled" | "checking" | "rejected";

// The optional PayPal (sandbox) test deposit: $50 a speaker, clearly marked as a test.
export default function DepositPanel({
  units,
  total,
  finishName,
  title,
  prepare,
  onPaid,
  onStopped,
  startOpen,
}: Props) {
  const tag = useLocaleTag();
  const [paying, setPaying] = useState(Boolean(startOpen));
  const [msg, setMsg] = useState<Msg>("");
  const [rejected, setRejected] = useState("");
  const deposit = units * DEPOSIT_PER_UNIT;

  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="font-display text-lg font-semibold">{title.replace("{deposit}", usd(deposit, tag))}</p>
          <p className="text-sm text-haze">
            {usd(DEPOSIT_PER_UNIT, tag)} per speaker × {units}, taken off the {usd(total, tag)} total when it ships.
          </p>
          <p className="chip chip-pending mt-2">
            Test only: PayPal sandbox, no real money. Use a sandbox test account.
          </p>
        </div>
        {!paying && (
          <button
            className="btn-ghost shrink-0"
            onClick={() => {
              setPaying(true);
              setMsg("");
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
            description={`Aerion Halo deposit · ${units} × ${finishName} (concept, sandbox)`}
            beforeCreate={prepare}
            onPaid={async (orderId) => {
              setMsg("checking");
              const problem = await onPaid(orderId);
              if (problem) {
                setRejected(problem);
                setMsg("rejected");
              }
            }}
            onError={() => {
              if (!onStopped?.("error")) setMsg("error");
            }}
            onCancel={() => {
              if (!onStopped?.("cancelled")) setMsg("cancelled");
            }}
            loadingText="Loading PayPal…"
            failedText="PayPal couldn't load right now. You can still reserve and pay nothing today."
          />
          {msg === "error" && (
            <p className="mt-3 text-sm text-rose-200" role="alert">
              PayPal didn&apos;t finish the payment, so nothing was charged. Try again or reserve without a deposit.
            </p>
          )}
          {msg === "checking" && (
            <p className="mt-3 text-sm text-haze" role="status">
              Checking the payment with PayPal…
            </p>
          )}
          {msg === "rejected" && (
            <p className="mt-3 text-sm text-rose-200" role="alert">
              {rejected} It was a sandbox test, so no real money moved.
            </p>
          )}
          {msg === "cancelled" && (
            <p className="mt-3 text-sm text-haze" role="status">
              PayPal window closed. Nothing was charged.
            </p>
          )}
          <button
            className="mt-3 min-h-11 text-sm text-haze underline underline-offset-4 hover:text-white"
            onClick={() => {
              setPaying(false);
              setMsg("");
            }}
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}
