// Small helpers shared by the API route handlers: typed errors, JSON replies, the caller's
// IP (hashed, never stored raw) and the Bearer session token.

import { createHash } from "node:crypto";
import { NoDatabaseError } from "./db";

/** An error with an HTTP status and a message that is safe to show the visitor. */
export class ApiError extends Error {
  status: number;
  code?: string;
  extra?: Record<string, unknown>;
  constructor(status: number, message: string, code?: string, extra?: Record<string, unknown>) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const NO_STORE = { "cache-control": "no-store" };

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

const DB_DOWN = new Set([
  "ECONNREFUSED",
  "ENOTFOUND",
  "ETIMEDOUT",
  "ECONNRESET",
  "EAI_AGAIN",
  "57P01",
  "57P03",
  "53300",
]);

/** True for errors that mean the database can't be reached right now (rather than a bug). */
export function isDatabaseDown(e: unknown) {
  const err = e as { code?: unknown; message?: unknown };
  if (typeof err?.code === "string" && DB_DOWN.has(err.code)) return true;
  const msg = typeof err?.message === "string" ? err.message : "";
  return /timeout exceeded when trying to connect|Connection terminated/i.test(msg);
}

/** Turns any error into a reply: 503 when there's no database (the page goes on-device), 500 otherwise. */
export function errorReply(e: unknown) {
  if (e instanceof ApiError) return json({ error: e.message, code: e.code, ...e.extra }, e.status);
  if (e instanceof NoDatabaseError || isDatabaseDown(e))
    return json({ error: "Reservations are saved on this device for now.", code: "offline" }, 503);
  console.error("API error:", e instanceof Error ? `${e.name}: ${e.message}` : "unknown");
  return json({ error: "Something went wrong on our side. Please try again.", code: "server" }, 500);
}

/** Wraps a route handler so thrown errors become JSON replies. */
export function handle(fn: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    try {
      return await fn(req);
    } catch (e) {
      return errorReply(e);
    }
  };
}

/** Reads a JSON object body, or throws a 400. */
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "Invalid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Invalid JSON.");
  return body as Record<string, unknown>;
}

/** The caller's IP as a short SHA-256 hash, for rate limits. Vercel puts the client first in x-forwarded-for. */
export function clientKey(req: Request) {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

/** The session token from `Authorization: Bearer …`, or null. */
export function bearer(req: Request) {
  const h = req.headers.get("authorization") || "";
  const m = /^Bearer\s+([A-Za-z0-9_-]{20,200})$/.exec(h.trim());
  return m ? m[1] : null;
}
