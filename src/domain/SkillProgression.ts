import type { PlayerState } from '../engine/types'
import { skillRegistry } from '../content/skills'
import { PerformanceTracker } from './PerformanceTracker'

export class SkillProgression {
  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  static experienceRequired(level: number): number {
    const highLevelMultiplier = 1 + Math.max(0, level - 40) * 0.05
    return Math.floor(20 * level * (1 + level * 0.08) * highLevelMultiplier)
  }

  experienceRequired(level: number): number {
    return SkillProgression.experienceRequired(level)
  }

  addExperience(skillId: string, amount: number): number {
    if (!Number.isFinite(amount) || amount < 0) return 0
    const skill = this.state.skills[skillId]
    if (!skill) return 0
    const maximumLevel = skillRegistry.get(skillId)?.maximumLevel
    if (!maximumLevel) throw new Error(`Unknown progression skill: ${skillId}`)
    new PerformanceTracker(this.state).add('experienceBySkill', skillId, amount)
    if (skill.level >= maximumLevel) {
      skill.experience = 0
      skill.mastery += amount
      return 0
    }

    let levelsGained = 0
    skill.experience += amount
    while (skill.experience >= this.experienceRequired(skill.level) && skill.level < maximumLevel) {
      skill.experience -= this.experienceRequired(skill.level)
      skill.level += 1
      levelsGained += 1
    }
    if (skill.level === maximumLevel) {
      skill.mastery += skill.experience
      skill.experience = 0
    }
    return levelsGained
  }
}
