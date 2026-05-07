import Stripe from "stripe";
import prisma from "@/lib/prisma";

const PREMIUM_STATUSES = new Set(["active", "trialing"]);

let stripeClient: Stripe | null = null;

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(secretKey);
  }

  return stripeClient;
}

export function getStripePriceId(kind: "trip" | "premium_monthly") {
  const envKey =
    kind === "trip" ? "STRIPE_PRICE_TRIP" : "STRIPE_PRICE_PREMIUM_MONTHLY";
  const value = process.env[envKey];

  if (!value || value.includes("xxxx")) {
    throw new Error(`${envKey} is not configured`);
  }

  return value;
}

export function isPremiumSubscriptionStatus(status?: string | null) {
  return Boolean(status && PREMIUM_STATUSES.has(status));
}

export async function getOrCreateStripeCustomer(user: {
  id: number;
  email: string;
  name?: string | null;
  stripeCustomerId?: string | null;
}) {
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const stripe = getStripe();
  const customer = await stripe.customers.create({
    email: user.email,
    name: user.name || undefined,
    metadata: { userId: String(user.id) },
  });

  await prisma.user.update({
    where: { id: user.id },
    data: { stripeCustomerId: customer.id },
  });

  return customer.id;
}
