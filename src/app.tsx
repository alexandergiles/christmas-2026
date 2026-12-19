import { useEffect } from 'preact/hooks'
import { Account, Presence, SyncStatus, Toasts } from './components/Chrome'
import { Doors } from './components/Doors'
import { Icon } from './components/Icon'
import { openRow } from './components/ItemRow'
import { SignIn } from './components/SignIn'
import { addRequest, go, route, VIEWS, type View } from './route'
import { hasCachedUser } from './backend/hint'
import { auth, formsOpen, house, itemsLoaded, loadError, orders, range, today } from './store'
import { clampDay, weekday } from './time'
import { Decisions } from './views/Decisions'
import { Groceries } from './views/Groceries'
import { Notes } from './views/Notes'
import { Tasks } from './views/Tasks'
import { Today } from './views/Today'
import { Week } from './views/Week'

export function App() {
  const a = auth.value
  // Someone who has used this phone before sees the plan's frame at once,
  // not a sign-in screen, while Firebase loads.
  if (a.status === 'loading' && hasCachedUser()) return <Booting />
  if (a.status !== 'ok') return <SignIn />
  return <Shell />
}

function Booting() {
  return (
    <div class="shell">
      <header class="board">
        <div class="board-top">
          <p class="board-title">Christmas week</p>
        </div>
      </header>
      <main class="main">
        <Loading />
      </main>
    </div>
  )
}

function Shell() {
  const { view, day } = route.value
  const selected = clampDay(day ?? today.value, range.value.start, range.value.end)

  useEffect(() => {
    openRow.value = null
    window.scrollTo(0, 0)
    const v = VIEWS.find((x) => x.id === view)
    document.title = `${v?.title ?? 'Today'} · Christmas week`
  }, [view])

  const showFab =
    itemsLoaded.value &&
    view !== 'notes' &&
    view !== 'week' &&
    !(view === 'groceries' && orders.value.length === 0) &&
    openRow.value == null &&
    formsOpen.value === 0
  const fabLabel: Record<View, string> = {
    today: `Add to ${selected.endsWith('-12-25') ? 'Christmas Day' : weekday(selected)}`,
    week: 'Add',
    tasks: 'Add a task',
    groceries: 'Add a grocery item',
    decisions: 'Add an open question',
    notes: 'Add',
  }

  return (
    <div class={`shell view-${view}`}>
      <a
        class="skip"
        href="#main"
        onClick={(e) => {
          // Routes live in the hash; don't let "#main" change the view.
          e.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header class="board">
        <div class="board-top">
          <p class="board-title">{house.value?.title ?? 'Christmas week'}</p>
          <Presence />
        </div>
        {view === 'today' && <Doors selected={selected} onPick={(d) => go('today', d === today.value ? null : d)} />}
        <Tabs view={view} />
      </header>
      <main id="main" class="main" tabIndex={-1}>
        <SyncStatus />
        {!itemsLoaded.value ? (
          loadError.value ? (
            <LoadFailed text={loadError.value} />
          ) : (
            <Loading />
          )
        ) : (
          <ViewBody view={view} day={selected} />
        )}
        <footer class="foot">
          <Account />
        </footer>
      </main>
      {showFab && (
        <button type="button" class="fab" aria-label={fabLabel[view]} onClick={() => (addRequest.value = addRequest.value + 1)}>
          <Icon name="plus" size={20} />
          Add
        </button>
      )}
      <Toasts />
    </div>
  )
}

function ViewBody({ view, day }: { view: View; day: string }) {
  switch (view) {
    case 'today':
      return <Today day={day} />
    case 'week':
      return <Week />
    case 'tasks':
      return <Tasks />
    case 'groceries':
      return <Groceries />
    case 'decisions':
      return <Decisions />
    case 'notes':
      return <Notes />
  }
}

function Tabs({ view }: { view: View }) {
  return (
    <nav class="tabs" aria-label="Sections">
      <ul>
        {VIEWS.map((v) => (
          <li>
            <a href={`#/${v.id}`} class={`tab${v.id === view ? ' on' : ''}`} aria-current={v.id === view ? 'page' : undefined}>
              <Icon name={v.icon} size={22} />
              {v.short ? (
                <>
                  <span class="tab-label tab-long">{v.tab}</span>
                  <span class="tab-label tab-short" aria-hidden="true">
                    {v.short}
                  </span>
                </>
              ) : (
                <span class="tab-label">{v.tab}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function LoadFailed({ text }: { text: string }) {
  return (
    <div class="callout load-failed" role="alert">
      <span>{text}</span>
      <button type="button" class="btn btn-quiet" onClick={() => location.reload()}>
        Reload
      </button>
    </div>
  )
}

function Loading() {
  return (
    <div class="loading" aria-busy="true" aria-label="Loading the week">
      <div class="sk sk-h" />
      {[0, 1, 2, 3, 4].map(() => (
        <div class="sk sk-row" />
      ))}
    </div>
  )
}
