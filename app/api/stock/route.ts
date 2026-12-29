import { getDb } from "@/lib/server/db";
import { handle, json } from "@/lib/server/http";
import { listStock } from "@/lib/server/reservations";

export const dynamic = "force-dynamic";

// Live launch stock per finish: how many are left and whether each is available, low or sold out.
export const GET = handle(async () => json({ finishes: await listStock(await getDb()) }));
