import { NextRequest } from "next/server";
import { pool } from "@/db";
import { owner, forbidden } from "@/lib/owner";

export async function GET(req: NextRequest) {
  const me = await owner(req);
  const post = Number(req.nextUrl.searchParams.get("post"));
  if (!me || !Number.isSafeInteger(post)) return forbidden();
  const { rows } = await pool.query(
    `SELECT f.mime,f.bytes FROM gb_media f JOIN gb_posts p ON p.id=f.post
  JOIN gb_members m ON m.crew=p.crew AND m.member=$1
  JOIN gb_members author ON author.crew=p.crew AND author.member=p.author
  WHERE p.id=$2 AND p.created>=m.joined AND p.created>=author.joined AND NOT p.hidden AND p.kind='media'`,
    [me.id, post],
  );
  if (!rows[0]) return forbidden();
  const { mime, bytes } = rows[0];
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Security-Policy": "default-src 'none'; sandbox",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "private, no-store",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Accept-Ranges": "bytes",
  });
  const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
  if (range) {
    const start = Number(range[1]),
      end = Math.min(bytes.length - 1, Number(range[2] || bytes.length - 1));
    if (start > end) return new Response(null, { status: 416 });
    headers.set("Content-Range", `bytes ${start}-${end}/${bytes.length}`);
    return new Response(bytes.subarray(start, end + 1), { status: 206, headers });
  }
  return new Response(bytes, { headers });
}
