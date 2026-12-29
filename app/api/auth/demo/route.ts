import { signInDemo } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { clientKey, handle, json } from "@/lib/server/http";
import { hit, LIMITS } from "@/lib/server/rateLimit";

export const dynamic = "force-dynamic";

// One tap into the shared demo account (read-only owner view, masked emails).
export const POST = handle(async (req) => {
  const db = await getDb();
  await hit(db, `demo:${clientKey(req)}`, LIMITS.demo);
  return json(await signInDemo(db));
});
