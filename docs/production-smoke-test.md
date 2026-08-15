# Tripilot Production Smoke Test

Run this checklist before every deploy and after changing auth, budget, AI, or Stripe.

## 1. Environment

- `NEXTAUTH_URL`, `NEXT_PUBLIC_BASE_URL`, and Stripe Checkout return URLs point to the production domain.
- `NEXTAUTH_SECRET`, `DATABASE_URL`, `OPENAI_API_KEY`, `STRIPE_SECRET_KEY`, and `STRIPE_WEBHOOK_SECRET` are set in the hosting provider, not committed.
- Stripe prices are configured:
  - `STRIPE_PRICE_TRIP`
  - `STRIPE_PRICE_PREMIUM_MONTHLY`
- Run `npm run check:stripe` and confirm:
  - `STRIPE_PRICE_TRIP` is a one-time active Price.
  - `STRIPE_PRICE_PREMIUM_MONTHLY` is an active monthly recurring Price.
- Optional production hardening:
  - `UPSTASH_REDIS_REST_URL`
  - `UPSTASH_REDIS_REST_TOKEN`
  - `OPENAI_INPUT_COST_PER_1M`
  - `OPENAI_OUTPUT_COST_PER_1M`

## 2. Database

- Run `npx prisma migrate deploy`.
- Confirm these fields can also be managed manually from the database when needed:
  - `User.isPremium`
  - `User.subscriptionStatus`
  - `User.stripeCustomerId`
  - `User.stripeSubscriptionId`
  - `Trip.hasPaidForecast`
- Confirm observability tables exist:
  - `AiUsageLog`
  - `AppErrorLog`
  - `Payment`

## 3. Auth

- Register a new user with a 6-character password.
- Log out and log in again.
- Refresh the dashboard and confirm the session remains active.
- Close and reopen the browser, then confirm the user is still signed in.

## 4. Trip And Budget Wizard

- Create a trip with a real origin and destination.
- Confirm the create-trip modal scrolls correctly on mobile.
- Confirm the budget wizard opens on first trip entry.
- Generate an AI budget proposal and check:
  - Invalid destinations do not generate a budget.
  - Short European trips do not add SIM, documentation, or health by default.
  - The recommendation is realistic, not inflated.
  - `AiUsageLog` records model, endpoint, user, trip, source, status, and tokens when available.
- Save the wizard and confirm budget categories appear in Budget.

## 5. Budget Forecast

- Add a reservation above category budget and confirm an alert appears.
- Mark a reservation paid by creating/linking an expense and confirm it is not counted twice.
- Add fixed expenses above the fixed budget and confirm the alert appears.
- Add variable expenses early in the trip and confirm pace alerts use trip dates.
- Confirm locked alerts are hidden unless:
  - `User.isPremium = true`, or
  - `Trip.hasPaidForecast = true`.

## 6. Stripe

- Click unlock forecast for one trip.
- Complete Checkout and confirm:
  - Redirect goes back to the localized trip main page.
  - `Trip.hasPaidForecast = true`.
  - A `Payment` row exists and is not duplicated if Stripe retries the webhook.
- Click Premium from profile or locked forecast.
- Complete monthly Checkout and confirm:
  - Redirect goes back to localized profile.
  - `User.isPremium = true` for active or trialing subscriptions.
  - `User.subscriptionStatus` and `User.stripeSubscriptionId` are updated.
- Open the billing portal from profile and confirm it returns to localized profile.

## 7. Public And Mobile Pages

- Check landing, login, reset password, contact, privacy, terms, dashboard, trip main, budget, expenses, reservations, and profile on mobile.
- Trigger an intentional client error in development and confirm `/api/errors` writes an `AppErrorLog`.
- Confirm empty states are readable and no modal is cut off on mobile.
