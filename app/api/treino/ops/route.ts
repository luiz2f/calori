import { auth } from '@/auth'
import { json } from '@/lib/coach-api/auth'
import { applyOp } from '@/lib/treino/db'
import { Invalid, parseOp } from '@/lib/treino/validate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Uma operação por chamada: o cliente reenvia a fila até cada uma confirmar. */
export async function POST(req: Request) {
  const userId = (await auth())?.userId
  if (!userId) return json({ error: 'unauthorized' }, 401)
  // JSON obrigatório: um formulário de outro site não consegue mandar isso
  if (!req.headers.get('content-type')?.startsWith('application/json')) {
    return json({ error: 'unsupported_media_type' }, 415)
  }

  try {
    const body = (await req.json()) as { userId?: string; op?: unknown }
    // fila criada por outra conta no mesmo aparelho não entra nesta
    if (body.userId !== userId) return json({ error: 'wrong_user' }, 409)
    await applyOp(userId, parseOp(body.op))
    return json({ ok: true })
  } catch (err) {
    if (err instanceof Invalid || err instanceof SyntaxError) {
      return json({ error: 'invalid', detail: err.message }, 400)
    }
    console.error('[treino] erro ao gravar', err)
    return json({ error: 'internal_error' }, 500)
  }
}
