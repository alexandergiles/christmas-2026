import { useState } from 'preact/hooks'
import { AddItem } from '../components/AddItem'
import { ActivityStrip } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { ItemRow, timeText } from '../components/ItemRow'
import { go } from '../route'
import { byTime, house, isOpen, isOverdue, items, minutesOf, now, orders, shiftDay, today } from '../store'
import { fmtMonthDay, toMinutes, weekday, weekdayShort } from '../time'
import type { Item } from '../types'
import { RunOfShow, XMAS } from './Christmas'

const DAY_KINDS = new Set(['task', 'meal', 'event', 'flight'])

export function Today({ day }: { day: string }) {
  const isToday = day === today.value
  const n = now.value
  const all = items.value
  const ofDay = all.filter((i) => i.day === day && DAY_KINDS.has(i.kind)).sort(byTime)
  const earlierOverdue = isToday
    ? all
        .filter((i) => i.kind === 'task' && i.day && i.day < day && isOverdue(i))
        .sort((a, b) => (a.day! < b.day! ? -1 : a.day! > b.day! ? 1 : byTime(a, b)))
    : []

  const timed = ofDay.filter((i) => toMinutes(i.time) != null || toMinutes(i.sortTime) != null)
  const anytime = ofDay.filter((i) => !timed.includes(i))
  const morning = timed.filter((i) => minutesOf(i) < 12 * 60)
  const afternoon = timed.filter((i) => minutesOf(i) >= 12 * 60 && minutesOf(i) < 17 * 60)
  const tonight = timed.filter((i) => minutesOf(i) >= 17 * 60)

  // The next open timed thing today.
  const next = isToday ? timed.find((i) => isOpen(i) && minutesOf(i) >= n.minutes) : undefined

  // Count what can actually be "done": tasks and meals, not flights or games.
  const countable = ofDay.filter((i) => i.kind === 'task' || i.kind === 'meal')
  const doneCount = countable.filter((i) => i.status === 'done').length
  const weather = house.value?.weather?.[day]
  const dayOrders = orders.value.filter((o) => o.placeDay === day || o.arrivesDay === day)
  const isXmas = day === XMAS
  const swipe = useSwipe((dir) => {
    const d = shiftDay(day, dir)
    if (d !== day) go('today', d === today.value ? null : d)
  })

  return (
    <section class="view today" aria-labelledby="day-h" {...swipe}>
      <div class="day-head">
        <h1 id="day-h">
          {isXmas ? 'Christmas Day' : weekday(day)}{' '}
          <span class="day-date">{isXmas ? `${weekdayShort(day)} ${fmtMonthDay(day)}` : fmtMonthDay(day)}</span>
        </h1>
        <p class="day-sub">
          {countable.length > 0 && (
            <span>
              {doneCount} of {countable.length} done
            </span>
          )}
          {weather && <span class="weather">{weather}</span>}
        </p>
      </div>
      <ActivityStrip />

      {earlierOverdue.length > 0 && <Overdue list={earlierOverdue} />}

      {isXmas && <RunOfShow embedded />}

      <Group title={isToday ? 'This morning' : 'Morning'} items={morning} next={next} />
      <Group title={isToday ? 'This afternoon' : 'Afternoon'} items={afternoon} next={next} />
      <Group title={isToday ? 'Tonight' : 'Evening'} items={tonight} next={next} />
      <Group title={isToday ? 'Anytime today' : 'Anytime'} items={anytime} />

      {dayOrders.length > 0 && (
        <div class="group">
          <h2 class="group-h">Orders</h2>
          <ul class="links">
            {dayOrders.map((o) => (
              <li key={o.id}>
                <a class="link-row" href="#/groceries">
                  <span class="link-title">{o.name}</span>
                  <span class="link-meta">
                    {o.placeDay === day && `Place: ${o.place}`}
                    {o.placeDay === day && o.arrivesDay === day && ' · '}
                    {o.arrivesDay === day && `${o.how === 'Delivery' ? 'Arrives' : 'Get it'}: ${o.arrives}`}
                  </span>
                  <Icon name="chevR" size={18} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {ofDay.length === 0 && earlierOverdue.length === 0 && !isXmas && (
        <p class="empty">Nothing on {weekday(day)} yet. Add a task, meal or event below.</p>
      )}

      <div class="group">
        <AddItem kind="day" label={`Add to ${isXmas ? 'Christmas Day' : weekday(day)}`} day={day} primary />
      </div>
    </section>
  )
}

/** Earlier unfinished tasks: one line until asked for. */
function Overdue({ list }: { list: Item[] }) {
  const [open, setOpen] = useState(list.length <= 2)
  return (
    <div class="group group-overdue">
      <button type="button" class="overdue-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span class="flag flag-overdue">{list.length}</span>
        <span>{list.length === 1 ? 'task' : 'tasks'} overdue from earlier days</span>
        <span class="overdue-act">{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <ul class="rows rows-timed">
          {list.map((i) => (
            <ItemRow key={i.id} item={i} lead={`${weekdayShort(i.day!)}\n${timeText(i)}`.trim()} />
          ))}
        </ul>
      )}
    </div>
  )
}

function Group({ title, items: list, next }: { title: string; items: Item[]; next?: Item }) {
  if (!list.length) return null
  return (
    <div class="group">
      <h2 class="group-h">{title}</h2>
      <ul class="rows rows-timed">
        {list.map((i) => (
          <ItemRow key={i.id} item={i} lead={timeText(i) || '—'} next={next?.id === i.id ? 'Next' : undefined} />
        ))}
      </ul>
    </div>
  )
}

/** Horizontal swipe on the day moves to the previous or next day. */
function useSwipe(onSwipe: (dir: -1 | 1) => void) {
  const [start] = useState(() => ({ x: 0, y: 0, t: 0 }))
  return {
    onTouchStart: (e: TouchEvent) => {
      const t = e.touches[0]
      start.x = t.clientX
      start.y = t.clientY
      start.t = Date.now()
    },
    onTouchEnd: (e: TouchEvent) => {
      const t = e.changedTouches[0]
      const dx = t.clientX - start.x
      const dy = t.clientY - start.y
      if (Date.now() - start.t > 600 || Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return
      if ((e.target as HTMLElement).closest('input, textarea, select, .chips, .row.is-open')) return
      onSwipe(dx < 0 ? 1 : -1)
    },
  }
}
