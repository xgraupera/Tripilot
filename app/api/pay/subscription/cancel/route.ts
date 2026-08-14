export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import {
  findRelevantPremiumSubscription,
  getPremiumSubscriptionState,
  syncPremiumSubscription,
} from "@/lib/stripeFulfillment";
import { getStripe } from "@/lib/stripeServer";

export async function POST() {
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
    const currentSubscription = await findRelevantPremiumSubscription({
      customerId: user.stripeCustomerId,
      subscriptionId: user.stripeSubscriptionId,
    });
    const currentSubscriptionState = currentSubscription
      ? getPremiumSubscriptionState(currentSubscription)
      : null;
    const subscriptionId = currentSubscriptionState?.isPremium
      ? currentSubscription!.id
      : null;

    if (!subscriptionId) {
      return Response.json(
        { error: "No active subscription found" },
        { status: 400 }
      );
    }

    const subscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });

    await syncPremiumSubscription(subscription);
    const state = getPremiumSubscriptionState(subscription);

    return Response.json({
      ok: true,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      currentPeriodEnd: state.currentPeriodEnd,
    });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      path: "/api/pay/subscription/cancel",
    });

    return Response.json({ error: "Could not cancel subscription" }, { status: 500 });
  }
}
