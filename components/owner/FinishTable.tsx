"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { FinishStock, FinishTotals } from "@/lib/apiTypes";
import { usd, useLocaleTag } from "@/lib/locale";
import { applyStock } from "@/lib/stockStore";

type Props = { finishes: FinishTotals[]; readOnly: boolean; token: string; onChanged: () => void };

// Stock and takings per finish, with a restock field for the owner.
export default function FinishTable({ finishes, readOnly, token, onChanged }: Props) {
  const tag = useLocaleTag();
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ id: string; ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState("");

  async function save(f: FinishTotals) {
    const total = Number(edit[f.id]);
    setMsg(null);
    if (!Number.isInteger(total) || total < 0)
      return setMsg({ id: f.id, ok: false, text: "Enter a whole number of speakers." });
    setBusy(f.id);
    const r = await api<{ stock: FinishStock }>("/api/owner/stock", {
      method: "POST",
      body: { finish: f.id, total },
      token,
    });
    setBusy("");
    if (!r.ok) return setMsg({ id: f.id, ok: false, text: r.error });
    applyStock(r.data.stock);
    setEdit((e) => ({ ...e, [f.id]: "" }));
    setMsg({ id: f.id, ok: true, text: `${f.name} batch is now ${r.data.stock.total}.` });
    onChanged();
  }

  return (
    <div className="glass overflow-x-auto rounded-[2rem] p-2 md:p-4">
      <table className="w-full min-w-[760px] text-left text-sm">
        <caption className="sr-only">Stock and reservations per finish</caption>
        <thead className="text-haze">
          <tr>
            <th className="p-3 font-medium">Finish</th>
            <th className="p-3 font-medium">Left in batch</th>
            <th className="p-3 font-medium">Active</th>
            <th className="p-3 font-medium">Reserved value</th>
            <th className="p-3 font-medium">Test deposits</th>
            <th className="p-3 font-medium">Waitlist</th>
            {!readOnly && <th className="p-3 font-medium">Batch size</th>}
          </tr>
        </thead>
        <tbody>
          {finishes.map((f) => {
            const used = f.total ? Math.min(100, Math.round((f.reserved / f.total) * 100)) : 100;
            const tone =
              f.status === "sold_out" ? "bg-white/40" : f.status === "low" ? "bg-amber-300" : "bg-emerald-300";
            return (
              <tr key={f.id} className="border-t border-white/10 align-top">
                <th scope="row" className="p-3 font-medium">
                  {f.name}
                  <span className="block text-xs font-normal text-haze">{usd(f.price, tag)} each</span>
                </th>
                <td className="p-3">
                  <span className={f.status === "low" ? "text-amber-200" : ""}>
                    {f.status === "sold_out" ? "Sold out" : `${f.remaining} of ${f.total}`}
                  </span>
                  <span
                    className="mt-2 block h-1.5 w-32 overflow-hidden rounded-full bg-white/10"
                    role="img"
                    aria-label={`${used}% of the batch spoken for`}
                  >
                    <span className={`block h-full ${tone}`} style={{ width: `${used}%` }} />
                  </span>
                </td>
                <td className="p-3">{f.active}</td>
                <td className="p-3">{usd(f.value, tag)}</td>
                <td className="p-3">{usd(f.depositsPaid, tag)}</td>
                <td className="p-3">{f.waitlist}</td>
                {!readOnly && (
                  <td className="p-3">
                    <form
                      className="flex items-center gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        save(f);
                      }}
                    >
                      <label className="sr-only" htmlFor={`batch-${f.id}`}>
                        New batch size for {f.name}
                      </label>
                      <input
                        id={`batch-${f.id}`}
                        type="number"
                        min={f.reserved}
                        inputMode="numeric"
                        placeholder={String(f.total)}
                        className="field !min-h-11 w-24 !py-2"
                        value={edit[f.id] ?? ""}
                        onChange={(e) => setEdit((x) => ({ ...x, [f.id]: e.target.value }))}
                      />
                      <button className="btn-ghost !py-2 text-sm" disabled={busy === f.id || !edit[f.id]}>
                        {busy === f.id ? "Saving…" : "Save"}
                      </button>
                    </form>
                    {msg?.id === f.id && (
                      <p className={`mt-2 text-xs ${msg.ok ? "text-emerald-200" : "text-rose-200"}`} role="status">
                        {msg.text}
                      </p>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
