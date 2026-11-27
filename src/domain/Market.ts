import type { ActivityDefinition } from './Activity'
import type { Item } from './Item'
import { CombatActivityDefinition } from './CombatActivity'

/** Supplier prices: a markup on resale value plus a flat handling fee, so buying back what you sold always costs more. */
export class SupplierPricing {
  static readonly markup = 2
  static readonly handlingFee = 5

  static cost(item: Pick<Item, 'baseValue'>, quantity: number): number {
    return Math.ceil(item.baseValue * quantity * SupplierPricing.markup) + SupplierPricing.handlingFee
  }
}

export interface ArbitrageFinding {
  activityId: string
  /** PLS spent to obtain the inputs through currency-only chains, plus the activity's own currency cost. */
  spent: number
  /** Resale value of outputs plus expected rare drops plus currency rewarded. */
  returned: number
}

/**
 * Detects PLS loops that need no free labour: chains that start from purchasable goods
 * (activities with no item inputs that cost currency) and finish with goods worth at least what was spent.
 */
export class ArbitrageAudit {
  private readonly activities: readonly ActivityDefinition[]
  private readonly valueOf: (itemId: string) => number

  constructor(activities: readonly ActivityDefinition[], items: { get(id: string): Item | undefined }) {
    this.activities = activities.filter((activity) => !(activity instanceof CombatActivityDefinition))
    this.valueOf = (id) => items.get(id)?.baseValue ?? 0
  }

  /** Lowest known PLS cost per unit for every item that can be bought outright or crafted solely from bought items. */
  currencyCosts(): Map<string, number> {
    const costs = new Map<string, number>()
    for (let pass = 0; pass < 25; pass++) {
      let changed = false
      for (const activity of this.activities) {
        const spent = this.spent(activity, costs)
        const outputValue = this.outputValue(activity)
        if (spent === undefined || outputValue <= 0) continue
        const ratio = (spent - activity.currencyReward) / outputValue
        for (const drop of activity.guaranteedDrops) {
          const unit = this.valueOf(drop.itemId) * ratio
          if (unit < (costs.get(drop.itemId) ?? Infinity) - 1e-9) {
            costs.set(drop.itemId, unit)
            changed = true
          }
        }
      }
      if (!changed) break
    }
    return costs
  }

  findings(): ArbitrageFinding[] {
    const costs = this.currencyCosts()
    return this.activities.flatMap((activity) => {
      const spent = this.spent(activity, costs)
      if (spent === undefined) return []
      const returned = this.outputValue(activity) + activity.currencyReward
      return returned >= spent ? [{ activityId: activity.id, spent, returned }] : []
    })
  }

  /** Undefined when the activity is free labour or needs an input that cannot be bought with PLS. */
  private spent(activity: ActivityDefinition, costs: ReadonlyMap<string, number>): number | undefined {
    if (activity.inputs.length === 0 && activity.currencyCost === 0) return undefined
    let total = activity.currencyCost
    for (const input of activity.inputs) {
      const unit = costs.get(input.itemId)
      if (unit === undefined) return undefined
      total += unit * input.quantity
    }
    return total
  }

  private outputValue(activity: ActivityDefinition): number {
    const guaranteed = activity.guaranteedDrops.reduce((total, drop) => total + this.valueOf(drop.itemId) * drop.quantity, 0)
    return activity.rareDrops.reduce((total, drop) => total + this.valueOf(drop.itemId) * drop.quantity * drop.chance, guaranteed)
  }
}
