import { activityRegistry } from '../content/activities'
import { itemRegistry } from '../content/items'
import { skillRegistry } from '../content/skills'
import type { PerformanceStats, PlayerState } from '../engine/types'
import { SkillProgression } from './SkillProgression'

type Breakdown = 'experienceBySkill' | 'itemsAcquired' | 'itemsConsumed' | 'itemsSold' |
  'activitiesCompleted' | 'currencyEarned' | 'currencySpent' | 'milestones'
type CombatMetric = keyof PerformanceStats['combat']

export class PerformanceTracker {
  private readonly state: PlayerState

  constructor(state: PlayerState) { this.state = state }

  static empty(now: number = Date.now()): PerformanceStats {
    return {
      trackedFrom: now, recoveredHistory: false, experienceBySkill: {}, itemsAcquired: {}, itemsConsumed: {}, itemsSold: {},
      activitiesCompleted: {}, currencyEarned: {}, currencySpent: {}, milestones: {},
      combat: { damageDealt: 0, damageTaken: 0, damageHealed: 0, damageDodged: 0, damageMitigated: 0,
        attacks: 0, hits: 0, criticalHits: 0, enemyAttacks: 0, dodges: 0, rests: 0 },
    }
  }

  static restore(saved: PerformanceStats | undefined, state: PlayerState): PerformanceStats {
    if (saved === undefined) {
      const stats = PerformanceTracker.empty()
      stats.trackedFrom = null
      stats.recoveredHistory = true
      for (const [id, skill] of Object.entries(state.skills)) {
        if (!skillRegistry.has(id)) continue
        let total = skill.experience
        for (let level = 1; level < skill.level; level++) total += SkillProgression.experienceRequired(level)
        if (total > 0) stats.experienceBySkill[id] = total
      }
      stats.itemsAcquired = { ...state.questProgress?.acquiredItems }
      stats.milestones['Fixer contracts completed'] = state.questProgress?.completedIds.length ?? 0
      stats.milestones['Faction contracts completed'] = state.factionState?.completedOfferIds.length ?? 0
      for (const activity of activityRegistry.all()) {
        if (activity.masteryExperience > 0) {
          const count = Math.floor((state.activityMastery?.[activity.id] ?? 0) / activity.masteryExperience)
          if (count > 0) stats.activitiesCompleted[activity.id] = count
        }
      }
      return stats
    }
    const record = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
    const validValue = (value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0
    const validMap = (value: unknown, validId: (id: string) => boolean) => record(value) &&
      Object.entries(value).every(([id, count]) => validId(id) && validValue(count))
    if (!record(saved)) throw new Error('Invalid saved performance statistics')
    const combat: unknown = saved.combat
    if ((saved.trackedFrom !== undefined && saved.trackedFrom !== null &&
      (!Number.isFinite(saved.trackedFrom) || saved.trackedFrom < 0 || saved.trackedFrom > 8.64e15)) ||
      typeof saved.recoveredHistory !== 'boolean' ||
      !validMap(saved.experienceBySkill, (id) => skillRegistry.has(id)) ||
      !validMap(saved.itemsAcquired, (id) => itemRegistry.has(id)) ||
      !validMap(saved.itemsConsumed, (id) => itemRegistry.has(id)) ||
      !validMap(saved.itemsSold, (id) => itemRegistry.has(id)) ||
      !validMap(saved.activitiesCompleted, (id) => activityRegistry.has(id)) ||
      !validMap(saved.currencyEarned, (id) => id.length > 0) ||
      !validMap(saved.currencySpent, (id) => id.length > 0) ||
      !validMap(saved.milestones, (id) => id.length > 0) ||
      !record(combat) || Object.keys(PerformanceTracker.empty().combat).some((key) => !validValue(combat[key]))) {
      throw new Error('Invalid saved performance statistics')
    }
    return {
      ...saved, trackedFrom: saved.trackedFrom ?? null, experienceBySkill: { ...saved.experienceBySkill }, itemsAcquired: { ...saved.itemsAcquired },
      itemsConsumed: { ...saved.itemsConsumed }, itemsSold: { ...saved.itemsSold },
      activitiesCompleted: { ...saved.activitiesCompleted }, currencyEarned: { ...saved.currencyEarned },
      currencySpent: { ...saved.currencySpent }, milestones: { ...saved.milestones }, combat: { ...saved.combat },
    }
  }

  add(group: Breakdown, id: string, amount: number): void {
    if (amount <= 0) return
    const stats = this.state.performance ??= PerformanceTracker.empty()
    stats[group][id] = (stats[group][id] ?? 0) + amount
  }

  combat(metric: CombatMetric, amount: number): void {
    if (amount <= 0) return
    const stats = this.state.performance ??= PerformanceTracker.empty()
    stats.combat[metric] += amount
  }
}
