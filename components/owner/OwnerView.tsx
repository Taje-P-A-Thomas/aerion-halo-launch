"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AuthPanel from "../account/AuthPanel";
import FinishTable from "./FinishTable";
import ReservationTable from "./ReservationTable";
import { api, type ApiResult } from "@/lib/api";
import type { OwnerSummary } from "@/lib/apiTypes";
import { checkSession, signOut } from "@/lib/authClient";
import { usd, useLocaleTag } from "@/lib/locale";
import { useSession } from "@/lib/session";

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; data: OwnerSummary };

const fetchSummary = (token: string) => api<OwnerSummary>("/api/owner/summary", { token });

function toLoad(r: ApiResult<OwnerSummary>): Load {
  if (r.ok) return { state: "ready", data: r.data };
  return {
    state: "error",
    message: r.offline ? "The owner view needs the server, which can't be reached right now." : r.error,
  };
}

// The owner's launch dashboard: totals, stock per finish (restock), the reservation list and a CSV export.
// The demo account sees it read-only, with customer emails masked.
export default function OwnerView() {
  const session = useSession();
  const tag = useLocaleTag();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [reloadKey, setReloadKey] = useState(0);
  const token = session?.token ?? null;
  const role = session?.user.role;

  const refresh = useCallback(async (t: string) => setLoad(toLoad(await fetchSummary(t))), []);

  useEffect(() => {
    if (!session || session.user.role === "customer") return;
    let alive = true;
    checkSession(session);
    fetchSummary(session.token).then((r) => alive && setLoad(toLoad(r)));
    return () => {
      alive = false;
    };
    // Only when the signed-in account changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (!session)
    return (
      <div className="grid gap-6">
        <p className="max-w-2xl text-haze">
          The Aerion team&apos;s view of the launch: what&apos;s left of each finish, every reservation and deposit, the
          waitlist, and a CSV export.
        </p>
        <AuthPanel
          demoFirst
          demoText="Open a read-only copy of the owner view. Customer emails stay masked and nothing can be changed."
        />
      </div>
    );

  if (role === "customer")
    return (
      <div className="glass rounded-[2rem] p-6 md:p-8">
        <p className="font-display text-xl font-semibold">This page is for the Aerion team.</p>
        <p className="mt-2 text-haze">You&apos;re signed in as {session.user.email}, a customer account.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/account" className="btn-primary">
            Your reservations
          </Link>
          <button className="btn-ghost" onClick={() => signOut(session.token)}>
            Sign out to switch account
          </button>
        </div>
      </div>
    );

  const data = load.state === "ready" ? load.data : null;
  const tiles = data
    ? [
        { label: "Active reservations", value: String(data.totals.active) },
        { label: "Reserved value", value: usd(data.totals.value, tag) },
        { label: "Test deposits paid", value: usd(data.totals.depositsPaid, tag) },
        { label: "Speakers left", value: String(data.totals.remaining) },
        { label: "On the waitlist", value: String(data.totals.waitlist) },
      ]
    : [];

  return (
    <div className="grid gap-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          {role === "demo" ? (
            <p className="chip chip-pending">Demo owner view: read-only, customer emails masked</p>
          ) : (
            <p className="chip chip-success">Signed in as the owner, {session.user.email}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-ghost"
            onClick={() => {
              refresh(session.token);
              setReloadKey((k) => k + 1);
            }}
          >
            Refresh
          </button>
          <button className="btn-ghost" onClick={() => signOut(session.token)}>
            Sign out
          </button>
        </div>
      </div>

      {load.state === "loading" && (
        <p className="text-haze" role="status" aria-busy="true">
          Loading the launch numbers…
        </p>
      )}
      {load.state === "error" && (
        <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-5" role="alert">
          <p className="text-rose-100">{load.message}</p>
          <button className="btn-ghost mt-3" onClick={() => refresh(session.token)}>
            Try again
          </button>
        </div>
      )}

      {data && (
        <>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-5">
            {tiles.map((t) => (
              <li key={t.label} className="glass rounded-3xl p-5">
                <p className="text-sm text-haze">{t.label}</p>
                <p className="mt-1 font-display text-3xl font-semibold">{t.value}</p>
              </li>
            ))}
          </ul>
          <section aria-labelledby="per-finish" className="grid gap-4">
            <h2 id="per-finish" className="font-display text-2xl font-semibold">
              By finish
            </h2>
            <FinishTable
              finishes={data.finishes}
              readOnly={data.readOnly}
              token={session.token}
              onChanged={() => refresh(session.token)}
            />
            {data.readOnly && (
              <p className="text-sm text-haze">Restocking is for the owner account; the demo can only look.</p>
            )}
          </section>
        </>
      )}

      {load.state !== "error" && <ReservationTable token={session.token} reloadKey={reloadKey} />}
    </div>
  );
}
