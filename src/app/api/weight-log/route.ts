import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { weightLogs, userProfiles } from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get("profileId");
    if (!profileId || !await owner(request,profileId)) return forbidden();

    if (!profileId) {
      return NextResponse.json(
        { error: "profileId is required" },
        { status: 400 }
      );
    }

    const logs = await db
      .select()
      .from(weightLogs)
      .where(eq(weightLogs.profileId, parseInt(profileId)))
      .orderBy(desc(weightLogs.logDate), desc(weightLogs.createdAt))
      .limit(30);

    return NextResponse.json({ logs: logs.reverse() });
  } catch (error) {
    console.error("Error fetching weight logs:", error);
    return NextResponse.json(
      { error: "Failed to fetch weight logs" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const profileId = searchParams.get("profileId");
    if (!profileId || !await owner(request,profileId)) return forbidden();

    if (!id || !profileId) {
      return NextResponse.json({ error: "id and profileId are required" }, { status: 400 });
    }

    await db
      .delete(weightLogs)
      .where(and(eq(weightLogs.id, parseInt(id)),eq(weightLogs.profileId, Number(profileId))));

    // Re-sync the profile's current weight to whatever the latest remaining
    // entry is (or leave it as-is if none remain).
    const remaining = await db
      .select()
      .from(weightLogs)
      .where(eq(weightLogs.profileId, parseInt(profileId)))
      .orderBy(desc(weightLogs.logDate), desc(weightLogs.createdAt))
      .limit(1);

    if (remaining.length > 0) {
      await db
        .update(userProfiles)
        .set({ weight: remaining[0].weight, updatedAt: new Date() })
        .where(eq(userProfiles.id, parseInt(profileId)));
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting weight log:", error);
    return NextResponse.json(
      { error: "Failed to delete weight log" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body?.profileId || !await owner(request,body?.profileId)) return forbidden();
    const { profileId, weight, logDate } = body;

    const result = await db
      .insert(weightLogs)
      .values({
        profileId,
        weight,
        logDate,
      })
      .returning();

    // Keep the profile's "current weight" (used on Dashboard, BMI, etc.) in sync
    // with what was just logged, so it doesn't go stale until a profile edit.
    await db
      .update(userProfiles)
      .set({ weight, updatedAt: new Date() })
      .where(eq(userProfiles.id, profileId));

    return NextResponse.json({ log: result[0] });
  } catch (error) {
    console.error("Error creating weight log:", error);
    return NextResponse.json(
      { error: "Failed to create weight log" },
      { status: 500 }
    );
  }
}
