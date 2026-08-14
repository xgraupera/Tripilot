import type Stripe from "stripe";
import prisma from "@/lib/prisma";
import { getStripe, isPremiumSubscriptionStatus } from "@/lib/stripeServer";

type PremiumUser = {
  id: number;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
  subscriptionStatus?: string | null;
  isPremium?: boolean | null;
};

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

export function getSubscriptionPeriodEnd(subscription: Stripe.Subscription) {
  const subscriptionWithPeriod = subscription as Stripe.Subscription & {
    cancel_at?: number | null;
    current_period_end?: number | null;
  };
  const itemWithPeriod = subscription.items?.data?.[0] as
    | (Stripe.SubscriptionItem & { current_period_end?: number | null })
    | undefined;
  const periodEnd =
    subscriptionWithPeriod.current_period_end ??
    itemWithPeriod?.current_period_end ??
    subscriptionWithPeriod.cancel_at ??
    null;

  return typeof periodEnd === "number" && Number.isFinite(periodEnd)
    ? periodEnd
    : null;
}

export function getPremiumSubscriptionState(subscription: Stripe.Subscription) {
  const currentPeriodEnd = getSubscriptionPeriodEnd(subscription);
  const periodEnded =
    subscription.cancel_at_period_end &&
    typeof currentPeriodEnd === "number" &&
    currentPeriodEnd <= Math.floor(Date.now() / 1000);
  const subscriptionStatus = periodEnded
    ? "canceled"
    : subscription.cancel_at_period_end
      ? "canceling"
      : subscription.status;
  const isPremium =
    isPremiumSubscriptionStatus(subscription.status) && !periodEnded;

  return {
    currentPeriodEnd,
    isPremium,
    subscriptionStatus,
    stripeSubscriptionId:
      subscriptionStatus === "canceled" ? null : subscription.id,
  };
}

function premiumSubscriptionData(subscription: Stripe.Subscription) {
  const state = getPremiumSubscriptionState(subscription);

  return {
    stripeSubscriptionId: state.stripeSubscriptionId,
    subscriptionStatus: state.subscriptionStatus,
    isPremium: state.isPremium,
  };
}

function chooseRelevantSubscription(
  subscriptions: Stripe.Subscription[],
  currentSubscriptionId?: string | null
) {
  if (!subscriptions.length) return null;

  return [...subscriptions].sort((first, second) => {
    const firstPriority = subscriptionPriority(first, currentSubscriptionId);
    const secondPriority = subscriptionPriority(second, currentSubscriptionId);
    if (firstPriority !== secondPriority) return firstPriority - secondPriority;
    return (second.created ?? 0) - (first.created ?? 0);
  })[0];
}

function subscriptionPriority(
  subscription: Stripe.Subscription,
  currentSubscriptionId?: string | null
) {
  const state = getPremiumSubscriptionState(subscription);

  if (state.isPremium && !subscription.cancel_at_period_end) return 0;
  if (state.subscriptionStatus === "canceling") return 1;
  if (state.isPremium) return 2;
  if (subscription.status === "past_due" || subscription.status === "unpaid") {
    return 3;
  }
  if (currentSubscriptionId && subscription.id === currentSubscriptionId) {
    return 4;
  }
  return 5;
}

export async function findRelevantPremiumSubscription(input: {
  customerId?: string | null;
  subscriptionId?: string | null;
}) {
  const stripe = getStripe();

  if (input.customerId) {
    const subscriptions = await stripe.subscriptions.list({
      customer: input.customerId,
      status: "all",
      limit: 10,
    });

    return chooseRelevantSubscription(
      subscriptions.data,
      input.subscriptionId
    );
  }

  if (!input.subscriptionId) return null;

  try {
    return await stripe.subscriptions.retrieve(input.subscriptionId);
  } catch (error) {
    if (isStripeNotFoundError(error)) return null;
    throw error;
  }
}

export async function reconcileUserPremiumSubscription<T extends PremiumUser>(
  user: T
): Promise<T> {
  if (!user.stripeCustomerId && !user.stripeSubscriptionId) return user;
  if (
    !user.isPremium &&
    user.subscriptionStatus === "canceled" &&
    !user.stripeSubscriptionId
  ) {
    return user;
  }

  const subscription = await findRelevantPremiumSubscription({
    customerId: user.stripeCustomerId,
    subscriptionId: user.stripeSubscriptionId,
  });

  if (!subscription) {
    if (
      !user.isPremium &&
      user.subscriptionStatus === "canceled" &&
      !user.stripeSubscriptionId
    ) {
      return user;
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        stripeSubscriptionId: null,
        subscriptionStatus: "canceled",
        isPremium: false,
      },
    });

    return {
      ...user,
      stripeSubscriptionId: updated.stripeSubscriptionId,
      subscriptionStatus: updated.subscriptionStatus,
      isPremium: updated.isPremium,
    };
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: premiumSubscriptionData(subscription),
  });

  return {
    ...user,
    stripeSubscriptionId: updated.stripeSubscriptionId,
    subscriptionStatus: updated.subscriptionStatus,
    isPremium: updated.isPremium,
  };
}

function isStripeNotFoundError(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    (error as { statusCode?: number }).statusCode === 404
  );
}

export async function syncPremiumSubscription(subscription: Stripe.Subscription) {
  if (typeof subscription.customer !== "string") return null;

  const result = await prisma.user.updateMany({
    where: { stripeCustomerId: subscription.customer },
    data: premiumSubscriptionData(subscription),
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
      ...premiumSubscriptionData(subscription),
    },
  });

  return { userId: user.id, subscriptionId: subscription.id };
}
