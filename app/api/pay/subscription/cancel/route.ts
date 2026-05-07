export const runtime = "nodejs";

import { getServerSession } from "next-auth";
import { authOptions } from "@/app/api/auth/[...nextauth]/route";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import { getStripe, isPremiumSubscriptionStatus } from "@/lib/stripeServer";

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
    let subscriptionId = user.stripeSubscriptionId;

    if (!subscriptionId && user.stripeCustomerId) {
      const subscriptions = await stripe.subscriptions.list({
        customer: user.stripeCustomerId,
        status: "all",
        limit: 10,
      });
      subscriptionId =
        subscriptions.data.find((subscription) =>
          isPremiumSubscriptionStatus(subscription.status)
        )?.id || null;
    }

    if (!subscriptionId) {
      return Response.json(
        { error: "No active subscription found" },
        { status: 400 }
      );
    }

    const subscription = await stripe.subscriptions.update(subscriptionId, {
      cancel_at_period_end: true,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeSubscriptionId: subscription.id,
        subscriptionStatus: subscription.cancel_at_period_end
          ? "canceling"
          : subscription.status,
        isPremium: isPremiumSubscriptionStatus(subscription.status),
      },
    });

    return Response.json({
      ok: true,
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      currentPeriodEnd: subscription.items.data[0]?.current_period_end || null,
    });
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      path: "/api/pay/subscription/cancel",
    });

    return Response.json({ error: "Could not cancel subscription" }, { status: 500 });
  }
}
