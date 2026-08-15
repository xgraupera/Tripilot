import Stripe from "stripe";
import prisma from "@/lib/prisma";

const PREMIUM_STATUSES = new Set(["active", "trialing"]);
const STRIPE_API_VERSION = "2026-07-29.dahlia";

const STRIPE_PRICE_ENV_KEYS = {
  trip: ["STRIPE_PRICE_TRIP"],
  premium_monthly: [
    "STRIPE_PRICE_PREMIUM_MONTHLY",
    "STRIPE_PRICE_PREMIUM",
    "STRIPE_PREMIUM_PRICE_ID",
  ],
} as const;

let stripeClient: Stripe | null = null;

export function getStripe() {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  if (!stripeClient) {
    stripeClient = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  }

  return stripeClient;
}

function isPlaceholderValue(value: string) {
  const normalized = value.trim();
  return (
    normalized.length === 0 ||
    /^(price_)?x{3,}$/i.test(normalized) ||
    /^(todo|replace|your_|changeme)/i.test(normalized)
  );
}

export function getStripePriceId(kind: "trip" | "premium_monthly") {
  const envKeys = STRIPE_PRICE_ENV_KEYS[kind];
  const primaryEnvKey = envKeys[0];
  const configured = envKeys
    .map((key) => ({ key, value: process.env[key]?.trim() || "" }))
    .find(({ value }) => value && !isPlaceholderValue(value));

  if (!configured) {
    throw new Error(`${primaryEnvKey} is not configured`);
  }

  if (!configured.value.startsWith("price_")) {
    throw new Error(`${configured.key} must be a Stripe Price ID starting with price_`);
  }

  return configured.value;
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
