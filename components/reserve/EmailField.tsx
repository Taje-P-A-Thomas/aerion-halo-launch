"use client";

import { forwardRef } from "react";

type Props = {
  value: string;
  onChange: (v: string) => void;
  error?: string;
  optional?: boolean;
  label?: string;
  id?: string;
};

// The email a reservation (or a waitlist place) is kept under. Used to find it again; no emails are sent.
const EmailField = forwardRef<HTMLInputElement, Props>(function EmailField(
  { value, onChange, error, optional, label = "Email for your reservation", id = "reserve-email" },
  ref,
) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm text-haze">
        {label}
        {optional && " (optional while offline)"}
      </label>
      <input
        ref={ref}
        id={id}
        type="email"
        inputMode="email"
        autoComplete="email"
        className="field"
        placeholder="you@example.com"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-help`}
      />
      <p
        id={`${id}-help`}
        className={`mt-2 text-xs ${error ? "text-rose-200" : "text-haze"}`}
        role={error ? "alert" : undefined}
      >
        {error || "Only used to find your reservation again. We never send emails."}
      </p>
    </div>
  );
});

export default EmailField;
