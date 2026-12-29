import type { Ticket } from "@/lib/ticket";

/** A one-line message shown with the ticket, in the colour that matches what happened. */
export type Note = { tone: "success" | "pending" | "error" | "neutral"; text: string };

export type Reserved = (ticket: Ticket, note?: Note, opts?: { payNow?: boolean }) => void;

export const noteClass: Record<Note["tone"], string> = {
  success: "text-emerald-200",
  pending: "text-amber-200",
  error: "text-rose-200",
  neutral: "text-haze",
};
