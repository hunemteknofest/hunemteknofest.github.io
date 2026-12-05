import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { BoardApi } from '../lib/useBoard'
import { longDate } from '../lib/format'
import { useDialogs } from './dialogs'
import { Modal, cv } from './ui'

type Archived = { id: string; title: string; status_id: string; archived_at: string }

export default function ArchiveDialog({ api, boardId, onClose }: { api: BoardApi; boardId: string; onClose: () => void }) {
  const { confirm } = useDialogs()
  const [list, setList] = useState<Archived[] | null>(null)

  // api.tasks changes after every board reload (restore, undo, teammates),
  // so the list follows along
  useEffect(() => {
    supabase.from('tasks').select('id, title, status_id, archived_at')
      .eq('board_id', boardId).not('archived_at', 'is', null).order('archived_at', { ascending: false })
      .then(({ data }) => setList((data as Archived[]) ?? []))
  }, [boardId, api.tasks])

  const unarchive = (id: string) => {
    setList((l) => l?.filter((t) => t.id !== id) ?? null)
    api.setArchived([id], false)
  }
  const remove = async (t: Archived) => {
    const ok = await confirm({
      title: 'Görev silinsin mi?', body: `"${t.title}" ve kontrol listesi, yorumları kalıcı olarak silinecek.`,
      confirmLabel: 'Sil', danger: true,
    })
    if (!ok) return
    setList((l) => l?.filter((x) => x.id !== t.id) ?? null)
    api.deleteTask(t.id)
  }

  return (
    <Modal onClose={onClose} label="Arşiv">
      <h3 className="modal-title">Arşiv</h3>
      <p className="muted archive-note">Arşivlenen görevler panoda görünmez ama silinmez. İstediğin zaman geri getirebilirsin.</p>
      {list === null ? <div className="sk sk-card" />
        : list.length === 0 ? <p className="archive-empty">Arşiv boş. Biten bir görevi açıp "Arşivle" diyebilir ya da Bitti sütununun menüsünden hepsini arşivleyebilirsin.</p>
        : (
          <ul className="archive-list">
            {list.map((t) => {
              const s = api.statuses.find((x) => x.id === t.status_id)
              return (
                <li key={t.id}>
                  <div className="archive-main">
                    <span className="archive-title">{t.title}</span>
                    <span className="muted">
                      {s && <span className="status-pill sm" style={cv(s.color)}>{s.name}</span>}
                      {longDate(t.archived_at.slice(0, 10))} arşivlendi
                    </span>
                  </div>
                  <button className="btn ghost" onClick={() => unarchive(t.id)}>Geri getir</button>
                  <button className="btn danger-ghost" onClick={() => remove(t)}>Sil</button>
                </li>
              )
            })}
          </ul>
        )}
    </Modal>
  )
}
