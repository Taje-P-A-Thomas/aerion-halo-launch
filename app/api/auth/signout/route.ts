import { signOut } from "@/lib/server/auth";
import { getDb } from "@/lib/server/db";
import { bearer, handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const POST = handle(async (req) => {
  await signOut(await getDb(), bearer(req));
  return json({ ok: true });
});
