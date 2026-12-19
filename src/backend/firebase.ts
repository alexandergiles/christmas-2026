import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import {
  Timestamp,
  clearIndexedDbPersistence,
  collection,
  doc,
  getDoc,
  increment,
  initializeFirestore,
  limit as qLimit,
  onSnapshot,
  orderBy,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  serverTimestamp,
  terminate,
  writeBatch,
  type DocumentSnapshot,
  type FirestoreError,
} from 'firebase/firestore'
import { firebaseConfig } from '../firebase-config'
import { NAME_KEY, clearCachedUsers } from './hint'
import type { AuthState, Backend, Data, Op, RawDoc } from './types'

function toPlain(v: unknown): unknown {
  if (v instanceof Timestamp) return v.toMillis()
  if (Array.isArray(v)) return v.map(toPlain)
  if (v && typeof v === 'object') {
    const out: Data = {}
    for (const [k, x] of Object.entries(v)) out[k] = toPlain(x)
    return out
  }
  return v
}

function resolveSentinels(data: Data): Data {
  const out: Data = {}
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === 'object' && '__now' in v) out[k] = serverTimestamp()
    else if (v && typeof v === 'object' && '__inc' in v) out[k] = increment((v as { __inc: number }).__inc)
    else out[k] = v
  }
  return out
}

function raw(d: DocumentSnapshot): RawDoc {
  return {
    id: d.id,
    data: toPlain(d.data({ serverTimestamps: 'estimate' }) ?? {}) as Data,
    pending: d.metadata.hasPendingWrites,
  }
}

export function createFirebaseBackend(): Backend {
  const app = initializeApp(firebaseConfig)
  const auth = getAuth(app)
  void setPersistence(auth, browserLocalPersistence)
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })

  /**
   * Is this account on the allow list? A device that was allowed before
   * starts straight away from its cached answer and re-checks in the
   * background, so a weak signal never holds the plan back.
   */
  async function checkAccess(user: User, cb: (s: AuthState) => void) {
    const email = user.email!.toLowerCase()
    const me = (name: string) => ({ uid: user.uid, email, name, photo: user.photoURL })
    const cached = localStorage.getItem(NAME_KEY + email)
    if (cached) cb({ status: 'ok', me: me(cached) })
    try {
      const snap = await getDoc(doc(db, 'allow', email))
      if (!snap.exists()) {
        localStorage.removeItem(NAME_KEY + email)
        return cb({ status: 'denied', email })
      }
      const name = String(snap.data().name ?? user.displayName?.split(' ')[0] ?? email)
      localStorage.setItem(NAME_KEY + email, name)
      if (name !== cached) cb({ status: 'ok', me: me(name) })
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'permission-denied') {
        localStorage.removeItem(NAME_KEY + email)
        return cb({ status: 'denied', email })
      }
      if (!cached) cb({ status: 'signed-out', error: 'Can’t reach the server to check access. Try again when you have signal.' })
    }
  }

  return {
    demo: false,

    watchAuth(cb) {
      cb({ status: 'loading' })
      return onAuthStateChanged(auth, (user) => {
        if (!user || !user.email) return cb({ status: 'signed-out' })
        void checkAccess(user, cb)
      })
    },

    async signIn() {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(auth, provider)
    },

    async signOut() {
      await fbSignOut(auth)
      // Leave nothing from the plan on this phone: drop the offline copy too.
      clearCachedUsers()
      try {
        await terminate(db)
        await clearIndexedDbPersistence(db)
      } catch {
        /* another tab still has it open; it clears when that tab signs out */
      }
      location.reload()
    },

    listen(name, cb, onError) {
      return onSnapshot(
        collection(db, name),
        { includeMetadataChanges: true },
        (snap) => cb(snap.docs.map(raw), { fromCache: snap.metadata.fromCache, pendingWrites: snap.metadata.hasPendingWrites }),
        (e: FirestoreError) => onError?.(e.code),
      )
    },

    listenActivity(limit, cb, onError) {
      const q = query(collection(db, 'activity'), orderBy('at', 'desc'), qLimit(limit))
      return onSnapshot(
        q,
        (snap) => cb(snap.docs.map(raw)),
        (e: FirestoreError) => onError?.(e.code),
      )
    },

    listenDoc(path, cb, onError) {
      return onSnapshot(
        doc(db, path),
        { includeMetadataChanges: true },
        (d) => cb(d.exists() ? raw(d) : null),
        (e: FirestoreError) => onError?.(e.code),
      )
    },

    listenNotes(itemId, cb) {
      const q = query(collection(db, 'items', itemId, 'notes'), orderBy('at', 'asc'))
      return onSnapshot(q, { includeMetadataChanges: true }, (snap) => cb(snap.docs.map(raw)))
    },

    newId() {
      return doc(collection(db, 'items')).id
    },

    async commit(ops: Op[]) {
      const batch = writeBatch(db)
      for (const o of ops) {
        const ref = doc(db, o.path)
        if (o.op === 'set') batch.set(ref, resolveSentinels(o.data), { merge: !!o.merge })
        else if (o.op === 'update') batch.update(ref, resolveSentinels(o.data))
        else batch.delete(ref)
      }
      await batch.commit()
    },
  }
}
