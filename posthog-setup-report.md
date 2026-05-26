<wizard-report>
# PostHog post-wizard report

The wizard has completed a deep integration of PostHog analytics into WanderWisely (Tripilot). The project already had a custom PostHog HTTP capture layer in `lib/analytics.ts`; this integration adds the full **posthog-js SDK** (autocapture, session replay, error tracking) alongside a **posthog-node** server-side client for Stripe webhook events. A reverse proxy through Next.js rewrites routes all PostHog traffic through the app's own domain.

### Files created

| File | Purpose |
|---|---|
| `instrumentation-client.ts` | Initialises posthog-js SDK on the client via Next.js 15.3+ instrumentation hook |
| `lib/posthog-server.ts` | Singleton posthog-node client for server-side event capture |
| `next.config.js` | Reverse-proxy rewrites (`/ingest/*`) pointing to `eu.i.posthog.com` |
| `.env.local` | `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST` set |

### Events added

| Event | Description | File |
|---|---|---|
| `user_logged_in` | Fired on successful login; also calls `posthog.identify()` with user email | `app/[locale]/login/page.tsx` |
| `signup_completed` (enhanced) | Added `posthog.identify()` call at signup completion | `app/[locale]/login/page.tsx` |
| `trip_created` | Fired when a new trip is successfully created from the dashboard | `app/[locale]/dashboard/page.tsx` |
| `trip_deleted` | Fired when a trip is deleted from the dashboard | `app/[locale]/dashboard/page.tsx` |
| `trip_updated` | Fired when trip details are saved in the trip main page | `app/[locale]/dashboard/trip/[tripId]/main/page.tsx` |
| `budget_setup_completed` | Fired when the budget wizard is completed; key activation event | `components/BudgetSetupWizard.tsx` |
| `payment_completed` | Server-side: Stripe checkout completed for a trip forecast purchase | `app/api/stripe/webhook/route.ts` |
| `subscription_started` | Server-side: premium subscription created or updated via Stripe | `app/api/stripe/webhook/route.ts` |
| `subscription_canceled` | Server-side: premium subscription canceled via Stripe | `app/api/stripe/webhook/route.ts` |

### Pre-existing events (unchanged)

`signup_clicked`, `expense_logged`, `email_submitted`, `simulator_started`, `simulator_used`, `simulator_completed`, `save_plan_clicked`, `save_trip_clicked`, `landing_view`, `pricing_clicked`, `return_users`, `page_view`

## Next steps

We've built a dashboard and five insights to monitor the most important user behaviors:

- [Analytics basics dashboard](/dashboard/706018)
- [Signup funnel: clicked → completed](/insights/Fud25qyT) — measures signup drop-off
- [Activation funnel: signup → trip → budget](/insights/qiqwcwz2) — core activation funnel, spot where users churn after signing up
- [New trips created (weekly)](/insights/g4u8F5dJ) — tracks growth in core product usage
- [Revenue events: payments & subscriptions](/insights/vJgRVdMy) — payment_completed, subscription_started, subscription_canceled over time
- [Expenses logged per week](/insights/ap2lvYUO) — measures active engagement inside trips

### Agent skill

We've left an agent skill folder in your project at `.claude/skills/integration-nextjs-app-router/`. You can use this context for further agent development when using Claude Code. This will help ensure the model provides the most up-to-date approaches for integrating PostHog.

</wizard-report>
