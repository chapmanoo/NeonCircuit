import type { BoostState } from './types'

export const boostDurationMs = 15000
export const boostSpeedMultiplier = 2

export function boostWindow(boost: BoostState | undefined) {
  const end = boost?.activeUntil ?? 0
  if (end <= 0) return { start: 0, end: 0 }
  return { start: boost?.activeFrom ?? end - boostDurationMs, end }
}
