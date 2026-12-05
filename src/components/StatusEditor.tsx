import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { between } from '../lib/format'
import type { BoardApi } from '../lib/useBoard'
import type { Category, Status } from '../lib/types'
import { CATEGORIES, PALETTE } from '../lib/types'
import { ColorPicker, Modal, Popover } from './ui'
import { useDialogs } from './dialogs'

function StatusRow({ s, api, first, last, onMove }: {
  s: Status; api: BoardApi; first: boolean; last: boolean; onMove: (dir: -1 | 1) => void
}) {
  const [name, setName] = useState(s.name)
  const { confirm, toast } = useDialogs()
  const [coloring, setColoring] = useState(false)
  const count = api.tasks.filter((t) => t.status_id === s.id).length

  async function patch(p: Partial<Status>) {
    await supabase.from('statuses').update(p).eq('id', s.id)
    await api.load()
  }

  async function remove() {
    const others = api.statuses.filter((x) => x.id !== s.id)
    if (!others.length) return toast('Panoda en az bir durum kalmalı.', { kind: 'error' })
    const target = others.find((x) => x.category === s.category) ?? others[0]
    const ok = await confirm({
      title: `"${s.name}" durumu silinsin mi?`,
      body: count ? `İçindeki ${count} görev "${target.name}" durumuna taşınacak.` : undefined,
      confirmLabel: 'Durumu sil', danger: true,
    })
    if (!ok) return
    if (count) await supabase.from('tasks').update({ status_id: target.id }).eq('status_id', s.id)
    await supabase.from('statuses').delete().eq('id', s.id)
    await api.load()
  }

  return (
    <div className="status-row">
      <div className="pop-anchor">
        <button className="swatch big" style={{ background: s.color }} aria-label="Rengi değiştir"
          onClick={() => setColoring(true)} />
        <Popover open={coloring} onClose={() => setColoring(false)}>
          <ColorPicker value={s.color} onChange={(color) => { patch({ color }); setColoring(false) }} />
        </Popover>
      </div>
      <input className="inline-input" value={name} aria-label="Durum adı" onChange={(e) => setName(e.target.value)}
        onBlur={() => { const n = name.trim(); if (n && n !== s.name) patch({ name: n }); else setName(s.name) }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
      <select value={s.category} aria-label="Grup" onChange={(e) => patch({ category: e.target.value as Category })}>
        {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
      </select>
      <span className="count" title="Görev sayısı">{count}</span>
      <button className="icon-btn" disabled={first} aria-label="Yukarı" onClick={() => onMove(-1)}>↑</button>
      <button className="icon-btn" disabled={last} aria-label="Aşağı" onClick={() => onMove(1)}>↓</button>
      <button className="icon-btn danger" aria-label="Durumu sil" onClick={remove}>✕</button>
    </div>
  )
}

export default function StatusEditor({ api, boardId, onClose }: { api: BoardApi; boardId: string; onClose: () => void }) {
  // Display order: by group, then position; moving swaps within the group
  const grouped = CATEGORIES.map((c) => ({ ...c, list: api.statuses.filter((s) => s.category === c.key) }))

  async function move(list: Status[], i: number, dir: -1 | 1) {
    const a = list[i], b = list[i + dir]
    await Promise.all([
      supabase.from('statuses').update({ position: b.position }).eq('id', a.id),
      supabase.from('statuses').update({ position: a.position }).eq('id', b.id),
    ])
    await api.load()
  }

  async function add(category: Category) {
    const list = api.statuses.filter((s) => s.category === category)
    const all = [...api.statuses].sort((x, y) => x.position - y.position)
    // place after the group's last status
    const after = list.at(-1) ?? all.at(-1)
    const next = after ? all[all.indexOf(after) + 1] : undefined
    const color = PALETTE[(api.statuses.length * 5) % PALETTE.length]
    await supabase.from('statuses').insert({
      board_id: boardId, name: 'Yeni durum', color, category,
      position: between(after?.position, next?.position),
    })
    await api.load()
  }

  return (
    <Modal onClose={onClose} label="Durumları düzenle">
      <h3 className="modal-title">Durumlar</h3>
      <p className="muted">Panodaki sütunlar. Grup, görevin aktif olup olmadığını ve ne zaman bittiğini belirler.</p>
      {grouped.map((g) => (
        <div key={g.key} className={`status-group lane-${g.key}`}>
          <div className="lane-label">{g.label}</div>
          {g.list.map((s, i) => (
            <StatusRow key={s.id} s={s} api={api} first={i === 0} last={i === g.list.length - 1}
              onMove={(dir) => move(g.list, i, dir)} />
          ))}
          <button className="quick-add" onClick={() => add(g.key)}>+ Durum ekle</button>
        </div>
      ))}
    </Modal>
  )
}
