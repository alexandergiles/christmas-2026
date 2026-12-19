import { useEffect, useId, useRef, useState } from 'preact/hooks'
import { addRequest } from '../route'
import { addItem, deleteItem, formsOpen, itemById, me, notify, orders } from '../store'
import { fmtDayShort, fmtTime, parseWhen } from '../time'
import type { Kind, NewItem, Slot } from '../types'
import { Icon } from './Icon'
import { OwnerPicker } from './Owner'

interface Props {
  /** What gets created. "day" lets the person pick task, meal or event. */
  kind: Kind | 'day'
  label: string
  day?: string | null
  orderId?: string
  group?: string | null
  slot?: Slot
  /** Opens when the floating Add button is pressed. One per view. */
  primary?: boolean
}

type DayKind = 'task' | 'meal' | 'event'

export function AddItem({ kind, label, day = null, orderId, group = null, slot, primary }: Props) {
  const [open, setOpen] = useState(false)
  const uid = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const seenReq = useRef(addRequest.peek())
  const [title, setTitle] = useState('')
  const [time, setTime] = useState('')
  const [owner, setOwner] = useState(me.value?.name ?? 'TBD')
  const [rec, setRec] = useState('')
  const [dayKind, setDayKind] = useState<DayKind>(slot && slot !== 'other' ? 'meal' : 'task')
  const [mealSlot, setMealSlot] = useState<Slot>(slot ?? 'dinner')
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const refocus = useRef(false)
  const scrollBehavior = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth')

  useEffect(() => {
    if (!open) return
    formsOpen.value++
    return () => void formsOpen.value--
  }, [open])

  useEffect(() => {
    if (!open && refocus.current) {
      refocus.current = false
      opener.current?.focus()
    }
    if (open) {
      input.current?.focus({ preventScroll: true })
      formRef.current?.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
    }
  }, [open])

  const req = addRequest.value
  useEffect(() => {
    if (!primary || req === seenReq.current) return
    seenReq.current = req
    if (open) {
      input.current?.focus({ preventScroll: true })
      formRef.current?.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
    } else setOpen(true)
  }, [req, primary])

  const effective: Kind = kind === 'day' ? dayKind : kind
  const timed = effective === 'task' || effective === 'event' || effective === 'meal' || effective === 'step'

  const reset = () => {
    setTitle('')
    setTime('')
    setRec('')
    setErr('')
  }

  const save = (): boolean => {
    const t = title.trim()
    if (!t) return false
    const w = timed ? parseWhen(time) : { time: null, label: null, sortTime: null }
    if (!w) {
      setErr('Try a time like 4:30p, 16:30, a.m. or about 2p.')
      return false
    }
    const data: NewItem = { kind: effective, title: t }
    if (timed) {
      data.time = w.time
      data.timeLabel = w.label
      data.sortTime = w.sortTime
    }
    if (effective === 'task' || effective === 'event' || effective === 'meal') data.day = day
    if (effective === 'task') data.owner = owner
    if (effective === 'event') data.slot = 'other'
    if (effective === 'meal') {
      data.slot = mealSlot
      if (!w.sortTime) data.sortTime = { breakfast: '08:30', lunch: '12:30', dinner: '18:30', other: null }[mealSlot]
    }
    if (effective === 'step') data.day = '2026-12-25'
    if (effective === 'grocery') {
      data.orderId = orderId ?? orders.value[0]?.id ?? null
      data.group = group
    }
    if (effective === 'decision') data.recommendation = rec.trim() || null
    const id = addItem(data)
    const where = [
      data.day && effective !== 'step' ? fmtDayShort(data.day) : '',
      w.label ?? (w.time ? fmtTime(w.time) : ''),
      effective === 'grocery' ? orders.value.find((o) => o.id === data.orderId)?.name ?? '' : '',
    ]
      .filter(Boolean)
      .join(' ')
    notify(`Added “${t.length > 28 ? t.slice(0, 27) + '…' : t}”${where ? ` · ${where}` : ''}`, () => {
      const it = itemById(id)
      if (it) deleteItem(it)
    })
    reset()
    return true
  }

  const submit = (e: Event) => {
    e.preventDefault()
    // Stay open for the next one; grocery lines come in runs.
    if (save()) input.current?.focus()
  }

  if (!open) {
    return (
      <button ref={opener} type="button" class="add-open" onClick={() => setOpen(true)}>
        <Icon name="plus" size={20} />
        {label}
      </button>
    )
  }

  return (
    <form class="add-form" ref={formRef} onSubmit={submit}>
      {kind === 'day' && (
        <fieldset class="seg seg-small">
          <legend class="sr-only">Kind</legend>
          {(['task', 'meal', 'event'] as DayKind[]).map((k) => (
            <label class={`seg-opt${dayKind === k ? ' on' : ''}`}>
              <input type="radio" name={`${uid}-kind`} checked={dayKind === k} onChange={() => setDayKind(k)} />
              {k === 'task' ? 'Task' : k === 'meal' ? 'Meal' : 'Event'}
            </label>
          ))}
        </fieldset>
      )}
      <label class="field">
        <span class="field-label">
          {effective === 'grocery' ? 'Item' : effective === 'decision' ? 'Open question' : 'What'}
          {day && effective !== 'grocery' && effective !== 'decision' && effective !== 'step' ? ` · ${fmtDayShort(day)}` : ''}
        </span>
        <input ref={input} type="text" value={title} maxLength={500} onInput={(e) => setTitle(e.currentTarget.value)} enterKeyHint="done" />
      </label>
      {effective === 'decision' && (
        <label class="field">
          <span class="field-label">Suggested (optional)</span>
          <input type="text" value={rec} maxLength={2000} onInput={(e) => setRec(e.currentTarget.value)} />
        </label>
      )}
      {effective === 'meal' && (
        <fieldset class="field seg seg-small">
          <legend class="field-label">Meal</legend>
          {(['breakfast', 'lunch', 'dinner', 'other'] as Slot[]).map((s) => (
            <label class={`seg-opt${mealSlot === s ? ' on' : ''}`}>
              <input type="radio" name={`${uid}-slot`} checked={mealSlot === s} onChange={() => setMealSlot(s)} />
              {s[0].toUpperCase() + s.slice(1)}
            </label>
          ))}
        </fieldset>
      )}
      {timed && (
        <label class="field">
          <span class="field-label">Time (optional)</span>
          <input
            type="text"
            placeholder="4:30p, a.m., about 2p"
            value={time}
            aria-invalid={!!err}
            onInput={(e) => {
              setTime(e.currentTarget.value)
              setErr('')
            }}
          />
        </label>
      )}
      {err && <p class="field-error">{err}</p>}
      {effective === 'task' && <OwnerPicker value={owner} onChange={setOwner} />}
      <div class="row-actions">
        <button type="submit" class="btn btn-primary" disabled={!title.trim()}>
          Add
        </button>
        <button
          type="button"
          class="btn btn-quiet"
          onClick={() => {
            // Anything typed is kept, not thrown away.
            if (title.trim() && !save()) return
            reset()
            refocus.current = true
            setOpen(false)
          }}
        >
          {title.trim() ? 'Add and close' : 'Close'}
        </button>
      </div>
    </form>
  )
}
