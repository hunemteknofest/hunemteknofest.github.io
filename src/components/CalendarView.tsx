import MonthGrid from './MonthGrid'
import type { BoardApi } from '../lib/useBoard'
import type { Task } from '../lib/types'

// Tasks sit on their planned finish date; finished tasks on their finish date
const dayOf = (t: Task, done: boolean) => (done && t.completed_at) || t.due_date

export default function CalendarView({ api, visible, onOpen }: {
  api: BoardApi; visible: (t: Task) => boolean; onOpen: (t: Task) => void
}) {
  const { statuses, tasks } = api

  const statusOf = (t: Task) => statuses.find((s) => s.id === t.status_id)
  const shown = tasks.filter(visible)
  const byDay = new Map<string, Task[]>()
  for (const t of shown) {
    const d = dayOf(t, statusOf(t)?.category === 'done')
    if (d) byDay.set(d, [...(byDay.get(d) ?? []), t])
  }
  // Extra dates show as labelled entries on their own day
  const extras = new Map<string, { t: Task; label: string }[]>()
  for (const t of shown) for (const d of t.task_dates ?? [])
    extras.set(d.date, [...(extras.get(d.date) ?? []), { t, label: d.label }])
  const undated = shown.filter((t) => !dayOf(t, statusOf(t)?.category === 'done'))

  return (
    <div className="calendar">
      <MonthGrid renderDay={(key) => (
        <>
          {(extras.get(key) ?? []).map(({ t, label }, i) => (
            <button key={`x${t.id}${i}`} className="cal-task extra" onClick={() => onOpen(t)} title={`${label}: ${t.title}`}>
              <b>{label}:</b> {t.title}
            </button>
          ))}
          {(byDay.get(key) ?? []).map((t) => {
            const s = statusOf(t)
            return (
              <button key={t.id} className={`cal-task ${s?.category === 'done' ? 'is-done' : ''}`}
                style={{ borderColor: s?.color }} onClick={() => onOpen(t)} title={t.title}>
                {t.title}
              </button>
            )
          })}
        </>
      )} />
      {undated.length > 0 && (
        <div className="undated">
          <h4>Tarihi olmayan görevler <span className="count">{undated.length}</span></h4>
          <div className="undated-list">
            {undated.map((t) => (
              <button key={t.id} className="cal-task" style={{ borderColor: statusOf(t)?.color }} onClick={() => onOpen(t)}>
                {t.title}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
