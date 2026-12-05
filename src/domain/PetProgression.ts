import { SkillProgression } from './SkillProgression'
import { PerformanceTracker } from './PerformanceTracker'
import type { PetProgressState, PlayerState } from '../engine/types'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

export class PetProgression {
  static readonly maximumLevel = 99
  static readonly maximumLevelBonusPercent = 1
  static readonly activeExperiencePercent = 25
  static readonly fedExperiencePercent = 10
  static readonly upkeepExperiencePercentPerHour = 10

  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  experienceRequired(level: number): number {
    return SkillProgression.experienceRequired(level)
  }

  addExperience(petId: string, amount: number): { experienceGained: number; levelsGained: number } {
    if (!Number.isFinite(amount) || amount < 0) throw new Error('Pet experience must be a finite non-negative number')
    const progress = this.state.pets?.progress[petId]
    if (!progress) throw new Error(`Unknown pet progression: ${petId}`)
    if (progress.level >= PetProgression.maximumLevel || amount === 0) {
      progress.experience = 0
      return { experienceGained: 0, levelsGained: 0 }
    }

    let remaining = amount
    let experienceGained = 0
    const initialLevel = progress.level
    while (remaining > 0 && progress.level < PetProgression.maximumLevel) {
      const required = this.experienceRequired(progress.level)
      const needed = required - progress.experience
      const gained = Math.min(remaining, needed)
      progress.experience += gained
      remaining -= gained
      experienceGained += gained
      if (progress.experience >= required) {
        progress.level += 1
        progress.experience = 0
      }
    }

    new PerformanceTracker(this.state).add('milestones', 'Companion XP earned', experienceGained)
    return { experienceGained, levelsGained: progress.level - initialLevel }
  }

  static isValidProgress(progress: unknown): progress is PetProgressState {
    if (!isRecord(progress) || typeof progress.level !== 'number' || typeof progress.experience !== 'number') return false
    return Number.isSafeInteger(progress.level) &&
      progress.level >= 1 &&
      progress.level <= PetProgression.maximumLevel &&
      Number.isFinite(progress.experience) &&
      progress.experience >= 0 &&
      (progress.level === PetProgression.maximumLevel
        ? progress.experience === 0
        : progress.experience < SkillProgression.experienceRequired(progress.level))
  }
}
