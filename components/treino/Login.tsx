'use client'
import { useActionState, useEffect } from 'react'
import { FcGoogle } from 'react-icons/fc'
import { loginTreinoGoogle, loginTreinoSenha } from '@/actions/treino'
import { inputClass } from './ui'

export default function Login() {
  const [result, action, pending] = useActionState(loginTreinoSenha, {})

  useEffect(() => {
    if (result.ok) window.location.replace('/hevy')
  }, [result])

  return (
    <div className='flex h-full flex-col justify-center gap-4 p-8'>
      <h1 className='text-center text-3xl font-black'>Calori Treino</h1>
      <p className='text-center text-[#8e8e93]'>
        Mesma conta do Calori.
      </p>
      <form action={loginTreinoGoogle}>
        <button
          type='submit'
          className='flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-white font-medium text-black'
        >
          <FcGoogle className='h-6 w-6' /> Entrar com Google
        </button>
      </form>
      <form action={action} className='flex flex-col gap-2'>
        <input
          className={inputClass}
          name='email'
          type='email'
          placeholder='E-mail'
          autoComplete='username'
          required
        />
        <input
          className={inputClass}
          name='password'
          type='password'
          placeholder='Senha'
          autoComplete='current-password'
          required
        />
        <button
          type='submit'
          disabled={pending}
          className='min-h-12 rounded-xl bg-[#3d8bf7] font-medium disabled:opacity-50'
        >
          Entrar
        </button>
        {result.error && (
          <p className='text-center text-[#e0604f]'>{result.error}</p>
        )}
      </form>
    </div>
  )
}
