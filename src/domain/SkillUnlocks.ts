import { questRegistry } from '../content/quests'
import { skillRegistry } from '../content/skills'
import { activities } from '../content/activities'
import { CombatActivityDefinition } from './CombatActivity'
import { CombatSimulation } from './CombatSimulation'
import type { ActivityDefinition } from './Activity'
import type { PlayerState } from '../engine/types'

interface UnlockRule {
  questId: string
  objectiveId?: string
}

const rules: Record<string, UnlockRule | null> = {
  scavenging: null,
  crypto_mining: { questId: 'relay_lifeline' },
  refining: { questId: 'wire_the_bench' },
  electronics: { questId: 'wire_the_bench', objectiveId: 'wire' },
  fabrication: { questId: 'field_upgrade' },
  extraction: { questId: 'district_supplies' },
  data_mining: { questId: 'district_supplies' },
  biocultivation: { questId: 'district_supplies' },
  pharmacology: { questId: 'trauma_insurance' },
  close_quarters: { questId: 'armour_up' },
  defence: { questId: 'armour_up' },
  vitality: { questId: 'combat_ready' },
  ballistics: { questId: 'ballistic_blueprint' },
  tech_warfare: { questId: 'tech_blueprint' },
  procurement: { questId: 'specialist_procurement' },
  programming: { questId: 'specialist_programming' },
  cybernetics: { questId: 'specialist_cybernetics' },
  robotics: { questId: 'specialist_robotics' },
  hacking: { questId: 'specialist_hacking' },
  infiltration: { questId: 'specialist_infiltration' },
  streetwise: { questId: 'specialist_streetwise' },
  operations: { questId: 'specialist_operations' },
  automation: { questId: 'specialist_automation' },
}

export class SkillUnlocks {
  private readonly state: PlayerState

  constructor(state: PlayerState) { this.state = state }

  private rule(skillId: string): UnlockRule | null {
    if (!Object.hasOwn(rules, skillId)) throw new Error(`Missing skill unlock rule: ${skillId}`)
    return rules[skillId]
  }

  isUnlocked(skillId: string): boolean {
    const rule = this.rule(skillId)
    if (!rule) return true
    const quest = questRegistry.get(rule.questId)
    if (!quest) throw new Error(`Missing skill unlock contract: ${rule.questId}`)
    const completed = this.state.questProgress?.completedIds ?? []
    if (completed.includes(quest.id)) return true
    if (!quest.prerequisites.every((id) => completed.includes(id))) return false
    if (!rule.objectiveId) return true
    const objective = quest.objectives.find((entry) => entry.id === rule.objectiveId)
    if (!objective) throw new Error(`Missing skill unlock objective: ${rule.questId}/${rule.objectiveId}`)
    return (this.state.questProgress?.objectives[quest.id]?.[objective.id] ?? 0) >= objective.target
  }

  requirement(skillId: string): string {
    const rule = this.rule(skillId)
    if (!rule) return 'Available from the start.'
    const quest = questRegistry.get(rule.questId)
    if (!quest) throw new Error(`Missing skill unlock contract: ${rule.questId}`)
    const objective = rule.objectiveId && quest.objectives.find((entry) => entry.id === rule.objectiveId)
    if (rule.objectiveId && !objective) throw new Error(`Missing skill unlock objective: ${rule.questId}/${rule.objectiveId}`)
    return objective ? `Complete "${objective.label}" in ${quest.name}.` : `Reach ${quest.name} on the contract board.`
  }

  lockedForActivity(activity: ActivityDefinition): string | null {
    const combat = new CombatSimulation()
    const skillIds = activity instanceof CombatActivityDefinition
      ? [combat.unlockSkillId(activity, this.state), combat.skillId(this.state)]
      : [activity.skillId]
    return skillIds.find((skillId) => !this.isUnlocked(skillId)) ?? null
  }

  static validate(): string[] {
    return [
      ...skillRegistry.all().filter((skill) => !Object.hasOwn(rules, skill.id)).map((skill) => `Missing skill unlock rule: ${skill.id}`),
      ...Object.keys(rules).filter((id) => !skillRegistry.has(id)).map((id) => `Unknown skill unlock rule: ${id}`),
      ...Object.entries(rules).flatMap(([id, rule]) => {
        if (!rule) return []
        const quest = questRegistry.get(rule.questId)
        if (!quest) return [`${id}: unknown unlock contract ${rule.questId}`]
        if (rule.objectiveId && !quest.objectives.some((objective) => objective.id === rule.objectiveId)) {
          return [`${id}: unknown unlock objective ${rule.objectiveId}`]
        }
        return []
      }),
    ]
  }
}

export function stopLockedActivity(state: PlayerState): string | null {
  const activity = state.activeActivityId ? activities[state.activeActivityId] : undefined
  if (!activity) return null
  const unlocks = new SkillUnlocks(state)
  const skillId = unlocks.lockedForActivity(activity)
  if (!skillId) return null
  state.activeActivityId = null
  state.activityStopReason = 'interrupted'
  delete state.activityActionsRemaining
  state.activityProgressMs = 0
  new CombatSimulation().resetEncounter(state)
  return `${activity.name} stopped: ${skillRegistry.get(skillId)!.name} is not unlocked. ${unlocks.requirement(skillId)}`
}
