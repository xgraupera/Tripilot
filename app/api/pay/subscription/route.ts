export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getLocaleFromRequest, localizedUrl } from "@/lib/appUrl";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import {
  getOrCreateStripeCustomer,
  getStripe,
  getStripePriceId,
} from "@/lib/stripeServer";

export async function POST(req: Request) {
  const locale = getLocaleFromRequest(req);

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user) {
      return Response.json({ error: "User not found" }, { status: 404 });
    }

    const stripe = getStripe();
    const customerId = await getOrCreateStripeCustomer(user);
    const checkout = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      line_items: [
        {
          price: getStripePriceId("premium_monthly"),
          quantity: 1,
        },
      ],
      allow_promotion_codes: true,
      success_url: localizedUrl(
        req,
        locale,
        "/profile?subscription=success&session_id={CHECKOUT_SESSION_ID}"
      ),
      cancel_url: localizedUrl(req, locale, "/profile?subscription=canceled"),
      client_reference_id: String(user.id),
      metadata: {
        type: "premium_monthly",
        userId: String(user.id),
      },
      subscription_data: {
        metadata: {
          type: "premium_monthly",
          userId: String(user.id),
        },
      },
    });

    return Response.json({ url: checkout.url });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      userId: undefined,
      path: "/api/pay/subscription",
      metadata: { locale },
    });

    return Response.json({ error: "Stripe error" }, { status: 500 });
  }
}
