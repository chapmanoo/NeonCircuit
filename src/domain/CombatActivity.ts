import { ActivityDefinition } from './Activity'
import type { ActivityCosts, RewardDrop } from './Activity'
import type { CombatStyle } from './Enemy'

export class CombatActivityDefinition extends ActivityDefinition {
  readonly enemyId: string
  readonly combatStyle: CombatStyle
  readonly isEncounter: boolean
  readonly unlockSkillId: string

  constructor(
    id: string, name: string, description: string, skillId: string, requiredLevel: number,
    durationMs: number, experience: number, masteryExperience: number,
    guaranteedDrops: readonly RewardDrop[], enemyId: string,
    combatStyle: CombatStyle, costs: ActivityCosts = {},
    isEncounter = false,
    unlockSkillId = skillId,
  ) {
    super(id, name, description, skillId, requiredLevel, durationMs, experience, masteryExperience,
      guaranteedDrops, [], 0, [], costs)
    this.enemyId = enemyId
    this.combatStyle = combatStyle
    this.isEncounter = isEncounter
    this.unlockSkillId = unlockSkillId
  }
}
