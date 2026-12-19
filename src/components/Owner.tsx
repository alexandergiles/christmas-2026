import { useId, useState } from 'preact/hooks'
import { hosts, ownerKey } from '../store'

function initials(owner: string): string {
  const k = ownerKey(owner)
  if (k === 'tbd') return '?'
  if (k === 'both') return hosts.value.map((h) => h.charAt(0).toUpperCase()).join('')
  return owner.trim().charAt(0).toUpperCase()
}

/** Small round owner mark, like a route bullet. */
export function OwnerBullet({ owner, withName }: { owner: string; withName?: boolean }) {
  const k = ownerKey(owner)
  const name = k === 'tbd' ? 'No one yet' : owner
  return (
    <span class={`owner owner-${k}`}>
      <span class="bullet" aria-hidden="true">
        {initials(owner)}
      </span>
      {withName ? <span class="owner-name">{name}</span> : <span class="sr-only">{name}</span>}
    </span>
  )
}

export function OwnerPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const h = hosts.value
  const both = h.length === 2 ? `${h[0]} + ${h[1]}` : null
  const CHOICES = [...h, ...(both ? [both] : []), 'TBD']
  const isOther = !CHOICES.includes(value)
  const name = useId()
  const [other, setOther] = useState(isOther ? value : '')
  return (
    <fieldset class="field seg">
      <legend class="field-label">Who</legend>
      {CHOICES.map((c) => (
        <label class={`seg-opt${value === c ? ' on' : ''}`}>
          <input type="radio" name={name} checked={value === c} onChange={() => onChange(c)} />
          {c === 'TBD' ? 'No one yet' : c === both ? 'Both' : c}
        </label>
      ))}
      <label class={`seg-opt seg-other${isOther ? ' on' : ''}`}>
        <span class="sr-only">Someone else</span>
        <input
          type="text"
          placeholder="Someone else"
          value={other}
          onFocus={() => other && onChange(other)}
          onInput={(e) => {
            setOther(e.currentTarget.value)
            onChange(e.currentTarget.value || 'TBD')
          }}
        />
      </label>
    </fieldset>
  )
}
