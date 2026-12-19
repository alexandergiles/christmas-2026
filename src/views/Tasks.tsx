import { ActivityStrip } from '../components/Chrome'
import { signal } from '@preact/signals'
import { AddItem } from '../components/AddItem'
import { ItemRow, timeText } from '../components/ItemRow'
import { byTime, hosts, isOpen, isOverdue, itemsOf, ownerMatches, today } from '../store'
import { fmtDayShort, weekdayShort } from '../time'
import type { Item } from '../types'

type OwnerFilter = string // 'all' | 'TBD' | 'other' | 'host:<name>'
type StatusFilter = 'open' | 'done' | 'all'

const ownerF = signal<OwnerFilter>('all')
const statusF = signal<StatusFilter>('open')

function ownerOptions(): { id: OwnerFilter; label: string }[] {
  return [
    { id: 'all', label: 'Everyone' },
    { id: 'TBD', label: 'No one yet' },
    ...hosts.value.map((h) => ({ id: `host:${h}`, label: h })),
    { id: 'other', label: 'Others' },
  ]
}
const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: 'open', label: 'To do' },
  { id: 'done', label: 'Done' },
  { id: 'all', label: 'All' },
]

function byDue(a: Item, b: Item) {
  const da = a.day ?? '9999'
  const db = b.day ?? '9999'
  return da < db ? -1 : da > db ? 1 : byTime(a, b)
}

export function Tasks() {
  const all = itemsOf('task')
  const list = all
    .filter((t) => ownerMatches(t.owner, ownerF.value))
    .filter((t) => (statusF.value === 'all' ? true : statusF.value === 'open' ? isOpen(t) : !isOpen(t)))
    .sort(byDue)
  const overdue = list.filter(isOverdue)
  const rest = list.filter((t) => !isOverdue(t))
  const groups = new Map<string, Item[]>()
  for (const t of rest) {
    const k = t.day ?? ''
    groups.set(k, [...(groups.get(k) ?? []), t])
  }
  const openCount = all.filter(isOpen).length
  const overdueAll = all.filter(isOverdue).length

  return (
    <section class="view tasks" aria-labelledby="tasks-h">
      <div class="view-head">
        <h1 id="tasks-h">Tasks</h1>
        <p class="view-sub">
          {openCount} to do{overdueAll > 0 && <span class="flag flag-overdue">{overdueAll} overdue</span>}
        </p>
      </div>
      <ActivityStrip />
      <div class="filters">
        <Seg label="Who" options={ownerOptions()} value={ownerF.value} onChange={(v) => (ownerF.value = v)} />
        <Seg label="Show" options={STATUSES} value={statusF.value} onChange={(v) => (statusF.value = v)} />
      </div>

      <div class="group">
        <AddItem kind="task" label="Add a task" day={today.value} primary />
      </div>

      {overdue.length > 0 && (
        <div class="group group-overdue">
          <h2 class="group-h">Overdue</h2>
          <ul class="rows">
            {overdue.map((t) => (
              <ItemRow key={t.id} item={t} lead={`${t.day ? weekdayShort(t.day) : ''}\n${timeText(t)}`.trim() || '—'} />
            ))}
          </ul>
        </div>
      )}
      {[...groups.entries()].map(([day, ts]) => (
        <div class="group" key={day}>
          <h2 class="group-h">{day ? (day === today.value ? `Today · ${fmtDayShort(day)}` : fmtDayShort(day)) : 'No day'}</h2>
          <ul class="rows">
            {ts.map((t) => (
              <ItemRow key={t.id} item={t} lead={timeText(t) || '—'} />
            ))}
          </ul>
        </div>
      ))}
      {list.length === 0 && (
        <p class="empty">
          {statusF.value === 'open' ? 'Nothing left to do here. ' : 'No tasks match. '}
          <button type="button" class="link-btn" onClick={() => ((ownerF.value = 'all'), (statusF.value = 'all'))}>
            Show all tasks
          </button>
        </p>
      )}
    </section>
  )
}

export function Seg<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { id: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div class="chips chips-wrap" role="group" aria-label={label}>
      <span class="chips-label" aria-hidden="true">
        {label}
      </span>
      {options.map((o) => (
        <button type="button" class={`chip${o.id === value ? ' on' : ''}`} aria-pressed={o.id === value} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
