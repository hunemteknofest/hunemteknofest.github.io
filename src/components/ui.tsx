import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type KeyboardEvent } from 'react'
import type { Profile } from '../lib/types'
import { PALETTE } from '../lib/types'
import { displayName, initials } from '../lib/format'

// Pass a colour to CSS as --c (pills and columns tint themselves from it)
export const cv = (c?: string) => ({ '--c': c ?? '#8a96a8' }) as CSSProperties

// Stable colour per person, from their id
const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#22c55e', '#eab308', '#f97316', '#ec4899', '#a855f7']
function hashColor(id: string) {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length]
}

export function Avatar({ p, size = 24 }: { p?: Profile; size?: number }) {
  if (p?.avatar_url)
    return <img className="avatar" src={p.avatar_url} alt="" title={displayName(p)} width={size} height={size} loading="lazy" />
  return (
    <span className="avatar" title={displayName(p)}
      style={{ width: size, height: size, fontSize: size * 0.42, background: p ? hashColor(p.id) : '#cbd5e1' }}>
      {initials(p)}
    </span>
  )
}

export function AvatarStack({ people, max = 3 }: { people: (Profile | undefined)[]; max?: number }) {
  const shown = people.slice(0, max)
  return (
    <span className="avatar-stack">
      {shown.map((p, i) => <Avatar key={p?.id ?? i} p={p} size={22} />)}
      {people.length > max && <span className="avatar more">+{people.length - max}</span>}
    </span>
  )
}

function useOutsideClose(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    // Capture phase + stopPropagation: Escape closes only this popover, not the modal under it
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); close() }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, close])
  return ref
}

export type MenuItem = { label: string; onClick: () => void; danger?: boolean } | 'divider'

export function Menu({ items, trigger = '⋯', label = 'Seçenekler', align = 'right' }: {
  items: MenuItem[]; trigger?: ReactNode; label?: string; align?: 'left' | 'right'
}) {
  const [open, setOpen] = useState(false)
  const ref = useOutsideClose(open, () => setOpen(false))
  return (
    <div className="menu" ref={ref}>
      <button className="icon-btn" aria-label={label} title={label}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o) }}>{trigger}</button>
      {open && (
        <div className={`menu-pop ${align}`} role="menu">
          {items.map((it, i) => it === 'divider'
            ? <hr key={i} />
            : <button key={i} role="menuitem" className={it.danger ? 'danger' : ''}
                onClick={(e) => { e.stopPropagation(); setOpen(false); it.onClick() }}>{it.label}</button>)}
        </div>
      )}
    </div>
  )
}

export function Popover({ open, onClose, children, className = '' }: {
  open: boolean; onClose: () => void; children: ReactNode; className?: string
}) {
  const ref = useOutsideClose(open, onClose)
  if (!open) return null
  return <div ref={ref} className={`popover ${className}`} onClick={(e) => e.stopPropagation()}>{children}</div>
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="color-picker">
      {PALETTE.map((c) => (
        <button key={c} className={`swatch ${c === value ? 'on' : ''}`} style={{ background: c }}
          aria-label={c} onClick={() => onChange(c)} />
      ))}
      <label className="swatch custom" title="Özel renk" style={{ background: PALETTE.includes(value) ? undefined : value }}>
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  )
}

// Text that turns into an input on demand; commits on Enter or blur
export function InlineEdit({ value, onSave, editing, setEditing, className = '', placeholder }: {
  value: string; onSave: (v: string) => void; editing: boolean; setEditing: (b: boolean) => void
  className?: string; placeholder?: string
}) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value, editing])
  if (!editing) return <span className={className}>{value}</span>
  const commit = () => {
    setEditing(false)
    const v = draft.trim()
    if (v && v !== value) onSave(v)
  }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') commit()
    if (e.key === 'Escape') setEditing(false)
  }
  return (
    <input className={`inline-input ${className}`} value={draft} autoFocus placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={onKey}
      onClick={(e) => e.stopPropagation()} />
  )
}

// One-line "add something" field that stays open after each entry
export function QuickAdd({ label, placeholder, onAdd, className = '', startOpen = false, onClose }: {
  label: string; placeholder: string; onAdd: (v: string) => void | Promise<void>; className?: string
  startOpen?: boolean; onClose?: () => void
}) {
  const [open, setOpenRaw] = useState(startOpen)
  const setOpen = (o: boolean) => { setOpenRaw(o); if (!o) onClose?.() }
  const [v, setV] = useState('')
  if (!open) return <button className={`quick-add ${className}`} onClick={() => setOpen(true)}>+ {label}</button>
  const submit = async () => {
    const t = v.trim()
    if (!t) return setOpen(false)
    setV('')
    await onAdd(t)
  }
  return (
    <input className={`inline-input quick-input ${className}`} autoFocus value={v} placeholder={placeholder}
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') submit()
        if (e.key === 'Escape') { setV(''); setOpen(false) }
      }}
      onBlur={() => { if (!v.trim()) setOpen(false) }} />
  )
}

export function Modal({ onClose, children, wide = false, label }: {
  onClose: () => void; children: ReactNode; wide?: boolean; label: string
}) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'wide' : ''}`} role="dialog" aria-label={label}>
        <button className="icon-btn modal-close" aria-label="Kapat" onClick={onClose}>✕</button>
        {children}
      </div>
    </div>
  )
}
