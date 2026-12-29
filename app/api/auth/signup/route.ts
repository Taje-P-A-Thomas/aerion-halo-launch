import { signUp } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { clientKey, handle, json, readBody } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";
import * as v from "@/lib/server/validate";

export const dynamic = "force-dynamic";

export const POST = handle(async (req) => {
  const body = await readBody(req);
  const email = v.email(body.email);
  const password = v.password(body.password);
  const name = v.name(body.name);
  const db = await getDb();
  await hit(db, `signin:${clientKey(req)}`, LIMITS.signIn);
  return json(await signUp(db, email, password, name), 201);
});
