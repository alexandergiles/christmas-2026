// Dev-only backend: loads seed/seed.json from the Vite dev server and keeps
// everything in memory. Imported only behind import.meta.env.DEV, so neither
// this file nor any household data reaches the production bundle.
// Open two tabs to see "live" sync between them (BroadcastChannel).
import type { AuthState, Backend, Data, Op, RawDoc, SnapMeta } from './types'

type Listener = () => void

export function createMemoryBackend(): Backend {
  const params = new URLSearchParams(location.search)
  let name = params.get('as') ?? ''
  const latency = Number(params.get('latency') ?? 0)
  const store = new Map<string, Data>() // path -> data
  const listeners = new Set<Listener>()
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('xmas-demo') : null
  let ready = false

  const emit = () => listeners.forEach((l) => l())

  const load = (async () => {
    if (params.has('empty')) return
    const res = await fetch(`${import.meta.env.BASE_URL}seed/seed.json`)
    const seed = await res.json()
    if (!name) name = seed.allow?.[0]?.name ?? 'Demo'
    // @ts-expect-error plain JS module shared with the seed script
    const { buildDocs } = await import('../../scripts/expand.mjs')
    const { items, orders, meta } = buildDocs(seed)
    const t = Date.now()
    for (const { id, ...d } of items) store.set(`items/${id}`, { ...d, createdAt: t, updatedAt: t })
    for (const { id, ...d } of orders) store.set(`orders/${id}`, d)
    store.set('meta/house', meta)
    store.set('pad/main', { text: '', updatedBy: null, updatedAt: null })
  })().then(() => {
    ready = true
    emit()
  })

  const resolve = (prev: Data | undefined, data: Data): Data => {
    const out: Data = {}
    for (const [k, v] of Object.entries(data)) {
      if (v && typeof v === 'object' && '__now' in v) out[k] = Date.now()
      else if (v && typeof v === 'object' && '__inc' in v)
        out[k] = Number(prev?.[k] ?? 0) + (v as { __inc: number }).__inc
      else out[k] = v
    }
    return out
  }

  const apply = (ops: Op[]) => {
    for (const o of ops) {
      const prev = store.get(o.path)
      if (o.op === 'delete') store.delete(o.path)
      else if (o.op === 'set') store.set(o.path, o.merge ? { ...prev, ...resolve(prev, o.data) } : resolve(prev, o.data))
      else if (prev) store.set(o.path, { ...prev, ...resolve(prev, o.data) })
    }
    emit()
  }

  chan?.addEventListener('message', (e) => apply(e.data as Op[]))

  const docsIn = (prefix: string): RawDoc[] => {
    const out: RawDoc[] = []
    for (const [path, data] of store) {
      if (!path.startsWith(prefix + '/')) continue
      const rest = path.slice(prefix.length + 1)
      if (rest.includes('/')) continue
      out.push({ id: rest, data, pending: false })
    }
    return out
  }

  const sub = (fn: Listener) => {
    listeners.add(fn)
    if (ready) fn()
    return () => listeners.delete(fn)
  }

  const meta: SnapMeta = { fromCache: false, pendingWrites: false }

  return {
    demo: true,
    watchAuth(cb: (s: AuthState) => void) {
      cb({ status: 'loading' })
      if (params.has('signedout')) cb({ status: 'signed-out' })
      else if (params.has('denied')) cb({ status: 'denied', email: 'someone.else@example.com' })
      else
        void load.then(() => {
          const n = name || 'Demo'
          cb({ status: 'ok', me: { uid: n, email: `${n.toLowerCase()}@demo`, name: n, photo: null } })
        })
      return () => {}
    },
    async signIn() {
      location.search = ''
    },
    async signOut() {
      location.search = '?signedout'
    },
    listen(collection, cb, onError) {
      // &loadfail: the live connection errors before any data arrives.
      if (params.has('loadfail')) {
        const t = setTimeout(() => onError?.('internal'), 600)
        return () => clearTimeout(t)
      }
      return sub(() => cb(docsIn(collection), meta))
    },
    listenActivity(limit, cb) {
      return sub(() =>
        cb(docsIn('activity').sort((a, b) => Number(b.data.at ?? 0) - Number(a.data.at ?? 0)).slice(0, limit)),
      )
    },
    listenDoc(path, cb) {
      return sub(() => {
        const d = store.get(path)
        cb(d ? { id: path.split('/').pop()!, data: d, pending: false } : null)
      })
    },
    listenNotes(itemId, cb) {
      return sub(() => cb(docsIn(`items/${itemId}/notes`).sort((a, b) => Number(a.data.at ?? 0) - Number(b.data.at ?? 0))))
    },
    newId() {
      return Math.random().toString(36).slice(2, 12)
    },
    async commit(ops) {
      await load
      if (latency) await new Promise((r) => setTimeout(r, latency))
      apply(ops)
      chan?.postMessage(ops)
    },
  }
}
