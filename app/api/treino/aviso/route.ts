import { after } from 'next/server'
import { auth } from '@/auth'
import { json } from '@/lib/coach-api/auth'
import {
  armAlarm,
  cancelAlarm,
  fireAlarm,
  parseDelay,
  removeSubscription,
  saveSubscription,
  vapidKeys
} from '@/lib/treino/push'
import { Invalid } from '@/lib/treino/validate'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 300

type Body = {
  subscription?: unknown
  delayMs?: unknown
  unsubscribe?: boolean
}

function handler(run: (userId: string, body: Body) => Promise<Response>) {
  return async (req: Request) => {
    const userId = (await auth())?.userId
    if (!userId) return json({ error: 'unauthorized' }, 401)
    try {
      let body: Body = {}
      if (req.method !== 'GET') {
        if (!req.headers.get('content-type')?.startsWith('application/json')) {
          return json({ error: 'unsupported_media_type' }, 415)
        }
        body = (await req.json()) ?? {}
      }
      return await run(userId, body)
    } catch (err) {
      if (err instanceof Invalid || err instanceof SyntaxError) {
        return json({ error: 'invalid', detail: err.message }, 400)
      }
      console.error('[treino] erro no aviso', err)
      return json({ error: 'internal_error' }, 500)
    }
  }
}

/** Chave pública para o aparelho se inscrever. */
export const GET = handler(async () =>
  json({ publicKey: vapidKeys().publicKey })
)

/** Inscreve este aparelho. */
export const POST = handler(async (userId, body) => {
  await saveSubscription(userId, body.subscription)
  return json({ ok: true })
})

/** Agenda (ou remarca) o aviso para daqui a delayMs. */
export const PUT = handler(async (userId, body) => {
  const delayMs = parseDelay(body.delayMs)
  const alarm = await armAlarm(userId)
  if (!alarm) return json({ error: 'not_subscribed' }, 404)
  after(() => fireAlarm(userId, alarm, delayMs))
  return json({ ok: true })
})

/** Cancela o aviso pendente; com unsubscribe, esquece o aparelho. */
export const DELETE = handler(async (userId, body) => {
  if (body.unsubscribe) await removeSubscription(userId)
  else await cancelAlarm(userId)
  return json({ ok: true })
})
