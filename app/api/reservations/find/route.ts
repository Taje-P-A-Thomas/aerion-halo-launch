import { getDb } from "@/lib/server/db";
import { clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { findReservation, toView } from "@/lib/server/reservations";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// "Find my reservation": the code from the ticket plus the email it was made with. No account needed.
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const code = v.code(body.code);
  const email = v.email(body.email);
  const db = await getDb();
  await hit(db, `lookup:${clientKey(req)}`, LIMITS.lookup);
  return json({ reservation: toView(await findReservation(db, code, email)) });
});
