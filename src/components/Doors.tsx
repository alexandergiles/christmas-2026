import { items, isOverdue, range, today } from '../store'
import { dayNum, daysBetween, weekdayShort } from '../time'

/**
 * The advent board: eight numbered doors, one per day. The selected day's
 * door stands open. Doors are real buttons; the board is the day switcher.
 */
export function Doors({ selected, onPick }: { selected: string; onPick: (day: string) => void }) {
  const days = daysBetween(range.value.start, range.value.end)
  const t = today.value
  const all = items.value
  return (
    <nav class="doors" aria-label="Days">
      <ol class="doors-grid">
        {days.map((d) => {
          const isSel = d === selected
          const isToday = d === t
          const xmas = d.endsWith('-12-25')
          const past = d < t
          const late = all.filter((i) => i.day === d && isOverdue(i)).length
          const label = isToday ? 'today' : xmas ? 'Christmas' : weekdayShort(d)
          return (
            <li>
              <button
                type="button"
                class={`door${isSel ? ' is-open' : ''}${xmas ? ' is-xmas' : ''}${past ? ' is-past' : ''}${isToday ? ' is-today' : ''}`}
                aria-current={isSel ? 'true' : undefined}
                aria-label={`${weekdayShort(d)} ${dayNum(d)}${isToday ? ', today' : ''}${xmas ? ', Christmas' : ''}${late ? `, ${late} overdue` : ''}`}
                onClick={() => onPick(d)}
              >
                <span class="door-inside" aria-hidden="true">
                  <span class="door-n">{dayNum(d)}</span>
                  {/* the open leaf covers the right edge: keep this label short */}
                  <span class="door-w">{isToday ? 'today' : weekdayShort(d)}</span>
                </span>
                <span class="door-leaf" aria-hidden="true">
                  <span class="door-n">{dayNum(d)}</span>
                  {xmas && !isToday ? (
                    <span class="door-w">
                      <span class="w-long">Christmas</span>
                      <span class="w-short">{weekdayShort(d)}</span>
                    </span>
                  ) : (
                    <span class="door-w">{label}</span>
                  )}
                  {late > 0 && <span class="door-late">{late}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
