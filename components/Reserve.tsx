"use client";

import { useEffect, useState } from "react";
import gsap from "gsap";
import FindReservation from "./reserve/FindReservation";
import ReserveForm from "./reserve/ReserveForm";
import TicketCard from "./reserve/TicketCard";
import type { Note, Reserved } from "./reserve/types";
import { findReservation } from "@/lib/reserveClient";
import { fromServer, loadTicket, storeTicket, type Ticket } from "@/lib/ticket";

// The Reserve section: the form, the ticket once reserved, and "find my reservation".
// Reservations are saved on the server (Postgres) when it can be reached; the latest one is also kept
// in localStorage, which is all there is when the page is offline.
export default function Reserve() {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [payNow, setPayNow] = useState(false);
  const [finding, setFinding] = useState(false);

  useEffect(() => {
    const saved = loadTicket();
    if (!saved) return;
    setTicket(saved);
    // Bring a server reservation up to date (it may have been cancelled or paid from another device).
    if (saved.source === "server" && saved.email && saved.status === "active")
      findReservation(saved.code, saved.email).then((r) => {
        if (!r.ok) return;
        const fresh = fromServer(r.data.reservation);
        storeTicket(fresh);
        setTicket(fresh);
      });
  }, []);

  const show: Reserved = (t, n, opts) => {
    storeTicket(t);
    setTicket(t);
    setNote(n ?? null);
    setPayNow(Boolean(opts?.payNow));
    setFinding(false);
    requestAnimationFrame(() => {
      gsap.fromTo(
        "[data-burst]",
        { scale: 0, opacity: 1 },
        { scale: 1, opacity: 0, duration: 1.2, ease: "expo.out", stagger: 0.02 },
      );
      gsap.from("[data-ticket]", { y: 30, opacity: 0, rotate: -3, duration: 0.8, ease: "back.out(1.6)" });
    });
  };

  return (
    <div className="glass relative overflow-hidden rounded-[2rem] p-6 md:p-10">
      {ticket ? (
        <TicketCard
          ticket={ticket}
          note={note}
          payNow={payNow}
          onChange={(t, n) => {
            storeTicket(t);
            setTicket(t);
            setNote(n ?? null);
            setPayNow(false);
          }}
          onNew={() => {
            storeTicket(null);
            setTicket(null);
            setNote(null);
          }}
        />
      ) : finding ? (
        <FindReservation onFound={show} onBack={() => setFinding(false)} />
      ) : (
        <ReserveForm onReserved={show} onFind={() => setFinding(true)} />
      )}
    </div>
  );
}
