import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import {
  assign,
  cycleGrocery,
  deleteItem,
  formsOpen,
  hosts,
  isOpen,
  isOverdue,
  itemById,
  me,
  nowMs,
  online,
  orders,
  ownerKey,
  range,
  reopen,
  resolveDecision,
  today,
  toggleDone,
  uncheckWithUndo,
  updateItem,
} from '../store'
import { addDays, daysBetween, fmtDayShort, fmtStamp, fmtTime, parseWhen } from '../time'
import type { Item, ItemPatch, Slot } from '../types'
import { Icon } from './Icon'
import { NoteThread } from './NoteThread'
import { OwnerBullet, OwnerPicker } from './Owner'

/** Only one row is open at a time, across the whole app. */
export const openRow = signal<string | null>(null)

const SLOT_LABEL: Record<Slot, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', other: 'Other' }
export const SLOT_SORT: Record<Slot, string | null> = { breakfast: '08:30', lunch: '12:30', dinner: '18:30', other: null }

export function timeText(it: Item): string {
  if (it.timeLabel) return it.timeLabel
  if (it.time) return fmtTime(it.time)
  if (it.kind === 'meal' && it.slot && it.slot !== 'other') return SLOT_LABEL[it.slot]
  return ''
}

interface Props {
  item: Item
  /** Show the time in the meta line (lists without a time column). */
  showTime?: boolean
  showDay?: boolean
  showOwner?: boolean
  compact?: boolean
  /** Left column, e.g. the time. */
  lead?: string
  /** Gold flag above the title: "Next", or "Late · 15 min". */
  next?: string
  late?: boolean
}

/** Tasks with no owner that are due soon get a one-tap claim. */
function needsOwner(it: Item): boolean {
  if (it.kind !== 'task' || !isOpen(it) || ownerKey(it.owner) !== 'tbd' || !it.day) return false
  return it.day <= addDays(today.value, 1)
}

export function ItemRow({ item, showTime, showDay, showOwner = true, compact, lead, next, late }: Props) {
  const open = openRow.value === item.id
  const [editing, setEditing] = useState(false)
  const done = item.status === 'done' || item.status === 'resolved'
  const overdue = isOverdue(item)
  const toggle = () => {
    setEditing(false)
    openRow.value = open ? null : item.id
  }

  useEffect(() => {
    if (!open) setEditing(false)
  }, [open])

  const rowRef = useRef<HTMLLIElement>(null)
  const bodyRef = useRef<HTMLButtonElement>(null)
  // A change from the other phone flashes the row once. Animated in place
  // (not by remounting) so an open edit or note draft on this row survives.
  const fresh =
    !!item.updatedAt && !!item.updatedBy && item.updatedBy !== me.value?.name && item.updatedBy !== 'seed' && nowMs.peek() - item.updatedAt < 8000
  useEffect(() => {
    if (!fresh || !rowRef.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    rowRef.current.animate([{ backgroundColor: '#f3e3b6' }, { backgroundColor: 'transparent' }], { duration: 2400, easing: 'ease-out' })
  }, [fresh, item.updatedAt])
  const claim = needsOwner(item) && !open
  const doneEditing = () => {
    setEditing(false)
    requestAnimationFrame(() => bodyRef.current?.focus())
  }

  return (
    <li
      ref={rowRef}
      class={`row kind-${item.kind} st-${item.status}${open ? ' is-open' : ''}${overdue ? ' is-overdue' : ''}${compact ? ' is-compact' : ''}${lead != null ? ' has-lead' : ''}${next ? ' is-next' : ''}${late ? ' is-late' : ''}`}
      data-id={item.id}
    >
      <div class="row-main">
        {lead != null && (
          <span class={`row-lead${/\d/.test(lead) || lead === '—' ? '' : ' is-word'}`} aria-hidden={lead === '—'}>
            {lead.split('\n').map((l, i) => (i ? <small>{l}</small> : l))}
          </span>
        )}
        {item.kind !== 'decision' && <CheckButton item={item} />}
        <button ref={bodyRef} type="button" class="row-body" aria-expanded={open} onClick={toggle}>
          {next && <span class={`next-flag${late ? ' next-late' : ''}`}>{next}</span>}
          <span class="row-title">{item.title}</span>
          {item.kind === 'decision' && item.status !== 'resolved' && item.recommendation && (
            <span class="row-rec">
              <span class="rec-label">Suggested</span> {item.recommendation}
            </span>
          )}
          {item.kind === 'decision' && item.status === 'resolved' && (
            <span class="row-rec">
              <span class="rec-label">Decided</span> {item.resolution || 'Resolved'}
            </span>
          )}
          <Meta item={item} showTime={showTime} showDay={showDay} showOwner={showOwner && !claim} overdue={overdue} done={done} />
          <Icon name="chevD" size={18} class="row-chev" />
        </button>
      </div>
      {claim && me.value && (
        <div class="row-claim">
          <span class="flag flag-noone">No one yet</span>
          <button type="button" class="claim" onClick={() => assign(item, me.value!.name)}>
            I’ll take it
          </button>
        </div>
      )}
      {open && (
        <div class="row-panel">
          {editing ? (
            <EditForm item={item} onDone={doneEditing} />
          ) : (
            <>
              {item.detail && <p class="row-detail">{item.detail}</p>}
              {item.kind === 'task' && <QuickWho item={item} />}
              {item.kind === 'decision' && <DecisionPanel item={item} />}
              <NoteThread item={item} />
              <div class="row-actions">
                <button type="button" class="btn btn-quiet" onClick={() => setEditing(true)}>
                  <Icon name="edit" size={18} /> Edit
                </button>
                <button
                  type="button"
                  class="btn btn-quiet btn-danger"
                  onClick={() => {
                    openRow.value = null
                    deleteItem(item)
                  }}
                >
                  <Icon name="trash" size={18} /> Delete
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </li>
  )
}

function Meta({ item, showTime, showDay, showOwner, overdue, done }: Props & { overdue: boolean; done: boolean }) {
  const bits: preact.JSX.Element[] = []
  const t = timeText(item)
  if (overdue) bits.push(<span class="flag flag-overdue">Overdue</span>)
  if (showDay && item.day) bits.push(<span class="m-day">{fmtDayShort(item.day)}</span>)
  if (showTime && t) bits.push(<span class="m-time">{t}</span>)
  if (item.kind === 'flight' && item.detail) bits.push(<span class="m-flight">{item.detail}</span>)
  if (done && item.doneBy) {
    bits.push(
      <span class="m-done">
        <Icon name="check" size={14} /> {item.doneBy}, {fmtStamp(item.doneAt, today.value)}
      </span>,
    )
  } else if (item.status === 'cart' && item.doneBy) {
    bits.push(<span class="m-cart">In cart · {item.doneBy}</span>)
  } else if (showOwner && item.kind === 'task') {
    if (ownerKey(item.owner) === 'tbd') bits.push(<span class="flag flag-noone">No one yet</span>)
    else bits.push(<OwnerBullet owner={item.owner!} withName />)
  }
  if (item.noteCount > 0)
    bits.push(
      <span class="m-notes">
        <Icon name="note" size={14} /> {item.noteCount}
      </span>,
    )
  if (item.pending) bits.push(<span class="m-pending">{online.value ? 'Saving…' : 'Will sync'}</span>)
  if (!bits.length) return null
  return <span class="row-meta">{bits}</span>
}

const CART_STATE: Record<string, string> = {
  open: 'not in cart',
  cart: 'in cart',
  done: 'done',
}

/**
 * Tasks are a plain toggle: a fixed name plus pressed state. Grocery lines
 * have three states, so the state goes in the name instead.
 */
export function CheckButton({ item }: { item: Item }) {
  const grocery = item.kind === 'grocery'
  return (
    <button
      type="button"
      class={`check check-${item.status}`}
      aria-label={grocery ? `${item.title}, ${CART_STATE[item.status] ?? 'not in cart'}` : `Done: ${item.title}`}
      aria-pressed={grocery ? undefined : item.status === 'done'}
      onClick={() => (grocery ? cycleGrocery(item) : item.status === 'done' ? uncheckWithUndo(item) : toggleDone(item))}
    >
      <span class="check-box">
        {item.status === 'done' && <Icon name="check" size={20} />}
        {item.status === 'cart' && <Icon name="cart" size={18} />}
      </span>
    </button>
  )
}

/** One tap hands the task to someone. */
function QuickWho({ item }: { item: Item }) {
  const h = hosts.value
  const both = h.length === 2 ? `${h[0]} + ${h[1]}` : null
  const options = [...h, ...(both ? [both] : []), 'TBD']
  const current = item.owner && item.owner.trim() ? item.owner : 'TBD'
  return (
    <div class="quick-who" role="group" aria-label="Who’s doing this">
      <span class="field-label">Who</span>
      <div class="chips chips-inline">
        {options.map((o) => (
          <button type="button" class={`chip${current === o ? ' on' : ''}`} aria-pressed={current === o} onClick={() => assign(item, o)}>
            {o === 'TBD' ? 'No one yet' : o === both ? 'Both' : o}
          </button>
        ))}
        {!options.includes(current) && (
          <button type="button" class="chip on" aria-pressed="true">
            {current}
          </button>
        )}
      </div>
    </div>
  )
}

function DecisionPanel({ item }: { item: Item }) {
  const [note, setNote] = useState('')
  if (item.status === 'resolved') {
    return (
      <div class="decision">
        {item.recommendation && (
          <p class="rec">
            <span class="rec-label">Suggested</span> {item.recommendation}
          </p>
        )}
        <button type="button" class="btn btn-quiet" onClick={() => reopen(item)}>
          Reopen
        </button>
      </div>
    )
  }
  return (
    <form
      class="decision"
      onSubmit={(e) => {
        e.preventDefault()
        resolveDecision(item, note)
        setNote('')
      }}
    >
      {item.recommendation && (
        <button type="button" class="btn btn-primary" onClick={() => resolveDecision(item, item.recommendation!)}>
          <Icon name="check" size={18} /> Go with the suggestion
        </button>
      )}
      <label class="field">
        <span class="field-label">{item.recommendation ? 'Or write what you decided' : 'What was decided'}</span>
        <textarea rows={2} value={note} onInput={(e) => setNote(e.currentTarget.value)} />
      </label>
      <button type="submit" class={`btn ${item.recommendation ? 'btn-quiet' : 'btn-primary'}`} disabled={!!item.recommendation && !note.trim()}>
        <Icon name="check" size={18} /> Resolve with this
      </button>
    </form>
  )
}

function EditForm({ item, onDone }: { item: Item; onDone: () => void }) {
  const [title, setTitle] = useState(item.title)
  const [detail, setDetail] = useState(item.detail ?? '')
  const [day, setDay] = useState(item.day ?? '')
  const [time, setTime] = useState(item.timeLabel ?? (item.time ? fmtTime(item.time) : ''))
  const [owner, setOwner] = useState(item.owner ?? 'TBD')
  const [slot, setSlot] = useState<Slot>(item.slot ?? 'other')
  const [orderId, setOrderId] = useState(item.orderId ?? '')
  const [group, setGroup] = useState(item.group ?? '')
  const [rec, setRec] = useState(item.recommendation ?? '')
  const [timeError, setTimeError] = useState('')
  const titleRef = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    titleRef.current?.focus()
    formsOpen.value++
    return () => void formsOpen.value--
  }, [])

  const k = item.kind
  const hasDay = k === 'task' || k === 'meal' || k === 'event' || k === 'flight'
  const hasTime = hasDay || k === 'step'

  const save = (e: Event) => {
    e.preventDefault()
    const latest = itemById(item.id) ?? item
    if (!title.trim()) return
    const patch: ItemPatch = { title: title.trim(), detail: detail.trim() || null }
    if (hasTime) {
      const w = parseWhen(time)
      if (!w) {
        setTimeError('Try a time like 4:30p, 16:30, a.m. or about 2p.')
        return
      }
      patch.time = w.time
      patch.timeLabel = w.label
      patch.sortTime = w.sortTime ?? (k === 'meal' ? SLOT_SORT[slot] : null)
    }
    if (hasDay) patch.day = day || null
    if (k === 'task') patch.owner = owner.trim() || 'TBD'
    if (k === 'meal') patch.slot = slot
    if (k === 'grocery') {
      patch.orderId = orderId || null
      patch.group = group.trim() || null
    }
    if (k === 'decision') patch.recommendation = rec.trim() || null
    updateItem(latest, patch)
    onDone()
  }

  return (
    <form class="edit" onSubmit={save}>
      <label class="field">
        <span class="field-label">Title</span>
        <textarea ref={titleRef} rows={2} value={title} onInput={(e) => setTitle(e.currentTarget.value)} required maxLength={500} />
      </label>
      {k === 'decision' && (
        <label class="field">
          <span class="field-label">Suggested</span>
          <textarea rows={2} value={rec} onInput={(e) => setRec(e.currentTarget.value)} maxLength={2000} />
        </label>
      )}
      <label class="field">
        <span class="field-label">Details</span>
        <textarea rows={2} value={detail} onInput={(e) => setDetail(e.currentTarget.value)} maxLength={2000} />
      </label>
      {(hasDay || hasTime) && (
        <div class="field-row">
          {hasDay && (
            <label class="field">
              <span class="field-label">Day</span>
              <select value={day} onChange={(e) => setDay(e.currentTarget.value)}>
                <option value="">No day</option>
                {daysBetween(range.value.start, range.value.end).map((d) => (
                  <option value={d}>{fmtDayShort(d)}</option>
                ))}
              </select>
            </label>
          )}
          {hasTime && (
            <label class="field">
              <span class="field-label">Time</span>
              <input
                type="text"
                inputMode="text"
                autoComplete="off"
                placeholder="4:30p, a.m., about 2p"
                value={time}
                aria-invalid={!!timeError}
                onInput={(e) => {
                  setTime(e.currentTarget.value)
                  setTimeError('')
                }}
              />
            </label>
          )}
        </div>
      )}
      {timeError && <p class="field-error">{timeError}</p>}
      {k === 'task' && <OwnerPicker value={owner} onChange={setOwner} />}
      {k === 'meal' && (
        <fieldset class="field seg">
          <legend class="field-label">Meal</legend>
          {(['breakfast', 'lunch', 'dinner', 'other'] as Slot[]).map((s) => (
            <label class={`seg-opt${slot === s ? ' on' : ''}`}>
              <input type="radio" name={`slot-${item.id}`} checked={slot === s} onChange={() => setSlot(s)} />
              {SLOT_LABEL[s]}
            </label>
          ))}
        </fieldset>
      )}
      {k === 'grocery' && (
        <div class="field-row">
          <label class="field">
            <span class="field-label">Order</span>
            <select value={orderId} onChange={(e) => setOrderId(e.currentTarget.value)}>
              {orders.value.map((o) => (
                <option value={o.id}>{o.name}</option>
              ))}
            </select>
          </label>
          <label class="field">
            <span class="field-label">Group</span>
            <input type="text" value={group} onInput={(e) => setGroup(e.currentTarget.value)} />
          </label>
        </div>
      )}
      <div class="row-actions">
        <button type="submit" class="btn btn-primary">
          Save
        </button>
        <button type="button" class="btn btn-quiet" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}
