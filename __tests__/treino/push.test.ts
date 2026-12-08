import { createECDH } from 'node:crypto'
import webpush from 'web-push'
import prismaClient from '@/prisma'
import {
  fireAlarm,
  GRACE_MS,
  parseDelay,
  parseSubscription,
  vapidKeys
} from '@/lib/treino/push'

jest.mock('@/prisma', () => ({
  __esModule: true,
  default: {
    trainingPush: {
      updateMany: jest.fn(),
      findUnique: jest.fn(),
      deleteMany: jest.fn()
    }
  }
}))
jest.mock('web-push', () => ({
  __esModule: true,
  default: { sendNotification: jest.fn() }
}))

const db = (
  prismaClient as unknown as { trainingPush: Record<string, jest.Mock> }
).trainingPush
const send = webpush.sendNotification as jest.Mock

const sub = {
  endpoint: 'https://web.push.apple.com/abc',
  keys: { p256dh: 'p'.repeat(87), auth: 'a'.repeat(22) }
}

const fire = async () => {
  const done = fireAlarm('eu', 'x', 60_000)
  await jest.advanceTimersByTimeAsync(60_000 + GRACE_MS)
  await done
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.resetAllMocks()
  process.env.AUTH_SECRET = 'segredo-de-teste'
  db.findUnique.mockResolvedValue({
    endpoint: sub.endpoint,
    p256dh: sub.keys.p256dh,
    auth: sub.keys.auth
  })
})
afterEach(() => jest.useRealTimers())

it('chaves VAPID são estáveis e formam um par válido', () => {
  const a = vapidKeys()
  expect(vapidKeys()).toEqual(a)
  const ecdh = createECDH('prime256v1')
  ecdh.setPrivateKey(Buffer.from(a.privateKey, 'base64url'))
  expect(ecdh.getPublicKey().toString('base64url')).toBe(a.publicKey)
  expect(Buffer.from(a.publicKey, 'base64url')).toHaveLength(65)
})

it.each([
  'http://web.push.apple.com/a',
  'https://127.0.0.1/a',
  'https://web.push.apple.com.evil.com/a',
  'https://evilpush.apple.com/a',
  'https://web.push.apple.com:8080/a'
])('recusa endpoint %s', endpoint => {
  expect(() => parseSubscription({ ...sub, endpoint })).toThrow()
})

it('aceita inscrição da Apple e limita o atraso', () => {
  expect(parseSubscription(sub).endpoint).toBe(sub.endpoint)
  expect(parseDelay(150_000)).toBe(150_000)
  expect(() => parseDelay(300_000)).toThrow()
  expect(() => parseDelay('10')).toThrow()
})

it('envia só depois do descanso mais a folga', async () => {
  db.updateMany.mockResolvedValue({ count: 1 })
  const done = fireAlarm('eu', 'x', 60_000)
  await jest.advanceTimersByTimeAsync(60_000)
  expect(send).not.toHaveBeenCalled()
  await jest.advanceTimersByTimeAsync(GRACE_MS)
  await done
  expect(send).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0][2]).toMatchObject({ urgency: 'high', TTL: 60 })
  expect(db.updateMany.mock.calls[0][0].where).toEqual({
    userId: 'eu',
    alarm: 'x'
  })
})

it('cancelado ou remarcado não envia', async () => {
  db.updateMany.mockResolvedValue({ count: 0 })
  await fire()
  expect(send).not.toHaveBeenCalled()
})

it('inscrição morta é apagada', async () => {
  db.updateMany.mockResolvedValue({ count: 1 })
  send.mockRejectedValue({ statusCode: 410 })
  await fire()
  expect(db.deleteMany).toHaveBeenCalledWith({ where: { userId: 'eu' } })
})

it('as chaves derivadas servem para cifrar e assinar de verdade', () => {
  const real = jest.requireActual('web-push')
  const device = createECDH('prime256v1')
  device.generateKeys()
  const req = real.generateRequestDetails(
    {
      endpoint: sub.endpoint,
      keys: {
        p256dh: device.getPublicKey().toString('base64url'),
        auth: Buffer.alloc(16, 1).toString('base64url')
      }
    },
    'oi',
    {
      vapidDetails: { subject: 'https://calorii.vercel.app', ...vapidKeys() }
    }
  )
  expect(req.headers.Authorization).toMatch(/^vapid t=.+, k=.+/)
  expect(req.body.length).toBeGreaterThan(16)
})
