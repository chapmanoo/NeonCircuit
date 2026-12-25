import { activities } from '../content/activities'
import { Inventory } from '../domain/Inventory'
import { SkillProgression } from '../domain/SkillProgression'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { CombatSimulation } from '../domain/CombatSimulation'
import { QuestJournal } from '../domain/QuestJournal'
import { GearRental } from '../domain/GearRental'
import { PetCollection } from '../domain/PetCollection'
import { petRegistry } from '../content/pets'
import type { PetCatalogue } from '../domain/PetCollection'
import type { RequirementCheck } from '../domain/ActivityRequirements'
import type { PlayerState, Rng, SimulationSummary } from './types'
import { boostSpeedMultiplier, boostWindow } from './boost'
import { FactionNetwork } from '../domain/FactionNetwork'
import { PerformanceTracker } from '../domain/PerformanceTracker'
import { MarketVisitActivity } from '../domain/MarketVisitActivity'
import { ProcurementMarket } from '../domain/ProcurementMarket'
import { districtById } from '../content/procurement'
import { bestAvailableCryptoMiningActivity } from '../domain/ActivityRecovery'

export class GameSimulation {
  private readonly rng: Rng
  private readonly petCatalogue: PetCatalogue

  constructor(rng: Rng = Math.random, petCatalogue: PetCatalogue = petRegistry) {
    this.rng = rng
    this.petCatalogue = petCatalogue
  }

  processElapsed(state: PlayerState, elapsedMs: number, now: number = Date.now()): SimulationSummary {
    new FactionNetwork(state).refresh(now)
    new ProcurementMarket(state, this.petCatalogue).expire(now)
    const journal = new QuestJournal(state)
    const actualElapsed = Math.max(0, elapsedMs)
    const elapsed = Math.min(actualElapsed, 24 * 60 * 60 * 1000)
    const startedAt = now - actualElapsed
    const simulatedUntil = startedAt + elapsed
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
    if (!state.questProgress) journal.seedLegacyHistory(summary, startedAt)
    journal.update(summary, startedAt)

    const combat = new CombatSimulation(this.rng, this.petCatalogue)
    const rental = new GearRental(state)
    const pets = new PetCollection(state, this.petCatalogue)
    if (!state.activeActivityId) {
      pets.processIdle(startedAt, simulatedUntil, summary)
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
    const performance = new PerformanceTracker(state)

    if (!activity) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = 'That gig has dropped off the grid.'
      state.activeActivityId = null
      state.activityStopReason = 'interrupted'
      delete state.activityActionsRemaining
      state.activityProgressMs = 0
      combat.resetEncounter(state)
      combat.expirePharmaceutical(state, now)
      rental.expire(now, summary)
      pets.processIdle(startedAt, simulatedUntil, summary)
      state.lastUpdatedAt = now
      return summary
    }

    let skill = state.skills[activity.skillId]
    if (!skill) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = 'That discipline is missing from this memory shard.'
      state.activeActivityId = null
      state.activityStopReason = 'interrupted'
      delete state.activityActionsRemaining
      state.activityProgressMs = 0
      combat.resetEncounter(state)
      combat.expirePharmaceutical(state, now)
      rental.expire(now, summary)
      pets.processIdle(startedAt, simulatedUntil, summary)
      state.lastUpdatedAt = now
      return summary
    }

    let remaining = elapsed
    if (!(activity instanceof CombatActivityDefinition)) combat.resetEncounter(state)
    let progress = state.activityProgressMs
    const modifiers = new ActivityModifiers(this.petCatalogue)
    const requirements = new ActivityRequirements()
    const interrupt = (check: RequirementCheck): boolean => {
      summary.interruption = check.reason
      summary.interruptionMessage = check.message
      progress = 0
      state.activityProgressMs = 0
      delete state.activityActionsRemaining
      combat.resetEncounter(state)
      if (activity instanceof CombatActivityDefinition) {
        state.activityStopReason = 'combat'
        state.activeActivityId = null
        return false
      }
      if (check.reason === 'resources-depleted') {
        const recovery = bestAvailableCryptoMiningActivity(state, activity.id)
        if (recovery) {
          activity = recovery
          skill = state.skills[recovery.skillId]
          state.activeActivityId = recovery.id
          delete state.activityStopReason
          summary.interruptionMessage = `${check.message} Fail-safe engaged: Automatically switched to ${recovery.name} (Crypto-mining) to keep the PLS trickling.`
          return true
        }
        summary.interruptionMessage = `${check.message} No Crypto-mining activity is currently available; your rig goes quiet.`
      }
      state.activeActivityId = null
      state.activityStopReason = 'interrupted'
      return false
    }

    while (remaining > 0) {
      const clock = startedAt + summary.simulatedMs
      rental.expire(clock, summary)
      pets.processDue(clock, summary, startedAt)
      const untilReturn = rental.nextExpiry() - clock
      const check = requirements.check(activity, state)
      if (check.reason !== 'none') {
        if (interrupt(check)) continue
        break
      }
      if (activity instanceof CombatActivityDefinition) {
        state.activityProgressMs = progress
        const priorItems = { ...summary.itemsAcquired }
        const untilPetFeed = pets.nextFeedAt(clock) - clock
        const used = combat.advance(activity, state, Math.min(remaining, untilReturn, untilPetFeed), summary, clock)
        for (const [id, count] of Object.entries(summary.itemsAcquired)) {
          const acquired = count - (priorItems[id] ?? 0)
          if (acquired > 0) journal.acquire(id, acquired)
        }
        journal.update(summary, clock + used)
        remaining -= used
        progress = state.activityProgressMs
        if (!state.activeActivityId) break
        continue
      }
      const normalNeeded = Math.max(0, modifiers.resolveDuration(activity, state, clock).durationMs - progress)
      const boost = boostWindow(state.boost)
      const market = activity instanceof MarketVisitActivity ? new ProcurementMarket(state, this.petCatalogue) : null
      if (market) market.deliverPending(summary, journal)
      const boosted = clock >= boost.start && clock < boost.end
      // BOOST never makes paid checks arrive faster; it raises their XP instead.
      const speed = boosted && !market ? boostSpeedMultiplier : 1
      const needed = normalNeeded / speed
      const untilBoostBoundary = boosted ? boost.end - clock :
        clock < boost.start ? boost.start - clock : Number.POSITIVE_INFINITY
      const untilPetFeed = pets.nextFeedAt(clock) - clock
      const untilEvent = Math.min(untilReturn, untilPetFeed, untilBoostBoundary)
      // BOOST never makes paid checks arrive faster. Boosted time instead earns the extra XP that doubled speed would
      // have produced, accrued as time passes so it cannot depend on whether a check happens to finish inside the window.
      const accrueBoost = (sliceMs: number) => {
        if (!market || !boosted || !(activity instanceof MarketVisitActivity)) return
        const bonus = activity.experience * modifiers.experienceMultiplier(activity, state, clock) *
          (boostSpeedMultiplier - 1) * sliceMs / activity.durationMs
        skillProgression.addExperience(activity.skillId, bonus)
        summary.experienceGained += bonus
        summary.skillExperienceGained ??= {}
        summary.skillExperienceGained[activity.skillId] = (summary.skillExperienceGained[activity.skillId] ?? 0) + bonus
        pets.awardPlayerExperience(bonus, summary, clock + sliceMs)
      }
      if (untilEvent < needed && untilEvent < remaining) {
        accrueBoost(untilEvent)
        progress += untilEvent * speed
        summary.simulatedMs += untilEvent
        remaining -= untilEvent
        continue
      }
      if (remaining < needed) {
        accrueBoost(remaining)
        progress += remaining * speed
        summary.simulatedMs += remaining
        remaining = 0
        break
      }
      accrueBoost(needed)
      if (!inventory.exchange(activity.inputs, activity.guaranteedDrops)) {
        throw new Error('Inventory transaction changed after its requirements were validated.')
      }
      state.credits -= activity.currencyCost
      performance.add('currencySpent', 'Activities', activity.currencyCost)
      summary.currencySpent += activity.currencyCost
      for (const input of activity.inputs) {
        summary.itemsConsumed[input.itemId] = (summary.itemsConsumed[input.itemId] ?? 0) + input.quantity
        performance.add('itemsConsumed', input.itemId, input.quantity)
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

      const completedAt = clock + needed
      const experience = market
        ? Math.round(activity.experience * modifiers.experienceMultiplier(activity, state, completedAt))
        : activity.experience
      skillProgression.addExperience(activity.skillId, experience)
      pets.awardPlayerExperience(experience, summary, clock + needed)
      skill.mastery += activity.masteryExperience
      state.activityMastery ??= {}
      state.activityMastery[activity.id] = (state.activityMastery[activity.id] ?? 0) + activity.masteryExperience
      state.credits += activity.currencyReward
      performance.add('currencyEarned', 'Activities', activity.currencyReward)
      summary.currencyGained += activity.currencyReward
      summary.experienceGained += experience
      summary.skillExperienceGained ??= {}
      summary.skillExperienceGained[activity.skillId] = (summary.skillExperienceGained[activity.skillId] ?? 0) + experience
      summary.actionsCompleted += 1
      performance.add('activitiesCompleted', activity.id, 1)
      if (market && activity instanceof MarketVisitActivity) {
        market.completeCheck(districtById(activity.districtId)!, clock + needed, this.rng, summary, journal)
      } else {
        pets.rollActivityDrops(activity.petDrops, this.rng, clock + needed, summary)
      }
      journal.update(summary, clock + needed)
      if (state.activityActionsRemaining !== undefined) {
        state.activityActionsRemaining -= 1
        if (state.activityActionsRemaining === 0) {
          delete state.activityActionsRemaining
          state.activeActivityId = null
          state.activityStopReason = 'completed'
          summary.completionMessage = `${activity.name}: requested actions complete.`
          break
        }
      }
    }

    if (state.activeActivityId) {
      const check = requirements.check(activity, state)
      if (check.reason !== 'none') interrupt(check)
      else if (remaining === 0) pets.processDue(simulatedUntil, summary, startedAt)
    }
    if (!state.activeActivityId && remaining > 0) {
      pets.processIdle(startedAt + summary.simulatedMs, simulatedUntil, summary)
    }
    state.activityProgressMs = progress
    combat.expirePharmaceutical(state, now)
    rental.expire(now, summary)
    state.lastUpdatedAt = now
    journal.update(summary, now)
    return summary
  }
}
