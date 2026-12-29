"use client";

import { useState } from "react";
import { joinWaitlist } from "@/lib/reserveClient";
import { useStock } from "@/lib/stockStore";
import type { FinishId } from "@/lib/store";

type Props = { finishId: FinishId; finishName: string; email: string; onNeedEmail: () => boolean };

// Shown in place of the reserve button when the chosen finish has sold out.
export default function WaitlistPanel({ finishId, finishName, email, onNeedEmail }: Props) {
  const stock = useStock();
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<{ finish: FinishId; place: number } | null>(null);
  const [error, setError] = useState("");
  const others = Object.values(stock.byFinish)
    .filter((s) => s && s.id !== finishId && s.status !== "sold_out")
    .map((s) => s!.name);

  async function join() {
    setError("");
    if (!onNeedEmail()) return;
    setBusy(true);
    const r = await joinWaitlist(finishId, email.trim());
    setBusy(false);
    if (r.ok) setJoined({ finish: finishId, place: r.data.place });
    else setError(r.offline ? "The waitlist needs a connection. Please try again in a moment." : r.error);
  }

  const done = joined?.finish === finishId;
  return (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <p className="font-display text-lg font-semibold">{finishName} has sold out for the first batch.</p>
      <p className="mt-1 text-sm text-haze">
        Join the waitlist and you&apos;ll hold your place for the next batch.
        {others.length > 0 && ` ${others.join(", ")} ${others.length === 1 ? "is" : "are"} still available now.`}
      </p>
      {done ? (
        <p className="chip chip-success mt-4" role="status">
          You&apos;re number {joined.place} on the {finishName} waitlist.
        </p>
      ) : (
        <button className="btn-primary mt-4" onClick={join} disabled={busy} aria-busy={busy}>
          {busy ? "Joining…" : `Join the ${finishName} waitlist`}
        </button>
      )}
      {error && (
        <p className="mt-3 text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
