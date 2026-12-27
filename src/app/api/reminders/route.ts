import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth";
import { validDevice } from "@/lib/gb-push";
import { prepare } from "@/lib/reminder-db";

export async function GET() {
  return NextResponse.json({
    publicKey:
      process.env.GB_VAPID_PRIVATE && process.env.CRON_SECRET ? (process.env.GB_VAPID_PUBLIC ?? null) : null,
  });
}
export async function POST(req: NextRequest) {
  const fail = (status: number) => NextResponse.json({ ok: false }, { status });
  // Cross-origin requests and unexpected content types are rejected by src/proxy.ts.
  if (!req.headers.get("origin")) return fail(403);
  const uid = verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!uid) return fail(401);
  const { action, device, lang, profileId } = (await req.json().catch(() => ({}))) ?? {};
  if (!Number.isSafeInteger(profileId)) return fail(400);
  const owner = await pool.query("SELECT id FROM user_profiles WHERE id=$1 AND user_id=$2", [profileId, uid]);
  if (!owner.rowCount) return fail(403);
  if (["crew-on", "crew-off", "crew-sync"].includes(action)) {
    if (!validDevice(device)) return fail(400);
    const language = lang === "en" ? "en" : "fr";
    if (action === "crew-off") {
      await pool.query("DELETE FROM gb_crew_devices WHERE profile_id=$1 AND endpoint=$2", [
        profileId,
        device.endpoint,
      ]);
      return NextResponse.json({ enabled: false });
    }
    if (action === "crew-sync") {
      const current = await pool.query(
        "UPDATE gb_crew_devices SET lang=$3 WHERE profile_id=$1 AND endpoint=$2 AND keys=$4",
        [profileId, device.endpoint, language, { auth: device.keys.auth, p256dh: device.keys.p256dh }],
      );
      return NextResponse.json({ enabled: !!current.rowCount });
    }
    if (!process.env.GB_VAPID_PUBLIC || !process.env.GB_VAPID_PRIVATE) return fail(503);
    const keys = { auth: device.keys.auth, p256dh: device.keys.p256dh };
    const saved = await pool.query(
      `INSERT INTO gb_crew_devices(profile_id,endpoint,keys,lang)
       SELECT profile_id,$2,$3,$4 FROM gb_handles WHERE profile_id=$1
       ON CONFLICT(endpoint) DO UPDATE SET keys=excluded.keys,lang=excluded.lang
       WHERE gb_crew_devices.profile_id=excluded.profile_id`,
      [profileId, device.endpoint, keys, language],
    );
    return saved.rowCount ? NextResponse.json({ enabled: true }) : fail(403);
  }
  await prepare();
  if (action === "off") {
    await pool.query("DELETE FROM gb_reminders WHERE profile_id=$1", [profileId]);
  } else if (action === "on") {
    if (!process.env.GB_VAPID_PUBLIC || !validDevice(device)) return fail(400);
    const keys = { auth: device.keys.auth, p256dh: device.keys.p256dh };
    await pool.query(
      `INSERT INTO gb_reminders(profile_id,endpoint,keys,lang) VALUES ($1,$2,$3,$4)
      ON CONFLICT(profile_id) DO UPDATE SET endpoint=excluded.endpoint,keys=excluded.keys,lang=excluded.lang`,
      [profileId, device.endpoint, keys, lang === "en" ? "en" : "fr"],
    );
  } else if (action === "sync") {
    const result = await pool.query("UPDATE gb_reminders SET lang=$1 WHERE profile_id=$2 AND endpoint=$3", [
      lang === "en" ? "en" : "fr",
      profileId,
      device?.endpoint,
    ]);
    return NextResponse.json({ enabled: !!result.rowCount });
  } else return fail(400);
  return NextResponse.json({ ok: true });
}
