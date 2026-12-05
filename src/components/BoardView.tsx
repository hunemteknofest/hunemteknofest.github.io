import { useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  DndContext, DragOverlay, KeyboardSensor, PointerSensor, closestCorners, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { between } from '../lib/format'
import type { BoardApi } from '../lib/useBoard'
import type { Status, Task } from '../lib/types'
import { CATEGORIES } from '../lib/types'
import TaskCard, { CardBody, prioProps } from './TaskCard'
import { Menu, cv } from './ui'

// Card-shaped composer: Enter adds and stays open for the next one
function Composer({ onAdd }: { onAdd: (title: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [v, setV] = useState('')
  const ref = useRef<HTMLTextAreaElement>(null)
  if (!open) return <button className="quick-add" onClick={() => setOpen(true)}>+ Görev ekle</button>
  const submit = () => {
    const t = v.trim()
    if (!t) return
    setV('')
    onAdd(t)
    ref.current?.focus()
  }
  return (
    <div className="composer">
      <textarea ref={ref} autoFocus rows={2} value={v} placeholder="Görevin adı…"
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() }
          if (e.key === 'Escape') { setV(''); setOpen(false) }
        }}
        onBlur={() => { if (!v.trim()) setOpen(false) }} />
      <div className="composer-row">
        <button className="btn sm" onMouseDown={(e) => e.preventDefault()} onClick={submit} disabled={!v.trim()}>Ekle</button>
        <span className="hint">Enter ekler, Esc kapatır</span>
      </div>
    </div>
  )
}

function Column({ status, tasks, onOpen, onAdd, onArchiveAll }: {
  status: Status; tasks: Task[]; onOpen: (t: Task) => void; onAdd: (title: string) => Promise<void>
  onArchiveAll?: () => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status.id })
  return (
    <section className={`column ${isOver ? 'over' : ''}`} style={cv(status.color)}>
      <header className="col-head">
        <span className="status-pill">{status.name}</span>
        <span className="count">{tasks.length}</span>
        {onArchiveAll && tasks.length > 0 && (
          <Menu label="Sütun seçenekleri" items={[{ label: `Tümünü arşivle (${tasks.length})`, onClick: onArchiveAll }]} />
        )}
      </header>
      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="col-body">
          {tasks.map((t) => <TaskCard key={t.id} task={t} status={status} onOpen={() => onOpen(t)} />)}
          {tasks.length === 0 && <div className="col-empty">Buraya sürükle</div>}
        </div>
      </SortableContext>
      <Composer onAdd={onAdd} />
    </section>
  )
}

export default function BoardView({ api, visible, onOpen }: {
  api: BoardApi; visible: (t: Task) => boolean; onOpen: (t: Task) => void
}) {
  const { statuses, tasks, setTasks, updateTask, createTask } = api
  const [activeId, setActiveId] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  const byStatus = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const s of statuses) m.set(s.id, [])
    for (const t of [...tasks].sort((a, b) => a.position - b.position))
      if (visible(t) || t.id === activeId) m.get(t.status_id)?.push(t)
    return m
  }, [statuses, tasks, visible, activeId])

  const containerOf = (id: string) =>
    statuses.some((s) => s.id === id) ? id : tasks.find((t) => t.id === id)?.status_id

  function onDragStart(e: DragStartEvent) {
    api.dragging.current = true
    setActiveId(String(e.active.id))
  }

  // Crossing into another column: move it there locally so the column opens a gap
  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const from = containerOf(String(active.id))
    const to = containerOf(String(over.id))
    if (!from || !to || from === to) return
    const overTask = tasks.find((t) => t.id === over.id)
    setTasks((ts) => ts.map((t) => t.id === active.id
      ? { ...t, status_id: to, position: overTask ? overTask.position - 1e-6 : Number.MAX_SAFE_INTEGER }
      : t))
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    api.dragging.current = false
    setActiveId(null)
    const id = String(active.id)
    if (!over) return api.load()
    const to = containerOf(String(over.id))
    if (!to) return
    const ids = (byStatus.get(to) ?? []).map((t) => t.id)
    const oldIndex = ids.indexOf(id)
    const newIndex = statuses.some((s) => s.id === over.id) ? ids.length - 1 : ids.indexOf(String(over.id))
    const order = oldIndex >= 0 && newIndex >= 0 ? arrayMove(ids, oldIndex, newIndex) : ids
    const i = order.indexOf(id)
    const pos = (tid?: string) => tasks.find((t) => t.id === tid)?.position
    const position = between(pos(order[i - 1]), pos(order[i + 1]))
    updateTask(id, { status_id: to, position })
  }

  const active = tasks.find((t) => t.id === activeId)

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners}
      onDragStart={onDragStart} onDragOver={onDragOver} onDragEnd={onDragEnd}
      onDragCancel={() => { api.dragging.current = false; setActiveId(null); api.load() }}>
      <div className="lanes">
        {CATEGORIES.map((cat) => {
          const cols = statuses.filter((s) => s.category === cat.key)
          if (!cols.length) return null
          return (
            <div key={cat.key} className={`lane lane-${cat.key}`} style={{ '--n': cols.length } as CSSProperties}>
              <div className="lane-label">{cat.label}</div>
              <div className="lane-cols">
                {cols.map((s) => (
                  <Column key={s.id} status={s} tasks={byStatus.get(s.id) ?? []} onOpen={onOpen}
                    onAdd={(title) => createTask(s.id, title)}
                    onArchiveAll={s.category === 'done' ? () => api.setArchived((byStatus.get(s.id) ?? []).map((t) => t.id), true) : undefined} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: 'ease-out' }}>
        {active && (
          <article className={`card dragging ${prioProps(active).className}`} style={prioProps(active).style}>
            <CardBody task={active} status={statuses.find((s) => s.id === active.status_id)} />
          </article>
        )}
      </DragOverlay>
    </DndContext>
  )
}
