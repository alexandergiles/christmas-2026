import { batch, computed, effect, signal } from '@preact/signals'
import { NOW, inc, type AuthState, type Backend, type Data, type Op, type RawDoc } from './backend/types'
import { addDays, clampDay, houseNow, toMinutes } from './time'
import type { Activity, House, Item, ItemPatch, Kind, Me, NewItem, Note, Order, Pad } from './types'

// ---------- state ----------

export const auth = signal<AuthState>({ status: 'loading' })
export const me = computed<Me | null>(() => (auth.value.status === 'ok' ? auth.value.me : null))

export const itemsLoaded = signal(false)
const allItems = signal<Item[]>([])
export const orders = signal<Order[]>([])
export const activity = signal<Activity[]>([])
export const pad = signal<Pad>({ text: '', updatedBy: null, updatedAt: null })
export const padLoaded = signal(false)
export const house = signal<House | null>(null)
export const fromCache = signal(false)
export const pendingWrites = signal(false)
export const online = signal(typeof navigator === 'undefined' ? true : navigator.onLine)
export const writeError = signal<{ text: string; retry?: () => void } | null>(null)
/** A live listener failed: shown instead of a loading skeleton that never ends. */
export const loadError = signal<string | null>(null)
/** Open composers and edit forms; the floating Add button hides while any is open. */
export const formsOpen = signal(0)
export const isDemo = signal(false)
/** Live site before src/firebase-config.ts is filled in: sign-in can't work yet. */
export const setupPending = signal(false)

/** Ticks every 30s so time-based views (now marker, overdue) stay current. */
export const nowMs = signal(Date.now())
export const now = computed(() => houseNow(nowMs.value))

export const DEFAULT_HOUSE: Pick<House, 'start' | 'end'> = { start: '2026-12-19', end: '2026-12-26' }
export const range = computed(() => ({
  start: house.value?.start ?? DEFAULT_HOUSE.start,
  end: house.value?.end ?? DEFAULT_HOUSE.end,
}))
export const today = computed(() => clampDay(now.value.day, range.value.start, range.value.end))

export const items = computed(() => allItems.value.filter((i) => !i.deletedAt))

export function itemsOf(kind: Kind | Kind[]): Item[] {
  const ks = Array.isArray(kind) ? kind : [kind]
  return items.value.filter((i) => ks.includes(i.kind))
}

export function itemById(id: string): Item | undefined {
  return allItems.value.find((i) => i.id === id)
}

/** Sort key in minutes: explicit time, then sortTime, then end of day. */
export function minutesOf(i: Item): number {
  return toMinutes(i.time) ?? toMinutes(i.sortTime) ?? 24 * 60
}

export function byTime(a: Item, b: Item): number {
  return minutesOf(a) - minutesOf(b) || a.sort - b.sort
}

export function isOpen(i: Item): boolean {
  return i.status === 'open' || i.status === 'cart'
}

/** Open task whose day has passed, or whose time today has passed. */
export function isOverdue(i: Item): boolean {
  if (i.kind !== 'task' || !isOpen(i) || !i.day) return false
  const n = now.value
  if (i.day < n.day) return true
  if (i.day > n.day) return false
  const t = toMinutes(i.time)
  return t != null && t < n.minutes
}

// ---------- wiring ----------

let backend: Backend

function toItem(d: RawDoc): Item {
  const x = d.data
  return {
    id: d.id,
    kind: (x.kind as Kind) ?? 'task',
    title: String(x.title ?? ''),
    detail: (x.detail as string) ?? null,
    day: (x.day as string) ?? null,
    time: (x.time as string) ?? null,
    timeLabel: (x.timeLabel as string) ?? null,
    sortTime: (x.sortTime as string) ?? null,
    slot: (x.slot as Item['slot']) ?? null,
    owner: (x.owner as string) ?? null,
    orderId: (x.orderId as string) ?? null,
    group: (x.group as string) ?? null,
    recommendation: (x.recommendation as string) ?? null,
    resolution: (x.resolution as string) ?? null,
    status: (x.status as Item['status']) ?? 'open',
    doneBy: (x.doneBy as string) ?? null,
    doneAt: (x.doneAt as number) ?? null,
    noteCount: Math.max(0, Number(x.noteCount ?? 0)),
    sort: Number(x.sort ?? 0),
    createdBy: (x.createdBy as string) ?? null,
    createdAt: (x.createdAt as number) ?? null,
    updatedBy: (x.updatedBy as string) ?? null,
    updatedAt: (x.updatedAt as number) ?? null,
    deletedAt: (x.deletedAt as number) ?? null,
    pending: d.pending,
  }
}

let dataUnsubs: (() => void)[] = []

export function start(b: Backend) {
  backend = b
  isDemo.value = b.demo
  setInterval(() => (nowMs.value = Date.now()), 30_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') nowMs.value = Date.now()
  })
  window.addEventListener('online', () => (online.value = true))
  window.addEventListener('offline', () => (online.value = false))

  b.watchAuth((s) => {
    auth.value = s
  })

  const onError = (code: string) => {
    if (code === 'permission-denied' && me.value) {
      // Taken off the allow list while signed in.
      auth.value = { status: 'denied', email: me.value.email }
      return
    }
    loadError.value =
      code === 'unavailable'
        ? 'Can’t reach the server. Showing what’s saved on this phone.'
        : 'The live connection stopped. Reload to pick it up again.'
  }

  // Only a change between signed-in and not re-wires listeners; a refreshed
  // name for the same person does not.
  const signedIn = computed(() => auth.value.status === 'ok')
  effect(() => {
    const on = signedIn.value
    dataUnsubs.forEach((u) => u())
    dataUnsubs = []
    if (!on) {
      batch(() => {
        allItems.value = []
        orders.value = []
        activity.value = []
        house.value = null
        pad.value = { text: '', updatedBy: null, updatedAt: null }
        itemsLoaded.value = false
        padLoaded.value = false
        fromCache.value = false
        pendingWrites.value = false
        loadError.value = null
      })
      return
    }
    dataUnsubs.push(
      b.listen(
        'items',
        (docs, meta) => {
          batch(() => {
            allItems.value = docs.map(toItem)
            itemsLoaded.value = true
            fromCache.value = meta.fromCache
            pendingWrites.value = meta.pendingWrites
            if (!meta.fromCache) loadError.value = null
          })
        },
        onError,
      ),
      b.listen('orders', (docs) => {
        orders.value = docs
          .map((d) => ({ id: d.id, ...(d.data as Omit<Order, 'id'>) }))
          .filter((o) => !(o as unknown as Data).deletedAt)
          .sort((a, c) => a.sort - c.sort)
      }, onError),
      b.listenActivity(12, (docs) => {
        activity.value = docs.map((d) => ({
          id: d.id,
          actor: String(d.data.actor ?? ''),
          verb: String(d.data.verb ?? ''),
          title: String(d.data.title ?? ''),
          kind: (d.data.kind as Activity['kind']) ?? 'task',
          itemId: (d.data.itemId as string) ?? null,
          at: (d.data.at as number) ?? null,
        }))
      }, onError),
      b.listenDoc('pad/main', (d) => {
        batch(() => {
          pad.value = {
            text: String(d?.data.text ?? ''),
            updatedBy: (d?.data.updatedBy as string) ?? null,
            updatedAt: (d?.data.updatedAt as number) ?? null,
          }
          padLoaded.value = true
        })
      }, onError),
      b.listenDoc('meta/house', (d) => {
        house.value = d ? (d.data as unknown as House) : null
      }, onError),
    )
  })
}

// Firebase loads after the first paint, so these can be called before start().
const ready = () => backend as Backend | undefined
export const signIn = () => ready()?.signIn() ?? Promise.reject(new Error('Still loading'))
export const signOut = () => ready()?.signOut()

export function listenNotes(itemId: string, cb: (notes: Note[]) => void) {
  return backend.listenNotes(itemId, (docs) =>
    cb(
      docs.map((d) => ({
        id: d.id,
        text: String(d.data.text ?? ''),
        author: String(d.data.author ?? ''),
        at: (d.data.at as number) ?? null,
      })),
    ),
  )
}

// ---------- writes ----------

function who(): string {
  return me.value?.name ?? 'Someone'
}

function activityOp(verb: string, it: { title: string; kind: Activity['kind']; id?: string | null }): Op {
  return {
    op: 'set',
    path: `activity/${backend.newId()}`,
    data: { actor: who(), verb, title: it.title.slice(0, 200), kind: it.kind, itemId: it.id ?? null, at: NOW },
  }
}

export interface WriteError {
  text: string
  retry?: () => void
}

function run(ops: Op[], what?: string) {
  // Offline, the promise resolves only when the server acknowledges; the
  // listeners already show the local change, so never block the UI on it.
  backend.commit(ops).catch((err: unknown) => {
    const code = (err as { code?: string }).code
    writeError.value =
      code === 'permission-denied'
        ? { text: 'That change was refused: this account no longer has access.' }
        : {
            text: `${what ? `“${short(what)}” didn’t save.` : 'A change didn’t save.'} Check your signal and try again.`,
            retry: () => {
              writeError.value = null
              run(ops, what)
            },
          }
    console.error(err)
  })
}

function stamp(): Data {
  return { updatedAt: NOW, updatedBy: who() }
}

export function setStatus(it: Item, status: Item['status']) {
  const done = status === 'done' || status === 'resolved'
  const verb =
    status === 'cart' ? 'put in the cart' : status === 'resolved' ? 'resolved' : done ? 'checked off' : 'unchecked'
  run(
    [
      {
        op: 'update',
        path: `items/${it.id}`,
        data: { status, doneBy: done || status === 'cart' ? who() : null, doneAt: done || status === 'cart' ? NOW : null, ...stamp() },
      },
      activityOp(verb, it),
    ],
    it.title,
  )
}

/** Tasks, meals, events, steps: open <-> done. */
export function toggleDone(it: Item) {
  setStatus(it, it.status === 'done' ? 'open' : 'done')
}

/** Groceries: open -> cart -> done. Unchecking a done line offers an undo. */
export function cycleGrocery(it: Item) {
  if (it.status === 'done') return uncheckWithUndo(it)
  setStatus(it, it.status === 'open' ? 'cart' : 'done')
}

/** Unchecking wipes the stamp, so it gets the same undo as a delete. */
export function uncheckWithUndo(it: Item) {
  const prev = { status: it.status, doneBy: it.doneBy, doneAt: it.doneAt }
  setStatus(it, 'open')
  showToast({
    text: `Unchecked “${short(it.title)}”`,
    undo: () => {
      clearToast()
      run([{ op: 'update', path: `items/${it.id}`, data: { ...prev, ...stamp() } }], it.title)
    },
  })
}

/** Hand a task to someone (or take it). One tap from the row. */
export function assign(it: Item, owner: string) {
  if ((it.owner ?? 'TBD') === owner) return
  const mine = owner === who()
  const verb = mine ? 'took' : owner === 'TBD' ? 'unassigned' : `handed to ${owner}:`
  run([{ op: 'update', path: `items/${it.id}`, data: { owner, ...stamp() } }, activityOp(verb, it)], it.title)
}

/** Every in-cart line of an order becomes done (after placing the order). */
export function markCartDone(lines: Item[]) {
  const cart = lines.filter((l) => l.status === 'cart')
  if (!cart.length) return
  run(
    [
      ...cart.map(
        (l): Op => ({ op: 'update', path: `items/${l.id}`, data: { status: 'done', doneBy: who(), doneAt: NOW, ...stamp() } }),
      ),
      activityOp(`checked off ${cart.length} lines of`, { title: orders.value.find((o) => o.id === cart[0].orderId)?.name ?? 'an order', kind: 'grocery' }),
    ],
    'the order',
  )
}

export function addOrder(o: { name: string; how: string; place: string; arrives: string }): string {
  const id = backend.newId()
  run(
    [
      {
        op: 'set',
        path: `orders/${id}`,
        data: {
          name: o.name, how: o.how || null, place: o.place || null, placeDay: null,
          arrives: o.arrives || null, arrivesDay: null, sort: Date.now(), deletedAt: null,
        },
      },
      activityOp('added the order', { title: o.name, kind: 'grocery' }),
    ],
    o.name,
  )
  return id
}

export function resolveDecision(it: Item, resolution: string) {
  run(
    [
    {
      op: 'update',
      path: `items/${it.id}`,
      data: { status: 'resolved', resolution: resolution.trim() || null, doneBy: who(), doneAt: NOW, ...stamp() },
    },
    activityOp('resolved', it),
    ],
    it.title,
  )
}

export function reopen(it: Item) {
  run([
    { op: 'update', path: `items/${it.id}`, data: { status: 'open', doneBy: null, doneAt: null, ...stamp() } },
    activityOp('reopened', it),
  ])
}

export function updateItem(it: Item, patch: ItemPatch) {
  const changed = Object.entries(patch).some(([k, v]) => (it as unknown as Data)[k] !== v)
  if (!changed) return
  run([{ op: 'update', path: `items/${it.id}`, data: { ...patch, ...stamp() } }, activityOp('edited', { ...it, ...patch })], it.title)
}

/** Writes a new item and says where it landed, with an undo. */
export function addItem(data: NewItem): string {
  const id = backend.newId()
  const doc: Data = {
    detail: null, day: null, time: null, timeLabel: null, sortTime: null, slot: null, owner: null,
    orderId: null, group: null, recommendation: null, resolution: null,
    status: 'open', doneBy: null, doneAt: null, noteCount: 0, deletedAt: null,
    sort: Date.now(), createdBy: who(), createdAt: NOW, ...stamp(), ...data,
  }
  run([{ op: 'set', path: `items/${id}`, data: doc }, activityOp('added', { title: data.title, kind: data.kind, id })], data.title)
  return id
}

// ---------- delete with undo ----------

export interface Toast {
  id: number
  text: string
  undo?: () => void
  /** Move keyboard focus to Undo: the control that was used is gone. */
  focus?: boolean
}

/** After a row comes back, put focus on it again. */
function focusRow(id: string) {
  setTimeout(() => (document.querySelector(`[data-id="${CSS.escape(id)}"] .row-body`) as HTMLElement | null)?.focus(), 80)
}
export const toast = signal<Toast | null>(null)
let toastSeq = 0
let toastTimer: ReturnType<typeof setTimeout> | undefined
let pendingCommit: (() => void) | null = null

export const UNDO_MS = 10000

function showToast(t: Omit<Toast, 'id'>, onExpire?: () => void) {
  // A new toast settles the previous one first.
  if (pendingCommit) pendingCommit()
  clearTimeout(toastTimer)
  const id = ++toastSeq
  toast.value = { ...t, id }
  pendingCommit = onExpire ?? null
  toastTimer = setTimeout(() => {
    if (toast.value?.id === id) toast.value = null
    if (pendingCommit === onExpire) {
      pendingCommit = null
      onExpire?.()
    }
  }, UNDO_MS)
}

function clearToast() {
  pendingCommit = null
  clearTimeout(toastTimer)
  toast.value = null
}

export function dismissToast() {
  clearTimeout(toastTimer)
  toast.value = null
  if (pendingCommit) {
    const p = pendingCommit
    pendingCommit = null
    p()
  }
}

export function deleteItem(it: Item) {
  run([{ op: 'update', path: `items/${it.id}`, data: { deletedAt: NOW, ...stamp() } }])
  // The activity entry is written only once the undo window has passed.
  const logIt = () => run([activityOp('deleted', it)])
  showToast(
    {
      text: `Deleted “${short(it.title)}”`,
      focus: true,
      undo: () => {
        clearToast()
        restoreItem(it)
        focusRow(it.id)
      },
    },
    logIt,
  )
}

/** Bring back a soft-deleted item. From the activity list (after the undo
 *  window) it is logged, so the other phone sees it come back. */
export function restoreItem(it: { id: string; title: string; kind?: Activity['kind'] }, log = false) {
  const ops: Op[] = [{ op: 'update', path: `items/${it.id}`, data: { deletedAt: null, ...stamp() } }]
  if (log && it.kind) ops.push(activityOp('restored', { ...it, kind: it.kind }))
  run(ops, it.title)
}

export function notify(text: string, undo?: () => void) {
  showToast({ text, undo: undo ? () => (clearToast(), undo()) : undefined })
}

function short(s: string, n = 32) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s
}

// ---------- notes ----------

export function addNote(it: Item, text: string) {
  const t = text.trim()
  if (!t) return
  const nid = backend.newId()
  run([
    { op: 'set', path: `items/${it.id}/notes/${nid}`, data: { text: t, author: who(), at: NOW } },
    { op: 'update', path: `items/${it.id}`, data: { noteCount: inc(1), ...stamp() } },
    activityOp('added a note to', it),
  ])
}

export function deleteNote(it: Item, note: Note) {
  run([
    { op: 'delete', path: `items/${it.id}/notes/${note.id}` },
    { op: 'update', path: `items/${it.id}`, data: { noteCount: inc(-1) } },
  ])
  showToast({
    text: 'Note deleted',
    undo: () => {
      clearToast()
      run([
        { op: 'set', path: `items/${it.id}/notes/${note.id}`, data: { text: note.text, author: note.author, at: note.at ?? NOW } },
        { op: 'update', path: `items/${it.id}`, data: { noteCount: inc(1) } },
      ])
    },
  })
}

// ---------- scratchpad ----------

let padLoggedAt = 0
export function savePad(text: string) {
  const ops: Op[] = [{ op: 'set', path: 'pad/main', data: { text, updatedBy: who(), updatedAt: NOW } }]
  // One activity line per ten minutes of editing, not per keystroke.
  if (Date.now() - padLoggedAt > 10 * 60_000) {
    padLoggedAt = Date.now()
    ops.push(activityOp('edited', { title: 'Notes', kind: 'pad' }))
  }
  run(ops)
}

// ---------- derived views ----------

/** The two people who sign in (names come from Firestore, never the bundle). */
export const hosts = computed<string[]>(() => {
  const h = house.value?.hosts?.filter(Boolean) ?? []
  if (h.length) return h.slice(0, 2)
  return me.value ? [me.value.name] : []
})

function mentions(owner: string, name: string): boolean {
  return new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(owner)
}

/** filter: 'all' | 'TBD' | 'other' | 'host:<name>' */
export function ownerMatches(owner: string | null, filter: string): boolean {
  const o = (owner ?? '').trim()
  if (filter === 'all') return true
  const tbd = !o || /^tbd$/i.test(o)
  if (filter === 'TBD') return tbd
  if (filter.startsWith('host:')) return mentions(o, filter.slice(5))
  // other: someone who isn't a host
  return !tbd && !hosts.value.some((h) => mentions(o, h))
}

/** 'h0' | 'h1' | 'both' | 'tbd' | 'other' for colour coding. */
export function ownerKey(owner: string | null | undefined): 'h0' | 'h1' | 'both' | 'tbd' | 'other' {
  const o = (owner ?? '').trim()
  if (!o || /^tbd$/i.test(o)) return 'tbd'
  const [a, b] = hosts.value
  const ha = !!a && mentions(o, a)
  const hb = !!b && mentions(o, b)
  if (ha && hb) return 'both'
  if (ha) return 'h0'
  if (hb) return 'h1'
  return 'other'
}

export function shiftDay(day: string, n: number): string {
  return clampDay(addDays(day, n), range.value.start, range.value.end)
}
