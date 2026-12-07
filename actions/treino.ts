'use server'

import { signIn, signOut } from '@/auth'
import { AuthError } from 'next-auth'

/**
 * Login/logout do /hevy: voltam para o próprio app, não para /diets.
 * Sem redirect no servidor: redirecionar para a mesma rota não troca a tela,
 * então o cliente recarrega a página.
 */

export async function loginTreinoGoogle() {
  await signIn('google', { redirectTo: '/hevy' })
}

export type LoginResult = { ok?: boolean; error?: string }

export async function loginTreinoSenha(
  _: LoginResult,
  form: FormData
): Promise<LoginResult> {
  try {
    await signIn('credentials', {
      email: form.get('email'),
      password: form.get('password'),
      redirect: false
    })
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: 'E-mail ou senha inválidos' }
    }
    throw error
  }
  return { ok: true }
}

export async function logoutTreino() {
  await signOut({ redirect: false })
}
