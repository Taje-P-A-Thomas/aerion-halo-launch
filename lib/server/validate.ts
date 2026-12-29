// Input checks shared by the API: each returns the clean value or throws a 400 with a clear message.

import { finishes, type FinishId } from "../store";
import { EMAIL_PATTERN, MAX_QTY, MIN_QTY } from "../reserve";
import { ApiError } from "./http";

const CODE = /^HALO-[A-HJ-NP-Z2-9]{6}$/;

export function email(v: unknown, field = "email") {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s) throw new ApiError(400, "Enter your email address.", `${field}_missing`);
  if (s.length > 200 || !EMAIL_PATTERN.test(s))
    throw new ApiError(400, "Enter a valid email address.", `${field}_invalid`);
  return s.toLowerCase();
}

export function password(v: unknown) {
  const s = typeof v === "string" ? v : "";
  if (s.length < 8) throw new ApiError(400, "Use a password of at least 8 characters.", "password_short");
  if (s.length > 200) throw new ApiError(400, "That password is too long (200 characters at most).", "password_long");
  return s;
}

export function name(v: unknown) {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length > 80) throw new ApiError(400, "Keep your name under 80 characters.", "name_long");
  return s;
}

export function finish(v: unknown): FinishId {
  const f = finishes.find((x) => x.id === v);
  if (!f) throw new ApiError(400, "Choose a finish.", "finish_invalid");
  return f.id;
}

export function qty(v: unknown) {
  if (typeof v !== "number" || !Number.isInteger(v) || v < MIN_QTY || v > MAX_QTY)
    throw new ApiError(400, `Choose between ${MIN_QTY} and ${MAX_QTY} speakers.`, "qty_invalid");
  return v;
}

export function stereo(v: unknown) {
  if (typeof v !== "boolean") throw new ApiError(400, "Say whether this is a stereo pair.", "stereo_invalid");
  return v;
}

/** A reservation code, upper-cased and trimmed so "halo-abc234 " still finds it. */
export function code(v: unknown) {
  const s = typeof v === "string" ? v.trim().toUpperCase() : "";
  if (!CODE.test(s)) throw new ApiError(400, "Enter the code from your ticket, like HALO-7KQ2MX.", "code_invalid");
  return s;
}

/** A 1-based page number from a query string, capped so nobody asks for page 10 million. */
export function page(v: string | null) {
  const n = Number(v || "1");
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}
