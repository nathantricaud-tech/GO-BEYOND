import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import {totals} from "@/lib/connected/rank";
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const profileId = searchParams.get("profileId");
    if (!profileId || !await owner(request,profileId)) return forbidden();
    if (!profileId) {
      return NextResponse.json({ error: "profileId is required" }, { status: 400 });
    }
    const pid = parseInt(profileId);

    return NextResponse.json(await totals(pid));
  } catch (error) {
    console.error("Error computing rank:", error);
    return NextResponse.json({ error: "Failed to compute rank" }, { status: 500 });
  }
}
