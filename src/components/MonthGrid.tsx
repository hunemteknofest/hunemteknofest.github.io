import { useState, type ReactNode } from 'react'
import { toDayString, today } from '../lib/format'

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const monthFmt = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' })
const firstOfMonth = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1)

// Monday-first month grid; renderDay fills each day with its entries
export default function MonthGrid({ renderDay, extra }: { renderDay: (day: string) => ReactNode; extra?: ReactNode }) {
  const [cursor, setCursor] = useState(() => firstOfMonth())

  // Grid starts on the Monday on or before the 1st
  const start = new Date(cursor)
  start.setDate(1 - ((cursor.getDay() + 6) % 7))
  const days = Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return d
  })
  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1))
  const t0 = today()

  return (
    <>
      <div className="cal-head">
        <button className="btn ghost" onClick={() => shift(-1)} aria-label="Önceki ay">‹</button>
        <h3>{monthFmt.format(cursor)}</h3>
        <button className="btn ghost" onClick={() => shift(1)} aria-label="Sonraki ay">›</button>
        <button className="btn ghost" onClick={() => setCursor(firstOfMonth())}>Bugün</button>
        {extra}
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((w) => <div key={w} className="cal-wd">{w}</div>)}
        {days.map((d) => {
          const key = toDayString(d)
          return (
            <div key={key} className={`cal-day ${d.getMonth() !== cursor.getMonth() ? 'out' : ''} ${key === t0 ? 'today' : ''}`}>
              <span className="cal-num">{d.getDate()}</span>
              {renderDay(key)}
            </div>
          )
        })}
      </div>
    </>
  )
}
