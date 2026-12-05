import type { CSSProperties } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useWorkspace } from '../lib/workspace'
import { shortDate, today } from '../lib/format'
import type { Status, Task } from '../lib/types'
import { PRIORITIES } from '../lib/types'
import { AvatarStack } from './ui'

export function DueChip({ task, status }: { task: Task; status?: Status }) {
  if (status?.category === 'done' && task.completed_at)
    return <span className="chip done" title="Bitiş tarihi">✓ {shortDate(task.completed_at)}</span>
  if (!task.due_date) return null
  const overdue = task.due_date < today()
  const isToday = task.due_date === today()
  return (
    <span className={`chip ${overdue ? 'late' : isToday ? 'soon' : ''}`} title="Planlanan bitiş">
      {overdue ? 'Gecikti · ' : isToday ? 'Bugün · ' : ''}{shortDate(task.due_date)}
    </span>
  )
}

// Priority colours the whole card: stripe for all, tint and label for urgent/high
export function prioProps(task: Task): { className: string; style: CSSProperties } {
  const pr = task.priority ? PRIORITIES[task.priority] : null
  return {
    className: pr ? `has-prio prio-${task.priority}` : '',
    style: pr ? ({ '--p': pr.color } as CSSProperties) : {},
  }
}

export function CardBody({ task, status }: { task: Task; status?: Status }) {
  const { profileById } = useWorkspace()
  const people = task.task_assignees.map((a) => profileById(a.profile_id))
  const items = task.checklist_items
  const doneItems = items.filter((i) => i.done).length
  const comments = task.comments[0]?.count ?? 0
  const pr = task.priority ? PRIORITIES[task.priority] : null
  return (
    <>
      <div className="card-title">{task.title}</div>
      <div className="card-meta">
        {pr && (task.priority! <= 2
          ? <span className="prio-tag" title={`Öncelik: ${pr.label}`}>⚑ {pr.label}</span>
          : <span className="flag" style={{ color: pr.color }} title={`Öncelik: ${pr.label}`}>⚑</span>)}
        <DueChip task={task} status={status} />
        {items.length > 0 && (
          <span className={`chip ${doneItems === items.length ? 'done' : ''}`} title="Kontrol listesi">
            ☑ {doneItems}/{items.length}
          </span>
        )}
        {comments > 0 && <span className="chip plain" title="Yorum">💬 {comments}</span>}
        {task.description && <span className="chip plain" title="Açıklama var">≡</span>}
        <span className="spacer" />
        {people.length > 0 && <AvatarStack people={people} />}
      </div>
    </>
  )
}

export default function TaskCard({ task, status, onOpen }: { task: Task; status?: Status; onOpen: () => void }) {
  const pending = task.id.startsWith('tmp-')
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, disabled: pending })
  const pp = prioProps(task)
  const style: CSSProperties = {
    ...pp.style,
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  }
  return (
    <article ref={setNodeRef} style={style} className={`card ${pp.className} ${pending ? 'pending' : ''}`} {...attributes} {...listeners}
      onClick={pending ? undefined : onOpen} onKeyDown={(e) => { if (e.key === 'Enter' && !pending) onOpen() }}>
      <CardBody task={task} status={status} />
    </article>
  )
}
