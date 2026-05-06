ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "reservationId" INTEGER;

CREATE INDEX IF NOT EXISTS "Expense_reservationId_idx" ON "Expense"("reservationId");
