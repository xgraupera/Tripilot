# Stripe webhook setup

Production endpoint:

```text
https://tripilot.app/api/stripe/webhook
```

Use this endpoint for live mode webhooks. Do not point Stripe to the home page (`https://tripilot.app/` or `https://www.tripilot.app/`), because the app only processes Stripe events on `/api/stripe/webhook`.

Events Tripilot currently handles:

- `checkout.session.completed`
- `payment_intent.succeeded`
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`

Required Vercel environment variables:

```text
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_TRIP=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

`STRIPE_PRICE_PREMIUM_MONTHLY` must be the recurring monthly Stripe Price ID,
not the Product ID. If this variable is missing in Vercel, the profile upgrade
button fails before Checkout is created.

Before deploying, validate the local or pulled environment with:

```bash
npm run check:stripe
```

For Vercel production, add or replace the missing value, then redeploy:

```bash
vercel env add STRIPE_PRICE_PREMIUM_MONTHLY production
vercel --prod
```

After changing `STRIPE_WEBHOOK_SECRET` in Vercel, redeploy the app so the webhook route uses the new secret.
