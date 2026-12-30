import { createHash, timingSafeEqual } from 'node:crypto'

/**
 * Autenticação da Coach API (v1): uma secret key -> um userId fixo.
 *
 * Env vars:
 *  - COACH_API_KEY_SHA256: SHA-256 (hex) da chave. Aceita lista separada por
 *    vírgula para permitir rotação (chave nova + antiga ao mesmo tempo).
 *  - COACH_API_USER_ID: id do usuário cujos dados a chave pode ler.
 *
 * A chave em si nunca é armazenada nem logada; só comparamos hashes.
 */

export type CoachAuth = { userId: string }

type Env = Record<string, string | undefined>

const HEX_SHA256 = /^[0-9a-f]{64}$/

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export function parseAllowedHashes(raw: string | undefined): Buffer[] {
  if (!raw) return []
  return raw
    .split(',')
    .map(h => h.trim().toLowerCase())
    .filter(h => HEX_SHA256.test(h))
    .map(h => Buffer.from(h, 'hex'))
}

function extractBearer(header: string | null | undefined): string | null {
  if (!header) return null
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header)
  return match ? match[1] : null
}

function check(
  authorizationHeader: string | null | undefined,
  keyVar: string,
  env: Env
): CoachAuth | null {
  const userId = env.COACH_API_USER_ID?.trim()
  const allowed = parseAllowedHashes(env[keyVar])
  if (!userId || allowed.length === 0) return null

  const token = extractBearer(authorizationHeader)
  if (!token) return null

  const presented = createHash('sha256').update(token, 'utf8').digest()
  let ok = false
  // Compara com todas (sem early return) para não vazar qual posição bateu.
  for (const candidate of allowed) {
    if (timingSafeEqual(presented, candidate)) ok = true
  }
  return ok ? { userId } : null
}

/** Retorna { userId } se o header Authorization for válido; senão null. */
export function authenticate(
  authorizationHeader: string | null | undefined,
  env: Env = process.env
): CoachAuth | null {
  return check(authorizationHeader, 'COACH_API_KEY_SHA256', env)
}

/**
 * Chave da balança: outra chave, outro poder. Só serve em /api/scale (grava
 * pesagens); a chave do coach (só leitura) não passa aqui e vice-versa.
 */
export function authenticateScale(
  authorizationHeader: string | null | undefined,
  env: Env = process.env
): CoachAuth | null {
  return check(authorizationHeader, 'SCALE_API_KEY_SHA256', env)
}

export const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8'
} as const

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: NO_STORE_HEADERS
  })
}

export function unauthorized(): Response {
  return new Response(JSON.stringify({ error: 'unauthorized' }), {
    status: 401,
    headers: { ...NO_STORE_HEADERS, 'WWW-Authenticate': 'Bearer' }
  })
}

export function notFound(): Response {
  return json({ error: 'not_found' }, 404)
}

function withAuth(
  authFn: (header: string | null) => CoachAuth | null,
  tag: string
) {
  return <Ctx>(
    handler: (req: Request, auth: CoachAuth, ctx: Ctx) => Promise<Response>
  ) =>
    async (req: Request, ctx: Ctx): Promise<Response> => {
      const auth = authFn(req.headers.get('authorization'))
      if (!auth) return unauthorized()
      try {
        return await handler(req, auth, ctx)
      } catch (err) {
        console.error(
          `[${tag}] erro interno em`,
          new URL(req.url).pathname,
          err instanceof Error ? err.message : 'unknown'
        )
        return json({ error: 'internal_error' }, 500)
      }
    }
}

/**
 * Envolve um handler: autentica, executa e trata erros com resposta genérica
 * (sem vazar detalhes nem o header de autorização nos logs).
 */
export const withCoachAuth = withAuth(h => authenticate(h), 'coach-api')

/** Idem, com a chave da balança. */
export const withScaleAuth = withAuth(h => authenticateScale(h), 'scale-api')
