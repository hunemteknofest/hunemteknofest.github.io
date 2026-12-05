import { useState, type CSSProperties } from 'react'
import { useWorkspace } from '../lib/workspace'
import type { BoardApi } from '../lib/useBoard'
import type { Task } from '../lib/types'
import { CATEGORIES, PRIORITIES } from '../lib/types'
import { DueChip } from './TaskCard'
import { AvatarStack, QuickAdd, cv } from './ui'

export default function ListView({ api, visible, onOpen }: {
  api: BoardApi; visible: (t: Task) => boolean; onOpen: (t: Task) => void
}) {
  const { profileById } = useWorkspace()
  const { statuses, tasks, createTask } = api
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const ordered = CATEGORIES.flatMap((c) => statuses.filter((s) => s.category === c.key))

  return (
    <div className="list-view">
      {ordered.map((s) => {
        const rows = tasks.filter((t) => t.status_id === s.id && visible(t)).sort((a, b) => a.position - b.position)
        const isClosed = closed[s.id]
        return (
          <section key={s.id} className="list-group">
            <header>
              <button className="chev" onClick={() => setClosed((c) => ({ ...c, [s.id]: !c[s.id] }))}
                aria-label={isClosed ? 'Aç' : 'Kapat'}>
                <span className={isClosed ? '' : 'open'}>▸</span>
              </button>
              <span className="status-pill" style={cv(s.color)}>{s.name}</span>
              <span className="count">{rows.length}</span>
            </header>
            {!isClosed && (
              <table>
                {rows.length > 0 && (
                  <thead>
                    <tr><th>Görev</th><th>Kişiler</th><th>Planlanan bitiş</th><th>Öncelik</th></tr>
                  </thead>
                )}
                <tbody>
                  {rows.map((t) => {
                    const pr = t.priority ? PRIORITIES[t.priority] : null
                    return (
                      <tr key={t.id} onClick={() => onOpen(t)} tabIndex={0}
                        className={pr ? `prio-row-${t.priority}` : ''} style={pr ? ({ '--p': pr.color } as CSSProperties) : undefined}
                        onKeyDown={(e) => { if (e.key === 'Enter') onOpen(t) }}>
                        <td className="t-title"><span className="row-dot" style={{ background: s.color }} />{t.title}</td>
                        <td><AvatarStack people={t.task_assignees.map((a) => profileById(a.profile_id))} /></td>
                        <td><DueChip task={t} status={s} /></td>
                        <td>{pr && <span style={{ color: pr.color }}>⚑ {pr.label}</span>}</td>
                      </tr>
                    )
                  })}
                  <tr className="add-row"><td colSpan={4}>
                    <QuickAdd label="Görev ekle" placeholder="Görev adı, Enter" onAdd={(title) => createTask(s.id, title)} />
                  </td></tr>
                </tbody>
              </table>
            )}
          </section>
        )
      })}
    </div>
  )
}
