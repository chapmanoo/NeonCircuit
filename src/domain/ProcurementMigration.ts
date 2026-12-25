import type { PlayerState } from '../engine/types'

const legacyDelivery = /^buy_(?:ore|data|culture)_t([0-7])$/

export const isLegacyDelivery = (activityId: string | null | undefined): boolean =>
  typeof activityId === 'string' && legacyDelivery.test(activityId)

/**
 * Retires the three fixed-delivery gigs. Historical muscle memory and completion counts carry over to the
 * same-tier market visit (the strongest of the three for muscle memory, the sum for completions), a running
 * delivery is stopped rather than silently continuing with a different cost, and nothing is rewarded.
 * Returns an explanatory notice when a running delivery was stopped.
 */
export function migrateLegacyDeliveries(state: PlayerState): string | null {
  const mastery = { ...state.activityMastery }
  const strongest: Record<string, number> = {}
  for (const [id, value] of Object.entries(mastery)) {
    const match = legacyDelivery.exec(id)
    if (!match) continue
    const visitId = `visit_market_t${match[1]}`
    strongest[visitId] = Math.max(strongest[visitId] ?? 0, value)
    delete mastery[id]
  }
  for (const [visitId, value] of Object.entries(strongest)) mastery[visitId] = Math.max(mastery[visitId] ?? 0, value)
  state.activityMastery = mastery

  if (state.performance) {
    const completed = { ...state.performance.activitiesCompleted }
    for (const [id, value] of Object.entries(completed)) {
      const match = legacyDelivery.exec(id)
      if (!match) continue
      const visitId = `visit_market_t${match[1]}`
      completed[visitId] = (completed[visitId] ?? 0) + value
      delete completed[id]
    }
    state.performance = { ...state.performance, activitiesCompleted: completed }
  }

  if (!isLegacyDelivery(state.activeActivityId)) return null
  state.activeActivityId = null
  state.activityStopReason = 'interrupted'
  delete state.activityActionsRemaining
  state.activityProgressMs = 0
  return 'Procurement now works through paid city market visits with a fixed fee per check. Your old delivery gig was stopped so you can review the new cost before starting a visit.'
}
