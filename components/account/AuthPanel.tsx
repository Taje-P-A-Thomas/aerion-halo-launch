"use client";

import { useState } from "react";
import { signIn, signInDemo, signUp } from "@/lib/authClient";
import { isEmail } from "@/lib/reserve";

type Props = { demoText: string; demoFirst?: boolean };

// Sign in, create an account, or one tap into the shared demo account.
export default function AuthPanel({ demoText, demoFirst = false }: Props) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "form" | "demo">("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!isEmail(email)) return setError("Enter a valid email address.");
    if (mode === "signup" && password.length < 8) return setError("Use a password of at least 8 characters.");
    if (!password) return setError("Enter your password.");
    setBusy("form");
    const r = mode === "signin" ? await signIn(email.trim(), password) : await signUp(email.trim(), password, name);
    setBusy("");
    if (!r.ok) setError(r.offline ? "Accounts need a connection. Please try again in a moment." : r.error);
  }

  async function demo() {
    setError("");
    setBusy("demo");
    const r = await signInDemo();
    setBusy("");
    if (!r.ok) setError(r.offline ? "The demo needs a connection. Please try again in a moment." : r.error);
  }

  const demoBox = (
    <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-5">
      <p className="font-display text-lg font-semibold">Just looking?</p>
      <p className="mt-1 text-sm text-haze">{demoText}</p>
      <button
        className={`${demoFirst ? "btn-primary" : "btn-ghost"} mt-4`}
        onClick={demo}
        disabled={busy !== ""}
        aria-busy={busy === "demo"}
      >
        {busy === "demo" ? "Opening the demo…" : "Try the demo account"}
      </button>
    </div>
  );

  return (
    <div className="grid gap-6 md:grid-cols-2">
      {demoFirst && demoBox}
      <form className="glass grid gap-5 rounded-[2rem] p-6 md:p-8" onSubmit={submit} noValidate>
        <div role="tablist" aria-label="Account" className="inline-flex w-fit rounded-full border border-white/15 p-1">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              className={`min-h-11 rounded-full px-4 text-sm ${mode === m ? "bg-white/15 text-white" : "text-haze"}`}
              onClick={() => {
                setMode(m);
                setError("");
              }}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
        {mode === "signup" && (
          <div>
            <label htmlFor="auth-name" className="mb-2 block text-sm text-haze">
              Name (optional)
            </label>
            <input
              id="auth-name"
              className="field"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
        )}
        <div>
          <label htmlFor="auth-email" className="mb-2 block text-sm text-haze">
            Email
          </label>
          <input
            id="auth-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            className="field"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="auth-password" className="mb-2 block text-sm text-haze">
            Password{mode === "signup" && " (at least 8 characters)"}
          </label>
          <input
            id="auth-password"
            type="password"
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p className="text-sm text-rose-200" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn-primary w-fit" disabled={busy !== ""} aria-busy={busy === "form"}>
          {busy === "form" ? "One moment…" : mode === "signin" ? "Sign in" : "Create account"}
        </button>
      </form>
      {!demoFirst && demoBox}
    </div>
  );
}
