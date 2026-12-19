// Everything is on the house clock: America/New_York.
export const TZ = 'America/New_York'

const partsFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Current house date (YYYY-MM-DD) and minutes since midnight. */
export function houseNow(at: number = Date.now()): { day: string; minutes: number } {
  const p = Object.fromEntries(partsFmt.formatToParts(at).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, minutes: Number(p.hour) * 60 + Number(p.minute) }
}

export function toMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm) return null
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm)
  if (!m) return null
  return Number(m[1]) * 60 + Number(m[2])
}

/** "16:05" -> "4:05p", "09:00" -> "9a", "12:30" -> "12:30p" */
export function fmtTime(hhmm: string | null | undefined): string {
  const mins = toMinutes(hhmm)
  if (mins == null) return ''
  const h24 = Math.floor(mins / 60)
  const m = mins % 60
  const suffix = h24 < 12 ? 'a' : 'p'
  const h = h24 % 12 === 0 ? 12 : h24 % 12
  return m === 0 ? `${h}${suffix}` : `${h}:${String(m).padStart(2, '0')}${suffix}`
}

/** Clock time of a millisecond timestamp, house-style: "2:14p". */
export function fmtClock(ms: number | null | undefined): string {
  if (ms == null) return ''
  const { minutes } = houseNow(ms)
  const h = String(Math.floor(minutes / 60)).padStart(2, '0')
  const m = String(minutes % 60).padStart(2, '0')
  return fmtTime(`${h}:${m}`)
}

/** "2:14p" today, "Sun 2:14p" otherwise. */
export function fmtStamp(ms: number | null | undefined, today: string): string {
  if (ms == null) return 'just now'
  const { day } = houseNow(ms)
  return day === today ? fmtClock(ms) : `${weekdayShort(day)} ${fmtClock(ms)}`
}

const DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}

export function weekday(day: string): string {
  return DOW[parseDay(day).getUTCDay()]
}

export function weekdayShort(day: string): string {
  return weekday(day).slice(0, 3)
}

/** "Saturday, Dec 19" */
export function fmtDayLong(day: string): string {
  const d = parseDay(day)
  return `${DOW[d.getUTCDay()]}, ${MON[d.getUTCMonth()]} ${d.getUTCDate()}`
}

/** "Dec 19" */
export function fmtMonthDay(day: string): string {
  const d = parseDay(day)
  return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`
}

/** "Mon 1/5" */
export function fmtDayShort(day: string): string {
  const d = parseDay(day)
  return `${DOW[d.getUTCDay()].slice(0, 3)} ${d.getUTCMonth() + 1}/${d.getUTCDate()}`
}

export function dayNum(day: string): number {
  return parseDay(day).getUTCDate()
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

export function daysBetween(start: string, end: string): string[] {
  const out: string[] = []
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d)
  return out
}

export function clampDay(day: string, start: string, end: string): string {
  return day < start ? start : day > end ? end : day
}

/** Parses loose user input ("4:30p", "4:30 pm", "16:30", "9a") to HH:MM, or null. */
export function parseTimeInput(raw: string): string | null {
  const s = raw.trim().toLowerCase().replace(/\s+/g, '').replace(/\./g, '')
  if (!s) return null
  const m = /^(\d{1,2})(?::?(\d{2}))?(a|am|p|pm)?$/.exec(s)
  if (!m) return null
  let h = Number(m[1])
  const min = m[2] ? Number(m[2]) : 0
  const ap = m[3]?.[0]
  if (min > 59) return null
  if (ap) {
    if (h < 1 || h > 12) return null
    if (ap === 'p' && h !== 12) h += 12
    if (ap === 'a' && h === 12) h = 0
  } else if (h > 23) return null
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`
}

export type When = { time: string | null; label: string | null; sortTime: string | null }

/**
 * One free-form time field. "4:30p" / "16:30" is an exact time. "a.m.", "p.m.",
 * "about 2p" and "1:30–2p" keep the wording as a label and sort by the first time.
 * Returns null when nothing usable is in it.
 */
export function parseWhen(raw: string): When | null {
  const s = raw.trim()
  if (!s) return { time: null, label: null, sortTime: null }
  const exact = parseTimeInput(s)
  if (exact) return { time: exact, label: null, sortTime: exact }
  const low = s.toLowerCase().replace(/\s+/g, '')
  if (/^(am|a\.m\.?|morning)$/.test(low)) return { time: null, label: 'a.m.', sortTime: '09:00' }
  if (/^(pm|p\.m\.?|afternoon)$/.test(low)) return { time: null, label: 'p.m.', sortTime: '15:00' }
  if (/^(evening|tonight)$/.test(low)) return { time: null, label: 'evening', sortTime: '19:00' }
  const tokens = [...s.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(a\.?m?\.?|p\.?m?\.?)?(?![\d°])/gi)]
  if (!tokens.length) return null
  const suffix = [...tokens].reverse().find((t) => t[3])?.[3]
  const first = tokens[0]
  const firstText = `${first[1]}${first[2] ? ':' + first[2] : ''}${first[3] ?? suffix ?? ''}`
  const t = parseTimeInput(firstText)
  if (!t) return null
  return { time: t, label: s, sortTime: t }
}
