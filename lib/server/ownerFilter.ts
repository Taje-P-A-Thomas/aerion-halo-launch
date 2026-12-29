// Reads the owner list's ?finish= and ?status= filters, ignoring anything unknown.

import { finishes, type FinishId } from "../store";

export function listFilter(url: URL): { finish?: FinishId; status?: "active" | "cancelled" } {
  const f = url.searchParams.get("finish");
  const s = url.searchParams.get("status");
  return {
    finish: finishes.find((x) => x.id === f)?.id,
    status: s === "active" || s === "cancelled" ? s : undefined,
  };
}
