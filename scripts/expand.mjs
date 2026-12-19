// Expands the authoring format in seed/seed.json into Firestore documents.
// Shared by scripts/seed.mjs and the dev-only demo mode (never bundled in production).

// `part` is a rough time of day for anything without a clock time.
const PART_TIME = { am: '09:00', pm: '15:00', evening: '19:00' }
const PART_LABEL = { am: 'a.m.', pm: 'p.m.', evening: 'evening' }
const SLOT_TIME = { breakfast: '08:30', lunch: '12:30', dinner: '18:30' }

const slug = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-').slice(0, 40)

export function buildDocs(seed) {
  const items = []
  let sort = 0
  const base = (o) => ({
    detail: null, day: null, time: null, timeLabel: null, sortTime: null, slot: null, owner: null,
    orderId: null, group: null, recommendation: null, resolution: null,
    status: 'open', doneBy: null, doneAt: null, noteCount: 0, deletedAt: null,
    createdBy: 'seed', updatedBy: 'seed', sort: sort++, ...o,
  })

  for (const m of seed.meals ?? []) {
    items.push(base({
      id: `meal-${m.day}-${m.slot}`, kind: 'meal', title: m.title, detail: m.detail ?? null,
      day: m.day, slot: m.slot, time: m.time ?? null, sortTime: m.time ?? SLOT_TIME[m.slot] ?? null,
    }))
  }
  for (const e of seed.events ?? []) {
    items.push(base({
      id: `${e.kind ?? 'event'}-${e.day}-${slug(e.title)}`, kind: e.kind ?? 'event', title: e.title,
      detail: e.detail ?? null, day: e.day, slot: 'other', time: e.time ?? null,
      timeLabel: e.part ? PART_LABEL[e.part] : null, sortTime: e.time ?? (e.part ? PART_TIME[e.part] : null),
    }))
  }
  for (const t of seed.tasks ?? []) {
    items.push(base({
      id: `task-${t.day}-${slug(t.title)}`, kind: 'task', title: t.title, detail: t.detail ?? null,
      day: t.day, time: t.time ?? null, timeLabel: t.part ? PART_LABEL[t.part] : null,
      sortTime: t.time ?? (t.part ? PART_TIME[t.part] : null), owner: t.owner ?? 'TBD',
    }))
  }
  const orders = []
  for (const [oi, o] of (seed.orders ?? []).entries()) {
    orders.push({
      id: o.id, name: o.name, how: o.how ?? null, place: o.place ?? null, placeDay: o.placeDay ?? null,
      arrives: o.arrives ?? null, arrivesDay: o.arrivesDay ?? null, sort: oi, deletedAt: null,
    })
    let li = 0
    for (const g of o.groups ?? []) {
      for (const line of g.lines) {
        items.push(base({
          id: `g-${o.id}-${String(li++).padStart(2, '0')}-${slug(line).slice(0, 20)}`,
          kind: 'grocery', title: line, orderId: o.id, group: g.group || null,
        }))
      }
    }
  }
  for (const d of seed.decisions ?? []) {
    items.push(base({
      id: `decision-${slug(d.title)}`, kind: 'decision', title: d.title, recommendation: d.recommendation ?? null,
    }))
  }
  const ros = seed.runOfShow
  for (const [si, s] of (ros?.steps ?? []).entries()) {
    items.push(base({
      id: `step-${String(si).padStart(2, '0')}`, kind: 'step', title: s.title, detail: s.detail ?? null,
      day: ros.day, time: s.time ?? null, sortTime: s.time ?? null, timeLabel: s.label ?? null,
    }))
  }
  const hosts = (seed.allow ?? []).map((a) => a.name).filter(Boolean).slice(0, 2)
  const meta = { ...seed.house, hosts, runOfShowSubtitle: ros?.subtitle ?? null }
  const seen = new Set()
  for (const it of items) {
    if (seen.has(it.id)) throw new Error(`duplicate item id ${it.id}; make the titles distinct`)
    seen.add(it.id)
  }
  return { items, orders, meta }
}
