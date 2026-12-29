import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle, json, readBody } from "@/lib/server/http";
import { setStock } from "@/lib/server/owner";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// Owner only: sets the launch batch size for a finish (e.g. a restock that reopens a sold-out finish).
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const finish = v.finish(body.finish);
  const db = await getDb();
  const user = await requireUser(db, bearer(req));
  return json({ stock: await setStock(db, user, finish, body.total) });
});
