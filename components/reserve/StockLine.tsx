import type { FinishStock } from "@/lib/apiTypes";

// One line under the finish picker with the live stock for the chosen finish.
// Green while there's plenty, amber when it's nearly gone, neutral when sold out (the waitlist is open).
export default function StockLine({ stock, offline }: { stock?: FinishStock; offline: boolean }) {
  if (offline)
    return (
      <p className="mt-3 text-sm text-haze" role="status">
        Live stock isn&apos;t available right now. You can still reserve on this device.
      </p>
    );
  if (!stock)
    return (
      <p className="mt-3 text-sm text-haze" role="status" aria-busy="true">
        Checking launch stock…
      </p>
    );
  const chip = stock.status === "sold_out" ? "chip-neutral" : stock.status === "low" ? "chip-pending" : "chip-success";
  const text =
    stock.status === "sold_out"
      ? "First batch sold out · waitlist open"
      : stock.status === "low"
        ? `Almost gone: only ${stock.remaining} left in the first batch`
        : `${stock.remaining} of ${stock.total} left in the first batch`;
  return (
    <p className="mt-3" aria-live="polite">
      <span className={`chip ${chip}`}>
        <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
        {stock.name}: {text}
      </span>
    </p>
  );
}
