"use server";

import prisma from "@/prisma";
import { logFromCalori } from "@/lib/peso/db";
import { getSessionId } from "./session";

export async function userWeight() {
  const userId = await getSessionId();

  const bodyInfo = await prisma.bodyInfo.findUnique({
    where: { userId }, // Verifica se já existe BodyInfo para o userId
    select: { weight: true },
  });
  const weight = bodyInfo?.weight || 0;

  return weight;
}

export async function updateWeight(weight: number) {
  const userId = await getSessionId();

  const bodyInfo = await prisma.bodyInfo.upsert({
    where: { userId }, // Verifica se já existe BodyInfo para o userId
    update: { weight }, // Atualiza o peso, se o registro já existir
    create: {
      userId,
      weight,
      height: 0, // Insira valores padrão ou obtenha valores existentes
      bodyfat: 0, // Insira valores padrão ou obtenha valores existentes
    },
  });

  // o histórico de peso (/hevy, coach) também vê o que foi digitado aqui
  if (weight > 0) await logFromCalori(userId, weight);

  return bodyInfo.weight;
}
