CREATE TABLE "PersonalFinanceYear" (
    "id" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PersonalFinanceYear_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PersonalFinanceYear_userId_year_key" ON "PersonalFinanceYear"("userId", "year");
ALTER TABLE "PersonalFinanceYear" ADD CONSTRAINT "PersonalFinanceYear_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
