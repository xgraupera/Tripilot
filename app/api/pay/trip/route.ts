export const runtime = "nodejs";

import { getLocaleFromRequest, localizedUrl } from "@/lib/appUrl";
import { verifyTripOwnership } from "@/lib/auth";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import {
  getOrCreateStripeCustomer,
  getStripe,
  getStripePriceId,
} from "@/lib/stripeServer";

export async function POST(req: Request) {
  const locale = getLocaleFromRequest(req);
  let tripId: number | null = null;

  try {
    const body = await req.json().catch(() => ({}));
    tripId = Number(body.tripId);

    if (!tripId) {
      return Response.json({ error: "tripId is required" }, { status: 400 });
    }

    const { trip, session, error } = await verifyTripOwnership(tripId);
    if (error) return error;
    if (!trip || !session?.user?.email) {
      return Response.json({ error: "Trip not found" }, { status: 404 });
    }

    const user = await prisma.user.findUnique({
      where: { id: Number(session.user.id) },
    });

    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    const mainUrl = localizedUrl(req, locale, `/dashboard/trip/${tripId}/main`);

    if (user.isPremium || trip.hasPaidForecast) {
      return Response.json({ url: `${mainUrl}?paid=1` });
    }

    const stripe = getStripe();
    const customerId = await getOrCreateStripeCustomer(user);
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment",
      customer: customerId,
      line_items: [
        {
          price: getStripePriceId("trip"),
          quantity: 1,
        },
      ],
      success_url: `${mainUrl}?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: mainUrl,
      client_reference_id: String(user.id),
      metadata: {
        type: "trip_forecast",
        userId: String(user.id),
        tripId: String(tripId),
      },
      payment_intent_data: {
        metadata: {
          type: "trip_forecast",
          userId: String(user.id),
          tripId: String(tripId),
        },
      },
    });

    return Response.json({ url: checkout.url });
  } catch (error: any) {
    await captureAppError(error, {
      source: "stripe",
      userId: undefined,
      tripId,
      path: "/api/pay/trip",
      metadata: { locale },
    });

    return Response.json(
      { error: error?.message || "Stripe error" },
      { status: 500 }
    );
  }
}
