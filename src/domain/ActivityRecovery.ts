import { activityRegistry } from '../content/activities'
import type { ActivityDefinition } from './Activity'
import { ActivityRequirements } from './ActivityRequirements'
import { SkillUnlocks } from './SkillUnlocks'
import type { PlayerState } from '../engine/types'

export function bestAvailableCryptoMiningActivity(state: PlayerState, excludeId?: string): ActivityDefinition | undefined {
  const unlocks = new SkillUnlocks(state)
  const requirements = new ActivityRequirements()
  return activityRegistry.all()
    .filter((activity) => activity.skillId === 'crypto_mining' && activity.id !== excludeId)
    .sort((left, right) => right.requiredLevel - left.requiredLevel || left.durationMs - right.durationMs)
    .find((activity) => (state.skills[activity.skillId]?.level ?? 0) >= activity.requiredLevel &&
      unlocks.isUnlocked(activity.skillId) && requirements.check(activity, state).reason === 'none')
}

export function resumeProgressedIdleOperator(state: PlayerState): ActivityDefinition | undefined {
  if (state.activeActivityId || state.activityStopReason || (state.combat?.defeats ?? 0) > 0 ||
    (state.combat?.health ?? 100) <= 0) return undefined

  const hasProgress = Object.values(state.activityMastery ?? {}).some((amount) => amount > 0) ||
    Object.values(state.performance?.activitiesCompleted ?? {}).some((amount) => amount > 0) ||
    (state.questProgress?.completedIds.length ?? 0) > 0 ||
    Object.values(state.inventory).some((amount) => amount > 0) ||
    Object.values(state.skills).some((skill) => skill.level > 1 || skill.experience > 0 || skill.mastery > 0)
  if (!hasProgress) return undefined

  const activity = bestAvailableCryptoMiningActivity(state)
  if (!activity) return undefined
  state.activeActivityId = activity.id
  state.activityProgressMs = 0
  delete state.activityActionsRemaining
  return activity
}
