import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import { getStripe, isPremiumSubscriptionStatus } from "@/lib/stripeServer";

function asNumber(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

async function findUser(input: { userId?: number | null; customerId?: string | null }) {
  if (input.userId) {
    const user = await prisma.user.findUnique({ where: { id: input.userId } });
    if (user) return user;
  }

  if (input.customerId) {
    return prisma.user.findUnique({
      where: { stripeCustomerId: input.customerId },
    });
  }

  return null;
}

export async function fulfillTripForecastPayment(input: {
  tripId: number;
  userId?: number | null;
  customerId?: string | null;
  stripeId: string;
  amount: number;
  currency?: string | null;
}) {
  const user = await findUser(input);
  if (!user) throw new Error("Stripe payment user not found");

  const trip = await prisma.trip.findUnique({ where: { id: input.tripId } });
  if (!trip || trip.userId !== user.id) {
    throw new Error("Stripe trip payment does not match trip owner");
  }

  await prisma.$transaction([
    ...(input.customerId && user.stripeCustomerId !== input.customerId
      ? [
          prisma.user.update({
            where: { id: user.id },
            data: { stripeCustomerId: input.customerId },
          }),
        ]
      : []),
    prisma.trip.update({
      where: { id: input.tripId },
      data: { hasPaidForecast: true },
    }),
    prisma.payment.upsert({
      where: { stripeId: input.stripeId },
      update: {
        userId: user.id,
        tripId: input.tripId,
        amount: input.amount,
        currency: input.currency || "eur",
        type: "trip",
      },
      create: {
        userId: user.id,
        tripId: input.tripId,
        amount: input.amount,
        currency: input.currency || "eur",
        type: "trip",
        stripeId: input.stripeId,
      },
    }),
  ]);

  return { userId: user.id, tripId: input.tripId };
}

export async function fulfillTripCheckoutSession(session: Stripe.Checkout.Session) {
  if (session.mode !== "payment" || session.payment_status !== "paid") {
    throw new Error("Checkout session is not a paid trip payment");
  }

  const tripId = asNumber(session.metadata?.tripId);
  if (!tripId) throw new Error("Checkout session is missing tripId");

  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.id;

  return fulfillTripForecastPayment({
    tripId,
    userId: asNumber(session.metadata?.userId),
    customerId: typeof session.customer === "string" ? session.customer : null,
    stripeId: paymentIntentId,
    amount: (session.amount_total || 0) / 100,
    currency: session.currency || "eur",
  });
}

export async function fulfillTripPaymentIntent(
  paymentIntent: Stripe.PaymentIntent
) {
  if (paymentIntent.status !== "succeeded") {
    throw new Error("PaymentIntent has not succeeded");
  }

  const tripId = asNumber(paymentIntent.metadata?.tripId);
  if (!tripId) return null;

  return fulfillTripForecastPayment({
    tripId,
    userId: asNumber(paymentIntent.metadata?.userId),
    customerId:
      typeof paymentIntent.customer === "string" ? paymentIntent.customer : null,
    stripeId: paymentIntent.id,
    amount:
      (paymentIntent.amount_received || paymentIntent.amount || 0) / 100,
    currency: paymentIntent.currency || "eur",
  });
}

export async function syncPremiumSubscription(subscription: Stripe.Subscription) {
  if (typeof subscription.customer !== "string") return null;

  const result = await prisma.user.updateMany({
    where: { stripeCustomerId: subscription.customer },
    data: {
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.cancel_at_period_end
        ? "canceling"
        : subscription.status,
      isPremium: isPremiumSubscriptionStatus(subscription.status),
    },
  });

  return result;
}

export async function syncPremiumCheckoutSession(
  session: Stripe.Checkout.Session
) {
  if (session.mode !== "subscription") {
    throw new Error("Checkout session is not a subscription");
  }

  const user = await findUser({
    userId: asNumber(session.metadata?.userId),
    customerId: typeof session.customer === "string" ? session.customer : null,
  });
  if (!user) throw new Error("Stripe subscription user not found");

  const subscriptionId =
    typeof session.subscription === "string" ? session.subscription : null;
  if (!subscriptionId) throw new Error("Checkout session is missing subscription");

  const subscription = await getStripe().subscriptions.retrieve(subscriptionId);

  await prisma.user.update({
    where: { id: user.id },
    data: {
      stripeCustomerId:
        typeof session.customer === "string"
          ? session.customer
          : user.stripeCustomerId,
      stripeSubscriptionId: subscription.id,
      subscriptionStatus: subscription.cancel_at_period_end
        ? "canceling"
        : subscription.status,
      isPremium: isPremiumSubscriptionStatus(subscription.status),
    },
  });

  return { userId: user.id, subscriptionId: subscription.id };
}
