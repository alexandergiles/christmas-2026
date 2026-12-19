import { signal } from '@preact/signals'

export type View = 'today' | 'week' | 'tasks' | 'groceries' | 'decisions' | 'notes'

/** short: tab label on narrow phones, where six full labels collide. */
export const VIEWS: { id: View; tab: string; short?: string; title: string; icon: string }[] = [
  { id: 'today', tab: 'Today', title: 'Today', icon: 'today' },
  { id: 'week', tab: 'Week', title: 'Week', icon: 'week' },
  { id: 'tasks', tab: 'Tasks', title: 'Tasks', icon: 'tasks' },
  { id: 'groceries', tab: 'Groceries', short: 'Shop', title: 'Groceries', icon: 'shop' },
  { id: 'decisions', tab: 'Decisions', short: 'Decide', title: 'Decisions & gaps', icon: 'decide' },
  { id: 'notes', tab: 'Notes', title: 'Notes', icon: 'notes' },
]

/** Christmas Day is door 25 on Today; #/christmas still works as a link. */
export const XMAS_DAY = '2026-12-25'

export interface Route {
  view: View
  day: string | null
}

function parse(): Route {
  const [v, d] = location.hash.replace(/^#\/?/, '').split('/')
  if (v === 'christmas') return { view: 'today', day: XMAS_DAY }
  const view = (VIEWS.some((x) => x.id === v) ? v : 'today') as View
  const day = d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null
  return { view, day }
}

export const route = signal<Route>(parse())
window.addEventListener('hashchange', () => {
  // In-page anchors (#main, #o-…) are not routes.
  if (location.hash && !location.hash.startsWith('#/')) return
  route.value = parse()
})

export function go(view: View, day?: string | null) {
  const hash = `#/${view}${day ? '/' + day : ''}`
  if (location.hash !== hash) location.hash = hash
  else route.value = parse()
}

/** Set by the floating Add button; the view's main composer opens and scrolls into view. */
export const addRequest = signal(0)
