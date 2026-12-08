-- CreateTable
CREATE TABLE "TrainingPush" (
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "alarm" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingPush_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "TrainingPush" ADD CONSTRAINT "TrainingPush_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mesmo motivo das outras tabelas de treino: fecha a API REST do Supabase.
ALTER TABLE "TrainingPush" ENABLE ROW LEVEL SECURITY;
