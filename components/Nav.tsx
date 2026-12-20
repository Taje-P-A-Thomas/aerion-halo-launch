"use client";

import { useEffect, useState } from "react";

const links = [
  { href: "#design", label: "Design" },
  { href: "#inside", label: "Inside" },
  { href: "#light", label: "Light" },
  { href: "#finishes", label: "Finishes" },
  { href: "#specs", label: "Specs" },
];

export default function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className="h-0.5 origin-left scale-x-0 bg-gradient-to-r from-violet via-indigo-400 to-cyan" data-progress />
      <nav
        className={`mx-auto mt-3 flex max-w-6xl items-center justify-between rounded-full px-4 py-2.5 transition-all duration-500 md:px-6 ${
          scrolled ? "glass mx-3 md:mx-auto" : "bg-transparent"
        }`}
        aria-label="Main"
      >
        <a href="#top" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <span className="relative inline-block h-5 w-5 rounded-full bg-[#2a2c31] ring-2 ring-violet/80">
            <span className="absolute inset-x-1 top-0.5 h-0.5 rounded-full bg-cyan" />
          </span>
          Aerion
        </a>
        <ul className="hidden items-center gap-7 text-sm text-haze md:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a className="transition-colors hover:text-white" href={l.href}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <a href="#reserve" className="btn-primary !px-4 !py-2 text-sm">
            Reserve
          </a>
          <button
            className="grid h-10 w-10 place-items-center rounded-full border border-white/15 md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
          >
            <span className="relative block h-3 w-4">
              <span className={`absolute left-0 h-0.5 w-4 bg-white transition-all ${open ? "top-1.5 rotate-45" : "top-0"}`} />
              <span className={`absolute left-0 top-1.5 h-0.5 w-4 bg-white transition-opacity ${open ? "opacity-0" : ""}`} />
              <span className={`absolute left-0 h-0.5 w-4 bg-white transition-all ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
            </span>
          </button>
        </div>
      </nav>
      <div
        className={`glass mx-3 mt-2 overflow-hidden rounded-3xl transition-all duration-500 md:hidden ${
          open ? "max-h-96 opacity-100" : "pointer-events-none max-h-0 opacity-0"
        }`}
      >
        <ul className="flex flex-col p-4 text-lg">
          {links.map((l) => (
            <li key={l.href}>
              <a className="block rounded-xl px-3 py-3 hover:bg-white/5" href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
