import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Treino',
  description: 'Registro de treinos',
  manifest: '/hevy.webmanifest',
  icons: { icon: '/treino-192.png', apple: '/treino-180.png' },
  appleWebApp: {
    capable: true,
    title: 'Treino',
    statusBarStyle: 'black-translucent'
  },
  // iOS antigo só entende a meta com prefixo apple
  other: { 'apple-mobile-web-app-capable': 'yes' },
  robots: { index: false }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#1c1c1e'
}

/* Cobre o layout claro do Calori com o app em tela cheia. */
const css = `
html, body { background: #000; overscroll-behavior: none; }
#treino { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
#treino button { -webkit-user-select: none; user-select: none; }
#treino input, #treino textarea, #treino select { font-size: 16px; }
`

export default function TreinoLayout({
  children
}: {
  children: React.ReactNode
}) {
  return (
    <div
      id='treino'
      className='fixed inset-0 z-10 flex justify-center bg-black text-white'
    >
      <style>{css}</style>
      <div className='flex h-full w-full max-w-lg flex-col'>{children}</div>
    </div>
  )
}
