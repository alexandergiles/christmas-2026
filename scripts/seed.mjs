#!/usr/bin/env node
// Loads seed/seed.json (gitignored) into Firestore with firebase-admin.
//
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json npm run seed            add anything missing, keep edits
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json npm run seed -- --reset wipe items/orders/activity, reload
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json npm run seed -- --allow-only   sync the allowlist only
//   GOOGLE_APPLICATION_CREDENTIALS=/path/to/key.json npm run seed -- --rules        also publish firestore.rules
//   ... --dry-run   print what would be written, touch nothing
//
// Items get stable ids, so a plain re-run never duplicates and never overwrites
// anything checked off or edited in the app.

import { readFileSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { initializeApp, applicationDefault } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { getSecurityRules } from 'firebase-admin/security-rules'
import { buildDocs } from './expand.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const args = new Set(process.argv.slice(2))
const RESET = args.has('--reset')
const ALLOW_ONLY = args.has('--allow-only')
const RULES = args.has('--rules')
const DRY = args.has('--dry-run')

const seedPath = resolve(root, 'seed/seed.json')
if (!existsSync(seedPath)) {
  console.error('seed/seed.json not found. It is gitignored on purpose; restore it from your own copy.')
  process.exit(1)
}
const seed = JSON.parse(readFileSync(seedPath, 'utf8'))

const projectId = process.env.FIREBASE_PROJECT_ID || readProjectId()
if (!DRY && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to the service-account key path (kept outside the repo).')
  process.exit(1)
}

function readProjectId() {
  try {
    return JSON.parse(readFileSync(resolve(root, '.firebaserc'), 'utf8')).projects.default
  } catch {
    return undefined
  }
}

async function deleteCollection(db, path) {
  const snap = await db.collection(path).get()
  let n = 0
  const writer = db.bulkWriter()
  for (const doc of snap.docs) {
    if (path === 'items') {
      const notes = await doc.ref.collection('notes').get()
      notes.docs.forEach((nd) => writer.delete(nd.ref))
    }
    writer.delete(doc.ref)
    n++
  }
  await writer.close()
  return n
}

async function main() {
  const { items, orders, meta } = buildDocs(seed)
  const allow = (seed.allow ?? []).map((a) => ({ email: a.email.trim().toLowerCase(), name: a.name }))

  if (DRY) {
    console.log(`project: ${projectId ?? '(from credentials)'}`)
    console.log(`allow: ${allow.length} account(s)`)
    console.log(`items: ${items.length} (${countBy(items, 'kind')})`)
    console.log(`orders: ${orders.length}`)
    return
  }

  initializeApp({ credential: applicationDefault(), ...(projectId ? { projectId } : {}) })
  const db = getFirestore()

  if (RULES) {
    const source = readFileSync(resolve(root, 'firestore.rules'), 'utf8')
    await getSecurityRules().releaseFirestoreRulesetFromSource(source)
    console.log('rules: published firestore.rules')
  }

  // Allowlist: make it exactly match seed.allow.
  const existingAllow = await db.collection('allow').get()
  const wanted = new Set(allow.map((a) => a.email))
  for (const d of existingAllow.docs) if (!wanted.has(d.id)) await d.ref.delete()
  for (const a of allow) await db.doc(`allow/${a.email}`).set({ name: a.name })
  console.log(`allow: ${allow.length} account(s) (${allow.map((a) => a.name).join(', ')})`)
  if (ALLOW_ONLY) return

  if (RESET) {
    const n1 = await deleteCollection(db, 'items')
    const n2 = await deleteCollection(db, 'orders')
    const n3 = await deleteCollection(db, 'activity')
    console.log(`reset: removed ${n1} items, ${n2} orders, ${n3} activity entries`)
  } else {
    // Purge items soft-deleted in the app (undo window long passed).
    const gone = await db.collection('items').where('deletedAt', '!=', null).get()
    for (const d of gone.docs) await d.ref.delete()
    if (gone.size) console.log(`purged ${gone.size} deleted item(s)`)
  }

  const now = FieldValue.serverTimestamp()
  let added = 0
  let kept = 0
  const writer = db.bulkWriter()
  const existing = new Set((await db.collection('items').select().get()).docs.map((d) => d.id))
  for (const { id, ...data } of items) {
    if (existing.has(id)) { kept++; continue }
    writer.create(db.doc(`items/${id}`), { ...data, createdAt: now, updatedAt: now })
    added++
  }
  for (const { id, ...data } of orders) writer.set(db.doc(`orders/${id}`), data, { merge: true })
  writer.set(db.doc('meta/house'), meta)
  const pad = await db.doc('pad/main').get()
  if (!pad.exists) writer.set(db.doc('pad/main'), { text: '', updatedBy: 'seed', updatedAt: now })
  await writer.close()
  console.log(`items: ${added} added, ${kept} already there (left as is)`)
  console.log(`orders: ${orders.length} upserted; meta/house written`)
}

function countBy(arr, key) {
  const c = {}
  for (const x of arr) c[x[key]] = (c[x[key]] ?? 0) + 1
  return Object.entries(c).map(([k, v]) => `${k} ${v}`).join(', ')
}

main().catch((err) => {
  console.error(err.message ?? err)
  process.exit(1)
})
