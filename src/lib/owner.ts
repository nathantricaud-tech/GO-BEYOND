import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/db";
import { SESSION_COOKIE, verifySessionToken } from "./auth";

export async function owner(request: NextRequest, profileId?: unknown) {
  const uid = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!uid) return null;
  if (
    profileId !== undefined &&
    (!["string", "number"].includes(typeof profileId) || !/^[1-9]\d{0,9}$/.test(String(profileId)))
  )
    return null;
  const { rows } = await pool.query<{ id: number; avatar: string | null; age: number; weight: number }>(
    "SELECT id, avatar, age,weight FROM user_profiles WHERE user_id=$1 AND ($2::bigint IS NULL OR id=$2) ORDER BY id LIMIT 1",
    [uid, profileId ?? null],
  );
  return rows[0] ?? null;
}
export function forbidden() {
  return NextResponse.json({ error: "forbidden" }, { status: 403 });
}
