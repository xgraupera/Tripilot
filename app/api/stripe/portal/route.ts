export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import type Stripe from "stripe";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { getLocaleFromRequest, localizedUrl } from "@/lib/appUrl";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import {
  findRelevantPremiumSubscription,
  getPremiumSubscriptionState,
} from "@/lib/stripeFulfillment";
import { getStripe } from "@/lib/stripeServer";

export async function POST(req: Request) {
  const locale = getLocaleFromRequest(req);
  const body = await req.json().catch(() => ({}));

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.email) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { email: session.user.email },
    });

    if (!user?.stripeCustomerId) {
      return Response.json({ error: "No Stripe customer" }, { status: 400 });
    }

    const flow = body.flow === "cancel" ? "cancel" : "manage";
    const stripe = getStripe();
    const params: Stripe.BillingPortal.SessionCreateParams = {
      customer: user.stripeCustomerId,
      return_url: localizedUrl(req, locale, "/profile?billing=1"),
    };

    if (flow === "cancel") {
      const subscription = await findRelevantPremiumSubscription({
        customerId: user.stripeCustomerId,
        subscriptionId: user.stripeSubscriptionId,
      });
      const subscriptionState = subscription
        ? getPremiumSubscriptionState(subscription)
        : null;
      const subscriptionId = subscriptionState?.isPremium
        ? subscription!.id
        : null;

      if (!subscriptionId) {
        return Response.json(
          { error: "No active subscription found" },
          { status: 400 }
        );
      }

      params.flow_data = {
        type: "subscription_cancel",
        subscription_cancel: {
          subscription: subscriptionId,
        },
        after_completion: {
          type: "redirect",
          redirect: {
            return_url: localizedUrl(
              req,
              locale,
              "/profile?subscription=cancel_requested"
            ),
          },
        },
      };
    }

    const portal = await stripe.billingPortal.sessions.create(params);

    return Response.json({ url: portal.url });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      userId: undefined,
      path: "/api/stripe/portal",
      metadata: { locale },
    });

    return Response.json({ error: "Stripe portal error" }, { status: 500 });
  }
}
