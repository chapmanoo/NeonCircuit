import { activities, activityRegistry } from '../content/activities'
import { Inventory } from '../domain/Inventory'
import { SkillProgression } from '../domain/SkillProgression'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { CombatSimulation } from '../domain/CombatSimulation'
import { QuestJournal } from '../domain/QuestJournal'
import { GearRental } from '../domain/GearRental'
import type { RequirementCheck } from '../domain/ActivityRequirements'
import type { PlayerState, Rng, SimulationSummary } from './types'

export class GameSimulation {
  private readonly rng: Rng

  constructor(rng: Rng = Math.random) {
    this.rng = rng
  }

  processElapsed(state: PlayerState, elapsedMs: number, now: number = Date.now()): SimulationSummary {
    const journal = new QuestJournal(state)
    const elapsed = Math.max(0, Math.min(elapsedMs, 24 * 60 * 60 * 1000))
    const summary: SimulationSummary = {
      elapsedMs,
      simulatedMs: 0,
      actionsCompleted: 0,
      experienceGained: 0,
      currencyGained: 0,
      currencySpent: 0,
      itemsAcquired: {},
      itemsConsumed: {},
      interruption: 'none',
      interruptionMessage: null,
    }
    if (!state.questProgress) journal.seedLegacyHistory(summary)
    journal.update(summary)

    const combat = new CombatSimulation(this.rng)
    const rental = new GearRental(state)
    const startedAt = now - Math.max(0, elapsedMs)
    if (!state.activeActivityId) {
      rental.expire(now, summary)
      combat.resetEncounter(state)
      combat.expirePharmaceutical(state, now)
      state.activityProgressMs = 0
      state.lastUpdatedAt = now
      return summary
    }

    let activity = activities[state.activeActivityId]
    const skillProgression = new SkillProgression(state)
    const inventory = new Inventory(state)

    if (!activity) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = 'That gig has dropped off the grid.'
      state.activeActivityId = null
      state.activityProgressMs = 0
      combat.resetEncounter(state)
      combat.expirePharmaceutical(state, now)
      rental.expire(now, summary)
      state.lastUpdatedAt = now
      return summary
    }

    let skill = state.skills[activity.skillId]
    if (!skill) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = 'That discipline is missing from this memory shard.'
      state.activeActivityId = null
      state.activityProgressMs = 0
      combat.resetEncounter(state)
      combat.expirePharmaceutical(state, now)
      rental.expire(now, summary)
      state.lastUpdatedAt = now
      return summary
    }

    let remaining = elapsed
    if (!(activity instanceof CombatActivityDefinition)) combat.resetEncounter(state)
    let progress = state.activityProgressMs
    const modifiers = new ActivityModifiers()
    const requirements = new ActivityRequirements()
    const interrupt = (check: RequirementCheck): boolean => {
      summary.interruption = check.reason
      summary.interruptionMessage = check.message
      progress = 0
      state.activityProgressMs = 0
      combat.resetEncounter(state)
      if (check.reason === 'resources-depleted') {
        const recovery = activityRegistry.all()
          .filter((candidate) => candidate.skillId === 'crypto_mining' && candidate.id !== activity.id)
          .sort((left, right) => right.requiredLevel - left.requiredLevel || left.durationMs - right.durationMs)
          .find((candidate) => requirements.check(candidate, state).reason === 'none')
        if (recovery) {
          activity = recovery
          skill = state.skills[recovery.skillId]
          state.activeActivityId = recovery.id
          summary.interruptionMessage = `${check.message} Fail-safe engaged: Automatically switched to ${recovery.name} (Crypto-mining) to keep the PLS trickling.`
          return true
        }
        summary.interruptionMessage = `${check.message} No Crypto-mining activity is currently available; your rig goes quiet.`
      }
      state.activeActivityId = null
      return false
    }

    while (remaining > 0) {
      const clock = startedAt + summary.simulatedMs
      rental.expire(clock, summary)
      const untilReturn = rental.nextExpiry() - clock
      const check = requirements.check(activity, state)
      if (check.reason !== 'none') {
        if (interrupt(check)) continue
        break
      }
      if (activity instanceof CombatActivityDefinition) {
        state.activityProgressMs = progress
        const priorItems = { ...summary.itemsAcquired }
        const used = combat.advance(activity, state, Math.min(remaining, untilReturn), summary, clock)
        for (const [id, count] of Object.entries(summary.itemsAcquired)) {
          const acquired = count - (priorItems[id] ?? 0)
          if (acquired > 0) journal.acquire(id, acquired)
        }
        journal.update(summary)
        remaining -= used
        progress = state.activityProgressMs
        if (!state.activeActivityId) break
        continue
      }
      const needed = Math.max(0, modifiers.resolveDuration(activity, state).durationMs - progress)
      if (untilReturn < needed && untilReturn < remaining) {
        progress += untilReturn
        summary.simulatedMs += untilReturn
        remaining -= untilReturn
        continue
      }
      if (remaining < needed) {
        progress += remaining
        summary.simulatedMs += remaining
        remaining = 0
        break
      }

      if (!inventory.exchange(activity.inputs, activity.guaranteedDrops)) {
        throw new Error('Inventory transaction changed after its requirements were validated.')
      }
      state.credits -= activity.currencyCost
      summary.currencySpent += activity.currencyCost
      for (const input of activity.inputs) {
        summary.itemsConsumed[input.itemId] = (summary.itemsConsumed[input.itemId] ?? 0) + input.quantity
      }

      summary.simulatedMs += needed
      remaining -= needed
      progress = 0

      for (const drop of activity.guaranteedDrops) {
        journal.acquire(drop.itemId, drop.quantity)
        summary.itemsAcquired[drop.itemId] =
          (summary.itemsAcquired[drop.itemId] ?? 0) + drop.quantity
      }

      for (const drop of activity.rareDrops) {
        if (this.rng() < drop.chance && inventory.add(drop.itemId, drop.quantity)) {
          journal.acquire(drop.itemId, drop.quantity)
          summary.itemsAcquired[drop.itemId] =
            (summary.itemsAcquired[drop.itemId] ?? 0) + drop.quantity
        }
      }

      skillProgression.addExperience(activity.skillId, activity.experience)
      skill.mastery += activity.masteryExperience
      state.activityMastery ??= {}
      state.activityMastery[activity.id] = (state.activityMastery[activity.id] ?? 0) + activity.masteryExperience
      state.credits += activity.currencyReward
      summary.currencyGained += activity.currencyReward
      summary.experienceGained += activity.experience
      summary.skillExperienceGained ??= {}
      summary.skillExperienceGained[activity.skillId] = (summary.skillExperienceGained[activity.skillId] ?? 0) + activity.experience
      summary.actionsCompleted += 1
      journal.update(summary)
    }

    if (state.activeActivityId) {
      const check = requirements.check(activity, state)
      if (check.reason !== 'none') interrupt(check)
    }
    state.activityProgressMs = progress
    combat.expirePharmaceutical(state, now)
    rental.expire(now, summary)
    state.lastUpdatedAt = now
    journal.update(summary)
    return summary
  }
}
