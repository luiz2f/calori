-- CreateTable
CREATE TABLE "FoodPrice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "foodId" TEXT NOT NULL,
    "unityId" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodPrice_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FoodPrice_userId_foodId_key" ON "FoodPrice"("userId", "foodId");
CREATE INDEX "FoodPrice_foodId_idx" ON "FoodPrice"("foodId");
CREATE INDEX "FoodPrice_unityId_idx" ON "FoodPrice"("unityId");

-- AddForeignKey
ALTER TABLE "FoodPrice" ADD CONSTRAINT "FoodPrice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FoodPrice" ADD CONSTRAINT "FoodPrice_foodId_fkey" FOREIGN KEY ("foodId") REFERENCES "Food"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "FoodPrice" ADD CONSTRAINT "FoodPrice_unityId_fkey" FOREIGN KEY ("unityId") REFERENCES "Unity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mesmo motivo das tabelas de treino: fecha a API REST do Supabase.
ALTER TABLE "FoodPrice" ENABLE ROW LEVEL SECURITY;
