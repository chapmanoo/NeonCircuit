import { activityRegistry } from '../content/activities'
import { skillRegistry } from '../content/skills'
import type { PlayerState } from '../engine/types'
import type { ActivityDefinition } from './Activity'
import { itemRegistry } from '../content/items'
import { EquipmentItem } from './EquipmentItem'
import { CombatActivityDefinition } from './CombatActivity'
import { MarketVisitActivity } from './MarketVisitActivity'
import { PetCollection } from './PetCollection'
import { petRegistry } from '../content/pets'
import type { PetCatalogue } from './PetCollection'

export interface DurationModifierSource {
  readonly activityId?: string
  readonly itemId?: string
  readonly petId?: string
  readonly name: string
  readonly percent: number
}

export class ActivityModifiers {
  static readonly maximumReductionPercent = 50
  private readonly petCatalogue: PetCatalogue

  constructor(petCatalogue: PetCatalogue = petRegistry) {
    this.petCatalogue = petCatalogue
  }

  /** Procurement visits turn every duration reduction into the same percentage of extra XP per paid check. */
  experienceMultiplier(activity: ActivityDefinition, state: PlayerState, now = Date.now()): number {
    return activity instanceof MarketVisitActivity ? 1 + this.resolveDuration(activity, state, now).reductionPercent / 100 : 1
  }

  resolveDuration(activity: ActivityDefinition, state: PlayerState, now = Date.now()) {
    const category = skillRegistry.get(activity.skillId)?.category
    const sources: DurationModifierSource[] = []
    if (activity.skillId !== 'crypto_mining') {
      const percent = Math.min(10, Math.floor((state.activityMastery?.[activity.id] ?? 0) / 300) * 2)
      if (percent > 0) sources.push({ activityId: activity.id, name: `${activity.name} muscle memory`, percent })
    }
    for (const source of activityRegistry.all()) {
      if (source.skillId === activity.skillId) continue
      for (const bonus of source.masteryBonuses) {
        if (category && bonus.targetCategories.includes(category) &&
          (state.activityMastery?.[source.id] ?? 0) >= bonus.requiredExperience) {
          sources.push({ activityId: source.id, name: source.name, percent: bonus.durationReductionPercent })
        }
      }
    }
    for (const itemId of Object.values(state.equipment ?? {})) {
      const item = itemRegistry.get(itemId)
      if (!(item instanceof EquipmentItem)) continue
      for (const modifier of item.modifiers) {
        if (modifier.skillId === activity.skillId) {
          sources.push({ itemId: item.id, name: item.name, percent: modifier.durationReductionPercent })
        }
      }
    }
    for (const modifier of new PetCollection(state, this.petCatalogue).modifiers(activity.skillId, now)) {
      sources.push({ petId: modifier.petId, name: modifier.name, percent: modifier.durationReductionPercent })
    }
    const reductionPercent = Math.min(ActivityModifiers.maximumReductionPercent, sources.reduce((total, source) => total + source.percent, 0))
    if (activity instanceof MarketVisitActivity) {
      // Paid visits keep their posted cadence and fee; speed bonuses become XP efficiency instead.
      return { durationMs: activity.durationMs, reductionPercent, sources }
    }
    const weapon = itemRegistry.get(state.equipment?.weapon ?? '')
    const baseDuration = activity instanceof CombatActivityDefinition && weapon instanceof EquipmentItem && weapon.slot === 'weapon'
      ? weapon.weapon?.attackIntervalMs ?? activity.durationMs : activity.durationMs
    return {
      durationMs: Math.max(1, Math.round(baseDuration * (1 - reductionPercent / 100))),
      reductionPercent,
      sources,
    }
  }
}
