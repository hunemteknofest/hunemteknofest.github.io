import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import type { Category } from '../lib/types'
import MonthGrid from '../components/MonthGrid'
import CalendarLinkDialog from '../components/CalendarLinkDialog'
import { cv } from '../components/ui'

type CalTask = {
  id: string; title: string; board_id: string; due_date: string | null; completed_at: string | null
  statuses: { name: string; category: Category } | null
  task_assignees: { profile_id: string }[]
  task_dates: { label: string; date: string }[]
}
type Entry = { t: CalTask; label?: string }

// Every space's tasks on one calendar, each in its space's colour
export default function ProjectCalendar() {
  const { spaces, boards, me } = useWorkspace()
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<CalTask[]>([])
  const [hidden, setHidden] = useState<string[]>(() => JSON.parse(localStorage.getItem('gt-cal-hidden') ?? '[]'))
  const [mine, setMine] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)

  const load = useCallback(() => {
    supabase.from('tasks')
      .select('id, title, board_id, due_date, completed_at, statuses(name, category), task_assignees(profile_id), task_dates(label, date)')
      .is('archived_at', null)
      .then(({ data }) => setTasks((data as unknown as CalTask[]) ?? []))
  }, [])

  useEffect(() => {
    document.title = 'Proje takvimi · HÜNEM Görev Takip'
    load()
    window.addEventListener('focus', load)
    return () => window.removeEventListener('focus', load)
  }, [load])

  const toggle = (id: string) => {
    const next = hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]
    setHidden(next)
    localStorage.setItem('gt-cal-hidden', JSON.stringify(next))
  }

  const boardOf = (t: CalTask) => boards.find((b) => b.id === t.board_id)
  const spaceOf = (t: CalTask) => spaces.find((s) => s.id === boardOf(t)?.space_id)
  const shown = tasks.filter((t) => {
    const s = spaceOf(t)
    return s && !hidden.includes(s.id) && (!mine || t.task_assignees.some((a) => a.profile_id === me))
  })

  // Planned finish date; finished tasks on the day they were finished
  const byDay = new Map<string, Entry[]>()
  const add = (day: string | null, e: Entry) => { if (day) byDay.set(day, [...(byDay.get(day) ?? []), e]) }
  for (const t of shown) {
    add((t.statuses?.category === 'done' && t.completed_at) || t.due_date, { t })
    for (const d of t.task_dates) add(d.date, { t, label: d.label })
  }

  const renderDay = (day: string) => (byDay.get(day) ?? [])
    .sort((a, b) => Number(!!a.label) - Number(!!b.label))
    .map(({ t, label }, i) => {
      const s = spaceOf(t)
      const done = t.statuses?.category === 'done'
      return (
        <button key={`${t.id}${i}`} style={cv(s?.color)}
          className={`cal-task spaced ${label ? 'extra' : ''} ${done && !label ? 'is-done' : ''}`}
          title={`${label ? `${label}: ` : ''}${t.title}\n${s?.name} / ${boardOf(t)?.name} · ${t.statuses?.name ?? ''}`}
          onClick={() => navigate(`/board/${t.board_id}?gorev=${t.id}`)}>
          {label && <b>{label}:</b>} {t.title}
        </button>
      )
    })

  return (
    <div className="page project-cal">
      <header className="page-head with-action">
        <div>
          <h1>Proje takvimi</h1>
          <p className="muted">Bütün alanlardaki görevler planlanan bitiş tarihlerinde, alanın rengiyle görünür.</p>
        </div>
        <button className="btn ghost" onClick={() => setLinkOpen(true)}>Takvimine ekle</button>
      </header>
      <div className="calendar">
        <MonthGrid renderDay={renderDay} extra={
          <div className="space-filter">
            <button className={`chip-btn ${mine ? 'on' : ''}`} onClick={() => setMine(!mine)}>Bana atananlar</button>
            {spaces.map((s) => (
              <button key={s.id} style={cv(s.color)} aria-pressed={!hidden.includes(s.id)}
                className={`space-chip ${hidden.includes(s.id) ? 'off' : ''}`} onClick={() => toggle(s.id)}>
                <i />{s.name}
              </button>
            ))}
          </div>
        } />
      </div>
      {linkOpen && <CalendarLinkDialog onClose={() => setLinkOpen(false)} />}
    </div>
  )
}
