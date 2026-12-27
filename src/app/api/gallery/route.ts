import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { progressPhotos } from "@/db/schema";
import { eq, desc, and, getTableColumns, sql } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get("profileId");
    if (!profileId || !(await owner(request, profileId))) return forbidden();

    const photos = await db
      .select({ ...getTableColumns(progressPhotos), rev: sql<string>`xmin::text` })
      .from(progressPhotos)
      .where(eq(progressPhotos.profileId, parseInt(profileId)))
      .orderBy(desc(progressPhotos.monthKey));

    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Error fetching gallery:", error);
    return NextResponse.json({ error: "Failed to fetch gallery" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body?.profileId || !(await owner(request, body?.profileId))) return forbidden();
    const { profileId, photoData, note } = body;

    if (!profileId || !photoData) {
      return NextResponse.json({ error: "profileId and photoData are required" }, { status: 400 });
    }
    // 5MB safety cap on the base64 string (Postgres text column, keeps things sane)
    if (
      typeof photoData !== "string" ||
      photoData.length > 4_000_000 ||
      !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(photoData)
    ) {
      return NextResponse.json({ error: "Image too large" }, { status: 413 });
    }

    const monthKey = new Date().toISOString().slice(0, 7); // "2026-07"

    // One photo per calendar month: replace if one already exists for this month.
    const existing = await db
      .select()
      .from(progressPhotos)
      .where(and(eq(progressPhotos.profileId, profileId), eq(progressPhotos.monthKey, monthKey)));

    if (existing.length > 0) {
      const [updated] = await db
        .update(progressPhotos)
        .set({ photoData, note: note || null })
        .where(eq(progressPhotos.id, existing[0].id))
        .returning();
      return NextResponse.json({ photo: updated, replaced: true });
    }

    const [created] = await db
      .insert(progressPhotos)
      .values({ profileId, photoData, monthKey, note: note || null })
      .returning();

    return NextResponse.json({ photo: created, replaced: false });
  } catch (error) {
    console.error("Error saving progress photo:", error);
    return NextResponse.json({ error: "Failed to save photo" }, { status: 500 });
  }
}

// A replacement keeps its row ID. Compare the PostgreSQL row version to avoid
// deleting a newer photo that was saved on a different device.
export async function DELETE(request: NextRequest) {
  try {
    const { profileId, id, rev } = (await request.json().catch(() => null)) ?? {};
    if (!Number.isSafeInteger(profileId) || !(await owner(request, profileId))) return forbidden();
    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      id > 2147483647 ||
      typeof rev !== "string" ||
      !/^\d{1,10}$/.test(rev)
    ) {
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    }
    const [photo] = await db
      .delete(progressPhotos)
      .where(
        and(eq(progressPhotos.profileId, profileId), eq(progressPhotos.id, id), sql`xmin::text = ${rev}`),
      )
      .returning({ id: progressPhotos.id });
    if (!photo) return NextResponse.json({ error: "changed" }, { status: 409 });
    return NextResponse.json({ removed: photo.id });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
