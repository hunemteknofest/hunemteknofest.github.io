import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase } from './supabase'
import type { Board, Profile, SignupRequest, Space } from './types'

type Workspace = {
  me: string
  profiles: Profile[]
  spaces: Space[]
  boards: Board[]
  pending: SignupRequest[]
  reload: () => Promise<void>
  profileById: (id: string | null | undefined) => Profile | undefined
}

const Ctx = createContext<Workspace | null>(null)

export function WorkspaceProvider({ me, children }: { me: string; children: ReactNode }) {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [spaces, setSpaces] = useState<Space[]>([])
  const [boards, setBoards] = useState<Board[]>([])
  const [pending, setPending] = useState<SignupRequest[]>([])

  const reload = useCallback(async () => {
    const [p, s, b, r] = await Promise.all([
      supabase.from('profiles').select('id, username, full_name, avatar_url').order('username'),
      supabase.from('spaces').select('*').order('position'),
      supabase.from('boards').select('*').order('position'),
      supabase.from('signup_requests').select('id, username, full_name, created_at').order('created_at'),
    ])
    setProfiles(p.data ?? [])
    setSpaces(s.data ?? [])
    setBoards(b.data ?? [])
    setPending(r.data ?? [])
  }, [])

  useEffect(() => {
    // "Son görülme" for the members page: at most one write per 10 minutes
    const seen = () => {
      const k = `gt-seen-${me}`
      if (Date.now() - Number(localStorage.getItem(k) ?? 0) < 10 * 60e3) return
      localStorage.setItem(k, String(Date.now()))
      supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', me).then()
    }
    seen()
    reload()
    const onFocus = () => { seen(); reload() }
    window.addEventListener('focus', onFocus)
    const ch = supabase.channel('workspace')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'spaces' }, () => reload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'boards' }, () => reload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'signup_requests' }, () => reload())
      .subscribe()
    return () => {
      window.removeEventListener('focus', onFocus)
      supabase.removeChannel(ch)
    }
  }, [reload, me])

  const profileById = useCallback(
    (id: string | null | undefined) => profiles.find((p) => p.id === id),
    [profiles],
  )

  return (
    <Ctx.Provider value={{ me, profiles, spaces, boards, pending, reload, profileById }}>
      {children}
    </Ctx.Provider>
  )
}

export function useWorkspace() {
  const v = useContext(Ctx)
  if (!v) throw new Error('WorkspaceProvider missing')
  return v
}
