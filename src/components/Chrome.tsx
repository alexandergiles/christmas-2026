import { useEffect, useRef, useState } from 'preact/hooks'
import {
  activity,
  hosts,
  dismissToast,
  fromCache,
  isDemo,
  itemsLoaded,
  loadError,
  me,
  nowMs,
  online,
  pendingWrites,
  restoreItem,
  signOut,
  today,
  toast,
  writeError,
} from '../store'
import { fmtStamp } from '../time'
import { Icon } from './Icon'
import { OwnerBullet } from './Owner'

/** Last few changes, newest first. Collapsed to one line; tap for more. */
export function ActivityStrip() {
  const [open, setOpen] = useState(false)
  const [restored, setRestored] = useState<Set<string>>(new Set())
  const list = activity.value
  if (!list.length) return null
  const shown = open ? list.slice(0, 8) : list.slice(0, 1)
  return (
    <section class={`activity${open ? ' is-open' : ''}`} aria-label="Recent changes">
      <ol aria-live="polite">
        {shown.map((a) => (
          <li class={a.actor === me.value?.name ? 'mine' : 'theirs'}>
            <span class="a-who">{a.actor}</span> {a.verb} <span class="a-what">{a.title}</span>
            <span class="a-when"> · {fmtStamp(a.at, today.value)}</span>
            {open && a.verb === 'deleted' && a.itemId && a.kind !== 'pad' && !restored.has(a.id) && (
              <button
                type="button"
                class="activity-restore"
                onClick={() => {
                  restoreItem({ id: a.itemId!, title: a.title, kind: a.kind }, true)
                  setRestored(new Set(restored).add(a.id))
                }}
              >
                <Icon name="undo" size={16} /> Restore
              </button>
            )}
          </li>
        ))}
      </ol>
      {list.length > 1 && (
        <button type="button" class="activity-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Less' : 'More'}
        </button>
      )}
    </section>
  )
}

/** Who else is here: a person counts as active if they changed something in the last 10 minutes. */
export function Presence() {
  const mine = me.value?.name
  const latest = new Map<string, number>()
  for (const a of activity.value) if (a.at && !latest.has(a.actor)) latest.set(a.actor, a.at)
  // You know you're here; show the other person, and when they last did something.
  const others = hosts.value.filter((p) => p !== mine)
  if (!others.length) return null
  return (
    <ul class="presence" aria-label="Who else is in">
      {others.map((p) => {
        const at = latest.get(p)
        const mins = at != null ? Math.max(0, Math.round((nowMs.value - at) / 60_000)) : null
        const active = mins != null && mins < 10
        const ago = mins == null ? '' : mins < 1 ? 'just now' : mins < 60 ? `${mins} min ago` : fmtStamp(at!, today.value)
        return (
          <li class={active ? 'active' : ''}>
            <OwnerBullet owner={p} />
            <span class="presence-text">
              {p}
              {ago && <span class="presence-ago"> · {ago}</span>}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** The live region stays mounted so screen readers hear the text change. */
export function SyncStatus() {
  const off = !online.value
  const busy = !off && (pendingWrites.value || fromCache.value)
  const err = loadError.value && itemsLoaded.value ? loadError.value : null
  return (
    <div role="status" class="sync-region">
      {off ? (
        <p class="sync sync-off">
          <Icon name="offline" size={16} /> Offline. Changes save here and sync when you’re back.
        </p>
      ) : err ? (
        <p class="sync sync-off">
          <Icon name="offline" size={16} /> {err}
        </p>
      ) : busy ? (
        <p class="sync sync-busy">
          <Icon name="sync" size={16} /> Syncing…
        </p>
      ) : null}
    </div>
  )
}

export function Toasts() {
  const t = toast.value
  const err = writeError.value
  const undoRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (t?.focus) undoRef.current?.focus()
  }, [t?.id])
  return (
    <div class="toasts" aria-live="polite">
      {err && (
        <div class="toast toast-error" role="alert">
          <span>{err.text}</span>
          {err.retry && (
            <button type="button" class="toast-btn" onClick={err.retry}>
              Try again
            </button>
          )}
          <button type="button" class="toast-btn" aria-label="Dismiss" onClick={() => (writeError.value = null)}>
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {t && (
        <div class="toast" key={t.id}>
          <span>{t.text}</span>
          {t.undo ? (
            <button ref={undoRef} type="button" class="toast-btn" onClick={t.undo}>
              <Icon name="undo" size={18} /> Undo
            </button>
          ) : (
            <button type="button" class="toast-btn" aria-label="Dismiss" onClick={dismissToast}>
              <Icon name="close" size={18} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export function Account() {
  const m = me.value
  if (!m) return null
  return (
    <button type="button" class="account" onClick={() => signOut()}>
      <Icon name="out" size={18} />
      Sign out {m.name}
      {isDemo.value ? ' (demo)' : ''}
    </button>
  )
}
