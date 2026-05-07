CREATE TABLE IF NOT EXISTS "AiUsageLog" (
  "id" SERIAL PRIMARY KEY,
  "endpoint" TEXT NOT NULL,
  "model" TEXT,
  "source" TEXT NOT NULL,
  "userId" INTEGER,
  "tripId" INTEGER,
  "promptTokens" INTEGER,
  "responseTokens" INTEGER,
  "totalTokens" INTEGER,
  "costUsd" DOUBLE PRECISION,
  "durationMs" INTEGER,
  "status" TEXT NOT NULL,
  "errorMessage" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "AppErrorLog" (
  "id" SERIAL PRIMARY KEY,
  "source" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "stack" TEXT,
  "userId" INTEGER,
  "tripId" INTEGER,
  "path" TEXT,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS "Payment_stripeId_key" ON "Payment"("stripeId");
CREATE INDEX IF NOT EXISTS "Payment_userId_idx" ON "Payment"("userId");
CREATE INDEX IF NOT EXISTS "Payment_tripId_idx" ON "Payment"("tripId");

CREATE INDEX IF NOT EXISTS "AiUsageLog_endpoint_idx" ON "AiUsageLog"("endpoint");
CREATE INDEX IF NOT EXISTS "AiUsageLog_userId_idx" ON "AiUsageLog"("userId");
CREATE INDEX IF NOT EXISTS "AiUsageLog_tripId_idx" ON "AiUsageLog"("tripId");
CREATE INDEX IF NOT EXISTS "AiUsageLog_createdAt_idx" ON "AiUsageLog"("createdAt");

CREATE INDEX IF NOT EXISTS "AppErrorLog_source_idx" ON "AppErrorLog"("source");
CREATE INDEX IF NOT EXISTS "AppErrorLog_userId_idx" ON "AppErrorLog"("userId");
CREATE INDEX IF NOT EXISTS "AppErrorLog_tripId_idx" ON "AppErrorLog"("tripId");
CREATE INDEX IF NOT EXISTS "AppErrorLog_createdAt_idx" ON "AppErrorLog"("createdAt");
