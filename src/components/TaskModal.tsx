import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { between, displayName, longDate } from '../lib/format'
import type { BoardApi } from '../lib/useBoard'
import type { ChecklistItem, Comment, Status, Task, TaskDate } from '../lib/types'
import { CATEGORIES, PRIORITIES } from '../lib/types'
import { Avatar, Modal, Popover, cv } from './ui'

function StatusSelect({ statuses, value, onChange }: {
  statuses: Status[]; value: string; onChange: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const cur = statuses.find((s) => s.id === value)
  return (
    <div className="pop-anchor">
      <button className="status-pill big" style={cv(cur?.color)} onClick={() => setOpen(!open)}>
        {cur?.name ?? '?'} ▾
      </button>
      <Popover open={open} onClose={() => setOpen(false)}>
        {CATEGORIES.map((c) => {
          const list = statuses.filter((s) => s.category === c.key)
          if (!list.length) return null
          return (
            <div key={c.key} className="pop-group">
              <div className="pop-label">{c.label}</div>
              {list.map((s) => (
                <button key={s.id} className={`pop-item ${s.id === value ? 'on' : ''}`}
                  onClick={() => { onChange(s.id); setOpen(false) }}>
                  <span className="row-dot" style={{ background: s.color }} />{s.name}
                </button>
              ))}
            </div>
          )
        })}
      </Popover>
    </div>
  )
}

function Assignees({ ids, onChange }: { ids: string[]; onChange: (ids: string[]) => void }) {
  const { profiles, profileById } = useWorkspace()
  const [open, setOpen] = useState(false)
  const toggle = (id: string) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
  return (
    <div className="pop-anchor">
      <button className="field-btn" onClick={() => setOpen(!open)}>
        {ids.length === 0
          ? <span className="muted">Kişi ata</span>
          : ids.map((id) => (
              <span key={id} className="person"><Avatar p={profileById(id)} size={20} />{displayName(profileById(id))}</span>
            ))}
      </button>
      <Popover open={open} onClose={() => setOpen(false)}>
        {profiles.map((p) => (
          <button key={p.id} className={`pop-item ${ids.includes(p.id) ? 'on' : ''}`} onClick={() => toggle(p.id)}>
            <Avatar p={p} size={20} /> {displayName(p)}
            <span className="spacer" />{ids.includes(p.id) && '✓'}
          </button>
        ))}
      </Popover>
    </div>
  )
}

function DateField({ label, value, onChange, hint }: {
  label: string; value: string | null; onChange: (v: string | null) => void; hint?: string
}) {
  return (
    <label className="date-field">
      <span className="field-label">{label}</span>
      <span className="date-row">
        <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} />
        {value && <button className="icon-btn" aria-label={`${label} temizle`} onClick={(e) => { e.preventDefault(); onChange(null) }}>✕</button>}
      </span>
      {hint && <span className="hint">{hint}</span>}
    </label>
  )
}

// User-titled dates ("Toplantı", "Ara teslim"); title and date stay editable
function ExtraDates({ taskId, onChanged }: { taskId: string; onChanged: () => void }) {
  const [list, setList] = useState<TaskDate[]>([])
  const [adding, setAdding] = useState(false)
  const [label, setLabel] = useState('')
  const [date, setDate] = useState('')
  const load = useCallback(async () => {
    const { data } = await supabase.from('task_dates').select('*').eq('task_id', taskId).order('date')
    setList(data ?? [])
  }, [taskId])
  useEffect(() => { load() }, [load])

  async function run(p: PromiseLike<unknown>) { await p; await load(); onChanged() }
  function add() {
    if (!label.trim() || !date) return
    run(supabase.from('task_dates').insert({ task_id: taskId, label: label.trim(), date }))
    setLabel(''); setDate(''); setAdding(false)
  }

  return (
    <>
      {list.map((d) => (
        <div key={d.id} className="date-field extra-date">
          <input className="extra-label" defaultValue={d.label} aria-label="Tarih başlığı"
            onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== d.label) run(supabase.from('task_dates').update({ label: v }).eq('id', d.id)); else e.target.value = d.label }}
            onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          <span className="date-row">
            <input type="date" value={d.date} aria-label={d.label}
              onChange={(e) => e.target.value && run(supabase.from('task_dates').update({ date: e.target.value }).eq('id', d.id))} />
            <button className="icon-btn" aria-label={`${d.label} sil`}
              onClick={() => run(supabase.from('task_dates').delete().eq('id', d.id))}>✕</button>
          </span>
        </div>
      ))}
      {adding ? (
        <div className="extra-new">
          <input autoFocus placeholder="Başlık (ör. Toplantı)" value={label} onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') add(); if (e.key === 'Escape') setAdding(false) }} />
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Tarih" />
          <div className="extra-actions">
            <button className="btn sm" disabled={!label.trim() || !date} onClick={add}>Ekle</button>
            <button className="btn ghost sm" onClick={() => { setAdding(false); setLabel(''); setDate('') }}>Vazgeç</button>
          </div>
        </div>
      ) : (
        <button className="quick-add add-date" onClick={() => setAdding(true)}>+ Ek tarih ekle</button>
      )}
    </>
  )
}

function MoveTask({ task, api }: { task: Task; api: BoardApi }) {
  const { spaces, boards } = useWorkspace()
  const [target, setTarget] = useState('')
  return (
    <div className="move-row">
      <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Hedef pano">
        <option value="">Başka panoya taşı…</option>
        {spaces.map((s) => (
          <optgroup key={s.id} label={s.name}>
            {boards.filter((b) => b.space_id === s.id && b.id !== task.board_id).map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <button className="btn" disabled={!target} onClick={() => {
        const b = boards.find((x) => x.id === target)
        const s = spaces.find((x) => x.id === b?.space_id)
        api.moveToBoard(task, target, `${s?.name} / ${b?.name}`)
      }}>Taşı</button>
    </div>
  )
}

function Checklist({ taskId, onChanged }: { taskId: string; onChanged: () => void }) {
  const [items, setItems] = useState<ChecklistItem[]>([])
  const [text, setText] = useState('')
  const load = useCallback(async () => {
    const { data } = await supabase.from('checklist_items').select('*').eq('task_id', taskId).order('position')
    setItems(data ?? [])
  }, [taskId])
  useEffect(() => { load() }, [load])

  async function run(p: PromiseLike<unknown>) { await p; await load(); onChanged() }
  const add = () => {
    const body = text.trim()
    if (!body) return
    setText('')
    run(supabase.from('checklist_items').insert({ task_id: taskId, body, position: between(items.at(-1)?.position) }))
  }
  const done = items.filter((i) => i.done).length

  return (
    <section className="block">
      <h4>Kontrol listesi {items.length > 0 && <span className="count">{done}/{items.length}</span>}</h4>
      {items.length > 0 && (
        <div className="progress"><span style={{ width: `${(done / items.length) * 100}%` }} /></div>
      )}
      {items.map((it) => (
        <div key={it.id} className={`check-item ${it.done ? 'is-done' : ''}`}>
          <input type="checkbox" checked={it.done} aria-label={it.body}
            onChange={() => { setItems((xs) => xs.map((x) => x.id === it.id ? { ...x, done: !x.done } : x)); run(supabase.from('checklist_items').update({ done: !it.done }).eq('id', it.id)) }} />
          <span>{it.body}</span>
          <button className="icon-btn" aria-label="Maddeyi sil"
            onClick={() => run(supabase.from('checklist_items').delete().eq('id', it.id))}>✕</button>
        </div>
      ))}
      <input className="inline-input" placeholder="Madde ekle, Enter" value={text}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
    </section>
  )
}

const timeFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function Comments({ taskId, onChanged }: { taskId: string; onChanged: () => void }) {
  const { me, profileById } = useWorkspace()
  const [list, setList] = useState<Comment[]>([])
  const [text, setText] = useState('')
  const load = useCallback(async () => {
    const { data } = await supabase.from('comments').select('*').eq('task_id', taskId).order('created_at')
    setList(data ?? [])
  }, [taskId])
  useEffect(() => { load() }, [load])

  async function send() {
    const body = text.trim()
    if (!body) return
    setText('')
    await supabase.from('comments').insert({ task_id: taskId, body })
    await load()
    onChanged()
  }
  async function remove(id: string) {
    await supabase.from('comments').delete().eq('id', id)
    await load()
    onChanged()
  }

  return (
    <section className="block">
      <h4>Yorumlar</h4>
      {list.map((c) => (
        <div key={c.id} className="comment">
          <Avatar p={profileById(c.author_id)} size={26} />
          <div className="comment-body">
            <div className="comment-head">
              <strong>{displayName(profileById(c.author_id))}</strong>
              <span className="muted">{timeFmt.format(new Date(c.created_at))}</span>
              {c.author_id === me && <button className="link-btn" onClick={() => remove(c.id)}>Sil</button>}
            </div>
            <p>{c.body}</p>
          </div>
        </div>
      ))}
      <div className="comment-new">
        <textarea rows={2} placeholder="Yorum yaz (Ctrl+Enter gönderir)" value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send() }} />
        <button className="btn" disabled={!text.trim()} onClick={send}>Gönder</button>
      </div>
    </section>
  )
}

export default function TaskModal({ taskId, api, onClose }: { taskId: string; api: BoardApi; onClose: () => void }) {
  const { profileById } = useWorkspace()
  const task = api.tasks.find((t) => t.id === taskId)
  const [title, setTitle] = useState(task?.title ?? '')
  const [desc, setDesc] = useState(task?.description ?? '')
  useEffect(() => { setTitle(task?.title ?? ''); setDesc(task?.description ?? '') }, [task?.id])

  // Moved to another board or deleted: close
  useEffect(() => { if (api.loaded && !task) onClose() }, [api.loaded, task, onClose])
  if (!task) return null

  const status = api.statuses.find((s) => s.id === task.status_id)
  const update = (patch: Parameters<BoardApi['updateTask']>[1]) => api.updateTask(task.id, patch)
  const refresh = () => api.refreshTask(task.id)

  return (
    <Modal onClose={onClose} wide label="Görev">
      <div className="task-modal">
        <div className="tm-main">
          <textarea className="tm-title" rows={1} value={title} aria-label="Görev adı"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLTextAreaElement).blur() } }}
            onBlur={() => { const t = title.trim(); if (t && t !== task.title) update({ title: t }); else setTitle(task.title) }} />
          <div className="tm-status">
            <StatusSelect statuses={api.statuses} value={task.status_id} onChange={(status_id) => update({ status_id })} />
          </div>
          <section className="block">
            <h4>Açıklama</h4>
            <textarea className="tm-desc" rows={5} placeholder="Ayrıntı, bağlantı, not ekle…" value={desc}
              onChange={(e) => setDesc(e.target.value)}
              onBlur={() => { if (desc !== (task.description ?? '')) update({ description: desc || null }) }} />
          </section>
          <Checklist taskId={task.id} onChanged={refresh} />
          <Comments taskId={task.id} onChanged={refresh} />
        </div>
        <aside className="tm-side">
          <div className="field">
            <span className="field-label">Kişiler</span>
            <Assignees ids={task.task_assignees.map((a) => a.profile_id)} onChange={(ids) => api.setAssignees(task.id, ids)} />
          </div>
          <div className="field">
            <span className="field-label">Öncelik</span>
            <div className="prio-row">
              {[1, 2, 3, 4].map((p) => (
                <button key={p} className={`prio ${task.priority === p ? 'on' : ''}`}
                  style={{ '--c': PRIORITIES[p].color } as CSSProperties}
                  onClick={() => update({ priority: task.priority === p ? null : p })}>
                  ⚑ {PRIORITIES[p].label}
                </button>
              ))}
            </div>
          </div>
          <DateField label="Planlanan bitiş" value={task.due_date} onChange={(due_date) => update({ due_date })} />
          <DateField label="Bittiği tarih" value={task.completed_at} onChange={(completed_at) => update({ completed_at })}
            hint={status?.category === 'done' ? undefined : '"Bitti" grubuna geçince kendiliğinden dolar'} />
          <ExtraDates taskId={task.id} onChanged={refresh} />
          <div className="field">
            <span className="field-label">Taşı</span>
            <MoveTask task={task} api={api} />
          </div>
          <div className="tm-foot">
            <span className="muted">
              {displayName(profileById(task.created_by))} oluşturdu, {longDate(task.created_at.slice(0, 10))}
            </span>
            <div className="tm-actions">
              <button className="btn ghost" onClick={() => { api.setArchived([task.id], true); onClose() }}>Arşivle</button>
              <button className="btn danger-ghost" onClick={() => { api.deleteTask(task.id); onClose() }}>Görevi sil</button>
            </div>
          </div>
        </aside>
      </div>
    </Modal>
  )
}
