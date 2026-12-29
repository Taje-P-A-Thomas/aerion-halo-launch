import { getDb } from "@/lib/server/db";
import { clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { joinWaitlist } from "@/lib/server/waitlist";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// Joins the waitlist for a finish that has sold out.
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const finish = v.finish(body.finish);
  const email = v.email(body.email);
  const db = await getDb();
  await hit(db, `waitlist:${clientKey(req)}`, LIMITS.waitlist);
  return json(await joinWaitlist(db, finish, email), 201);
});
