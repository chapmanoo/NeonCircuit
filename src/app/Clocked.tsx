import type { ReactNode } from 'react'
import { useClock } from './clock'

/** Re-renders only its children on each clock tick. */
export function Clocked({ children }: { children: (now: number) => ReactNode }) {
  return children(useClock())
}
