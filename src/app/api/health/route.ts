import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.execute(sql`SELECT c.version, s.shared_post, m.card, e.kind, p.hidden, d.seen, i.expires, a.topic, n.last_push
      FROM gb_companions c, gb_sessions s, gb_memories m, gb_events e, gb_posts p, gb_direct_messages d, gb_crew_invites i, gb_crew_alerts a, gb_crew_devices n LIMIT 0`);
    return Response.json({ ok: true, release: "connected-3.3.1" });
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
