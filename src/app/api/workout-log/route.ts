import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import { workoutDay } from "@/lib/connected/activity";
import { db } from "@/db";
import { workoutLogs } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get("profileId");
    if (!profileId || !(await owner(request, profileId))) return forbidden();
    const date = searchParams.get("date");
    const pid = Number(profileId);
    if (date !== null) {
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date
      )
        return NextResponse.json({ error: "Invalid date" }, { status: 400 });
      return NextResponse.json(await workoutDay(pid, date));
    }
    const logs = await db
      .select()
      .from(workoutLogs)
      .where(eq(workoutLogs.profileId, pid))
      .orderBy(desc(workoutLogs.createdAt))
      .limit(50);

    return NextResponse.json({ logs });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const profile = await owner(request);
    if (!profile) return forbidden();
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await db
      .delete(workoutLogs)
      .where(and(eq(workoutLogs.id, parseInt(id)), eq(workoutLogs.profileId, profile.id)));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Failed" }, { status: 500 });
  }
}
