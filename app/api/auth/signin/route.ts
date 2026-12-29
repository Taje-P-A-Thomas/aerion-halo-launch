import { signIn } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { ApiError, clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

export const POST = handle(async (req) => {
  const body = await readBody(req);
  const email = v.email(body.email);
  if (typeof body.password !== "string" || !body.password)
    throw new ApiError(400, "Enter your password.", "password_missing");
  const db = await getDb();
  await hit(db, `signin:${clientKey(req)}`, LIMITS.signIn);
  return json(await signIn(db, email, body.password));
});
