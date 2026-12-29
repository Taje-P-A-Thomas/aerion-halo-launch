import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle, json } from "@/lib/server/http";
import { ownerReservations, requireOwnerView } from "@/lib/server/owner";
import { listFilter } from "@/lib/server/ownerFilter";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// Every reservation, newest first, 25 a page, filtered by ?finish= and ?status=.
export const GET = handle(async (req) => {
  const db = await getDb();
  const user = await requireUser(db, bearer(req));
  requireOwnerView(user);
  const url = new URL(req.url);
  return json(await ownerReservations(db, user, { ...listFilter(url), page: v.page(url.searchParams.get("page")) }));
});
