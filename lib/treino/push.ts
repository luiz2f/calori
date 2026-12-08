import { createECDH, hkdfSync, randomUUID } from 'node:crypto'
import webpush from 'web-push'
import prismaClient from '@/prisma'
import { MAX_ALARM_MS } from './alarm'
import { Invalid } from './validate'

/** Aviso de fim de descanso por Web Push (uma inscrição por conta). */

/** Folga para o app aberto cancelar antes de o aviso sair. */
export const GRACE_MS = 2500

const HOSTS =
  /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/

/** Chaves VAPID derivadas do AUTH_SECRET: nada a mais para configurar. */
export function vapidKeys() {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET ausente')
  const key = Buffer.from(
    hkdfSync('sha256', secret, 'calori-treino', 'vapid-p256-v1', 32)
  )
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(key)
  return {
    publicKey: ecdh.getPublicKey().toString('base64url'),
    privateKey: key.toString('base64url')
  }
}

export function parseSubscription(input: unknown) {
  const s = input as {
    endpoint?: unknown
    keys?: { p256dh?: unknown; auth?: unknown }
  } | null
  const b64 = (v: unknown): v is string =>
    typeof v === 'string' && /^[A-Za-z0-9_+/=-]{8,200}$/.test(v)
  const endpoint = s?.endpoint
  if (typeof endpoint !== 'string' || endpoint.length > 1000) {
    throw new Invalid('endpoint')
  }
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    throw new Invalid('endpoint')
  }
  // o servidor vai chamar essa URL: só serviços de push conhecidos
  if (url.protocol !== 'https:' || url.port || !HOSTS.test(url.hostname)) {
    throw new Invalid('endpoint')
  }
  const { p256dh, auth } = s!.keys ?? {}
  if (!b64(p256dh) || !b64(auth)) throw new Invalid('keys')
  return { endpoint, p256dh, auth }
}

export function parseDelay(value: unknown): number {
  if (typeof value !== 'number' || !(value >= 0 && value <= MAX_ALARM_MS)) {
    throw new Invalid('delayMs')
  }
  return Math.round(value)
}

export async function saveSubscription(userId: string, input: unknown) {
  const sub = parseSubscription(input)
  await prismaClient.trainingPush.upsert({
    where: { userId },
    create: { userId, ...sub },
    update: { ...sub, alarm: null }
  })
}

export async function removeSubscription(userId: string) {
  await prismaClient.trainingPush.deleteMany({ where: { userId } })
}

/** Marca o aviso atual; o anterior deixa de valer. null = sem inscrição. */
export async function armAlarm(userId: string) {
  const alarm = randomUUID()
  const { count } = await prismaClient.trainingPush.updateMany({
    where: { userId },
    data: { alarm }
  })
  return count ? alarm : null
}

export async function cancelAlarm(userId: string) {
  await prismaClient.trainingPush.updateMany({
    where: { userId },
    data: { alarm: null }
  })
}

export async function fireAlarm(
  userId: string,
  alarm: string,
  delayMs: number
) {
  await new Promise(r => setTimeout(r, delayMs + GRACE_MS))
  // só envia se ninguém cancelou nem remarcou enquanto esperava
  const { count } = await prismaClient.trainingPush.updateMany({
    where: { userId, alarm },
    data: { alarm: null }
  })
  if (!count) return
  const sub = await prismaClient.trainingPush.findUnique({
    where: { userId }
  })
  if (!sub) return
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.p256dh, auth: sub.auth }
      },
      JSON.stringify({ title: 'Descanso acabou' }),
      {
        TTL: 60,
        urgency: 'high',
        vapidDetails: {
          subject: 'https://calorii.vercel.app',
          ...vapidKeys()
        }
      }
    )
  } catch (err) {
    const status = (err as { statusCode?: number }).statusCode
    if (status === 404 || status === 410) await removeSubscription(userId)
    else console.error('[treino] aviso não enviado', status ?? err)
  }
}
