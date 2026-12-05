import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { useBoard } from '../lib/useBoard'
import { displayName } from '../lib/format'
import type { Task } from '../lib/types'
import { CATEGORIES } from '../lib/types'
import BoardView from '../components/BoardView'
import ListView from '../components/ListView'
import CalendarView from '../components/CalendarView'
import TaskModal from '../components/TaskModal'
import StatusEditor from '../components/StatusEditor'
import ArchiveDialog from '../components/ArchiveDialog'
import { Avatar, InlineEdit } from '../components/ui'

const VIEWS = [
  { key: 'pano', label: 'Pano' },
  { key: 'liste', label: 'Liste' },
  { key: 'takvim', label: 'Takvim' },
] as const

export default function BoardPage() {
  const { boardId } = useParams()
  const [params, setParams] = useSearchParams()
  const { boards, spaces, profiles, me, reload } = useWorkspace()
  const api = useBoard(boardId)
  const [renaming, setRenaming] = useState(false)
  const [editStatuses, setEditStatuses] = useState(false)
  const [archive, setArchive] = useState(false)
  const [query, setQuery] = useState('')
  const [people, setPeople] = useState<string[]>([])

  const board = boards.find((b) => b.id === boardId)
  const space = spaces.find((s) => s.id === board?.space_id)
  const view = params.get('v') ?? 'pano'
  const openTask = params.get('gorev')

  const setParam = (k: string, v: string | null) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v)
    else p.delete(k)
    setParams(p, { replace: k === 'v' })
  }

  const visible = useCallback((t: Task) => {
    if (query && !t.title.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))) return false
    if (people.length && !t.task_assignees.some((a) => people.includes(a.profile_id))) return false
    return true
  }, [query, people])

  // Share of tasks per group, for the header bar
  const share = useMemo(() => CATEGORIES.map((c) => {
    const ids = new Set(api.statuses.filter((s) => s.category === c.key).map((s) => s.id))
    return { ...c, n: api.tasks.filter((t) => ids.has(t.status_id)).length }
  }), [api.statuses, api.tasks])
  const total = share.reduce((a, b) => a + b.n, 0)

  useEffect(() => {
    document.title = board ? `${board.name} · ${space?.name ?? ''} | HÜNEM Görev Takip` : 'HÜNEM Görev Takip'
    return () => { document.title = 'HÜNEM Görev Takip' }
  }, [board, space])

  if (!board) return <div className="page muted">{boards.length ? 'Pano bulunamadı.' : 'Yükleniyor…'}</div>

  return (
    <div className="board-page">
      <header className="board-head">
        <div className="crumb">
          <span className="space-dot" style={{ background: space?.color }} />
          {space?.name}
        </div>
        <div className="title-row">
          <h1 onDoubleClick={() => setRenaming(true)} title="Yeniden adlandırmak için çift tıkla">
            <InlineEdit value={board.name} editing={renaming} setEditing={setRenaming}
              onSave={async (name) => { await supabase.from('boards').update({ name }).eq('id', board.id); reload() }} />
          </h1>
          {total > 0 && (
            <div className="share" aria-label="Görev dağılımı">
              <div className="share-bar">
                {share.map((s) => s.n > 0 && (
                  <span key={s.key} className={`seg seg-${s.key}`} style={{ flexGrow: s.n }} title={`${s.label}: ${s.n}`} />
                ))}
              </div>
              <div className="share-text">
                {share.map((s) => <span key={s.key}><i className={`dot seg-${s.key}`} />{s.label} {s.n}</span>)}
              </div>
            </div>
          )}
        </div>
        <div className="toolbar">
          <div className="tabs" role="tablist">
            {VIEWS.map((v) => (
              <button key={v.key} role="tab" aria-selected={view === v.key} className={view === v.key ? 'on' : ''}
                onClick={() => setParam('v', v.key === 'pano' ? null : v.key)}>{v.label}</button>
            ))}
          </div>
          <input className="search" type="search" placeholder="Görev ara" value={query}
            onChange={(e) => setQuery(e.target.value)} />
          <div className="people-filter" aria-label="Kişiye göre süz">
            <button className={`chip-btn ${people.length === 1 && people[0] === me ? 'on' : ''}`}
              onClick={() => setPeople(people.length === 1 && people[0] === me ? [] : [me])}>Bana atananlar</button>
            {profiles.map((p) => (
              <button key={p.id} className={`avatar-btn ${people.includes(p.id) ? 'on' : ''}`} title={displayName(p)}
                onClick={() => setPeople(people.includes(p.id) ? people.filter((x) => x !== p.id) : [...people, p.id])}>
                <Avatar p={p} size={26} />
              </button>
            ))}
          </div>
          <span className="spacer" />
          <button className="btn ghost" onClick={() => setArchive(true)}>Arşiv</button>
          <button className="btn ghost" onClick={() => setEditStatuses(true)}>Durumları düzenle</button>
        </div>
      </header>

      <div className="board-body">
        {!api.loaded ? (
          <div className="lanes skeleton" aria-label="Yükleniyor">
            {[4, 3, 2].map((n, i) => (
              <div key={i} className="column"><div className="sk sk-pill" />
                {Array.from({ length: n }, (_, j) => <div key={j} className="sk sk-card" />)}
              </div>
            ))}
          </div>
        )
          : view === 'liste' ? <ListView api={api} visible={visible} onOpen={(t) => setParam('gorev', t.id)} />
          : view === 'takvim' ? <CalendarView api={api} visible={visible} onOpen={(t) => setParam('gorev', t.id)} />
          : <BoardView api={api} visible={visible} onOpen={(t) => setParam('gorev', t.id)} />}
      </div>

      {openTask && <TaskModal taskId={openTask} api={api} onClose={() => setParam('gorev', null)} />}
      {archive && boardId && <ArchiveDialog api={api} boardId={boardId} onClose={() => setArchive(false)} />}
      {editStatuses && boardId && <StatusEditor api={api} boardId={boardId} onClose={() => setEditStatuses(false)} />}
    </div>
  )
}
