/**
 * Tiny, dependency-free helpers shared by the shell and the Firebase backend,
 * so the shell can decide what to paint before Firebase has loaded.
 */
export const NAME_KEY = 'xmas.allowedName.'

/** True when someone has signed in on this device before and was allowed. */
export function hasCachedUser(): boolean {
  try {
    for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith(NAME_KEY)) return true
  } catch {
    /* storage blocked */
  }
  return false
}

export function clearCachedUsers() {
  try {
    const keys: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(NAME_KEY)) keys.push(k)
    }
    keys.forEach((k) => localStorage.removeItem(k))
  } catch {
    /* storage blocked */
  }
}
