# Christmas week

A small shared planner for one household's Christmas week. It has seven views: Today, Week, Tasks, Groceries, Decisions, Christmas Day and Notes. It's built for two phones in a kitchen. Either person can check things off, add notes and add items, and the other sees the change within seconds.

Live at **https://alexandergiles.github.io/christmas-2026/**. Until you sign in, it shows only a sign-in screen.

## How it's put together

- **Vite + TypeScript + Preact with @preact/signals.** Preact is about 4 KB and uses plain TSX, so there's no extra compiler step to learn. Signals pair well with Firestore's live listeners: a snapshot updates a signal, and only the rows that read it re-render. There's no UI kit; the styling is hand-written CSS in `src/styles/`.
- **Firebase.** Google sign-in, plus Firestore with real-time listeners and an on-device cache (`persistentLocalCache`), so edits made without signal sync later.
- **GitHub Pages**, deployed by `.github/workflows/deploy.yml` on every push to `main`.
- **Fast first load.** The app paints first and Firebase (most of the download) loads after it. A phone that has signed in before goes straight to the plan and re-checks access in the background. A small service worker (`public/sw.js`) keeps the page and its built files on the phone so it opens with no signal; it never caches Firebase or Google traffic.
- **Christmas Day** is door 25 on Today: the run of show sits at the top, with a live "now" line and the next step (flagged "Late" if it slips). `#/christmas` still links there.

### Privacy model

The site and this repo are public, so they hold **no household content**: no names, flights, schedule or lists.

- Everything lives in Firestore. It's loaded once from `seed/seed.json`, which is gitignored and never committed, by `scripts/seed.mjs`.
- `firestore.rules` allow read and write only to signed-in Google accounts listed in the `allow` collection. Only the admin seed script can write that collection, so no email address appears in the repo either.
- The build runs `npm run check:bundle`, which fails the deploy if anything shaped like seed data, an email address or a flight number ends up in `dist/`. Run locally with `seed/seed.json` present, it also checks every seed string. While `src/firebase-config.ts` still has its `REPLACE_ME` placeholders it warns, and the live site shows "Sign-in opens once setup is finished" instead of a sign-in button.
- Even the two of you are not named in the code. The app learns names from Firestore (`allow` and `meta/house.hosts`) after sign-in.
- **Sign out** also wipes the offline copy of the plan from that phone, so a borrowed phone keeps nothing.
- `PRODUCT.md`, `.impeccable/` and `.claude/` (design notes, mocks and screenshots) are gitignored for the same reason.

### Data model (Firestore)

| Collection | What |
|---|---|
| `items/{id}` | Everything you can check off. `kind` is one of task, grocery, meal, event, flight, decision or step. Fields: `title`, `detail`, `day` (YYYY-MM-DD), `time` (HH:MM), `timeLabel`, `slot`, `owner`, `orderId`, `group`, `recommendation`, `status` (open, cart, done or resolved), `doneBy`, `doneAt`, `noteCount`, `deletedAt` |
| `items/{id}/notes/{id}` | Threaded notes: `text`, `author`, `at` |
| `orders/{id}` | Grocery orders: `name`, `how`, `place`/`placeDay`, `arrives`/`arrivesDay` |
| `activity/{id}` | The "who changed what" strip. Append-only. |
| `pad/main` | The shared Notes scratchpad |
| `meta/house` | Dates, time zone, people, weather and the two hosts' names (used for the owner picker) |
| `allow/{email}` | Who may sign in. Written only by the seed script. |

Deleting an item sets `deletedAt`, and the undo toast clears it again. The next seed run purges deleted items.

## One-time setup

1. **Firebase console** (console.firebase.google.com):
   1. Add a project. Analytics is optional.
   2. Build → Authentication → Get started → Sign-in method → **Google** → Enable.
   3. Authentication → Settings → **Authorized domains** → add `alexandergiles.github.io`.
   4. Build → **Firestore Database** → Create database. Choose production mode and a US location.
   5. Project settings → General → Your apps → **Web** app. Copy the config into `src/firebase-config.ts`. These values aren't secret.
   6. Project settings → Service accounts → **Generate new private key**. Keep the file **outside** this repo, e.g. `~/keys/christmas-2026-admin.json`.
2. Put the project id in `.firebaserc` (`{"projects":{"default":"<project-id>"}}`).
3. Publish the rules and load the data:

   ```sh
   export GOOGLE_APPLICATION_CREDENTIALS=~/keys/christmas-2026-admin.json
   npm run seed -- --rules
   ```

## Re-seeding

`seed/seed.json` is the source for the first load. It isn't committed; keep your own copy.

```sh
export GOOGLE_APPLICATION_CREDENTIALS=~/keys/christmas-2026-admin.json
npm run seed               # adds anything missing; never overwrites checks, notes or edits made in the app
npm run seed -- --reset    # wipes items, orders and activity, then reloads everything from the file
npm run seed -- --dry-run  # shows counts, writes nothing
```

`--reset` throws away everything checked off or added in the app. Use it only to start over.

## Adding (or removing) someone who can sign in

1. Edit the `allow` list in `seed/seed.json`, for example `{ "email": "someone@gmail.com", "name": "Sam" }`. The name is how the app labels them ("✓ Sam, 2:14p").
2. Run `npm run seed -- --allow-only`. The allowlist then matches the file exactly, so anyone you removed loses access right away.

The owner picker, the "who's here" bullet and the "I'll take it" button use the first two people in `allow` (written to `meta/house.hosts` by the seed script). Re-run `npm run seed` after changing their names.

## Working on it locally

```sh
npm install
npm run dev          # http://localhost:5173/christmas-2026/
```

In dev, `?demo` (or an unconfigured `firebase-config.ts`) runs fully in memory from your local `seed/seed.json`. It never touches Firebase.

- `&as=<name>` acts as someone else.
- Two tabs sync with each other.
- `&signedout` shows the sign-in screen, `&denied` the "not on the list" screen, `&empty` starts with no data, `&latency=2000` simulates a slow network, and `&loadfail` makes the live connection fail.

Demo mode is stripped from production builds.

## Deploying

Push to `main`. The workflow builds, runs the bundle check and publishes to Pages. To run it by hand: `gh workflow run deploy.yml`.

## Taking it down after the holidays

Do these in order:

1. **Unpublish the site:** `gh api -X DELETE repos/alexandergiles/christmas-2026/pages`. You can also do this in Settings → Pages.
2. **Delete the data:** in the Firebase console, go to Project settings → General → **Delete project**. This removes Auth users, Firestore and the service account. To keep the project instead, run `npm run seed -- --reset` and then remove everyone from `allow`.
3. **Delete the key file:** `rm ~/keys/christmas-2026-admin.json`.
4. Optionally archive the repo with `gh repo archive alexandergiles/christmas-2026`, and delete your local `seed/seed.json`.
