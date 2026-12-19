export type Kind = 'task' | 'grocery' | 'meal' | 'event' | 'flight' | 'decision' | 'step'
export type Status = 'open' | 'cart' | 'done' | 'resolved'
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'other'

/** Milliseconds since epoch. Firestore timestamps are converted on read. */
export type Millis = number

export interface Item {
  id: string
  kind: Kind
  title: string
  detail: string | null
  /** YYYY-MM-DD in America/New_York */
  day: string | null
  /** HH:MM, 24h. Shown as the time. */
  time: string | null
  /** Display override, e.g. "a.m." or "about 2p" */
  timeLabel: string | null
  /** HH:MM used only for ordering and the "now" marker */
  sortTime: string | null
  slot: Slot | null
  owner: string | null
  orderId: string | null
  group: string | null
  recommendation: string | null
  resolution: string | null
  status: Status
  doneBy: string | null
  doneAt: Millis | null
  noteCount: number
  sort: number
  createdBy: string | null
  createdAt: Millis | null
  updatedBy: string | null
  updatedAt: Millis | null
  deletedAt: Millis | null
  /** True while a local write has not reached the server yet. */
  pending?: boolean
}

export interface Order {
  id: string
  name: string
  how: string | null
  place: string | null
  placeDay: string | null
  arrives: string | null
  arrivesDay: string | null
  sort: number
}

export interface Note {
  id: string
  text: string
  author: string
  at: Millis | null
}

export interface Activity {
  id: string
  actor: string
  verb: string
  title: string
  kind: Kind | 'pad'
  itemId: string | null
  at: Millis | null
}

export interface Pad {
  text: string
  updatedBy: string | null
  updatedAt: Millis | null
}

export interface House {
  title: string
  start: string
  end: string
  tz: string
  people: { name: string; note: string }[]
  local?: string
  weather?: Record<string, string>
  runOfShowSubtitle?: string | null
  /** The two people who sign in, from the allowlist. */
  hosts?: string[]
}

export interface Me {
  uid: string
  email: string
  name: string
  photo: string | null
}

export type ItemPatch = Partial<
  Pick<
    Item,
    | 'title' | 'detail' | 'day' | 'time' | 'timeLabel' | 'sortTime' | 'slot' | 'owner'
    | 'orderId' | 'group' | 'recommendation' | 'resolution' | 'status'
  >
>

export type NewItem = ItemPatch & { kind: Kind; title: string }
