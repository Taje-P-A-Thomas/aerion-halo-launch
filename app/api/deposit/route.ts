import { checkDeposit } from "@/lib/depositCheck";
import { isPaypalEnabled } from "@/lib/paypal";
import { verifyPaypalOrder } from "@/lib/paypalVerify";
import { getDb } from "@/lib/server/db";
import { payDeposit } from "@/lib/server/deposits";
import { ApiError, clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

const verify = (orderId: string, amount: number) => verifyPaypalOrder(orderId, amount);

// Checks a PayPal (sandbox) deposit with PayPal before it counts as paid.
// With a reservation code and email, the deposit is recorded on that server reservation.
// Without them (the page is in on-device mode), it only checks the payment and stores nothing.
export const POST = handle(async (req) => {
  const body = await readBody(req);
  const paypalOn = isPaypalEnabled(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID);
  if (body.code === undefined) {
    const answer = await checkDeposit(body, { verify, paypalOn });
    return json(answer.body, answer.status);
  }
  if (!paypalOn) throw new ApiError(503, "PayPal is not switched on for this site.", "paypal_off");
  const code = v.code(body.code);
  const email = v.email(body.email);
  const orderId = typeof body.orderId === "string" ? body.orderId : "";
  const db = await getDb();
  await hit(db, `lookup:${clientKey(req)}`, LIMITS.lookup);
  const reservation = await payDeposit(db, { code, email, orderId }, verify);
  return json({ reservation, payment: reservation.depositStatus === "paid" ? "verified" : "unverified" });
});
