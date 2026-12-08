'use client'

import { useEffect, useState } from 'react'
import { MAX_ALARM_MS } from '@/lib/treino/alarm'
import { Btn } from './ui'

const ON = 'treino:aviso'
const URL_ = '/api/treino/aviso'

const send = (method: string, body: unknown) =>
  fetch(URL_, {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    // sai mesmo que o app seja minimizado logo em seguida
    keepalive: true
  })

// em fila: remarcações seguidas não podem chegar fora de ordem
let queue: Promise<unknown> = Promise.resolve()
const enqueue = (job: () => Promise<unknown>) => {
  queue = queue.then(job).catch(() => {})
}

const cancel = () => enqueue(() => send('DELETE', {}))

function schedule(endsAt: number) {
  enqueue(async () => {
    // calculado na hora do envio: o relógio do servidor não entra na conta
    const delayMs = endsAt - Date.now()
    if (delayMs <= 0 || delayMs > MAX_ALARM_MS) return send('DELETE', {})
    return send('PUT', { delayMs })
  })
}

const clearShown = () =>
  navigator.serviceWorker
    ?.getRegistration('/hevy')
    .then(reg => reg?.getNotifications())
    .then(list => list?.forEach(n => n.close()))
    .catch(() => {})

/**
 * Mantém o aviso do servidor igual ao cronômetro: marcar, ajustar, pular e
 * concluir mudam restEndsAt. Com o app na tela quando o tempo zera, cancela
 * (o apito do app basta).
 */
export function useRestAlarm(endsAt: number | null | undefined) {
  useEffect(() => {
    if (!localStorage.getItem(ON)) return
    if (!endsAt || endsAt <= Date.now()) {
      cancel()
      return
    }
    schedule(endsAt)
    const t = setTimeout(() => {
      if (document.visibilityState === 'visible') cancel()
    }, endsAt - Date.now())
    return () => clearTimeout(t)
  }, [endsAt])

  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState === 'visible') clearShown()
    }
    document.addEventListener('visibilitychange', onShow)
    return () => document.removeEventListener('visibilitychange', onShow)
  }, [])
}

export async function disableRestAlarm() {
  if (!localStorage.getItem(ON)) return
  localStorage.removeItem(ON)
  await send('DELETE', { unsubscribe: true }).catch(() => {})
  const reg = await navigator.serviceWorker?.getRegistration('/hevy')
  const sub = await reg?.pushManager?.getSubscription()
  await sub?.unsubscribe().catch(() => {})
}

type Ready = { reg: ServiceWorkerRegistration; key: string }

export function RestAlarmSetting() {
  const [on, setOn] = useState(false)
  const [ready, setReady] = useState<Ready | null>(null)
  const [msg, setMsg] = useState('')
  const [supported, setSupported] = useState(true)

  // tudo que é assíncrono vem antes do toque: o iOS exige que a inscrição
  // seja a primeira coisa depois dele
  useEffect(() => {
    if (!('PushManager' in window) || !('serviceWorker' in navigator)) {
      setSupported(false)
      return
    }
    setOn(!!localStorage.getItem(ON) && Notification.permission === 'granted')
    Promise.all([
      navigator.serviceWorker.ready,
      fetch(URL_).then(r => (r.ok ? r.json() : Promise.reject(r.status)))
    ])
      .then(([reg, d]) => setReady({ reg, key: d.publicKey }))
      .catch(() => {})
  }, [])

  const enable = async () => {
    if (!ready) return setMsg('Sem conexão agora. Tente de novo.')
    try {
      const sub = await ready.reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: ready.key
      })
      const res = await send('POST', { subscription: sub.toJSON() })
      if (!res.ok) return setMsg('Não deu para ativar. Tente mais tarde.')
      localStorage.setItem(ON, '1')
      setOn(true)
      setMsg('')
    } catch {
      setMsg('Permita as notificações nos Ajustes do iPhone e tente de novo.')
    }
  }

  const disable = async () => {
    setOn(false)
    await disableRestAlarm()
  }

  return (
    <section className='rounded-2xl bg-[#1c1c1e] p-4'>
      <h2 className='font-semibold'>Aviso de fim de descanso</h2>
      <p className='mb-3 mt-1 text-sm text-[#8e8e93]'>
        {supported
          ? 'Notificação com a tela bloqueada, para descansos de até 4:50. No modo silencioso o iPhone só vibra.'
          : 'No iPhone só funciona no app instalado: Compartilhar → Adicionar à Tela de Início.'}
      </p>
      {supported && (
        <Btn
          className='w-full !bg-[#2c2c2e]'
          onClick={on ? disable : enable}
        >
          {on ? 'Desativar aviso' : 'Ativar aviso'}
        </Btn>
      )}
      {msg && <p className='mt-2 text-sm text-[#ff9f0a]'>{msg}</p>}
    </section>
  )
}
