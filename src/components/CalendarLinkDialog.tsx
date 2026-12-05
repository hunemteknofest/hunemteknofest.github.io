import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useDialogs } from './dialogs'
import { Modal } from './ui'

const FEED = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/takvim`
const KINDS = [
  { k: 'ben', name: 'Bana atananlar', note: 'Yalnız sana atanan görevler' },
  { k: 'hepsi', name: 'Bütün proje', note: 'Bütün alanlardaki bütün görevler' },
]

// Secret subscription links for Google/Apple/Outlook calendars
export default function CalendarLinkDialog({ onClose }: { onClose: () => void }) {
  const { confirm, toast } = useDialogs()
  const [token, setToken] = useState<string | null>(null)

  const load = async (reset = false) => {
    const { data, error } = await supabase.rpc('my_calendar_token', { p_reset: reset })
    if (error) return toast(error.message, { kind: 'error' })
    setToken(data as string)
    if (reset) toast('Yeni link oluşturuldu. Eski link artık çalışmıyor.')
  }
  useEffect(() => { load() }, [])

  const https = (k: string) => `${FEED}?t=${token}&k=${k}`
  const webcal = (k: string) => https(k).replace(/^https:/, 'webcal:')
  const google = (k: string) => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal(k))}`

  const copy = async (k: string) => {
    await navigator.clipboard.writeText(https(k))
    toast('Link kopyalandı.')
  }
  const reset = async () => {
    const ok = await confirm({
      title: 'Link yenilensin mi?',
      body: 'Eski linkler çalışmaz olur. Takvimine eklediysen yeni linkle tekrar eklemen gerekir.',
      confirmLabel: 'Yenile', danger: true,
    })
    if (ok) load(true)
  }

  return (
    <Modal onClose={onClose} label="Takvime ekle">
      <h3 className="modal-title">Takvime ekle</h3>
      <p className="muted cal-link-note">
        Görevler kendi takviminde planlanan bitiş tarihlerinde görünür. Görev ekleyince ya da tarihini değiştirince
        takvim kendiliğinden güncellenir. Google takvimi birkaç saatte bir yenilediği için değişiklik hemen gelmeyebilir.
      </p>
      {token === null ? <div className="sk sk-card" /> : (
        <ul className="cal-link-list">
          {KINDS.map(({ k, name, note }) => (
            <li key={k}>
              <div className="cal-link-main">
                <b>{name}</b>
                <span className="muted">{note}</span>
              </div>
              <div className="cal-link-actions">
                <a className="btn sm" href={google(k)} target="_blank" rel="noreferrer">Google Takvim'e ekle</a>
                <button className="btn sm ghost" onClick={() => copy(k)}>Linki kopyala</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="cal-link-foot muted">
        Başka bir takvim (iPhone, Outlook) kullanıyorsan linki kopyala, takviminde "URL ile abone ol" ya da
        "İnternetten takvim ekle" bölümüne yapıştır. Dosya indirip içe aktarma; o zaman takvim güncellenmez.
      </p>
      <p className="cal-link-foot muted">
        Bu linkler sana özel, başkasıyla paylaşma. Yanlışlıkla paylaştıysan{' '}
        <button className="cal-link-reset" onClick={reset}>linki yenile</button>.
      </p>
    </Modal>
  )
}
