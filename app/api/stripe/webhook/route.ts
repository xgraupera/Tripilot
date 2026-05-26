export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import Stripe from "stripe";
import { captureAppError } from "@/lib/errorTracking";
import prisma from "@/lib/prisma";
import { getStripe } from "@/lib/stripeServer";
import {
  fulfillTripCheckoutSession,
  fulfillTripPaymentIntent,
  syncPremiumCheckoutSession,
  syncPremiumSubscription,
} from "@/lib/stripeFulfillment";
import { getPostHogClient } from "@/lib/posthog-server";

const webhookHealthResponse = {
  ok: true,
  endpoint: "/api/stripe/webhook",
  configured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
};

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.mode === "subscription") {
    if (session.metadata?.type !== "premium_monthly") return;
    await syncPremiumCheckoutSession(session);
    return;
  }

  if (session.mode !== "payment") return;
  if (session.metadata?.type !== "trip_forecast" || !session.metadata?.tripId) {
    return;
  }

  await fulfillTripCheckoutSession(session);

  const customerId = typeof session.customer === "string" ? session.customer : null;
  const distinctId = customerId ?? session.metadata?.tripId ?? "unknown";
  getPostHogClient().capture({
    distinctId,
    event: "payment_completed",
    properties: {
      trip_id: session.metadata?.tripId ?? null,
      amount: (session.amount_total ?? 0) / 100,
      currency: session.currency ?? "eur",
      payment_type: "trip_forecast",
    },
  });
}

async function handleSubscriptionChange(subscription: Stripe.Subscription) {
  await syncPremiumSubscription(subscription);

  const customerId = typeof subscription.customer === "string" ? subscription.customer : "unknown";
  getPostHogClient().capture({
    distinctId: customerId,
    event: "subscription_started",
    properties: {
      status: subscription.status,
      plan: subscription.items?.data?.[0]?.price?.id ?? null,
      currency: subscription.currency ?? null,
    },
  });
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  if (typeof subscription.customer !== "string") return;

  await prisma.user.updateMany({
    where: { stripeCustomerId: subscription.customer },
    data: {
      stripeSubscriptionId: null,
      subscriptionStatus: "canceled",
      isPremium: false,
    },
  });

  getPostHogClient().capture({
    distinctId: subscription.customer,
    event: "subscription_canceled",
    properties: {
      plan: subscription.items?.data?.[0]?.price?.id ?? null,
    },
  });
}

async function handleInvoicePaymentSucceeded(invoice: Stripe.Invoice) {
  const invoiceWithLegacySubscription = invoice as Stripe.Invoice & {
    subscription?: string | Stripe.Subscription | null;
  };
  const subscriptionId =
    typeof invoiceWithLegacySubscription.subscription === "string"
      ? invoiceWithLegacySubscription.subscription
      : null;
  const customerId = typeof invoice.customer === "string" ? invoice.customer : null;

  if (!subscriptionId || !customerId) return;

  const user = await prisma.user.findUnique({
    where: { stripeCustomerId: customerId },
  });

  if (!user) return;

  await prisma.payment.upsert({
    where: { stripeId: invoice.id },
    update: {
      amount: (invoice.amount_paid || 0) / 100,
      currency: invoice.currency || "eur",
    },
    create: {
      userId: user.id,
      tripId: null,
      amount: (invoice.amount_paid || 0) / 100,
      currency: invoice.currency || "eur",
      type: "subscription",
      stripeId: invoice.id,
    },
  });
}

export async function POST(req: Request) {
  const body = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
    return new Response("Webhook is not configured", { status: 400 });
  }

  let event: Stripe.Event;

  try {
    event = getStripe().webhooks.constructEvent(
      body,
      sig,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Stripe webhook signature error:", error);
    return new Response("Webhook error", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
        break;
      case "payment_intent.succeeded":
        await fulfillTripPaymentIntent(event.data.object as Stripe.PaymentIntent);
        break;
      case "customer.subscription.created":
      case "customer.subscription.updated":
        await handleSubscriptionChange(event.data.object as Stripe.Subscription);
        break;
      case "customer.subscription.deleted":
        await handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
        break;
      case "invoice.payment_succeeded":
        await handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
        break;
      default:
        break;
    }
  } catch (error) {
    await captureAppError(error, {
      source: "stripe",
      path: "/api/stripe/webhook",
      metadata: { eventId: event.id, eventType: event.type },
    });

    return new Response("Webhook handler error", { status: 500 });
  }

  return new Response("OK");
}

export async function GET() {
  return Response.json(webhookHealthResponse);
}

export async function HEAD() {
  return new Response(null, {
    status: 200,
    headers: {
      "x-stripe-webhook-endpoint": "/api/stripe/webhook",
      "x-stripe-webhook-configured": webhookHealthResponse.configured
        ? "true"
        : "false",
    },
  });
}
