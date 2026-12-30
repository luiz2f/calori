-- CreateTable
CREATE TABLE "WeightLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kg" DOUBLE PRECISION NOT NULL,
    "measuredAt" TIMESTAMP(3) NOT NULL,
    "source" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeightLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WeightLog_userId_measuredAt_idx" ON "WeightLog"("userId", "measuredAt");

-- CreateIndex
CREATE UNIQUE INDEX "WeightLog_userId_measuredAt_key" ON "WeightLog"("userId", "measuredAt");

-- AddForeignKey
ALTER TABLE "WeightLog" ADD CONSTRAINT "WeightLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mesmo motivo das outras tabelas novas: fecha a API REST do Supabase.
ALTER TABLE "WeightLog" ENABLE ROW LEVEL SECURITY;
