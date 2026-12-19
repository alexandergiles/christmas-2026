import { ActivityStrip } from '../components/Chrome'
import { signal } from '@preact/signals'
import { useEffect } from 'preact/hooks'
import { AddItem } from '../components/AddItem'
import { ItemRow } from '../components/ItemRow'
import { go } from '../route'
import { byTime, house, items, range, today } from '../store'
import { dayNum, daysBetween, weekday, weekdayShort } from '../time'
import type { Item, Slot } from '../types'

const wideQuery = window.matchMedia('(min-width: 900px)')
const wide = signal(wideQuery.matches)
wideQuery.addEventListener('change', (e) => (wide.value = e.matches))

const SLOTS: { slot: Slot; label: string }[] = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'other', label: 'Plans' },
]

function cell(list: Item[], day: string, slot: Slot): Item[] {
  return list
    .filter((i) => {
      if (i.day !== day) return false
      if (slot === 'other') return i.kind === 'event' || i.kind === 'flight' || (i.kind === 'meal' && (i.slot === 'other' || !i.slot))
      return i.kind === 'meal' && i.slot === slot
    })
    .sort(byTime)
}

export function Week() {
  const days = daysBetween(range.value.start, range.value.end)
  const all = items.value
  // Mid-week, open on today rather than on days already past.
  useEffect(() => {
    if (today.value === range.value.start) return
    // After the shell's own scroll-to-top on view change, which runs later.
    const t = setTimeout(() => document.querySelector('.week-day.is-today, tr.is-today')?.scrollIntoView({ block: 'start' }), 0)
    return () => clearTimeout(t)
  }, [])
  return (
    <section class="view week" aria-labelledby="week-h">
      <div class="view-head">
        <h1 id="week-h">The week</h1>
        <Household />
      </div>
      <ActivityStrip />
      {wide.value ? (
        <div class="week-table-wrap">
          <table class="week-table">
            <thead>
              <tr>
                <th scope="col" class="wk-day-col">
                  Day
                </th>
                {SLOTS.map((s) => (
                  <th scope="col">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d} class={d === today.value ? 'is-today' : ''}>
                  <th scope="row" class="wk-day">
                    <DayLabel day={d} />
                  </th>
                  {SLOTS.map((s) => (
                    <td>
                      <ul class="rows rows-compact">
                        {cell(all, d, s.slot).map((i) => (
                          <ItemRow key={i.id} item={i} compact showTime={s.slot === 'other' || !!i.time} />
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <ol class="week-days">
          {days.map((d) => (
            <li key={d} class={`week-day${d === today.value ? ' is-today' : ''}${d.endsWith('-12-25') ? ' is-xmas' : ''}`}>
              <h2 class="week-day-h">
                <DayLabel day={d} />
              </h2>
              <dl class="week-slots">
                {SLOTS.map((s) => {
                  const list = cell(all, d, s.slot)
                  if (!list.length && s.slot === 'other') return null
                  return (
                    <div class="week-slot">
                      <dt>{s.label}</dt>
                      <dd>
                        {list.length ? (
                          <ul class="rows rows-compact">
                            {list.map((i) => (
                              <ItemRow key={i.id} item={i} compact showTime={s.slot === 'other' || !!i.time} />
                            ))}
                          </ul>
                        ) : (
                          <span class="none">—</span>
                        )}
                      </dd>
                    </div>
                  )
                })}
              </dl>
              <AddItem kind="day" label={`Add to ${weekday(d)}`} day={d} slot="dinner" />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function DayLabel({ day }: { day: string }) {
  const weather = house.value?.weather?.[day]
  return (
    <a class="day-label" href={`#/today/${day}`} onClick={(e) => (e.preventDefault(), go('today', day === today.value ? null : day))}>
      <span class="day-num">{dayNum(day)}</span>
      <span class="day-name">
        {day === today.value ? 'Today' : weekdayShort(day)}
        {day.endsWith('-12-25') && ' · Christmas'}
      </span>
      {weather && <span class="day-weather">{weather}</span>}
    </a>
  )
}

function Household() {
  const h = house.value
  if (!h?.people?.length) return null
  return (
    <details class="household">
      <summary>Who’s here</summary>
      <ul>
        {h.people.map((p) => (
          <li>
            <strong>{p.name}</strong>
            {p.note && <span> · {p.note}</span>}
          </li>
        ))}
      </ul>
      {h.local && <p>{h.local}</p>}
    </details>
  )
}
