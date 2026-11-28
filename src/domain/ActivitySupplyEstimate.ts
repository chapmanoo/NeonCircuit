import type { PlayerState } from '../engine/types'
import type { ActivityDefinition } from './Activity'
import { ActivityModifiers } from './ActivityModifiers'
import { CombatActivityDefinition } from './CombatActivity'
import { boostSpeedMultiplier, boostWindow } from '../engine/boost'

export interface SupplyEstimate {
  actions: number
  remainingMs: number
}

export class ActivitySupplyEstimate {
  estimate(activity: ActivityDefinition, state: PlayerState, now = Date.now()): SupplyEstimate | null {
    if (activity instanceof CombatActivityDefinition || (!activity.inputs.length && !activity.currencyCost)) return null

    const required = new Map<string, number>()
    const returned = new Map<string, number>()
    for (const input of activity.inputs) required.set(input.itemId, (required.get(input.itemId) ?? 0) + input.quantity)
    for (const drop of activity.guaranteedDrops) returned.set(drop.itemId, (returned.get(drop.itemId) ?? 0) + drop.quantity)

    const affordable = (available: number, cost: number, reward: number): number => {
      if (available < cost) return 0
      const netCost = cost - reward
      return netCost > 0 ? Math.floor((available - cost) / netCost) + 1 : Infinity
    }

    let actions = activity.currencyCost
      ? affordable(state.credits, activity.currencyCost, activity.currencyReward)
      : Infinity
    for (const [id, quantity] of required) {
      actions = Math.min(actions, affordable(state.inventory[id] ?? 0, quantity, returned.get(id) ?? 0))
    }
    if (!Number.isFinite(actions)) return { actions, remainingMs: Infinity }
    const durationMs = new ActivityModifiers().resolveDuration(activity, state, now).durationMs
    const work = actions > 0 ? Math.max(0, durationMs - state.activityProgressMs) + (actions - 1) * durationMs : 0
    const boost = boostWindow(state.boost)
    const beforeBoost = Math.max(0, boost.start - now)
    const boostedWork = Math.min(Math.max(0, work - beforeBoost),
      Math.max(0, boost.end - Math.max(now, boost.start)) * boostSpeedMultiplier)
    return {
      actions,
      remainingMs: work - boostedWork * (1 - 1 / boostSpeedMultiplier),
    }
  }

  static formatTime(ms: number): string {
    let seconds = Math.ceil(Math.max(0, ms) / 1000)
    const days = Math.floor(seconds / 86400)
    seconds %= 86400
    const hours = Math.floor(seconds / 3600)
    seconds %= 3600
    const minutes = Math.floor(seconds / 60)
    seconds %= 60
    return [days && `${days}d`, hours && `${hours}h`, minutes && `${minutes}m`, `${seconds}s`].filter(Boolean).join(' ')
  }
}
