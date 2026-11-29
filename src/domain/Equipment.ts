import { itemRegistry } from '../content/items'
import { skills } from '../content/skills'
import type { CommandResult, PlayerState } from '../engine/types'
import type { RewardDrop } from './Activity'
import { EquipmentItem } from './EquipmentItem'
import type { EquipmentSlot } from './EquipmentItem'
import { GearRental } from './GearRental'
import { Inventory } from './Inventory'
import { WeaponLoadout } from './WeaponLoadout'
import { PerformanceTracker } from './PerformanceTracker'

export class Equipment {
  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  /** Items that land in the stash when a slot is cleared. Leased gear goes back to the desk, so only loaded rounds return. */
  returnedItems(slot: EquipmentSlot): RewardDrop[] {
    const itemId = this.state.equipment?.[slot]
    if (!itemId) return []
    const leased = GearRental.isLeased(this.state, slot)
    if (slot === 'weapon') {
      const returned = new WeaponLoadout(this.state).returnedItems()
      return leased ? returned.filter((drop) => drop.itemId !== itemId) : returned
    }
    return leased ? [] : [{ itemId, quantity: 1 }]
  }

  /** Empties a slot after its returned items have been placed, ending any lease on it. */
  detach(slot: EquipmentSlot): void {
    if (!this.state.equipment?.[slot]) return
    if (slot === 'weapon') {
      if (!GearRental.isLeased(this.state, slot)) new WeaponLoadout(this.state).rememberReturnedCharge()
      this.state.weaponState = null
    }
    delete this.state.gearLeases?.[slot]
    delete this.state.equipment[slot]
  }

  checkEquip(itemId: string): CommandResult {
    const item = itemRegistry.get(itemId)
    if (!(item instanceof EquipmentItem)) return { success: false, message: 'That does not fit any socket on your rig.' }
    for (const requirement of item.requirements) {
      if ((this.state.skills[requirement.skillId]?.level ?? 0) < requirement.level) {
        return { success: false, message: `Your nervous system can't handle ${item.name} yet: requires ${skills[requirement.skillId].name} level ${requirement.level}.` }
      }
    }
    const inventory = new Inventory(this.state)
    if (this.state.equipment?.[item.slot] === itemId && !GearRental.isLeased(this.state, item.slot)) return { success: false, message: `${item.name} is already slotted in.` }
    if (!inventory.canExchange([{ itemId, quantity: 1 }], this.returnedItems(item.slot))) {
      return { success: false, message: inventory.get(itemId) < 1 ? `You need a copy of ${item.name} in your locker to slot it in.` : 'Clear stash space for the gear and loaded rounds you are swapping out.' }
    }
    return { success: true, message: `${item.name} is ready to slot in.` }
  }

  equip(itemId: string): CommandResult {
    const check = this.checkEquip(itemId)
    if (!check.success) return check
    const item = itemRegistry.get(itemId)
    if (!(item instanceof EquipmentItem)) throw new Error('Validated equipment item is unavailable.')
    const charge = this.state.itemCharges?.[itemId]?.[0]
    if (!new Inventory(this.state).exchange([{ itemId, quantity: 1 }], this.returnedItems(item.slot))) {
      throw new Error('Equipment transaction changed after validation.')
    }
    this.detach(item.slot)
    this.state.equipment ??= {}
    this.state.equipment[item.slot] = itemId
    new PerformanceTracker(this.state).add('milestones', 'Gear equipped', 1)
    if (item.slot === 'weapon') new WeaponLoadout(this.state).initialize(item, charge)
    return { success: true, message: `${item.name} slotted in and synced.` }
  }

  unequip(slot: EquipmentSlot): CommandResult {
    const itemId = this.state.equipment?.[slot]
    if (!itemId) return { success: false, message: 'That socket is already empty.' }
    const leased = GearRental.isLeased(this.state, slot)
    if (!new Inventory(this.state).exchange([], this.returnedItems(slot))) {
      return { success: false, message: 'Clear stash space for this gear and any loaded rounds before moving it to your locker.' }
    }
    this.detach(slot)
    new PerformanceTracker(this.state).add('milestones', leased ? 'Gear returned early' : 'Gear unequipped', 1)
    const name = itemRegistry.get(itemId)?.name ?? itemId
    return { success: true, message: leased ? `Handed ${name} back to the rental desk early. Unused lease time is not refunded.` : `Moved ${name} to your locker.` }
  }
}