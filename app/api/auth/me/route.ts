import { requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = handle(async (req) => {
  const db = await getDb();
  return json({ user: await requireUser(db, bearer(req)) });
});
