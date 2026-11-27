import { ContentEntity } from './ContentEntity'

export interface EnemyStatistics {
  readonly maximumHealth: number
  readonly minimumDamage: number
  readonly maximumDamage: number
  readonly accuracy: number
  readonly evasion: number
  readonly attackIntervalMs: number
}

export type CombatStyle = 'melee' | 'ballistic' | 'tech'

export interface EnemyCombatProfile {
  readonly requiredLevel?: number
  readonly experienceMultiplier?: number
  readonly resistances?: Partial<Record<CombatStyle, number>>
  readonly defenceRatings?: Partial<Record<CombatStyle, number>>
  readonly armour?: Partial<Record<CombatStyle, number>>
  readonly armourPiercingPercent?: number
}

export class EnemyDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly statistics: EnemyStatistics
  readonly style: CombatStyle
  readonly profile: EnemyCombatProfile

  constructor(
    id: string,
    name: string,
    description: string,
    statistics: EnemyStatistics,
    style: CombatStyle = 'melee',
    profile: EnemyCombatProfile = {},
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.statistics = statistics
    this.style = style
    this.profile = profile
  }

  override validate(): string[] {
    const errors = super.validate()
    if (this.statistics.maximumHealth <= 0) errors.push(`${this.id}: maximumHealth must be positive`)
    if (this.statistics.minimumDamage < 0) errors.push(`${this.id}: minimumDamage cannot be negative`)
    if (this.statistics.maximumDamage < this.statistics.minimumDamage) errors.push(`${this.id}: damage range is invalid`)
    if (this.statistics.attackIntervalMs <= 0) errors.push(`${this.id}: attackIntervalMs must be positive`)
    if (Object.values(this.statistics).some((value) => !Number.isFinite(value))) errors.push(`${this.id}: statistics must be finite`)
    if (this.statistics.accuracy < 0 || this.statistics.accuracy > 1 ||
      this.statistics.evasion < 0 || this.statistics.evasion > 1) errors.push(`${this.id}: accuracy and evasion must be probabilities`)
    if (!['melee', 'ballistic', 'tech'].includes(this.style)) errors.push(`${this.id}: invalid combat style`)
    for (const resistance of Object.values(this.profile.resistances ?? {})) {
      if (!Number.isFinite(resistance) || resistance < 0 || resistance >= 1) errors.push(`${this.id}: invalid resistance`)
    }
    for (const defence of Object.values(this.profile.defenceRatings ?? {})) {
      if (!Number.isFinite(defence) || defence < 0) errors.push(`${this.id}: invalid defence rating`)
    }
    if (Object.values(this.profile.armour ?? {}).some((armour) => !Number.isFinite(armour))) errors.push(`${this.id}: armour must be finite`)
    if (!Number.isFinite(this.profile.armourPiercingPercent ?? 0) || (this.profile.armourPiercingPercent ?? 0) < 0 || (this.profile.armourPiercingPercent ?? 0) > 100) errors.push(`${this.id}: invalid armour piercing`)
    if (!Number.isFinite(this.profile.experienceMultiplier ?? 1) || (this.profile.experienceMultiplier ?? 1) <= 0) errors.push(`${this.id}: invalid experience multiplier`)
    if (!Number.isSafeInteger(this.profile.requiredLevel ?? 1) || (this.profile.requiredLevel ?? 1) < 1) errors.push(`${this.id}: invalid encounter level`)
    return errors
  }
}
