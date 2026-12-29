import { userForToken, requireUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import { createReservation, myReservations, stockFor } from "@/lib/server/reservations";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

// The signed-in visitor's own reservations.
export const GET = handle(async (req) => {
  const db = await getDb();
  const user = await requireUser(db, bearer(req));
  return json({ reservations: await myReservations(db, user) });
});

// Makes a reservation. Signed in, it's tied to the account and its email; otherwise the email in the body.
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const db = await getDb();
  const user = await userForToken(db, bearer(req));
  const input = {
    finish: v.finish(body.finish),
    qty: v.qty(body.qty),
    stereo: v.stereo(body.stereo),
    email: user ? user.email : v.email(body.email),
  };
  await hit(db, `reserve:${clientKey(req)}`, LIMITS.reserve);
  const reservation = await createReservation(db, input, user);
  return json({ reservation, stock: await stockFor(db, input.finish) }, 201);
});
