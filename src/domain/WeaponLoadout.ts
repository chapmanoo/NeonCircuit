import { itemRegistry } from '../content/items'
import type { PlayerState, SimulationSummary } from '../engine/types'
import { EquipmentItem } from './EquipmentItem'
import { GearRental } from './GearRental'
import { Inventory } from './Inventory'
import type { RewardDrop } from './Activity'
import { PerformanceTracker } from './PerformanceTracker'

export class WeaponLoadout {
  private readonly state: PlayerState

  constructor(state: PlayerState) { this.state = state }

  get item(): EquipmentItem | undefined {
    const item = itemRegistry.get(this.state.equipment?.weapon ?? '')
    return item instanceof EquipmentItem && item.slot === 'weapon' ? item : undefined
  }

  get status() {
    const item = this.item
    if (!item) return null
    if (this.state.weaponState?.itemId === item.id) return this.state.weaponState
    return { itemId: item.id, ammunition: 0, charges: item.weapon?.chargeCapacity ?? 0 }
  }

  get available(): boolean {
    const item = this.item
    if (!item?.weapon) return true
    const status = this.status
    const inventory = new Inventory(this.state)
    if (item.weapon.ammunitionItemId && !(status?.ammunition || inventory.get(item.weapon.ammunitionItemId))) return false
    if (item.weapon.chargeCapacity && !status?.charges && !GearRental.isLeased(this.state, 'weapon')) {
      const copies = inventory.get(item.id)
      const partial = this.state.itemCharges?.[item.id] ?? []
      if (!(copies > partial.length || partial.some((charge) => charge > 0))) return false
    }
    return true
  }

  returnedItems(): RewardDrop[] {
    const item = this.item
    if (!item) return []
    const returned = [{ itemId: item.id, quantity: 1 }]
    if (item.weapon?.ammunitionItemId && this.status?.ammunition) {
      returned.push({ itemId: item.weapon.ammunitionItemId, quantity: this.status.ammunition })
    }
    return returned
  }

  rememberReturnedCharge(): void {
    const item = this.item
    if (item?.weapon?.chargeCapacity) {
      this.state.itemCharges ??= {}
      this.state.itemCharges[item.id] ??= []
      this.state.itemCharges[item.id].push(this.status?.charges ?? item.weapon.chargeCapacity)
    }
  }

  initialize(item: EquipmentItem, charge?: number): void {
    this.state.weaponState = { itemId: item.id, ammunition: 0, charges: charge ?? item.weapon?.chargeCapacity ?? 0 }
  }

  spend(summary: SimulationSummary): void {
    const item = this.item
    if (!item?.weapon) return
    if (!this.available) throw new Error('Weapon supplies changed after validation.')
    this.state.weaponState = this.status
    const status = this.state.weaponState
    if (!status) throw new Error('Equipped weapon state is unavailable.')
    const inventory = new Inventory(this.state)
    if (item.weapon.ammunitionItemId) {
      const ammunition = item.weapon.ammunitionItemId
      if (status.ammunition === 0) {
        const loaded = Math.min(item.weapon.magazineCapacity ?? 1, inventory.get(ammunition))
        if (inventory.remove(ammunition, loaded) !== loaded) throw new Error('Ammunition changed during reloading.')
        status.ammunition = loaded
      }
      status.ammunition--
      summary.itemsConsumed[ammunition] = (summary.itemsConsumed[ammunition] ?? 0) + 1
      new PerformanceTracker(this.state).add('itemsConsumed', ammunition, 1)
      if (this.state.combat) {
        this.state.combat.consumablesUsed ??= {}
        this.state.combat.consumablesUsed[ammunition] = (this.state.combat.consumablesUsed[ammunition] ?? 0) + 1
      }
    }
    if (item.weapon.chargeCapacity) {
      // The rental desk swaps a spent leased weapon for a fresh one instead of drawing on the stash.
      if (status.charges === 0 && GearRental.isLeased(this.state, 'weapon')) status.charges = item.weapon.chargeCapacity
      if (status.charges === 0) {
        const partial = [...(this.state.itemCharges?.[item.id] ?? [])]
        const index = partial.findIndex((charge) => charge > 0)
        const fullCopy = inventory.get(item.id) > partial.length
        const charge = fullCopy ? item.weapon.chargeCapacity : partial[index]
        // Inventory removal shifts metadata; restore it for the copy actually selected.
        if (inventory.remove(item.id, 1) !== 1) throw new Error('Identical weapon copy changed during replacement.')
        if (!fullCopy) partial.splice(index, 1)
        this.state.itemCharges ??= {}
        if (partial.length) this.state.itemCharges[item.id] = partial
        else delete this.state.itemCharges[item.id]
        status.charges = charge
        summary.itemsConsumed[item.id] = (summary.itemsConsumed[item.id] ?? 0) + 1
        new PerformanceTracker(this.state).add('itemsConsumed', item.id, 1)
        if (this.state.combat) {
          this.state.combat.consumablesUsed ??= {}
          this.state.combat.consumablesUsed[item.id] = (this.state.combat.consumablesUsed[item.id] ?? 0) + 1
        }
      }
      status.charges--
    }
  }
}
