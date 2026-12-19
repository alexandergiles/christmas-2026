import type { Me } from '../types'

/** Sentinel: server time on write. */
export const NOW = { __now: true } as const
export type Now = typeof NOW
export interface Inc {
  __inc: number
}
export const inc = (n: number): Inc => ({ __inc: n })

export type Data = Record<string, unknown>

export type Op =
  | { op: 'set'; path: string; data: Data; merge?: boolean }
  | { op: 'update'; path: string; data: Data }
  | { op: 'delete'; path: string }

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out'; error?: string }
  | { status: 'denied'; email: string }
  | { status: 'ok'; me: Me }

export interface RawDoc {
  id: string
  data: Data
  pending: boolean
}

export interface SnapMeta {
  fromCache: boolean
  pendingWrites: boolean
}

export type Unsub = () => void

export interface Backend {
  readonly demo: boolean
  watchAuth(cb: (s: AuthState) => void): Unsub
  signIn(): Promise<void>
  signOut(): Promise<void>
  /** Live collection: items, orders. onError gets the backend's error code. */
  listen(collection: 'items' | 'orders', cb: (docs: RawDoc[], meta: SnapMeta) => void, onError?: (code: string) => void): Unsub
  /** Live, newest first, limited. */
  listenActivity(limit: number, cb: (docs: RawDoc[]) => void, onError?: (code: string) => void): Unsub
  listenDoc(path: string, cb: (doc: RawDoc | null) => void, onError?: (code: string) => void): Unsub
  listenNotes(itemId: string, cb: (docs: RawDoc[]) => void): Unsub
  newId(): string
  /** Applies all ops atomically. Resolves when the server has them (may be much later offline). */
  commit(ops: Op[]): Promise<void>
}
