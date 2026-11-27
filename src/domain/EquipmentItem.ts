import { Item } from './Item'
import type { ItemRarity } from './Item'
import type { SkillRequirement } from './Skill'
import type { CombatStyle } from './Enemy'

export const equipmentSlots = ['utility', 'weapon', 'body', 'cyberdeck', 'drone', 'implant'] as const
export type EquipmentSlot = typeof equipmentSlots[number]

export interface CombatStats {
  readonly minimumDamage?: number
  readonly maximumDamage?: number
  readonly accuracy?: number
  readonly mitigation?: number
  readonly maximumHealth?: number
  readonly evasion?: number
}

export interface WeaponProfile {
  readonly style: CombatStyle
  readonly ammunitionItemId?: string
  readonly magazineCapacity?: number
  readonly chargeCapacity?: number
  readonly attackIntervalMs?: number
  readonly armourPenetrationPercent?: number
  readonly role?: string
}

export interface EquipmentDurationModifier {
  readonly skillId: string
  readonly durationReductionPercent: number
}

export class EquipmentItem extends Item {
  readonly slot: EquipmentSlot
  readonly requirements: readonly SkillRequirement[]
  readonly modifiers: readonly EquipmentDurationModifier[]
  readonly combatStats: CombatStats
  readonly weapon?: WeaponProfile

  constructor(
    id: string,
    name: string,
    description: string,
    rarity: ItemRarity,
    baseValue: number,
    slot: EquipmentSlot,
    requirements: readonly SkillRequirement[],
    modifiers: readonly EquipmentDurationModifier[],
    combatStats: CombatStats = {},
    weapon?: WeaponProfile,
  ) {
    super(id, name, description, 'equipment', rarity, baseValue)
    this.slot = slot
    this.requirements = requirements
    this.modifiers = modifiers
    this.combatStats = combatStats
    this.weapon = weapon
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!equipmentSlots.includes(this.slot)) errors.push(`${this.id}: invalid equipment slot`)
    for (const requirement of this.requirements) {
      if (!Number.isSafeInteger(requirement.level) || requirement.level < 1) errors.push(`${this.id}: invalid equipment skill level`)
    }
    for (const modifier of this.modifiers) {
      if (!Number.isFinite(modifier.durationReductionPercent) || modifier.durationReductionPercent <= 0 || modifier.durationReductionPercent >= 100) {
        errors.push(`${this.id}: invalid equipment duration modifier`)
      }
    }
    for (const value of Object.values(this.combatStats)) {
      if (!Number.isFinite(value) || value < 0) errors.push(`${this.id}: invalid combat statistic`)
    }
    if ((this.combatStats.accuracy ?? 0) > 1) errors.push(`${this.id}: accuracy must not exceed 1`)
    if (this.combatStats.minimumDamage !== undefined && this.combatStats.maximumDamage !== undefined &&
      this.combatStats.minimumDamage > this.combatStats.maximumDamage) errors.push(`${this.id}: invalid equipment damage range`)
    if ((this.combatStats.evasion ?? 0) > 0.75) errors.push(`${this.id}: evasion must not exceed 0.75`)
    if (this.weapon) {
      if (this.slot !== 'weapon' || !['melee', 'ballistic', 'tech'].includes(this.weapon.style)) errors.push(`${this.id}: invalid weapon profile`)
      for (const capacity of [this.weapon.magazineCapacity, this.weapon.chargeCapacity]) {
        if (capacity !== undefined && (!Number.isSafeInteger(capacity) || capacity < 1)) errors.push(`${this.id}: invalid weapon capacity`)
      }
      if (this.weapon.ammunitionItemId && !this.weapon.magazineCapacity) errors.push(`${this.id}: ammunition requires a magazine`)
      if (this.weapon.attackIntervalMs !== undefined && (!Number.isSafeInteger(this.weapon.attackIntervalMs) || this.weapon.attackIntervalMs < 1)) errors.push(`${this.id}: invalid weapon attack interval`)
      if (!Number.isFinite(this.weapon.armourPenetrationPercent ?? 0) || (this.weapon.armourPenetrationPercent ?? 0) < 0 || (this.weapon.armourPenetrationPercent ?? 0) > 100) errors.push(`${this.id}: invalid weapon armour penetration`)
    }
    return errors
  }
}
