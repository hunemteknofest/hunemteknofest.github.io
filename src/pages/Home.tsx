import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { displayName, shortDate, today, toDayString } from '../lib/format'
import type { Category } from '../lib/types'
import { cv } from '../components/ui'

type MyTask = {
  id: string; title: string; board_id: string; due_date: string | null
  statuses: { name: string; color: string; category: Category } | null
  boards: { name: string; space_id: string } | null
}

export default function Home() {
  const { me, profileById, spaces } = useWorkspace()
  const [tasks, setTasks] = useState<MyTask[] | null>(null)

  useEffect(() => {
    supabase.from('tasks')
      .select('id, title, board_id, due_date, task_assignees!inner(profile_id), statuses(name, color, category), boards(name, space_id)')
      .eq('task_assignees.profile_id', me).is('archived_at', null)
      .then(({ data }) => setTasks((data as unknown as MyTask[]) ?? []))
  }, [me])

  const open = (tasks ?? []).filter((t) => t.statuses?.category !== 'done')
  const t0 = today()
  const in7 = toDayString(new Date(Date.now() + 7 * 864e5))
  const groups = [
    { label: 'Gecikenler', list: open.filter((t) => t.due_date && t.due_date < t0), tone: 'late' },
    { label: 'Bu hafta', list: open.filter((t) => t.due_date && t.due_date >= t0 && t.due_date <= in7), tone: '' },
    { label: 'Daha sonra', list: open.filter((t) => t.due_date && t.due_date > in7), tone: '' },
    { label: 'Tarihsiz', list: open.filter((t) => !t.due_date), tone: '' },
  ].map((g) => ({ ...g, list: g.list.sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? '')) }))

  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Günaydın' : hour < 18 ? 'İyi günler' : 'İyi akşamlar'
  const first = displayName(profileById(me)).split(' ')[0]

  return (
    <div className="page home">
      <h1>{hello}, {first}</h1>
      {spaces.length === 0 ? (
        <p className="lead">Başlamak için soldan bir alan ekle (ör. Nötronik), sonra altına bir pano aç.</p>
      ) : tasks === null ? <p className="muted">Yükleniyor…</p>
        : open.length === 0 ? <p className="lead">Sana atanmış açık görev yok.</p>
        : (
          <>
            <p className="lead">Sana atanmış {open.length} açık görev var.</p>
            {groups.map((g) => g.list.length > 0 && (
              <section key={g.label} className="my-group">
                <h3 className={g.tone}>{g.label} <span className="count">{g.list.length}</span></h3>
                {g.list.map((t) => (
                  <Link key={t.id} to={`/board/${t.board_id}?gorev=${t.id}`} className="my-task">
                    <span className="row-dot" style={{ background: t.statuses?.color }} />
                    <span className="my-title">{t.title}</span>
                    <span className="muted">
                      {spaces.find((s) => s.id === t.boards?.space_id)?.name} / {t.boards?.name}
                    </span>
                    <span className="status-pill sm" style={cv(t.statuses?.color)}>{t.statuses?.name}</span>
                    <span className={`chip ${g.tone}`}>{t.due_date ? shortDate(t.due_date) : '—'}</span>
                  </Link>
                ))}
              </section>
            ))}
          </>
        )}
    </div>
  )
}
