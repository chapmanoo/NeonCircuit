import type { PlayerState } from '../engine/types'
import type { RewardDrop } from './Activity'

export interface InventoryStack {
  itemId: string
  quantity: number
  /** 1-based position of this stack among the item's stacks. */
  index: number
  stackCount: number
}

/** Slot-based storage: every item stack takes one slot and holds up to `stackLimit` units. */
export class Inventory {
  static readonly stackLimit = 99_999
  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  /** Rejects inventory data that would break slot arithmetic or reference unknown items. */
  static validate(state: Pick<PlayerState, 'inventory' | 'inventoryCapacity' | 'inventoryModel'>, hasItem: (id: string) => boolean): void {
    const { inventory, inventoryCapacity } = state
    if (typeof inventory !== 'object' || inventory === null || Array.isArray(inventory)) throw new Error('Invalid saved inventory')
    for (const [id, quantity] of Object.entries(inventory)) {
      if (!hasItem(id)) throw new Error(`Invalid saved inventory: unknown item ${id}`)
      if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error(`Invalid saved inventory quantity for ${id}`)
    }
    if (!Number.isSafeInteger(inventoryCapacity) || inventoryCapacity < 0) throw new Error('Invalid saved inventory capacity')
    if (state.inventoryModel !== undefined && state.inventoryModel !== 'slots') throw new Error('Invalid saved inventory model')
    if (state.inventoryModel === 'slots' && Inventory.slotsUsed(inventory) > inventoryCapacity) {
      throw new Error('Invalid saved inventory capacity')
    }
  }

  static slotsFor(quantity: number): number {
    return quantity > 0 ? Math.ceil(quantity / Inventory.stackLimit) : 0
  }

  static slotsUsed(contents: Readonly<Record<string, number>>): number {
    return Object.values(contents).reduce((total, quantity) => total + Inventory.slotsFor(quantity), 0)
  }

  /** Total units held across all stacks. */
  count(): number {
    return Object.values(this.state.inventory).reduce((total, quantity) => total + quantity, 0)
  }

  usedSlots(): number {
    return Inventory.slotsUsed(this.state.inventory)
  }

  freeSlots(): number {
    return Math.max(0, this.state.inventoryCapacity - this.usedSlots())
  }

  /** Splits each item into full stacks followed by its partial remainder. */
  stacks(): InventoryStack[] {
    return Object.entries(this.state.inventory).flatMap(([itemId, total]) => {
      const stackCount = Inventory.slotsFor(total)
      return Array.from({ length: stackCount }, (_, offset) => ({
        itemId, index: offset + 1, stackCount,
        quantity: offset < stackCount - 1 ? Inventory.stackLimit : total - Inventory.stackLimit * (stackCount - 1),
      }))
    })
  }

  get(itemId: string): number {
    return this.state.inventory[itemId] ?? 0
  }

  canAdd(itemId: string, quantity: number): boolean {
    if (!Number.isInteger(quantity) || quantity < 0) return false
    const current = this.get(itemId)
    return this.usedSlots() - Inventory.slotsFor(current) + Inventory.slotsFor(current + quantity) <= this.state.inventoryCapacity
  }

  add(itemId: string, quantity: number): boolean {
    if (!this.canAdd(itemId, quantity)) return false
    this.state.inventory[itemId] = this.get(itemId) + quantity
    if (!this.state.discoveries.includes(itemId)) this.state.discoveries.push(itemId)
    return true
  }

  remove(itemId: string, quantity: number): number {
    if (!Number.isSafeInteger(quantity) || quantity < 0) throw new RangeError('Inventory quantities must be non-negative safe integers')
    const available = this.get(itemId)
    const removed = Math.min(Math.max(0, quantity), available)
    const remaining = available - removed
    if (remaining > 0) this.state.inventory[itemId] = remaining
    else delete this.state.inventory[itemId]
    const charges = this.state.itemCharges?.[itemId]
    if (charges) {
      charges.splice(0, removed)
      if (charges.length === 0) delete this.state.itemCharges?.[itemId]
    }
    return removed
  }

  private totals(entries: readonly RewardDrop[]): Record<string, number> {
    const totals: Record<string, number> = {}
    for (const entry of entries) {
      if (!Number.isSafeInteger(entry.quantity) || entry.quantity < 1) {
        throw new RangeError('Transaction quantities must be positive safe integers')
      }
      totals[entry.itemId] = (totals[entry.itemId] ?? 0) + entry.quantity
    }
    return totals
  }

  hasInputs(inputs: readonly RewardDrop[]): boolean {
    return Object.entries(this.totals(inputs)).every(([id, quantity]) => this.get(id) >= quantity)
  }

  canExchange(inputs: readonly RewardDrop[], outputs: readonly RewardDrop[]): boolean {
    const consumed = this.totals(inputs)
    const acquired = this.totals(outputs)
    if (!Object.entries(consumed).every(([id, quantity]) => this.get(id) >= quantity)) return false
    const result = { ...this.state.inventory }
    for (const [id, quantity] of Object.entries(consumed)) result[id] = (result[id] ?? 0) - quantity
    for (const [id, quantity] of Object.entries(acquired)) result[id] = (result[id] ?? 0) + quantity
    return Inventory.slotsUsed(result) <= this.state.inventoryCapacity
  }

  exchange(inputs: readonly RewardDrop[], outputs: readonly RewardDrop[]): boolean {
    if (!this.canExchange(inputs, outputs)) return false
    for (const [id, quantity] of Object.entries(this.totals(inputs))) this.remove(id, quantity)
    for (const [id, quantity] of Object.entries(this.totals(outputs))) {
      this.state.inventory[id] = this.get(id) + quantity
      if (!this.state.discoveries.includes(id)) this.state.discoveries.push(id)
    }
    return true
  }
}
