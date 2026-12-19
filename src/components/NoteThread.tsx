import { useEffect, useState } from 'preact/hooks'
import { addNote, deleteNote, listenNotes, today } from '../store'
import { fmtStamp } from '../time'
import type { Item, Note } from '../types'
import { Icon } from './Icon'

export function NoteThread({ item }: { item: Item }) {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [text, setText] = useState('')

  useEffect(() => listenNotes(item.id, setNotes), [item.id])

  const submit = (e: Event) => {
    e.preventDefault()
    if (!text.trim()) return
    addNote(item, text)
    setText('')
  }

  return (
    <div class="notes">
      {notes === null ? (
        item.noteCount > 0 && <p class="notes-loading">Loading notes…</p>
      ) : (
        notes.length > 0 && (
          <ol class="notes-list" aria-label="Notes">
            {notes.map((n) => (
              <li class="note">
                <p class="note-text">{n.text}</p>
                <p class="note-by">
                  {n.author} · {fmtStamp(n.at, today.value)}
                  <button type="button" class="link-btn" onClick={() => deleteNote(item, n)} aria-label={`Delete note by ${n.author}`}>
                    Delete
                  </button>
                </p>
              </li>
            ))}
          </ol>
        )
      )}
      <form class="note-add" onSubmit={submit}>
        <label class="sr-only" for={`note-${item.id}`}>
          Add a note
        </label>
        <textarea
          id={`note-${item.id}`}
          rows={1}
          placeholder="Add a note"
          value={text}
          maxLength={4000}
          onInput={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) submit(e)
          }}
        />
        <button type="submit" class="btn btn-icon" aria-label="Add note" disabled={!text.trim()}>
          <Icon name="plus" size={20} />
        </button>
      </form>
    </div>
  )
}
