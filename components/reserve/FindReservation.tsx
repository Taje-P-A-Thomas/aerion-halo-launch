"use client";

import { useRef, useState } from "react";
import EmailField from "./EmailField";
import type { Reserved } from "./types";
import { isEmail } from "@/lib/reserve";
import { findReservation } from "@/lib/reserveClient";
import { fromServer } from "@/lib/ticket";

const CODE = /^HALO-[A-HJ-NP-Z2-9]{6}$/;

// "Find my reservation": the ticket's code and the email it was made with. No account needed.
export default function FindReservation({ onFound, onBack }: { onFound: Reserved; onBack: () => void }) {
  const [code, setCode] = useState("");
  const [email, setEmail] = useState("");
  const [codeError, setCodeError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  async function find(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const c = code.trim().toUpperCase();
    const badCode = !CODE.test(c);
    const badEmail = !isEmail(email);
    setCodeError(badCode ? "Enter the code from your ticket, like HALO-7KQ2MX." : "");
    setEmailError(badEmail ? "Enter the email you reserved with." : "");
    if (badCode) return codeRef.current?.focus();
    if (badEmail) return emailRef.current?.focus();
    setBusy(true);
    const r = await findReservation(c, email.trim());
    setBusy(false);
    if (r.ok) return onFound(fromServer(r.data.reservation), { tone: "success", text: "Found it." });
    setError(r.offline ? "Finding a reservation needs a connection. Please try again in a moment." : r.error);
  }

  return (
    <form className="grid gap-6" onSubmit={find} noValidate>
      <div>
        <p className="text-sm uppercase tracking-[0.2em] text-haze">Find my reservation</p>
        <p className="mt-2 text-haze">Enter the code from your ticket and the email you reserved with.</p>
      </div>
      <div>
        <label htmlFor="find-code" className="mb-2 block text-sm text-haze">
          Reservation code
        </label>
        <input
          ref={codeRef}
          id="find-code"
          className="field font-mono uppercase tracking-wider"
          placeholder="HALO-7KQ2MX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          aria-invalid={codeError ? true : undefined}
          aria-describedby="find-code-help"
        />
        <p id="find-code-help" className={`mt-2 text-xs ${codeError ? "text-rose-200" : "text-haze"}`}>
          {codeError || "It starts with HALO- and is on your ticket."}
        </p>
      </div>
      <EmailField ref={emailRef} id="find-email" label="Email" value={email} onChange={setEmail} error={emailError} />
      {error && (
        <p className="text-sm text-rose-200" role="alert">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button type="submit" className="btn-primary" disabled={busy} aria-busy={busy}>
          {busy ? "Looking…" : "Find it"}
        </button>
        <button type="button" className="btn-ghost" onClick={onBack}>
          Back to reserving
        </button>
      </div>
    </form>
  );
}
