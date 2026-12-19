import { ActivityStrip } from '../components/Chrome'
import { useEffect, useRef, useState } from 'preact/hooks'
import { me, pad, padLoaded, savePad, today } from '../store'
import { fmtStamp } from '../time'

const SAVE_MS = 700

export function Notes() {
  const [text, setText] = useState(pad.value.text)
  const [dirty, setDirty] = useState(false)
  const [theirs, setTheirs] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const lastSent = useRef(pad.value.text)
  const p = pad.value

  // Remote changes: take them unless there are unsaved local edits.
  useEffect(() => {
    if (p.text === lastSent.current) return
    if (dirty) setTheirs(p.text)
    else {
      setText(p.text)
      lastSent.current = p.text
    }
  }, [p.text, p.updatedAt])

  useEffect(() => () => clearTimeout(timer.current), [])

  const flush = (value: string) => {
    clearTimeout(timer.current)
    if (value === lastSent.current) return setDirty(false)
    lastSent.current = value
    savePad(value)
    setDirty(false)
  }

  const onInput = (value: string) => {
    setText(value)
    setDirty(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => flush(value), SAVE_MS)
  }

  const status = dirty
    ? 'Saving…'
    : p.updatedAt
      ? `Saved · ${p.updatedBy === me.value?.name ? 'you' : p.updatedBy}, ${fmtStamp(p.updatedAt, today.value)}`
      : ''

  return (
    <section class="view notes-view" aria-labelledby="n-h">
      <div class="view-head">
        <h1 id="n-h">Notes</h1>
        <p class="view-sub">
          {status}
        </p>
      </div>
      <ActivityStrip />
      {theirs != null && (
        <div class="callout" role="alert">
          <span>{p.updatedBy} changed these notes while you were typing.</span>
          <button
            type="button"
            class="btn btn-quiet"
            onClick={() => {
              setText(theirs)
              lastSent.current = theirs
              setDirty(false)
              setTheirs(null)
            }}
          >
            Load theirs
          </button>
          <button
            type="button"
            class="btn btn-quiet"
            onClick={() => {
              const merged = `${theirs}\n\n— ${me.value?.name ?? 'My'} version —\n${text}`
              setText(merged)
              flush(merged)
              setTheirs(null)
            }}
          >
            Keep both
          </button>
        </div>
      )}
      <label class="sr-only" for="pad">
        Shared notes
      </label>
      <textarea
        id="pad"
        class="pad"
        value={text}
        disabled={!padLoaded.value}
        placeholder="Anything that doesn’t fit elsewhere: door codes for guests, who’s bringing what, the Wi-Fi password."
        onInput={(e) => onInput(e.currentTarget.value)}
        onBlur={() => dirty && flush(text)}
      />
    </section>
  )
}
