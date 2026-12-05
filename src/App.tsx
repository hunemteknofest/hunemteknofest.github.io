import { Navigate, Route, Routes } from 'react-router-dom'
import { isConfigured } from './lib/supabase'
import { useSession } from './lib/useSession'
import Layout from './components/Layout'
import Login from './pages/Login'
import Home from './pages/Home'
import BoardPage from './pages/BoardPage'
import Account from './pages/Account'
import Members from './pages/Members'
import ProjectCalendar from './pages/ProjectCalendar'
import { WorkspaceProvider } from './lib/workspace'
import { DialogProvider } from './components/dialogs'

export default function App() {
  const { session, loading } = useSession()

  if (!isConfigured)
    return (
      <div className="center">
        <p>Supabase bağlı değil: <code>.env.local</code> dosyasını doldur.</p>
      </div>
    )
  if (loading) return <div className="center">Yükleniyor…</div>
  if (!session) return <Login />

  return (
    <DialogProvider>
    <WorkspaceProvider me={session.user.id}>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="board/:boardId" element={<BoardPage />} />
        <Route path="hesap" element={<Account />} />
        <Route path="takvim" element={<ProjectCalendar />} />
        <Route path="uyeler" element={<Members />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
    </WorkspaceProvider>
    </DialogProvider>
  )
}
