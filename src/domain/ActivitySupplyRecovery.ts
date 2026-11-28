import { activityRegistry } from '../content/activities'
import { items } from '../content/items'
import { currency } from '../content/currency'
import { ActivityRequirements } from './ActivityRequirements'
import { CombatActivityDefinition } from './CombatActivity'
import type { ActivityDefinition } from './Activity'
import type { PlayerState } from '../engine/types'

export type SupplyResource =
  | { kind: 'item'; itemId: string; quantity: number }
  | { kind: 'currency'; quantity: number }

export type SupplyRecoveryStep =
  | { kind: 'activity'; activity: ActivityDefinition; resource: SupplyResource }
  | { kind: 'blocked'; message: string }

export class ActivitySupplyRecovery {
  private readonly definitions: readonly ActivityDefinition[]
  private readonly requirements = new ActivityRequirements()

  constructor(definitions: readonly ActivityDefinition[] = activityRegistry.all()) {
    this.definitions = definitions
  }

  next(activity: ActivityDefinition, state: PlayerState): SupplyRecoveryStep | null {
    return this.resolve(activity, state, 1, new Set())
  }

  private resolve(activity: ActivityDefinition, state: PlayerState, actions: number, visited: ReadonlySet<string>,
    resource?: SupplyResource): SupplyRecoveryStep | null {
    const check = this.requirements.check(activity, state)
    if (check.reason !== 'none' && check.reason !== 'resources-depleted') {
      return { kind: 'blocked', message: check.message ?? `${activity.name} cannot run: ${check.reason}.` }
    }
    const path = new Set(visited)
    path.add(activity.id)
    const inputs = new Map<string, number>()
    for (const input of activity.inputs) inputs.set(input.itemId, (inputs.get(input.itemId) ?? 0) + input.quantity * actions)
    for (const [itemId, quantity] of inputs) {
      const missing = quantity - (state.inventory[itemId] ?? 0)
      if (missing <= 0) continue
      const sources = this.definitions.filter((candidate) => !(candidate instanceof CombatActivityDefinition) &&
        !path.has(candidate.id) && candidate.guaranteedDrops.some((drop) => drop.itemId === itemId))
      for (const source of sources) {
        const output = source.guaranteedDrops.filter((drop) => drop.itemId === itemId)
          .reduce((total, drop) => total + drop.quantity, 0)
        const step = this.resolve(source, state, Math.ceil(missing / output), path, { kind: 'item', itemId, quantity })
        if (step?.kind === 'activity') return step
      }
      return { kind: 'blocked', message: `No usable guaranteed source for ${items[itemId]?.name ?? itemId}. Check its skill and equipment requirements in Skills.` }
    }
    if (state.credits < activity.currencyCost * actions) {
      const source = this.definitions.find((candidate) => !path.has(candidate.id) &&
        !(candidate instanceof CombatActivityDefinition) && candidate.currencyReward > 0 &&
        !candidate.inputs.length && candidate.currencyCost === 0 && this.requirements.check(candidate, state).reason === 'none')
      if (!source) return { kind: 'blocked', message: `No usable income activity for ${currency.symbol}. Check Crypto-mining in Skills.` }
      return { kind: 'activity', activity: source, resource: { kind: 'currency', quantity: activity.currencyCost * actions } }
    }
    return resource ? { kind: 'activity', activity, resource } : null
  }
}
