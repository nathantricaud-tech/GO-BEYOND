import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { prepare } from "@/lib/reminder-db";
import { deliver } from "@/lib/gb-push";
import { robotJobs } from "@/lib/robot-jobs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET)
    return new Response(null, { status: 401 });
  if (!process.env.GB_VAPID_PUBLIC || !process.env.GB_VAPID_PRIVATE)
    return NextResponse.json({ sent: 0, configured: false }, { status: 503 });
  await prepare();
  return NextResponse.json(await robotJobs(pool, new Date(), deliver));
}
