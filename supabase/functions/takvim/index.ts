// Calendar feed (.ics) for Google/Apple/Outlook subscriptions.
// GET /functions/v1/takvim?t=<token>&k=ben|hepsi
// No login: calendar apps cannot send one. The secret token picks the member.

const SITE = 'https://hunemteknofest.github.io/'
const API = Deno.env.get('SUPABASE_URL')!
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

type FeedTask = {
  id: string; title: string; description: string | null; board_id: string
  due_date: string | null; completed_at: string | null
  space: string; board: string; status: string; category: string; people: string | null
  dates: { id: string; label: string; date: string }[]
}

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

// Lines longer than 75 bytes are folded (RFC 5545), without splitting a character
const enc = new TextEncoder()
function fold(line: string) {
  const out: string[] = []
  let cur = ''
  let bytes = 0
  for (const ch of line) {
    const n = enc.encode(ch).length
    if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0 }
    cur += ch
    bytes += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

const ymd = (d: string) => d.slice(0, 10).replace(/-/g, '')
const nextDay = (d: string) => {
  const x = new Date(`${d.slice(0, 10)}T00:00:00Z`)
  x.setUTCDate(x.getUTCDate() + 1)
  return x.toISOString().slice(0, 10)
}

function event(uid: string, day: string, summary: string, desc: string, url: string, stamp: string) {
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@hunemteknofest`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(day)}`,
    `DTEND;VALUE=DATE:${ymd(nextDay(day))}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(desc)}`,
    `URL:${url}`,
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ]
}

Deno.serve(async (req) => {
  const q = new URL(req.url).searchParams
  const token = q.get('t') ?? ''
  const mine = q.get('k') !== 'hepsi'
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token))
    return new Response('Geçersiz takvim linki.', { status: 404 })

  const r = await fetch(`${API}/rest/v1/rpc/calendar_feed`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: token, p_mine: mine }),
  })
  if (!r.ok) return new Response('Takvim şu an alınamadı.', { status: 502 })
  const tasks = (await r.json()) as FeedTask[] | null
  if (!tasks) return new Response('Bu takvim linki geçersiz ya da yenilenmiş.', { status: 404 })

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//HUNEM//Gorev Takip//TR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${mine ? 'HÜNEM · Bana atananlar' : 'HÜNEM · Bütün proje'}`,
    'X-WR-TIMEZONE:Europe/Istanbul',
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]

  for (const t of tasks) {
    const url = `${SITE}#/board/${t.board_id}?gorev=${t.id}`
    const done = t.category === 'done'
    const info = [
      `${t.space} / ${t.board} · ${t.status}`,
      t.people ? `Kişiler: ${t.people}` : '',
      t.description ?? '',
      url,
    ].filter(Boolean).join('\n\n')

    // Same rule as the site's calendar: finished tasks on the day they were finished
    const day = (done && t.completed_at) || t.due_date
    if (day) lines.push(...event(t.id, day, `${done ? '✓ ' : ''}[${t.space}] ${t.title}`, info, url, stamp))
    for (const d of t.dates)
      lines.push(...event(d.id, d.date, `[${t.space}] ${d.label}: ${t.title}`, info, url, stamp))
  }
  lines.push('END:VCALENDAR')

  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="hunem.ics"',
      'Cache-Control': 'no-cache',
    },
  })
})
