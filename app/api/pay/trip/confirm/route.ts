export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { captureAppError } from "@/lib/errorTracking";
import { getStripe } from "@/lib/stripeServer";
import { fulfillTripCheckoutSession } from "@/lib/stripeFulfillment";

export async function POST(req: Request) {
  let sessionId = "";
  let tripId: number | null = null;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    sessionId = typeof body.sessionId === "string" ? body.sessionId : "";
    tripId = Number(body.tripId);

    if (!sessionId || !tripId) {
      return Response.json(
        { error: "sessionId and tripId are required" },
        { status: 400 }
      );
    }

    const checkout = await getStripe().checkout.sessions.retrieve(sessionId);
    const checkoutTripId = Number(checkout.metadata?.tripId);
    const checkoutUserId = Number(
      checkout.metadata?.userId || checkout.client_reference_id
    );

    if (checkoutTripId !== tripId || checkoutUserId !== Number(session.user.id)) {
      return Response.json({ error: "Checkout mismatch" }, { status: 403 });
    }

    await fulfillTripCheckoutSession(checkout);

    return Response.json({ ok: true });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      userId: undefined,
      tripId,
      path: "/api/pay/trip/confirm",
      metadata: { sessionId },
    });

    return Response.json({ error: "Could not confirm payment" }, { status: 500 });
  }
}
