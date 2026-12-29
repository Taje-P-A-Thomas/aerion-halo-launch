"use client";

import { useSyncExternalStore } from "react";
import { arrowStep, finishes, setFinish, stepFinish, store, subscribe, type FinishId } from "@/lib/store";

export function useFinish(): FinishId {
  return useSyncExternalStore(
    subscribe,
    () => store.finish,
    () => "graphite",
  );
}

export type FinishNote = { text: string; tone: "ok" | "low" | "out" };
const noteTone = { ok: "text-emerald-200", low: "text-amber-200", out: "text-haze" } as const;

// `notes` adds a short live-stock label to each finish (e.g. "18 left", "Sold out").
export default function FinishPicker({
  compact = false,
  notes,
}: {
  compact?: boolean;
  notes?: Partial<Record<FinishId, FinishNote>>;
}) {
  const current = useFinish();
  const active = finishes.find((f) => f.id === current)!;
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Finish"
        className="flex flex-wrap gap-3"
        onKeyDown={(e) => {
          // Arrow keys move between finishes, like any radio group.
          const step = arrowStep(e.key);
          if (!step) return;
          e.preventDefault();
          const next = stepFinish(current, step);
          setFinish(next.id);
          (e.currentTarget.querySelector(`[data-finish="${next.id}"]`) as HTMLElement | null)?.focus();
        }}
      >
        {finishes.map((f) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            data-finish={f.id}
            aria-checked={current === f.id}
            aria-label={compact ? f.name : undefined}
            tabIndex={current === f.id ? 0 : -1}
            onClick={() => setFinish(f.id)}
            className={`group flex min-h-11 items-center gap-3 rounded-full border px-3 py-2 text-sm transition-all ${
              current === f.id ? "border-white/60 bg-white/10" : "border-white/10 hover:border-white/30"
            }`}
          >
            <span
              aria-hidden
              className="h-7 w-7 rounded-full shadow-inner ring-2 ring-offset-2 ring-offset-transparent transition-transform group-hover:scale-110"
              style={{
                background: `radial-gradient(circle at 35% 30%, ${f.fabric}, ${f.fabric} 55%, #000 140%)`,
                boxShadow: `0 0 0 2px ${f.accent}`,
              }}
            />
            {!compact && <span>{f.name}</span>}
            {!compact && notes?.[f.id] && (
              <span className={`text-xs font-medium ${noteTone[notes[f.id]!.tone]}`}>{notes[f.id]!.text}</span>
            )}
          </button>
        ))}
      </div>
      {!compact && (
        <p className="mt-5 text-haze" aria-live="polite">
          <span className="font-display text-2xl font-semibold text-white">{active.name}</span>
          <span className="mx-2">·</span>${active.price}
          <span className="mx-2">·</span>
          <span style={{ color: active.accent }}>halo tint</span>
        </p>
      )}
    </div>
  );
}
