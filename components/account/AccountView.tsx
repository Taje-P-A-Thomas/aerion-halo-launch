"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AuthPanel from "./AuthPanel";
import type { ApiResult } from "@/lib/api";
import type { ReservationView } from "@/lib/apiTypes";
import { checkSession, signOut } from "@/lib/authClient";
import { usd, useLocaleTag } from "@/lib/locale";
import { cancelReservation, myReservations } from "@/lib/reserveClient";
import { useSession } from "@/lib/session";

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; list: ReservationView[] };

function toLoad(r: ApiResult<{ reservations: ReservationView[] }>): Load {
  if (r.ok) return { state: "ready", list: r.data.reservations };
  return {
    state: "error",
    message: r.offline ? "Your reservations can't be loaded right now. Please try again in a moment." : r.error,
  };
}

const roleText = { customer: "Customer", owner: "Owner", demo: "Demo account" } as const;

// "Your account": sign in, then see and cancel the reservations made while signed in.
export default function AccountView() {
  const session = useSession();
  const tag = useLocaleTag();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const token = session?.token ?? null;
  const refresh = useCallback(async (t: string) => setLoad(toLoad(await myReservations(t))), []);

  useEffect(() => {
    if (!session) return;
    let alive = true;
    checkSession(session);
    myReservations(session.token).then((r) => alive && setLoad(toLoad(r)));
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
          An account keeps your reservations in one place. You don&apos;t need one to reserve: every reservation can
          also be found with its code and email.
        </p>
        <AuthPanel demoText="The demo account shows the read-only owner view, with every customer email masked." />
      </div>
    );

  async function cancel(code: string) {
    if (!session) return;
    setError("");
    setBusy(code);
    const r = await cancelReservation(code, "", session.token);
    setBusy("");
    setConfirm("");
    if (r.ok) await refresh(session.token);
    else setError(r.offline ? "Cancelling needs a connection. Please try again in a moment." : r.error);
  }

  const { user } = session;
  return (
    <div className="grid gap-8">
      <div className="glass flex flex-col justify-between gap-4 rounded-[2rem] p-6 sm:flex-row sm:items-center md:p-8">
        <div>
          <p className="text-haze">Signed in as</p>
          <p className="font-display text-2xl font-semibold">{user.name || user.email}</p>
          {user.name && <p className="text-sm text-haze">{user.email}</p>}
          <p className="mt-2">
            <span className="chip chip-neutral">{roleText[user.role]}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {(user.role === "owner" || user.role === "demo") && (
            <Link href="/owner" className="btn-primary">
              Open the owner view
            </Link>
          )}
          <button className="btn-ghost" onClick={() => signOut(session.token)}>
            Sign out
          </button>
        </div>
      </div>

      <section aria-labelledby="mine">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 id="mine" className="font-display text-2xl font-semibold">
            Your reservations
          </h2>
          <Link href="/#reserve" className="btn-ghost !py-2 text-sm">
            Reserve a Halo
          </Link>
        </div>
        {error && (
          <p className="mb-4 text-sm text-rose-200" role="alert">
            {error}
          </p>
        )}
        {load.state === "loading" && (
          <p className="text-haze" role="status" aria-busy="true">
            Loading your reservations…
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
        {load.state === "ready" && load.list.length === 0 && (
          <p className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-haze">
            No reservations on this account yet. The ones you make while signed in show up here.
          </p>
        )}
        {load.state === "ready" && load.list.length > 0 && (
          <ul className="grid gap-4 md:grid-cols-2">
            {load.list.map((r) => (
              <li key={r.code} className="glass rounded-3xl p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="font-mono text-lg tracking-wider">{r.code}</p>
                  <span
                    className={`chip ${r.status === "cancelled" ? "chip-neutral" : r.depositStatus === "unverified" ? "chip-pending" : "chip-success"}`}
                  >
                    {r.status === "cancelled"
                      ? "Cancelled"
                      : r.depositStatus === "paid"
                        ? "Deposit paid"
                        : r.depositStatus === "unverified"
                          ? "Deposit not confirmed"
                          : "Reserved"}
                  </span>
                </div>
                <p className="mt-2 text-haze">
                  {r.units} × {r.finishName} · {usd(r.total, tag)} ·{" "}
                  {new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                </p>
                {r.status === "active" &&
                  (confirm === r.code ? (
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button className="btn-danger" onClick={() => cancel(r.code)} disabled={busy === r.code}>
                        {busy === r.code ? "Cancelling…" : "Yes, cancel it"}
                      </button>
                      <button className="btn-ghost" onClick={() => setConfirm("")}>
                        Keep it
                      </button>
                    </div>
                  ) : (
                    <button className="btn-danger mt-4" onClick={() => setConfirm(r.code)}>
                      Cancel
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
