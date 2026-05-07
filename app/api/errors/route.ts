export const runtime = "nodejs";

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { captureAppError } from "@/lib/errorTracking";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions).catch(() => null);
  const body = await req.json().catch(() => ({}));
  const message =
    typeof body.message === "string" && body.message.trim()
      ? body.message.trim()
      : "Client error";

  await captureAppError(new Error(message), {
    source: "client",
    userId: session?.user?.id,
    tripId: body.tripId,
    path: typeof body.path === "string" ? body.path : req.headers.get("referer"),
    stack: typeof body.stack === "string" ? body.stack : null,
    metadata: body.metadata,
  });

  return NextResponse.json({ ok: true });
}
