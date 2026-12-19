#!/usr/bin/env node
// Fails if the built site could carry household data.
// - Always: no demo/seed code, no email addresses, nothing shaped like a flight number.
// - Locally (when seed/seed.json exists): no string from the seed appears in dist/.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
if (!existsSync(dist)) {
  console.error('dist/ not found; run npm run build first')
  process.exit(1)
}

const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(js|css|html|json|txt|map)$/.test(f)) files.push(p)
  }
}
walk(dist)
const text = files.map((f) => [f, readFileSync(f, 'utf8')])

const problems = []
const generic = [
  [/seed\/seed\.json/, 'reference to seed/seed.json'],
  [/buildDocs|createMemoryBackend/, 'dev-only demo code'],
  [/[A-Za-z0-9._%+-]+@(gmail|icloud|yahoo|outlook|hotmail)\.com/i, 'an email address'],
  [/\b(?:VA|AA|UA|DL|AS|B6|WN|NK|F9|G4|ALL?)\s?\d{3,4}\b/, 'something shaped like a flight number'],
]
// Placeholder Firebase config is allowed (the site shows "setup isn't
// finished" instead of a sign-in button), but say so loudly in the log.
// Match the config value itself; the app's own "is it configured?" test also
// contains the word, so a bare search would always fire.
const placeholder = text.some(([, t]) => /apiKey:\s*["'`]REPLACE_ME/.test(t))
for (const [f, t] of text) {
  for (const [re, what] of generic) if (re.test(t)) problems.push(`${f.replace(root + '/', '')}: ${what}`)
}

const seedPath = join(root, 'seed/seed.json')
if (existsSync(seedPath)) {
  const seed = JSON.parse(readFileSync(seedPath, 'utf8'))
  const strings = new Set()
  const collect = (v) => {
    if (typeof v === 'string') {
      if (v.length >= 6 && !/^\d{4}-\d{2}-\d{2}$/.test(v) && !/^\d{2}:\d{2}$/.test(v)) strings.add(v)
    } else if (Array.isArray(v)) v.forEach(collect)
    else if (v && typeof v === 'object') Object.values(v).forEach(collect)
  }
  collect(seed)
  // Generic UI words that may legitimately appear in the app chrome.
  for (const ok of [
    'Christmas week', 'America/New_York', 'Breakfast', 'Delivery', 'Walk-in', 'Pickup',
    // data vocabulary (field values), not household content
    'breakfast', 'dinner', 'flight', 'other', 'event', 'decision', 'grocery', 'evening',
  ]) strings.delete(ok)
  for (const [f, t] of text) {
    for (const s of strings) if (t.includes(s)) problems.push(`${f.replace(root + '/', '')}: seed text "${s.slice(0, 24)}…"`)
  }
}

if (problems.length) {
  console.error('Bundle check FAILED — household data may be in the build:')
  for (const p of [...new Set(problems)]) console.error('  ' + p)
  process.exit(1)
}
if (placeholder) {
  const msg = 'Firebase config is still the placeholder: the site will say setup is not finished. Fill in src/firebase-config.ts.'
  console.log(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : `Warning: ${msg}`)
}
console.log(`Bundle check passed (${files.length} files${existsSync(seedPath) ? ', compared against seed' : ''}).`)
