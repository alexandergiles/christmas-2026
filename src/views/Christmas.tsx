import { Fragment } from 'preact'
import { AddItem } from '../components/AddItem'
import { ItemRow, timeText } from '../components/ItemRow'
import { byTime, house, isOpen, itemsOf, minutesOf, now } from '../store'
import { fmtClock, fmtTime } from '../time'
import type { Item } from '../types'

export const XMAS = '2026-12-25'

function span(mins: number): string {
  const m = Math.abs(mins)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} hr ${r} min` : `${h} hr`
}

/**
 * The Christmas Day run of show. On the 25th: the next open step (late ones
 * included, flagged), and a gold "now" rule between steps.
 */
export function RunOfShow({ embedded }: { embedded?: boolean }) {
  const steps = itemsOf('step').sort(byTime)
  const n = now.value
  const live = n.day === XMAS
  const nowMin = n.minutes
  // Next = the first step not yet done, in order, whatever its time.
  const next = live ? steps.find(isOpen) : undefined
  const lateBy = next ? nowMin - minutesOf(next) : 0
  const late = !!next && lateBy > 0
  const nowIdx = live ? steps.findIndex((s) => minutesOf(s) > nowMin) : -1
  const subtitle = house.value?.runOfShowSubtitle
  const first = steps[0]
  const last = steps[steps.length - 1]

  const rule = (
    <li class="now-rule" aria-label={`Now, ${fmtClock(Date.now())}`}>
      <span class="now-label">Now · {fmtClock(Date.now())}</span>
    </li>
  )

  return (
    <div class={`run-wrap${embedded ? ' is-embedded' : ''}`}>
      {embedded && <h2 class="group-h">Run of show</h2>}
      {subtitle && <p class="view-note">{subtitle}</p>}
      {live && next && (
        <div class={`up-next${late ? ' is-late' : ''}`}>
          <p class="up-next-when">
            {late
              ? `Late by ${span(lateBy)} · was ${next.timeLabel ?? fmtTime(next.time)}`
              : `Next${next.time ? ` at ${next.timeLabel ?? fmtTime(next.time)}` : ''} · ${lateBy === 0 ? 'now' : 'in ' + span(lateBy)}`}
          </p>
          <p class="up-next-what">{next.title}</p>
        </div>
      )}
      {live && !next && steps.length > 0 && <p class="up-next done-all">Every step is done. Merry Christmas.</p>}
      {!live && first && last && (
        <p class="view-note">
          {steps.length} steps, {timeText(first)} to {timeText(last)}.
        </p>
      )}

      <ol class="rows rows-timed run" aria-label="Run of show">
        {steps.map((s: Item, idx) => (
          <Fragment key={s.id}>
            {idx === nowIdx && rule}
            <ItemRow
              item={s}
              lead={timeText(s)}
              next={next?.id === s.id ? (late ? `Late · ${span(lateBy)}` : 'Next') : undefined}
              late={next?.id === s.id && late}
            />
          </Fragment>
        ))}
        {live && nowIdx === -1 && steps.length > 0 && rule}
      </ol>
      {steps.length === 0 && <p class="empty">No steps yet. Add the first one below.</p>}
      <div class="group">
        <AddItem kind="step" label="Add a step" primary={!embedded} />
      </div>
    </div>
  )
}
