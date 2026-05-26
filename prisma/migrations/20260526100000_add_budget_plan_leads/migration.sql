CREATE TABLE "BudgetPlanLead" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'en',
    "source" TEXT,
    "origin" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "travelers" INTEGER NOT NULL,
    "days" INTEGER NOT NULL,
    "budget" DOUBLE PRECISION NOT NULL,
    "estimatedTotal" DOUBLE PRECISION NOT NULL,
    "remaining" DOUBLE PRECISION NOT NULL,
    "risk" TEXT NOT NULL,
    "biggestCategory" TEXT,
    "payload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BudgetPlanLead_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "BudgetPlanLead_email_idx" ON "BudgetPlanLead"("email");
CREATE INDEX "BudgetPlanLead_createdAt_idx" ON "BudgetPlanLead"("createdAt");
CREATE INDEX "BudgetPlanLead_risk_idx" ON "BudgetPlanLead"("risk");
