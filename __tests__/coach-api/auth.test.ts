import {
  authenticate,
  parseAllowedHashes,
  sha256Hex,
  unauthorized
} from '@/lib/coach-api/auth'

const KEY = 'test-key-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'
const OLD_KEY = 'old-key-BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'
const env = (hashes: string, userId = 'user_1') => ({
  COACH_API_KEY_SHA256: hashes,
  COACH_API_USER_ID: userId
})

describe('coach-api auth', () => {
  it('aceita chave válida e devolve o userId fixo', () => {
    expect(authenticate(`Bearer ${KEY}`, env(sha256Hex(KEY)))).toEqual({
      userId: 'user_1'
    })
  })

  it('aceita hash em maiúsculas e esquema "bearer" minúsculo', () => {
    expect(
      authenticate(`bearer ${KEY}`, env(sha256Hex(KEY).toUpperCase()))
    ).toEqual({ userId: 'user_1' })
  })

  it('rejeita chave inválida', () => {
    expect(authenticate('Bearer outra-chave', env(sha256Hex(KEY)))).toBeNull()
  })

  it('rejeita header ausente ou malformado', () => {
    const e = env(sha256Hex(KEY))
    expect(authenticate(null, e)).toBeNull()
    expect(authenticate(undefined, e)).toBeNull()
    expect(authenticate('', e)).toBeNull()
    expect(authenticate(KEY, e)).toBeNull()
    expect(authenticate(`Basic ${KEY}`, e)).toBeNull()
    expect(authenticate('Bearer ', e)).toBeNull()
  })

  it('não aceita o próprio hash como chave', () => {
    const h = sha256Hex(KEY)
    expect(authenticate(`Bearer ${h}`, env(h))).toBeNull()
  })

  it('suporta rotação: lista separada por vírgula', () => {
    const e = env(`${sha256Hex(KEY)}, ${sha256Hex(OLD_KEY)}`)
    expect(authenticate(`Bearer ${KEY}`, e)).toEqual({ userId: 'user_1' })
    expect(authenticate(`Bearer ${OLD_KEY}`, e)).toEqual({ userId: 'user_1' })
    // revogação = remover o hash da lista
    expect(authenticate(`Bearer ${OLD_KEY}`, env(sha256Hex(KEY)))).toBeNull()
  })

  it('falha fechado se env vars faltarem ou forem inválidas', () => {
    expect(authenticate(`Bearer ${KEY}`, {})).toBeNull()
    expect(authenticate(`Bearer ${KEY}`, env(sha256Hex(KEY), ''))).toBeNull()
    expect(authenticate(`Bearer ${KEY}`, env(''))).toBeNull()
    expect(authenticate(`Bearer ${KEY}`, env('nao-e-hex'))).toBeNull()
    expect(parseAllowedHashes('abc,,' + sha256Hex(KEY))).toHaveLength(1)
  })

  it('401 genérico com no-store', async () => {
    const res = unauthorized()
    expect(res.status).toBe(401)
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(await res.json()).toEqual({ error: 'unauthorized' })
  })
})
