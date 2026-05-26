ALTER TABLE "Trip"
  ADD COLUMN IF NOT EXISTS "budgetSetupSource" TEXT,
  ADD COLUMN IF NOT EXISTS "budgetSetupFit" TEXT,
  ADD COLUMN IF NOT EXISTS "budgetSetupRecommendedBudget" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "budgetSetupRouteContext" JSONB,
  ADD COLUMN IF NOT EXISTS "budgetSetupAiProposal" JSONB,
  ADD COLUMN IF NOT EXISTS "budgetSetupUpdatedAt" TIMESTAMP(3);
