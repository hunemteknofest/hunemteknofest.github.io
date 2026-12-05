import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspace'
import { displayName } from '../lib/format'
import type { Board, Space } from '../lib/types'
import { PALETTE } from '../lib/types'
import { useDialogs } from './dialogs'
import { Avatar, ColorPicker, InlineEdit, Menu, Popover, QuickAdd } from './ui'

const COLLAPSE_KEY = 'gt-collapsed'

function SpaceBlock({ space, boards }: { space: Space; boards: Board[] }) {
  const { reload } = useWorkspace()
  const navigate = useNavigate()
  const { confirm } = useDialogs()
  const [collapsed, setCollapsed] = useState<boolean>(
    () => JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? '{}')[space.id] ?? false)
  const [renaming, setRenaming] = useState(false)
  const [coloring, setColoring] = useState(false)
  const [adding, setAdding] = useState(false)
  const [renamingBoard, setRenamingBoard] = useState<string | null>(null)

  function toggle() {
    const all = JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? '{}')
    all[space.id] = !collapsed
    localStorage.setItem(COLLAPSE_KEY, JSON.stringify(all))
    setCollapsed(!collapsed)
  }

  async function patchSpace(patch: Partial<Space>) {
    await supabase.from('spaces').update(patch).eq('id', space.id)
    reload()
  }

  async function removeSpace() {
    if (!await confirm({ title: `"${space.name}" alanı silinsin mi?`, body: `İçindeki ${boards.length} pano ve tüm görevler de silinir. Bu geri alınamaz.`, confirmLabel: 'Alanı sil', danger: true })) return
    await supabase.from('spaces').delete().eq('id', space.id)
    await reload()
    navigate('/')
  }

  async function addBoard(name: string) {
    const position = (boards.at(-1)?.position ?? 0) + 1
    const { data } = await supabase.from('boards').insert({ space_id: space.id, name, position }).select().single()
    setAdding(false)
    await reload()
    if (data) navigate(`/board/${data.id}`)
  }

  async function renameBoard(b: Board, name: string) {
    await supabase.from('boards').update({ name }).eq('id', b.id)
    reload()
  }

  async function removeBoard(b: Board) {
    if (!await confirm({ title: `"${b.name}" panosu silinsin mi?`, body: 'İçindeki tüm görevler de silinir. Bu geri alınamaz.', confirmLabel: 'Panoyu sil', danger: true })) return
    await supabase.from('boards').delete().eq('id', b.id)
    await reload()
    navigate('/')
  }

  return (
    <div className="space">
      <div className="space-row">
        <button className="chev" aria-label={collapsed ? 'Aç' : 'Kapat'} onClick={toggle}>
          <span className={collapsed ? '' : 'open'}>▸</span>
        </button>
        <span className="space-dot" style={{ background: space.color }} />
        <InlineEdit value={space.name} editing={renaming} setEditing={setRenaming}
          className="space-name" onSave={(name) => patchSpace({ name })} />
        <div className="row-actions">
          <button className="icon-btn" title="Pano ekle" aria-label="Pano ekle"
            onClick={() => { setAdding(true); if (collapsed) toggle() }}>+</button>
          <Menu items={[
            { label: 'Yeniden adlandır', onClick: () => setRenaming(true) },
            { label: 'Rengi değiştir', onClick: () => setColoring(true) },
            'divider',
            { label: 'Alanı sil', onClick: removeSpace, danger: true },
          ]} />
        </div>
        <Popover open={coloring} onClose={() => setColoring(false)} className="side-pop">
          <ColorPicker value={space.color} onChange={(color) => { patchSpace({ color }); setColoring(false) }} />
        </Popover>
      </div>
      {!collapsed && (
        <div className="board-list">
          {boards.map((b) => (
            <div key={b.id} className="board-row">
              {renamingBoard === b.id
                ? <InlineEdit value={b.name} editing setEditing={() => setRenamingBoard(null)}
                    onSave={(n) => renameBoard(b, n)} />
                : <NavLink to={`/board/${b.id}`} className="board-link">{b.name}</NavLink>}
              <div className="row-actions">
                <Menu items={[
                  { label: 'Yeniden adlandır', onClick: () => setRenamingBoard(b.id) },
                  'divider',
                  { label: 'Panoyu sil', onClick: () => removeBoard(b), danger: true },
                ]} />
              </div>
            </div>
          ))}
          {adding && <QuickAdd label="Pano" placeholder="Pano adı, Enter" onAdd={addBoard} startOpen onClose={() => setAdding(false)} />}
          {!adding && boards.length === 0 && (
            <button className="quick-add" onClick={() => setAdding(true)}>+ İlk panoyu ekle</button>
          )}
        </div>
      )}
    </div>
  )
}

export default function Sidebar() {
  const { spaces, boards, pending, reload, me, profileById } = useWorkspace()

  async function addSpace(name: string) {
    const position = (spaces.at(-1)?.position ?? 0) + 1
    const color = PALETTE[(spaces.length * 3 + 3) % PALETTE.length]
    await supabase.from('spaces').insert({ name, position, color })
    reload()
  }

  const profile = profileById(me)
  // On phones the sidebar folds into a top bar; any navigation closes it
  const [open, setOpen] = useState(false)
  const location = useLocation()
  useEffect(() => setOpen(false), [location.pathname])

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <button className="burger" aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} aria-expanded={open}
        onClick={() => setOpen(!open)}>{open ? '✕' : '☰'}</button>
      <NavLink to="/" className="brand">
        <img src="./hacettepe.png" alt="" width="26" height="39" />
        <span className="brand-text"><b>HÜNEM</b><small>Görev Takip</small></span>
      </NavLink>
      <nav className="side-nav">
        <NavLink to="/takvim" className="side-link">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" />
          </svg>
          Proje takvimi
        </NavLink>
        <NavLink to="/uyeler" className="side-link">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <circle cx="6" cy="5.5" r="2.5" /><path d="M1.5 14c.4-2.6 2.2-4 4.5-4s4.1 1.4 4.5 4" />
            <circle cx="11.5" cy="5" r="2" /><path d="M11 9.6c1.9 0 3.2 1.2 3.5 3.4" />
          </svg>
          Proje üyeleri
          {pending.length > 0 && <span className="side-badge" title="Bekleyen başvuru">{pending.length}</span>}
        </NavLink>
      </nav>
      <div className="side-label">Alanlar</div>
      <nav className="spaces">
        {spaces.map((s) => (
          <SpaceBlock key={s.id} space={s} boards={boards.filter((b) => b.space_id === s.id)} />
        ))}
        <QuickAdd label="Alan ekle" placeholder="Alan adı (ör. Nötronik), Enter" onAdd={addSpace} />
      </nav>
      <div className="side-foot">
        <NavLink to="/hesap" className="me">
          <Avatar p={profile} size={28} />
          <span>{displayName(profile)}</span>
        </NavLink>
        <button className="logout" onClick={() => supabase.auth.signOut()}>Çıkış</button>
      </div>
    </aside>
  )
}
