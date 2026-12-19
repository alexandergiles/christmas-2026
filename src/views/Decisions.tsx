import { ActivityStrip } from '../components/Chrome'
import { AddItem } from '../components/AddItem'
import { ItemRow } from '../components/ItemRow'
import { itemsOf } from '../store'

export function Decisions() {
  const all = itemsOf('decision').sort((a, b) => a.sort - b.sort)
  const open = all.filter((d) => d.status !== 'resolved')
  const resolved = all.filter((d) => d.status === 'resolved')
  return (
    <section class="view decisions" aria-labelledby="d-h">
      <div class="view-head">
        <h1 id="d-h">Decisions & gaps</h1>
        <p class="view-sub">
          {open.length} open{resolved.length > 0 && ` · ${resolved.length} resolved`}
        </p>
      </div>
      <ActivityStrip />
      <div class="group">
        <ul class="rows rows-decisions">
          {open.map((d) => (
            <ItemRow key={d.id} item={d} />
          ))}
        </ul>
        {open.length === 0 && <p class="empty">Nothing open. Every gap has an answer.</p>}
        <AddItem kind="decision" label="Add an open question" primary />
      </div>
      {resolved.length > 0 && (
        <div class="group">
          <h2 class="group-h">Resolved</h2>
          <ul class="rows rows-decisions">
            {resolved.map((d) => (
              <ItemRow key={d.id} item={d} />
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
