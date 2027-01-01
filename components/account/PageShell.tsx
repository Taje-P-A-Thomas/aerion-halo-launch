import Link from "next/link";
import type { ReactNode } from "react";

// The frame for the account and owner pages: the Aerion mark back to the launch page, a title, the content.
export default function PageShell({ title, kicker, children }: { title: string; kicker: string; children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-10">
        <Link href="/" className="flex min-h-11 items-center gap-2 font-display text-lg font-semibold tracking-tight">
          <svg aria-hidden="true" viewBox="0 0 32 32" className="h-7 w-7">
            <circle cx="16" cy="18.5" r="10" fill="#2a2c33" />
            <ellipse cx="16" cy="10.5" rx="9" ry="2.6" fill="none" stroke="#8b5cf6" strokeWidth="2" />
          </svg>
          Aerion
        </Link>
        <Link href="/#reserve" className="btn-ghost !py-2 text-sm">
          Back to the launch
        </Link>
      </header>
      <main id="main" className="relative z-10 mx-auto max-w-6xl px-5 pb-24 md:px-10">
        <p className="text-sm uppercase tracking-[0.25em] text-violet">{kicker}</p>
        <h1 className="mb-8 mt-3 font-display text-4xl font-semibold md:text-5xl">{title}</h1>
        {children}
      </main>
      <footer className="relative z-10 border-t border-white/10 bg-black/40 px-5 py-8 text-sm text-haze md:px-10">
        <p className="mx-auto max-w-6xl">
          Aerion is a fictional brand. A concept launch page.{" "}
          <span className="text-white">Designed and Developed by Tajé Pierre André Thomas</span>.
        </p>
      </footer>
    </>
  );
}
