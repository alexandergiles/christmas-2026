import { signal } from '@preact/signals'
import { useEffect, useRef, useState } from 'preact/hooks'
import { AddItem } from '../components/AddItem'
import { ActivityStrip } from '../components/Chrome'
import { Icon } from '../components/Icon'
import { ItemRow } from '../components/ItemRow'
import { addOrder, formsOpen, itemsOf, markCartDone, orders } from '../store'
import type { Item, Order } from '../types'

const hideDone = signal(false)

export function Groceries() {
  const lines = itemsOf('grocery')
  const os = orders.value
  const known = new Set(os.map((o) => o.id))
  const orphans = lines.filter((l) => !l.orderId || !known.has(l.orderId))
  return (
    <section class="view groceries" aria-labelledby="g-h">
      <div class="view-head">
        <h1 id="g-h">Groceries</h1>
        <p class="view-sub legend">
          Tap a line once: <Icon name="cart" size={20} /> in the cart. Again: <Icon name="check" size={20} /> done.
        </p>
      </div>
      <ActivityStrip />
      {os.length > 1 && (
        <nav class="chips order-jump" aria-label="Jump to an order">
          {os.map((o) => {
            const ls = lines.filter((l) => l.orderId === o.id)
            const left = ls.filter((l) => l.status !== 'done').length
            return (
              <a key={o.id} class="chip" href={`#o-${o.id}`} onClick={(e) => (e.preventDefault(), document.getElementById(`o-${o.id}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }))}>
                {o.name}
                {ls.length > 0 && <span class="chip-count">{left === 0 ? 'done' : left}</span>}
              </a>
            )
          })}
          <button type="button" class={`chip${hideDone.value ? ' on' : ''}`} aria-pressed={hideDone.value} onClick={() => (hideDone.value = !hideDone.value)}>
            {hideDone.value ? 'Showing to-do only' : 'Hide done'}
          </button>
        </nav>
      )}
      {os.map((o, idx) => (
        <OrderBlock key={o.id} order={o} lines={lines.filter((l) => l.orderId === o.id)} primary={idx === 0} />
      ))}
      {orphans.length > 0 && (
        <div class="group">
          <h2 class="group-h">Not on an order</h2>
          <ul class="rows">
            {orphans.map((l) => (
              <ItemRow key={l.id} item={l} />
            ))}
          </ul>
        </div>
      )}
      {os.length === 0 && <p class="empty">No orders yet. Start one, then add what goes in it.</p>}
      <AddOrder first={os.length === 0} />
    </section>
  )
}

function OrderBlock({ order, lines, primary }: { order: Order; lines: Item[]; primary: boolean }) {
  const done = lines.filter((l) => l.status === 'done').length
  const cart = lines.filter((l) => l.status === 'cart').length
  const complete = lines.length > 0 && done === lines.length
  const [expanded, setExpanded] = useState(!complete)
  const shown = hideDone.value ? lines.filter((l) => l.status !== 'done') : lines
  const groups: [string, Item[]][] = []
  for (const l of [...shown].sort((a, b) => a.sort - b.sort)) {
    const g = l.group ?? ''
    const hit = groups.find(([k]) => k === g)
    if (hit) hit[1].push(l)
    else groups.push([g, [l]])
  }
  return (
    <section class={`order${complete ? ' is-complete' : ''}`} id={`o-${order.id}`} aria-labelledby={`oh-${order.id}`}>
      <header class="order-head">
        <h2 id={`oh-${order.id}`}>{order.name}</h2>
        <dl class="order-when">
          {order.place && (
            <div>
              <dt>{order.how === 'Walk-in' ? 'Go' : 'Place by'}</dt>
              <dd>{order.place}</dd>
            </div>
          )}
          {order.arrives && (
            <div>
              <dt>{order.how === 'Delivery' ? 'Arrives' : 'Get it'}</dt>
              <dd>{order.arrives}</dd>
            </div>
          )}
        </dl>
        <div class="order-foot">
          <p class="order-count">
            {lines.length === 0 ? (
              'Nothing on it yet'
            ) : complete ? (
              'All done'
            ) : (
              <>
                {done} of {lines.length} done{cart > 0 && ` · ${cart} in cart`}
              </>
            )}
          </p>
          {cart > 0 && (
            <button type="button" class="btn btn-on-board" onClick={() => markCartDone(lines)}>
              <Icon name="check" size={18} /> Mark {cart} in-cart done
            </button>
          )}
          {complete && (
            <button type="button" class="btn btn-on-board" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Hide lines' : 'Show lines'}
            </button>
          )}
        </div>
      </header>
      {expanded &&
        groups.map(([g, ls]) => (
          <div class="order-group" key={g}>
            {g && <h3 class="order-group-h">{g}</h3>}
            <ul class="rows">
              {ls.map((l) => (
                <ItemRow key={l.id} item={l} />
              ))}
            </ul>
          </div>
        ))}
      {expanded && hideDone.value && done > 0 && shown.length === 0 && <p class="empty">Everything here is done.</p>}
      <AddItem kind="grocery" label={`Add to ${order.name}`} orderId={order.id} primary={primary} />
    </section>
  )
}

function AddOrder({ first }: { first: boolean }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [how, setHow] = useState('Pickup')
  const [place, setPlace] = useState('')
  const [arrives, setArrives] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!open) return
    ref.current?.focus()
    formsOpen.value++
    return () => void formsOpen.value--
  }, [open])

  if (!open)
    return (
      <button type="button" class="add-open add-order" onClick={() => setOpen(true)}>
        <Icon name="plus" size={20} /> {first ? 'Start an order' : 'Start another order'}
      </button>
    )
  return (
    <form
      class="add-form add-order"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        addOrder({ name: name.trim(), how, place: place.trim(), arrives: arrives.trim() })
        setName('')
        setPlace('')
        setArrives('')
        setOpen(false)
      }}
    >
      <label class="field">
        <span class="field-label">Order name</span>
        <input ref={ref} type="text" value={name} maxLength={80} onInput={(e) => setName(e.currentTarget.value)} />
      </label>
      <fieldset class="field seg">
        <legend class="field-label">How</legend>
        {['Delivery', 'Pickup', 'Walk-in'].map((h) => (
          <label class={`seg-opt${how === h ? ' on' : ''}`}>
            <input type="radio" name="order-how" checked={how === h} onChange={() => setHow(h)} />
            {h}
          </label>
        ))}
      </fieldset>
      <div class="field-row">
        <label class="field">
          <span class="field-label">Place by</span>
          <input type="text" placeholder="Wed a.m." value={place} onInput={(e) => setPlace(e.currentTarget.value)} />
        </label>
        <label class="field">
          <span class="field-label">{how === 'Delivery' ? 'Arrives' : 'Get it'}</span>
          <input type="text" placeholder="Thu" value={arrives} onInput={(e) => setArrives(e.currentTarget.value)} />
        </label>
      </div>
      <div class="row-actions">
        <button type="submit" class="btn btn-primary" disabled={!name.trim()}>
          Add order
        </button>
        <button type="button" class="btn btn-quiet" onClick={() => setOpen(false)}>
          Close
        </button>
      </div>
    </form>
  )
}
