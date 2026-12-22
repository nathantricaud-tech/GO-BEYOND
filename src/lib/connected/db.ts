import { pool } from "@/db";
import { owner, forbidden } from "@/lib/owner";
import { NextRequest, NextResponse } from "next/server";
import type { PoolClient } from "pg";
export class Fault extends Error {
  constructor(public status = 400) {
    super("Request rejected");
  }
}
export function requireThat(ok: unknown, status = 400): asserts ok {
  if (!ok) throw new Fault(status);
}
export type Profile = NonNullable<Awaited<ReturnType<typeof owner>>>;
export async function action(
  req: NextRequest,
  fn: (db: PoolClient, p: Profile, body: Record<string, unknown>) => Promise<unknown>,
  beforeTransaction?: (db: PoolClient, profile: Profile, body: Record<string, unknown>) => Promise<void>,
) {
  try {
    requireThat(Number(req.headers.get("content-length")) <= 4_000_000, 413);
    const reader = req.body?.getReader();
    requireThat(reader);
    const bytes: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > 4_000_000) {
        await reader.cancel();
        throw new Fault(413);
      }
      bytes.push(chunk.value);
    }
    const body = await new Response(Buffer.concat(bytes)).json().catch(() => null);
    requireThat(body && Number.isSafeInteger(body.profileId));
    const profile = await owner(req, body.profileId);
    if (!profile) return forbidden();
    const db = await pool.connect();
    try {
      // Rate limits must still count rejected invitations and malformed posts.
      await beforeTransaction?.(db, profile, body);
      await db.query("BEGIN");
      const result = await fn(db, profile, body);
      await db.query("COMMIT");
      return NextResponse.json(result);
    } catch (error) {
      await db.query("ROLLBACK");
      throw error;
    } finally {
      db.release();
    }
  } catch (e) {
    if (!(e instanceof Fault)) console.error("Connected transaction failed", (e as { code?: string })?.code);
    return NextResponse.json({ error: "failed" }, { status: e instanceof Fault ? e.status : 500 });
  }
}
export function limited(value: unknown, max = 100, min = 1) {
  requireThat(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.length <= max &&
      !/[\u0000-\u001f]/.test(value),
  );
  return value.trim();
}
export function integer(value: unknown, max = 2147483647, min = 1) {
  requireThat(typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max);
  return value;
}
export function uuid(value: unknown) {
  requireThat(typeof value === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value));
  return value;
}
