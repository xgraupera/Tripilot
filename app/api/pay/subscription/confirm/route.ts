export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { captureAppError } from "@/lib/errorTracking";
import { getStripe } from "@/lib/stripeServer";
import { syncPremiumCheckoutSession } from "@/lib/stripeFulfillment";

export async function POST(req: Request) {
  let sessionId = "";

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    sessionId = typeof body.sessionId === "string" ? body.sessionId : "";

    if (!sessionId) {
      return Response.json({ error: "sessionId is required" }, { status: 400 });
    }

    const checkout = await getStripe().checkout.sessions.retrieve(sessionId);
    const checkoutUserId = Number(
      checkout.metadata?.userId || checkout.client_reference_id
    );

    if (checkoutUserId !== Number(session.user.id)) {
      return Response.json({ error: "Checkout mismatch" }, { status: 403 });
    }

    await syncPremiumCheckoutSession(checkout);

    return Response.json({ ok: true });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      path: "/api/pay/subscription/confirm",
      metadata: { sessionId },
    });

    return Response.json(
      { error: "Could not confirm subscription" },
      { status: 500 }
    );
  }
}
