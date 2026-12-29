import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle } from "@/lib/server/http";
import { ownerCsv, requireOwnerView } from "@/lib/server/owner";
import { listFilter } from "@/lib/server/ownerFilter";

export const dynamic = "force-dynamic";

// The reservation list as a CSV file (same filters as the list).
export const GET = handle(async (req) => {
  const db = await getDb();
  const user = await requireUser(db, bearer(req));
  requireOwnerView(user);
  const csv = await ownerCsv(db, user, listFilter(new URL(req.url)));
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="aerion-halo-reservations-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
});
