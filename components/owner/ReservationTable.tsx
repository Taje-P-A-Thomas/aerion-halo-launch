"use client";

import { useCallback, useEffect, useState } from "react";
import { api, download } from "@/lib/api";
import type { OwnerPage, ReservationView } from "@/lib/apiTypes";
import { usd, useLocaleTag } from "@/lib/locale";
import { finishes } from "@/lib/store";

type Props = { token: string; reloadKey: number };
type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: OwnerPage };

function depositChip(r: ReservationView) {
  if (r.depositStatus === "paid") return { cls: "chip-success", text: "Paid" };
  if (r.depositStatus === "unverified") return { cls: "chip-pending", text: "Not confirmed" };
  return { cls: "chip-neutral", text: "None" };
}

// Every reservation, newest first, 25 a page, with filters and a CSV export of the same filter.
export default function ReservationTable({ token, reloadKey }: Props) {
  const tag = useLocaleTag();
  const [finish, setFinish] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");

  const query = useCallback(
    (p?: number) => {
      const q = new URLSearchParams();
      if (finish) q.set("finish", finish);
      if (status) q.set("status", status);
      if (p) q.set("page", String(p));
      return q.toString();
    },
    [finish, status],
  );

  useEffect(() => {
    let alive = true;
    api<OwnerPage>(`/api/owner/reservations?${query(page)}`, { token }).then((r) => {
      if (!alive) return;
      if (r.ok) setLoad({ state: "ready", data: r.data });
      else setLoad({ state: "error", message: r.offline ? "The list can't be loaded right now." : r.error });
    });
    return () => {
      alive = false;
    };
  }, [token, page, query, reloadKey]);

  async function exportCsv() {
    setExportError("");
    setExporting(true);
    try {
      const day = new Date().toISOString().slice(0, 10);
      await download(`/api/owner/export?${query()}`, token, `aerion-halo-reservations-${day}.csv`);
    } catch {
      setExportError("The export didn't download. Please try again.");
    }
    setExporting(false);
  }

  const data = load.state === "ready" ? load.data : null;
  return (
    <section aria-labelledby="list" className="grid gap-4">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <h2 id="list" className="font-display text-2xl font-semibold">
          Reservations {data && <span className="text-haze">({data.total})</span>}
        </h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-haze">
            Finish
            <select
              className="field mt-1 !min-h-11 !py-2"
              value={finish}
              onChange={(e) => {
                setFinish(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All finishes</option>
              {finishes.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-haze">
            Status
            <select
              className="field mt-1 !min-h-11 !py-2"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Active and cancelled</option>
              <option value="active">Active</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </label>
          <button className="btn-ghost" onClick={exportCsv} disabled={exporting} aria-busy={exporting}>
            {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>
      {exportError && (
        <p className="text-sm text-rose-200" role="alert">
          {exportError}
        </p>
      )}
      {load.state === "loading" && (
        <p className="text-haze" role="status" aria-busy="true">
          Loading reservations…
        </p>
      )}
      {load.state === "error" && (
        <p className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-5 text-rose-100" role="alert">
          {load.message}
        </p>
      )}
      {data && data.reservations.length === 0 && (
        <p className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-haze">
          No reservations match these filters yet.
        </p>
      )}
      {data && data.reservations.length > 0 && (
        <div className="glass overflow-x-auto rounded-[2rem] p-2 md:p-4">
          <table className="w-full min-w-[820px] text-left text-sm">
            <caption className="sr-only">Reservations, newest first</caption>
            <thead className="text-haze">
              <tr>
                <th className="p-3 font-medium">Code</th>
                <th className="p-3 font-medium">Made</th>
                <th className="p-3 font-medium">Finish</th>
                <th className="p-3 font-medium">Speakers</th>
                <th className="p-3 font-medium">Total</th>
                <th className="p-3 font-medium">Test deposit</th>
                <th className="p-3 font-medium">Status</th>
                <th className="p-3 font-medium">Email</th>
              </tr>
            </thead>
            <tbody>
              {data.reservations.map((r) => {
                const chip = depositChip(r);
                return (
                  <tr key={r.code} className="border-t border-white/10">
                    <td className="p-3 font-mono">{r.code}</td>
                    <td className="p-3 text-haze">
                      {new Date(r.createdAt).toLocaleString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </td>
                    <td className="p-3">{r.finishName}</td>
                    <td className="p-3">
                      {r.units}
                      {r.stereo && <span className="text-haze"> (pairs)</span>}
                    </td>
                    <td className="p-3">{usd(r.total, tag)}</td>
                    <td className="p-3">
                      <span className={`chip ${chip.cls}`}>{chip.text}</span>
                    </td>
                    <td className="p-3">
                      <span className={`chip ${r.status === "active" ? "chip-success" : "chip-neutral"}`}>
                        {r.status === "active" ? "Active" : "Cancelled"}
                      </span>
                    </td>
                    <td className="p-3 text-haze">{r.email}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Pages">
          <button className="btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </button>
          <span className="text-sm text-haze" aria-live="polite">
            Page {data.page} of {data.pages}
          </span>
          <button className="btn-ghost" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>
            Next
          </button>
        </nav>
      )}
    </section>
  );
}
