import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { mealPlans, mealPlanItems } from "@/db/schema";
import { and, eq, desc, inArray } from "drizzle-orm";
import { recipes, type Recipe } from "@/lib/nutrition";

// Maps the user's fitness goal to the matching recipe category.
// "maintain" uses the "balanced" category since recipes don't have a
// dedicated "maintain" tag.
function goalToCategory(goal: string): Recipe["category"] {
  if (goal === "lose_weight" || goal === "gain_muscle") return goal;
  return "balanced";
}

// Picks the recipe from `pool` whose calorie count is closest to `target`,
// with a little randomness among the closest matches so the plan varies
// from one generation to the next instead of always returning the same meal.
function pickClosest(pool: Recipe[], target: number): Recipe | null {
  if (pool.length === 0) return null;
  const sorted = [...pool].sort((a, b) => Math.abs(a.calories - target) - Math.abs(b.calories - target));
  const shortlist = sorted.slice(0, Math.min(4, sorted.length));
  return shortlist[Math.floor(Math.random() * shortlist.length)];
}

function generateMealPlan(calories: number, goal: string) {
  const category = goalToCategory(goal);

  const breakfastCals = Math.round(calories * 0.25);
  const lunchCals = Math.round(calories * 0.35);
  const dinnerCals = Math.round(calories * 0.3);
  const snackCals = Math.round(calories * 0.1);

  const slots: { mealType: "breakfast" | "lunch" | "dinner" | "snack"; target: number }[] = [
    { mealType: "breakfast", target: breakfastCals },
    { mealType: "lunch", target: lunchCals },
    { mealType: "dinner", target: dinnerCals },
    { mealType: "snack", target: snackCals },
  ];

  const items = slots.map(({ mealType, target }) => {
    // Prefer recipes matching both the goal category AND meal type; if the
    // category has too few options for that slot, fall back to any recipe
    // of the right meal type so a plan is always generated.
    const strictPool = recipes.filter((r) => r.category === category && r.mealType === mealType);
    const fallbackPool = recipes.filter((r) => r.mealType === mealType);
    const chosen = pickClosest(strictPool, target) || pickClosest(fallbackPool, target);

    if (!chosen) throw new Error("Missing recipe category");
    return {
      food: chosen.name,
      cal: chosen.calories,
      p: chosen.protein,
      c: chosen.carbs,
      f: chosen.fat,
      mealType,
      recipeId: chosen.id,
    };
  });

  return {
    name:
      goal === "gain_muscle"
        ? "Plan Prise de Muscle"
        : goal === "lose_weight"
          ? "Plan Perte de Poids"
          : "Plan Équilibré",
    description: null,
    items,
  };
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get("profileId");
    if (!profileId || !(await owner(request, profileId))) return forbidden();

    if (!profileId) {
      return NextResponse.json({ error: "profileId is required" }, { status: 400 });
    }

    const plans = await db
      .select()
      .from(mealPlans)
      .where(eq(mealPlans.profileId, parseInt(profileId)))
      .orderBy(desc(mealPlans.createdAt), desc(mealPlans.id));

    const items = plans.length
      ? await db
          .select()
          .from(mealPlanItems)
          .where(
            inArray(
              mealPlanItems.mealPlanId,
              plans.map((p) => p.id),
            ),
          )
      : [];
    const byPlan = new Map<number, typeof items>();
    for (const item of items) {
      const entries = byPlan.get(item.mealPlanId) ?? [];
      entries.push(item);
      byPlan.set(item.mealPlanId, entries);
    }
    const plansWithItems = plans.map((p) => ({ ...p, items: byPlan.get(p.id) ?? [] }));
    return NextResponse.json({ plans: plansWithItems });
  } catch (error) {
    console.error("Error fetching meal plans:", error);
    return NextResponse.json({ error: "Failed to fetch meal plans" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    if (!body?.profileId || !(await owner(request, body?.profileId))) return forbidden();
    const { profileId, calories, goal } = body;

    if (
      !Number.isFinite(calories) ||
      calories <= 0 ||
      !["gain_muscle", "lose_weight", "maintain", "balanced"].includes(goal)
    )
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    const plan = generateMealPlan(calories, goal);
    const totalCals = plan.items.reduce((sum, item) => sum + item.cal, 0);
    const totalProtein = plan.items.reduce((sum, item) => sum + item.p, 0);
    const totalCarbs = plan.items.reduce((sum, item) => sum + item.c, 0);
    const totalFat = plan.items.reduce((sum, item) => sum + item.f, 0);

    return await db.transaction(async (tx) => {
      const [createdPlan] = await tx
        .insert(mealPlans)
        .values({
          profileId,
          name: plan.name,
          description: plan.description,
          totalCalories: totalCals,
          totalProtein: totalProtein,
          totalCarbs: totalCarbs,
          totalFat: totalFat,
        })
        .returning();

      const items = await tx
        .insert(mealPlanItems)
        .values(
          plan.items.map((item) => ({
            mealPlanId: createdPlan.id,
            mealType: item.mealType,
            foodName: item.food,
            calories: item.cal,
            protein: item.p,
            carbs: item.c,
            fat: item.f,
          })),
        )
        .returning();

      return NextResponse.json({ plan: { ...createdPlan, items } });
    });
  } catch (error) {
    console.error("Error creating meal plan:", error);
    return NextResponse.json({ error: "Failed to create meal plan" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const args = request.nextUrl.searchParams,
      profile = args.get("profileId"),
      raw = args.get("id");
    const user = profile && (await owner(request, profile));
    if (!user) return forbidden();
    if (!raw || !/^[1-9]\d{0,9}$/.test(raw) || Number(raw) > 2147483647)
      return NextResponse.json({ error: "invalid" }, { status: 400 });
    const id = Number(raw),
      filter = and(eq(mealPlans.profileId, user.id), eq(mealPlans.id, id));
    const removed = await db.transaction(async (tx) => {
      const [plan] = await tx.select({ id: mealPlans.id }).from(mealPlans).where(filter).for("update");
      if (!plan) return false;
      await tx.delete(mealPlanItems).where(eq(mealPlanItems.mealPlanId, plan.id));
      await tx.delete(mealPlans).where(filter);
      return true;
    });
    return removed
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "missing" }, { status: 404 });
  } catch {
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
