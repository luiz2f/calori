import { auth } from '@/auth'
import App from '@/components/treino/App'
import Login from '@/components/treino/Login'

export default async function TreinoPage() {
  const userId = (await auth())?.userId
  return userId ? <App userId={userId} /> : <Login />
}
