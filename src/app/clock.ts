import { useSyncExternalStore } from 'react'

let current = Date.now()
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Publishes the simulation clock without re-rendering anything that does not read it. */
export function publishClock(now: number): void {
  current = now
  listeners.forEach((listener) => listener())
}

/** Latest published clock value, for renders that already update for other reasons. */
export const readClock = () => current

export function useClock(): number {
  return useSyncExternalStore(subscribe, readClock)
}
