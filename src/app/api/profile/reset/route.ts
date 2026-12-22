import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  foodLogs,
  workoutLogs,
  weightLogs,
  waterLogs,
  progressPhotos,
  mealPlans,
  mealPlanItems,
} from "@/db/schema";
import { eq, inArray, sql } from "drizzle-orm";
import { verifySessionToken, SESSION_COOKIE } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const userId = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!userId) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  try {
    const { profileId } = await request.json();
    if (!profileId || !(await owner(request, profileId))) return forbidden();

    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(71,${profileId})`);
      await tx.execute(
        sql`UPDATE gb_receipts SET session_id=NULL, log_id=NULL WHERE profile_id=${profileId}`,
      );
      await tx.execute(sql`DELETE FROM gb_sessions WHERE profile_id=${profileId}`);
      await tx.execute(
        sql`DELETE FROM gb_events WHERE profile_id=${profileId} AND kind IN ('finish','rank')`,
      );
      await tx.execute(
        sql`UPDATE gb_companions SET state=jsonb_set(state,'{rank}','0'::jsonb),version=version+1 WHERE profile_id=${profileId}`,
      );
      // Meal plan items reference meal_plans.id, not profileId directly —
      // fetch the plan ids for this profile first so we can clean up items too.
      const plans = await tx
        .select({ id: mealPlans.id })
        .from(mealPlans)
        .where(eq(mealPlans.profileId, profileId));
      const planIds = plans.map((p) => p.id);
      if (planIds.length > 0) {
        await tx.delete(mealPlanItems).where(inArray(mealPlanItems.mealPlanId, planIds));
      }

      await Promise.all([
        tx.delete(foodLogs).where(eq(foodLogs.profileId, profileId)),
        tx.delete(workoutLogs).where(eq(workoutLogs.profileId, profileId)),
        tx.delete(weightLogs).where(eq(weightLogs.profileId, profileId)),
        tx.delete(waterLogs).where(eq(waterLogs.profileId, profileId)),
        tx.delete(progressPhotos).where(eq(progressPhotos.profileId, profileId)),
        tx.delete(mealPlans).where(eq(mealPlans.profileId, profileId)),
      ]);
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error resetting profile data:", error);
    return NextResponse.json({ error: "Failed to reset profile data" }, { status: 500 });
  }
}
