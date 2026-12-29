import { userForToken } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { ApiError, bearer, clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { cancelReservation, stockFor } from "@/lib/server/reservations";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// Cancels a reservation (its units go back on sale): with its code and email, or signed in as its owner.
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const code = v.code(body.code);
  const db = await getDb();
  const user = await userForToken(db, bearer(req));
  const email = body.email === undefined || body.email === "" ? undefined : v.email(body.email);
  if (!user && !email) throw new ApiError(400, "Enter the email you reserved with.", "email_missing");
  await hit(db, `lookup:${clientKey(req)}`, LIMITS.lookup);
  const reservation = await cancelReservation(db, code, { email, user });
  return json({ reservation, stock: await stockFor(db, reservation.finish) });
});
