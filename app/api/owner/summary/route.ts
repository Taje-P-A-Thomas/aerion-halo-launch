import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle, json } from "@/lib/server/http";
import { ownerSummary, requireOwnerView } from "@/lib/server/owner";

export const dynamic = "force-dynamic";

// Totals per finish: stock left, active reservations, reserved value, deposits paid and waitlist.
export const GET = handle(async (req) => {
  const db = await getDb();
  const user = await requireUser(db, bearer(req));
  requireOwnerView(user);
  return json({ ...(await ownerSummary(db)), readOnly: user.role !== "owner" });
});
