import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    (request.headers.get("sec-fetch-site") === "cross-site" ||
      (origin &&
        origin !== "https://" + request.headers.get("host") &&
        origin !== "http://" + request.headers.get("host")) ||
      (request.method !== "DELETE" &&
        !request.nextUrl.pathname.endsWith("/logout") &&
        !request.headers.get("content-type")?.startsWith("application/json")))
  ) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
export const config = { matcher: "/api/:path*" };
