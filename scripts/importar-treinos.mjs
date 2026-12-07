// Carga de rotinas e treinos (ex.: histórico de outro app) para uma conta.
//
//   node --env-file=.env scripts/importar-treinos.mjs <dados.json> <email>
//
// dados.json = { routines: Routine[], workouts: Workout[] } (lib/treino/types).
// Só INSERE: o que já existe (mesmo id) não é sobrescrito.
import { readFileSync } from 'node:fs'
import { PrismaClient } from '@prisma/client'

const [file, email] = process.argv.slice(2)
if (!file || !email) {
  console.error('uso: importar-treinos.mjs <dados.json> <email>')
  process.exit(2)
}

const { routines = [], workouts = [] } = JSON.parse(readFileSync(file, 'utf8'))
const prisma = new PrismaClient()

try {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true }
  })
  if (!user) throw new Error('nenhuma conta com esse e-mail')

  const r = await prisma.trainingRoutine.createMany({
    data: routines.map(x => ({ ...x, userId: user.id })),
    skipDuplicates: true
  })
  const w = await prisma.trainingWorkout.createMany({
    data: workouts.map(x => ({
      ...x,
      userId: user.id,
      startedAt: new Date(x.startedAt),
      endedAt: new Date(x.endedAt)
    })),
    skipDuplicates: true
  })
  console.log(`inseridos: ${r.count} rotinas, ${w.count} treinos`)
} finally {
  await prisma.$disconnect()
}
