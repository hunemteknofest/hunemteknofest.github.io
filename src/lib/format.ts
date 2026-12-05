const dayFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' })
const fullFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

// "2026-12-20" -> local date (avoids the UTC shift of new Date(str))
export function parseDay(s: string) {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function toDayString(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const today = () => toDayString(new Date())
export const shortDate = (s: string) => dayFmt.format(parseDay(s))
export const longDate = (s: string) => fullFmt.format(parseDay(s))

export const displayName = (p?: { username: string; full_name: string | null }) =>
  p ? p.full_name || p.username : '?'

export function initials(p?: { username: string; full_name: string | null }) {
  const n = displayName(p).trim()
  const parts = n.split(/\s+/)
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : n.slice(0, 2)).toLocaleUpperCase('tr')
}

// Position between two neighbours, for ordering without renumbering
export function between(prev?: number, next?: number) {
  if (prev !== undefined && next !== undefined) return (prev + next) / 2
  if (prev !== undefined) return prev + 1
  if (next !== undefined) return next - 1
  return 1
}

// "5 dk önce", "dün", "3 gün önce"; older than a week shows the date
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return 'Hiç'
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60e3)
  if (min < 15) return 'Az önce'
  if (min < 60) return `${min} dk önce`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} saat önce`
  const d = Math.round(h / 24)
  if (d === 1) return 'Dün'
  if (d < 7) return `${d} gün önce`
  return longDate(iso.slice(0, 10))
}
