import type { StageKey } from './types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function parts(iso: string): [number, number, number] {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return [y, m, d]
}

/** The late rule (R34): open and past its close date. Dates are plain YYYY-MM-DD strings. */
export function isLate(stage: StageKey, closeDate: string | null, today: string): boolean {
  return !['won', 'lost'].includes(stage) && closeDate !== null && closeDate < today
}

export function isOverdue(followUpDate: string, today: string): boolean {
  return followUpDate < today
}

/** 9 Dec, or 9 Dec 2027 when it isn't the current year. */
export function formatDate(iso: string | null, today: string): string {
  if (!iso) return ''
  const [y, m, d] = parts(iso)
  const base = `${d} ${MONTHS[m - 1]}`
  return y === parts(today)[0] ? base : `${base} ${y}`
}

/** "Wednesday, 23 December" */
export function formatLongDate(iso: string): string {
  const [y, m, d] = parts(iso)
  const weekday = DAYS_LONG[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${weekday}, ${d} ${MONTHS_LONG[m - 1]}`
}

export function monthName(key: string): string {
  return MONTHS_LONG[parts(key + '-01')[1] - 1]
}

/** Short axis label for a month key: "Jun". The tooltip and the subtitle carry the year. */
export function monthLabel(key: string): string {
  return MONTHS[parts(key + '-01')[1] - 1]
}

export function monthLabelLong(key: string): string {
  const [y, m] = parts(key + '-01')
  return `${MONTHS_LONG[m - 1]} ${y}`
}

function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = parts(iso)
  const dt = new Date(Date.UTC(y, m - 1, d + n))
  return dt.toISOString().slice(0, 10)
}

/** "Today, 09:14", "Yesterday, 16:00", "15 Dec, 11:00". Times are shown in local time. */
export function formatWhen(isoUtc: string, today: string): string {
  const d = new Date(isoUtc)
  const day = localDateKey(d)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (day === today) return `Today, ${time}`
  if (day === addDays(today, -1)) return `Yesterday, ${time}`
  return `${formatDate(day, today)}, ${time}`
}

/** For narrow lists: "Today, 09:14", "Yesterday", "15 Dec". */
export function formatWhenShort(isoUtc: string, today: string): string {
  const full = formatWhen(isoUtc, today)
  return full.startsWith('Today') ? full : full.split(',')[0]
}

/** Value for a datetime-local input, from a UTC timestamp. */
export function toLocalInput(isoUtc: string): string {
  const d = new Date(isoUtc)
  return `${localDateKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export function nowLocalInput(): string {
  return toLocalInput(new Date().toISOString())
}

/** A datetime-local value (local time) to a UTC ISO string. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString()
}
