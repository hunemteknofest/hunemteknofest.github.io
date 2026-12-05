import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { displayName, longDate, timeAgo } from '../lib/format'
import type { Category } from '../lib/types'
import { Avatar } from '../components/ui'
import { useDialogs } from '../components/dialogs'
import type { SignupRequest } from '../lib/types'

type Member = {
  id: string; username: string; full_name: string | null; avatar_url: string | null; created_at: string
  last_seen_at: string | null
}
type Assigned = { profile_id: string; tasks: { statuses: { category: Category } | null } | null }

export default function Members() {
  const { me, pending, reload } = useWorkspace()
  const { confirm, toast } = useDialogs()
  const [busy, setBusy] = useState<string | null>(null)

  const decide = async (r: SignupRequest, approve: boolean) => {
    if (!approve && !(await confirm({
      title: 'Başvuru reddedilsin mi?', body: `${r.full_name} (${r.username}) başvurusu silinecek.`,
      confirmLabel: 'Reddet', danger: true,
    }))) return
    setBusy(r.id)
    const { error } = await supabase.rpc(approve ? 'approve_signup' : 'reject_signup', { p_id: r.id })
    setBusy(null)
    if (error) toast(error.message, { kind: 'error' })
    else toast(approve ? `${r.full_name} onaylandı, artık giriş yapabilir.` : `${r.full_name} başvurusu reddedildi.`)
    await reload()
    if (approve) loadMembers()
  }
  const [members, setMembers] = useState<Member[] | null>(null)
  const [open, setOpen] = useState<Map<string, number>>(new Map())

  const loadMembers = () => {
    supabase.from('profiles').select('id, username, full_name, avatar_url, created_at, last_seen_at').order('username')
      .then(({ data }) => setMembers((data as Member[]) ?? []))
  }

  useEffect(() => {
    document.title = 'Proje üyeleri · HÜNEM Görev Takip'
    loadMembers()
    supabase.from('task_assignees').select('profile_id, tasks!inner(statuses(category))').is('tasks.archived_at', null)
      .then(({ data }) => {
        const m = new Map<string, number>()
        for (const a of (data as unknown as Assigned[]) ?? [])
          if (a.tasks?.statuses?.category !== 'done') m.set(a.profile_id, (m.get(a.profile_id) ?? 0) + 1)
        setOpen(m)
      })
  }, [])

  // Most recently seen first
  const seen = (m: Member) => m.last_seen_at ?? ''
  const list = [...(members ?? [])].sort((a, b) => seen(b).localeCompare(seen(a)))

  return (
    <div className="page members-page">
      <header className="page-head">
        <h1>Proje üyeleri</h1>
        {members && <p className="muted">{members.length} kişinin hesabı var.</p>}
      </header>
      {pending.length > 0 && (
        <section className="pending">
          <h2>Bekleyen başvurular <span className="count">{pending.length}</span></h2>
          <ul>
            {pending.map((r) => (
              <li key={r.id}>
                <Avatar p={{ id: r.id, username: r.username, full_name: r.full_name }} size={34} />
                <span className="pending-who">
                  <b>{r.full_name}</b>
                  <small className="muted">@{r.username} · {timeAgo(r.created_at)} başvurdu</small>
                </span>
                <button className="btn" disabled={busy === r.id} onClick={() => decide(r, true)}>Onayla</button>
                <button className="btn danger-ghost" disabled={busy === r.id} onClick={() => decide(r, false)}>Reddet</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!members ? <div className="sk sk-card" /> : (
        <div className="member-table" role="table">
          <div className="member-row head" role="row">
            <span role="columnheader">Kişi</span>
            <span role="columnheader">Son görülme</span>
            <span role="columnheader">Açık görev</span>
            <span role="columnheader">Katıldı</span>
          </div>
          {list.map((m) => {
            const recent = Date.now() - new Date(seen(m) || 0).getTime() < 15 * 60e3
            return (
              <div key={m.id} className="member-row" role="row">
                <span className="member-who" role="cell">
                  <span className="member-av">
                    <Avatar p={m} size={34} />
                    {recent && <i className="online" title="Son 15 dakikada sitedeydi" />}
                  </span>
                  <span>
                    <span><b>{displayName(m)}</b>{m.id === me && <span className="you">sen</span>}</span>
                    <small className="muted">@{m.username}</small>
                  </span>
                </span>
                <span role="cell" data-label="Son görülme">{timeAgo(m.last_seen_at)}</span>
                <span role="cell" data-label="Açık görev">{open.get(m.id) ?? 0}</span>
                <span role="cell" data-label="Katıldı">{longDate(m.created_at.slice(0, 10))}</span>
              </div>
            )
          })}
        </div>
      )}
      <p className="muted member-note">
        Son görülme, kişinin siteyi en son açtığı zamandır (10 dakikada bir güncellenir).
      </p>
    </div>
  )
}
