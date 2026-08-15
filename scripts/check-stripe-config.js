const fs = require("fs");
const path = require("path");
const Stripe = require("stripe");

const STRIPE_API_VERSION = "2026-07-29.dahlia";
const PRICE_ENV_KEYS = {
  trip: ["STRIPE_PRICE_TRIP"],
  premium_monthly: [
    "STRIPE_PRICE_PREMIUM_MONTHLY",
    "STRIPE_PRICE_PREMIUM",
    "STRIPE_PREMIUM_PRICE_ID",
  ],
};

function readArg(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;

  const content = fs.readFileSync(filePath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z0-9_]+)=(.*)$/);
    if (!match) continue;

    const key = match[1];
    const value = match[2].trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

function isPlaceholder(value) {
  const normalized = (value || "").trim();
  return (
    normalized.length === 0 ||
    /^(price_|sk_)?x{3,}$/i.test(normalized) ||
    /^(todo|replace|your_|changeme)/i.test(normalized)
  );
}

function resolvePriceEnv(kind) {
  const envKeys = PRICE_ENV_KEYS[kind];
  const primary = envKeys[0];

  for (const key of envKeys) {
    const value = (process.env[key] || "").trim();
    if (value && !isPlaceholder(value)) {
      if (!value.startsWith("price_")) {
        throw new Error(`${key} must start with price_`);
      }
      return { key, value };
    }
  }

  throw new Error(`${primary} is not configured`);
}

function formatAmount(price) {
  const amount = price.unit_amount_decimal || price.unit_amount;
  if (amount == null) return "custom amount";
  return `${Number(amount) / 100} ${String(price.currency || "").toUpperCase()}`;
}

async function retrievePrice(stripe, kind, expectedMode) {
  const env = resolvePriceEnv(kind);
  const price = await stripe.prices.retrieve(env.value);

  if (!price.active) {
    throw new Error(`${env.key} (${env.value}) is not active in Stripe`);
  }

  const isRecurring = Boolean(price.recurring);
  if (expectedMode === "payment" && isRecurring) {
    throw new Error(`${env.key} must be a one-time price, not recurring`);
  }
  if (expectedMode === "subscription" && !isRecurring) {
    throw new Error(`${env.key} must be a recurring subscription price`);
  }
  if (
    expectedMode === "subscription" &&
    price.recurring &&
    price.recurring.interval !== "month"
  ) {
    throw new Error(`${env.key} must be monthly, got ${price.recurring.interval}`);
  }

  const mode = isRecurring
    ? `${price.recurring.interval_count || 1} ${price.recurring.interval}`
    : "one-time";

  console.log(`OK ${env.key}: ${price.id} ${mode} ${formatAmount(price)}`);
}

async function main() {
  const envFile = readArg("--env-file") || ".env";
  loadEnvFile(path.resolve(process.cwd(), envFile));

  const secretKey = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!secretKey || isPlaceholder(secretKey) || !secretKey.startsWith("sk_")) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }

  const stripe = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  await retrievePrice(stripe, "trip", "payment");
  await retrievePrice(stripe, "premium_monthly", "subscription");
}

main().catch((error) => {
  console.error(`Stripe config check failed: ${error.message}`);
  process.exit(1);
});
