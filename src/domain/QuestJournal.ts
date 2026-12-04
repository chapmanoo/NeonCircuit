import { questRegistry } from '../content/quests'
import { activityRegistry } from '../content/activities'
import { itemRegistry } from '../content/items'
import { EquipmentItem } from './EquipmentItem'
import { CombatSimulation } from './CombatSimulation'
import { CombatRules } from './CombatRules'
import { ActivityRequirements } from './ActivityRequirements'
import { SkillUnlocks } from './SkillUnlocks'
import { Inventory } from './Inventory'
import { HealingItem } from './HealingItem'
import { PharmaceuticalItem } from './PharmaceuticalItem'
import { WeaponLoadout } from './WeaponLoadout'
import { GearRental } from './GearRental'
import { SkillProgression } from './SkillProgression'
import { CombatActivityDefinition } from './CombatActivity'
import { enemyRegistry } from '../content/combat'
import { PetCollection } from './PetCollection'
import { PerformanceTracker } from './PerformanceTracker'
import type { QuestDefinition, QuestObjective } from './QuestDefinition'
import type { PlayerState, QuestProgress, SimulationSummary } from '../engine/types'

export class QuestJournal {
  private readonly state: PlayerState

  constructor(state: PlayerState) { this.state = state }

  static restore(saved: QuestProgress | undefined): QuestProgress {
    if (saved === undefined) return { acquiredItems: {}, objectives: {}, completedIds: [] }
    const record = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
    const validCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    if (!record(saved) || !record(saved.acquiredItems) || !record(saved.objectives) || !Array.isArray(saved.completedIds) ||
      Object.entries(saved.acquiredItems).some(([id, count]) => !itemRegistry.has(id) || !validCount(count)) ||
      saved.completedIds.some((id) => typeof id !== 'string' || !questRegistry.has(id)) ||
      new Set(saved.completedIds).size !== saved.completedIds.length ||
      Object.entries(saved.objectives).some(([id, values]) => {
        const quest = questRegistry.get(id)
        return !quest || !record(values) || Object.entries(values).some(([objectiveId, value]) =>
          !validCount(value) || !quest.objectives.some((objective) => objective.id === objectiveId && value <= objective.target))
      })) throw new Error('Invalid saved contract progress')
    for (const id of saved.completedIds) {
      const quest = questRegistry.get(id)!
      if (quest.prerequisites.some((required) => !saved.completedIds.includes(required)) ||
        quest.objectives.some((objective) => saved.objectives[id]?.[objective.id] !== objective.target)) throw new Error('Invalid saved contract progress: incomplete archived contract')
    }
    return {
      acquiredItems: { ...saved.acquiredItems },
      objectives: Object.fromEntries(Object.entries(saved.objectives).map(([id, values]) => [id, { ...values }])),
      completedIds: [...saved.completedIds],
    }
  }

  seedLegacyHistory(summary?: SimulationSummary, now = Date.now()): void {
    const progress = this.state.questProgress ??= QuestJournal.restore(undefined)
    const proven: Record<string, number> = {}
    for (const activity of activityRegistry.all()) {
      const count = this.actionsCompleted(activity.id)
      for (const drop of activity.guaranteedDrops) proven[drop.itemId] = (proven[drop.itemId] ?? 0) + count * drop.quantity
    }
    for (const [id, count] of Object.entries(proven)) if (count > 0) progress.acquiredItems[id] = Math.max(progress.acquiredItems[id] ?? 0, count)
    for (const id of this.state.discoveries) if (itemRegistry.has(id)) progress.acquiredItems[id] = Math.max(progress.acquiredItems[id] ?? 0, 1)
    this.update(summary, now)
  }

  acquire(itemId: string, quantity: number): void {
    const progress = this.state.questProgress ??= QuestJournal.restore(undefined)
    progress.acquiredItems[itemId] = (progress.acquiredItems[itemId] ?? 0) + quantity
    new PerformanceTracker(this.state).add('itemsAcquired', itemId, quantity)
  }

  progress(questId: string, objectiveId: string): number {
    return this.state.questProgress?.objectives[questId]?.[objectiveId] ?? 0
  }

  status(quest: QuestDefinition): 'completed' | 'available' | 'locked' {
    const completed = this.state.questProgress?.completedIds ?? []
    if (completed.includes(quest.id)) return 'completed'
    return quest.prerequisites.every((id) => completed.includes(id)) ? 'available' : 'locked'
  }

  next(): QuestDefinition | undefined {
    return questRegistry.all().find((quest) => quest.category !== 'side' && this.status(quest) === 'available') ??
      questRegistry.all().find((quest) => this.status(quest) === 'available')
  }

  private actionsCompleted(id: string): number {
    const activity = activityRegistry.get(id)
    return activity && activity.masteryExperience > 0 ?
      Math.floor((this.state.activityMastery?.[id] ?? 0) / activity.masteryExperience) : 0
  }

  preparationChecks(objective: Extract<QuestObjective, { kind: 'ready' }>): { label: string; done: boolean }[] {
    const state = this.state
    const combat = state.combat
    const weapon = new WeaponLoadout(state)
    const body = state.equipment?.body ? itemRegistry.get(state.equipment.body) : undefined
    const medicine = combat?.healingItemId ? itemRegistry.get(combat.healingItemId) : undefined
    const pharmaceutical = combat?.pharmaceuticalId ? itemRegistry.get(combat.pharmaceuticalId) : undefined
    const medicineCount = medicine ? state.inventory[medicine.id] ?? 0 : 0
    const pharmaceuticalCount = pharmaceutical ? state.inventory[pharmaceutical.id] ?? 0 : 0
    const simulation = new CombatSimulation()
    const maximum = simulation.maximumHealth(state)
    const threshold = combat?.healingThresholdPercent ?? 50
    const targetStyle = CombatRules.beats[simulation.style(state)]
    const encounters = objective.activityIds.map((id) => activityRegistry.get(id))
      .filter((activity): activity is CombatActivityDefinition => activity instanceof CombatActivityDefinition)
    const encounter = encounters.find((activity) => enemyRegistry.get(activity.enemyId)?.style === targetStyle) ?? encounters[0]
    const prediction = encounter ? simulation.predict(encounter, state) : undefined
    const freeSpace = new Inventory(state).freeSlots()
    return [
      { label: 'Stand down from your current gig before deploying', done: !state.activeActivityId },
      { label: `Weapon slotted with usable supplies: ${weapon.item?.name ?? 'empty hands'}`, done: Boolean(weapon.item?.weapon) && weapon.available },
      { label: `Body armour: ${body?.name ?? 'bare skin'}`, done: body instanceof EquipmentItem && body.slot === 'body' },
      { label: `Auto-patch reserve: ${medicineCount}/5`, done: medicine instanceof HealingItem && medicineCount >= 5 },
      { label: `Patch threshold: ${threshold}% (60-95%, above a possible hit)`,
        done: threshold >= 60 && threshold <= 95 && !!prediction && maximum * threshold / 100 > prediction.enemyMaximumDamage },
      { label: `Combat stim reserve: ${pharmaceuticalCount}/1`, done: pharmaceutical instanceof PharmaceuticalItem && pharmaceuticalCount >= 1 },
      { label: `Patched to full health: ${combat?.health ?? 0}/${maximum}`, done: !!combat && combat.health >= maximum },
      { label: `Free stash slots for loot: ${freeSpace}/2`, done: freeSpace >= 2 },
      { label: `Cleared to engage a starter target: ${encounter?.name ?? 'none in reach'}`,
        done: !!encounter && !new SkillUnlocks(state).lockedForActivity(encounter) &&
          new ActivityRequirements().check(encounter, state).reason === 'none' },
    ]
  }

  private value(objective: QuestObjective): number {
    switch (objective.kind) {
      case 'acquire': return objective.itemIds.reduce((sum, id) => sum + (this.state.questProgress?.acquiredItems[id] ?? 0), 0)
      case 'activity': return objective.activityIds.reduce((sum, id) => sum + this.actionsCompleted(id), 0)
      case 'level': return Math.max(...objective.skillIds.map((id) => this.state.skills[id]?.level ?? 0))
      case 'ready': return !this.state.activeActivityId && this.preparationChecks(objective).every((check) => check.done) ? 1 : 0
      case 'equip': {
        if (GearRental.isLeased(this.state, objective.slot)) return 0
        const id = this.state.equipment?.[objective.slot]
        const item = id ? itemRegistry.get(id) : undefined
        return item instanceof EquipmentItem && item.slot === objective.slot &&
          (objective.slot !== 'weapon' || Boolean(item.weapon)) &&
          (!objective.itemId || objective.itemId === item.id) &&
          Math.max(1, ...item.requirements.map((requirement) => requirement.level)) >= (objective.minimumLevel ?? 1) ? 1 : 0
      }
    }
  }

  update(summary?: SimulationSummary, now = Date.now()): void {
    const progress = this.state.questProgress ??= QuestJournal.restore(undefined)
    const owned = { ...this.state.inventory }
    const leased = GearRental.leasedItemIds(this.state)
    for (const id of Object.values(this.state.equipment ?? {})) if (!leased.has(id)) owned[id] = (owned[id] ?? 0) + 1
    for (const [id, count] of Object.entries(owned)) if (count > 0) progress.acquiredItems[id] = Math.max(progress.acquiredItems[id] ?? 0, count)
    let changed: boolean
    do {
      changed = false
      for (const quest of questRegistry.all()) {
        const values = progress.objectives[quest.id] ??= {}
        for (const objective of quest.objectives) values[objective.id] = Math.max(values[objective.id] ?? 0, Math.min(objective.target, this.value(objective)))
        if (this.status(quest) === 'available' && quest.objectives.every((objective) => this.progress(quest.id, objective.id) >= objective.target)) {
          progress.completedIds.push(quest.id)
          this.reward(quest, summary, now)
          changed = true
        }
      }
    } while (changed)
  }

  restorePetRewards(now = Date.now()): void {
    for (const id of this.state.questProgress?.completedIds ?? []) {
      this.rewardPets(questRegistry.get(id)!, undefined, now, false)
    }
  }

  private rewardPets(quest: QuestDefinition, summary: SimulationSummary | undefined, now: number, record = true): void {
    for (const id of quest.rewards.pets ?? []) {
      if (new PetCollection(this.state).acquire(id, now, record)) {
        if (summary) {
          summary.petsAcquired ??= []
          summary.petsAcquired.push(id)
        }
      }
    }
  }

  private reward(quest: QuestDefinition, summary?: SimulationSummary, now = Date.now()): void {
    this.state.credits += quest.rewards.currency
    new PerformanceTracker(this.state).add('currencyEarned', 'Contracts', quest.rewards.currency)
    new PerformanceTracker(this.state).add('milestones', 'Fixer contracts completed', 1)
    this.rewardPets(quest, summary, now)
    const experience = { ...quest.rewards.experience }
    if (quest.rewards.weaponExperience) {
      const skillId = new CombatSimulation().skillId(this.state)
      experience[skillId] = (experience[skillId] ?? 0) + quest.rewards.weaponExperience
    }
    const progression = new SkillProgression(this.state)
    for (const [skillId, amount] of Object.entries(experience)) {
      const skill = this.state.skills[skillId]
      const before = { ...skill }
      progression.addExperience(skillId, amount)
      let earned = skill.experience - before.experience + skill.mastery - before.mastery
      for (let level = before.level; level < skill.level; level++) earned += progression.experienceRequired(level)
      if (summary) {
        summary.experienceGained += earned
        summary.skillExperienceGained ??= {}
        summary.skillExperienceGained[skillId] = (summary.skillExperienceGained[skillId] ?? 0) + earned
      }
    }
    if (summary) {
      summary.currencyGained += quest.rewards.currency
      summary.questsCompleted ??= []
      summary.questsCompleted.push(quest.id)
    }
  }
}
