import { activityRegistry } from '../content/activities'
import { itemRegistry } from '../content/items'
import { skills } from '../content/skills'
import { currency } from '../content/currency'
import type { CommandResult, PlayerState, SimulationSummary } from '../engine/types'
import { Equipment } from './Equipment'
import { EquipmentItem, equipmentSlots } from './EquipmentItem'
import type { EquipmentSlot } from './EquipmentItem'
import { Inventory } from './Inventory'
import { WeaponLoadout } from './WeaponLoadout'
import { PerformanceTracker } from './PerformanceTracker'

export interface GearLease {
  itemId: string
  expiresAt: number
}

/**
 * Short-term equipment hire for gear the operator can wield but cannot build yet.
 * Leased gear occupies its slot like owned gear but never enters the stash, so it cannot be sold.
 */
export class GearRental {
  static readonly hourMs = 60 * 60 * 1000
  static readonly terms = [1, 4] as const
  static readonly maximumLeaseMs = 24 * GearRental.hourMs
  static readonly feeMultiplierPerHour = 20
  static readonly minimumFeePerHour = 200
  static readonly levelsPerDiscountPercent = 2
  static readonly maximumDiscountPercent = 40
  static readonly durationMilestones = [20, 40, 60, 80, 99] as const
  static readonly durationBonusPerMilestone = 5

  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  static feePerHour(item: EquipmentItem): number {
    return Math.max(GearRental.minimumFeePerHour, item.baseValue * GearRental.feeMultiplierPerHour)
  }

  discountPercent(): number {
    const level = this.state.skills.procurement?.level ?? 1
    return Math.min(GearRental.maximumDiscountPercent, Math.max(0, Math.floor((level - 1) / GearRental.levelsPerDiscountPercent)))
  }

  durationBonusPercent(): number {
    const level = this.state.skills.procurement?.level ?? 1
    return GearRental.durationMilestones.filter((milestone) => level >= milestone).length * GearRental.durationBonusPerMilestone
  }

  durationMs(hours: number): number {
    return hours * GearRental.hourMs * (100 + this.durationBonusPercent()) / 100
  }

  static formatDuration(ms: number): string {
    const minutes = Math.max(0, Math.ceil(ms / 60000))
    const hours = Math.floor(minutes / 60)
    const remainder = minutes % 60
    return hours ? `${hours}h${remainder ? ` ${remainder}m` : ''}` : `${remainder}m`
  }

  static isLeased(state: PlayerState, slot: EquipmentSlot): boolean {
    const lease = state.gearLeases?.[slot]
    return !!lease && lease.itemId === state.equipment?.[slot]
  }

  static leasedItemIds(state: PlayerState): Set<string> {
    return new Set(equipmentSlots.filter((slot) => GearRental.isLeased(state, slot)).map((slot) => state.equipment![slot]!))
  }

  lease(slot: EquipmentSlot): GearLease | null {
    return GearRental.isLeased(this.state, slot) ? this.state.gearLeases![slot]! : null
  }

  fee(itemId: string, hours: number): number {
    const item = itemRegistry.get(itemId)
    return item instanceof EquipmentItem ? Math.ceil(GearRental.feePerHour(item) * (100 - this.discountPercent()) / 100) * hours : 0
  }

  /** True when the desk will lease this item to the operator (wallet and stash space aside). */
  isOffered(itemId: string): boolean {
    const item = itemRegistry.get(itemId)
    if (!(item instanceof EquipmentItem)) return false
    if (this.lease(item.slot)?.itemId === item.id) return true
    return item.requirements.every((requirement) => (this.state.skills[requirement.skillId]?.level ?? 0) >= requirement.level) &&
      new Inventory(this.state).get(item.id) === 0 && this.state.equipment?.[item.slot] !== item.id && !this.unlockedRecipe(item)
  }

  check(itemId: string, hours: number, now: number): CommandResult {
    const item = itemRegistry.get(itemId)
    if (!(item instanceof EquipmentItem)) return { success: false, message: 'The rental desk only leases gear that fits a socket.' }
    if (!GearRental.terms.some((term) => term === hours)) return { success: false, message: `Leases run in ${GearRental.terms.join(' or ')} hour terms.` }
    for (const requirement of item.requirements) {
      if ((this.state.skills[requirement.skillId]?.level ?? 0) < requirement.level) {
        return { success: false, message: `The desk will not hand ${item.name} to an operator below ${skills[requirement.skillId].name} level ${requirement.level}.` }
      }
    }
    const existing = this.lease(item.slot)
    if (existing?.itemId === item.id) {
      if (existing.expiresAt - now + this.durationMs(hours) > GearRental.maximumLeaseMs) {
        return { success: false, message: `Leases cap out at ${GearRental.maximumLeaseMs / GearRental.hourMs} hours remaining.` }
      }
    } else {
      if (new Inventory(this.state).get(item.id) > 0 || this.state.equipment?.[item.slot] === item.id) {
        return { success: false, message: `You already own ${item.name}. Slot in your own copy instead.` }
      }
      const recipe = this.unlockedRecipe(item)
      if (recipe) return { success: false, message: `You can already build ${item.name} yourself (${recipe}). The desk only leases gear beyond your workbench.` }
    }
    const fee = this.fee(item.id, hours)
    if (this.state.credits < fee) return { success: false, message: `The lease costs ${fee.toLocaleString()} ${currency.symbol}; your wallet holds ${this.state.credits.toLocaleString()}.` }
    if (existing?.itemId !== item.id && !new Inventory(this.state).canExchange([], new Equipment(this.state).returnedItems(item.slot))) {
      return { success: false, message: 'Clear stash space for the gear and loaded rounds coming out of that socket.' }
    }
    return { success: true, message: `${item.name} is available for ${GearRental.formatDuration(this.durationMs(hours))} at ${fee.toLocaleString()} ${currency.symbol}.` }
  }

  rent(itemId: string, hours: number, now: number): CommandResult {
    const check = this.check(itemId, hours, now)
    if (!check.success) return check
    const item = itemRegistry.get(itemId) as EquipmentItem
    const fee = this.fee(item.id, hours)
    const duration = this.durationMs(hours)
    const existing = this.lease(item.slot)
    this.state.credits -= fee
    new PerformanceTracker(this.state).add('currencySpent', 'Gear leases', fee)
    new PerformanceTracker(this.state).add('milestones', existing?.itemId === item.id ? 'Gear leases extended' : 'Gear leased', 1)
    if (existing?.itemId === item.id) {
      existing.expiresAt += duration
      return { success: true, message: `Lease on ${item.name} extended by ${GearRental.formatDuration(duration)} for ${fee.toLocaleString()} ${currency.symbol}.` }
    }
    const equipment = new Equipment(this.state)
    if (!new Inventory(this.state).exchange([], equipment.returnedItems(item.slot))) throw new Error('Rental swap changed after validation.')
    equipment.detach(item.slot)
    this.state.equipment ??= {}
    this.state.equipment[item.slot] = item.id
    this.state.gearLeases ??= {}
    this.state.gearLeases[item.slot] = { itemId: item.id, expiresAt: now + duration }
    if (item.slot === 'weapon') new WeaponLoadout(this.state).initialize(item)
    return { success: true, message: `Leased ${item.name} for ${GearRental.formatDuration(duration)} at ${fee.toLocaleString()} ${currency.symbol}. It goes back to the desk when the clock runs out.` }
  }

  nextExpiry(): number {
    return Math.min(Infinity, ...equipmentSlots.map((slot) => this.lease(slot)?.expiresAt ?? Infinity))
  }

  /** Returns every lease that has run out by `at`. Loaded rounds go back to the stash when space allows. */
  expire(at: number, summary?: SimulationSummary): string[] {
    const returned: string[] = []
    for (const slot of equipmentSlots) {
      if (this.state.gearLeases?.[slot] && !GearRental.isLeased(this.state, slot)) delete this.state.gearLeases[slot]
      const lease = this.lease(slot)
      if (!lease || lease.expiresAt > at) continue
      const equipment = new Equipment(this.state)
      new Inventory(this.state).exchange([], equipment.returnedItems(slot))
      equipment.detach(slot)
      returned.push(lease.itemId)
    }
    if (summary && returned.length) summary.gearReturned = [...(summary.gearReturned ?? []), ...returned]
    return returned
  }

  private unlockedRecipe(item: EquipmentItem): string | null {
    const recipe = activityRegistry.all().find((activity) => activity.guaranteedDrops.some((drop) => drop.itemId === item.id) &&
      (this.state.skills[activity.skillId]?.level ?? 0) >= activity.requiredLevel)
    return recipe ? `${skills[recipe.skillId].name}: ${recipe.name}` : null
  }

  static restore(saved: unknown, equipment: PlayerState['equipment']): PlayerState['gearLeases'] {
    if (saved === undefined) return {}
    if (typeof saved !== 'object' || saved === null || Array.isArray(saved)) throw new Error('Invalid saved gear leases')
    const leases: Partial<Record<EquipmentSlot, GearLease>> = {}
    for (const [slot, lease] of Object.entries(saved as Record<string, unknown>)) {
      const value = lease as Partial<GearLease> | null
      if (!equipmentSlots.some((supported) => supported === slot) || typeof value !== 'object' || value === null ||
        typeof value.itemId !== 'string' || !Number.isFinite(value.expiresAt) || equipment?.[slot as EquipmentSlot] !== value.itemId) {
        throw new Error('Invalid saved gear leases')
      }
      leases[slot as EquipmentSlot] = { itemId: value.itemId, expiresAt: value.expiresAt! }
    }
    return leases
  }
}
