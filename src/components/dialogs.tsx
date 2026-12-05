import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

type ConfirmOpts = { title: string; body?: string; confirmLabel?: string; danger?: boolean }
type ToastOpts = { action?: { label: string; run: () => void }; kind?: 'info' | 'error'; ms?: number }
type Toast = { id: number; msg: string } & ToastOpts

type Dialogs = {
  confirm: (o: ConfirmOpts) => Promise<boolean>
  toast: (msg: string, o?: ToastOpts) => void
}

const Ctx = createContext<Dialogs | null>(null)

function ConfirmBox({ o, done }: { o: ConfirmOpts; done: (v: boolean) => void }) {
  const okRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    okRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false) }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [done])
  return (
    <div className="overlay confirm-overlay" onMouseDown={(e) => e.target === e.currentTarget && done(false)}>
      <div className="confirm" role="alertdialog" aria-label={o.title}>
        <h3>{o.title}</h3>
        {o.body && <p>{o.body}</p>}
        <div className="confirm-actions">
          <button className="btn ghost" onClick={() => done(false)}>Vazgeç</button>
          <button ref={okRef} className={`btn ${o.danger ? 'danger' : ''}`} onClick={() => done(true)}>
            {o.confirmLabel ?? 'Tamam'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<{ o: ConfirmOpts; resolve: (v: boolean) => void } | null>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const seq = useRef(0)

  const confirm = useCallback((o: ConfirmOpts) => new Promise<boolean>((resolve) => setPending({ o, resolve })), [])

  const dismiss = useCallback((id: number) => setToasts((ts) => ts.filter((t) => t.id !== id)), [])

  const toast = useCallback((msg: string, o: ToastOpts = {}) => {
    const id = ++seq.current
    setToasts((ts) => [...ts.slice(-2), { id, msg, ...o }])
    setTimeout(() => dismiss(id), o.ms ?? (o.action ? 6000 : 3500))
  }, [dismiss])

  const done = useCallback((v: boolean) => {
    setPending((p) => { p?.resolve(v); return null })
  }, [])

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      {pending && <ConfirmBox o={pending.o} done={done} />}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind ?? 'info'}`}>
            <span>{t.msg}</span>
            {t.action && (
              <button onClick={() => { t.action!.run(); dismiss(t.id) }}>{t.action.label}</button>
            )}
            <button className="toast-x" aria-label="Kapat" onClick={() => dismiss(t.id)}>✕</button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useDialogs() {
  const v = useContext(Ctx)
  if (!v) throw new Error('DialogProvider missing')
  return v
}
