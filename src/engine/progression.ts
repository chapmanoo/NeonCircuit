import type { PlayerState, Rng, SecretDiscoveryId, SimulationSummary } from './types'
import { Inventory } from '../domain/Inventory'
import { InventoryExpansion } from '../domain/InventoryExpansion'
import { SkillProgression } from '../domain/SkillProgression'
import { GameSimulation } from './GameSimulation'
import { skillRegistry } from '../content/skills'
import { itemRegistry } from '../content/items'
import { petRegistry } from '../content/pets'
import { EquipmentItem, equipmentSlots } from '../domain/EquipmentItem'
import { initialCombatState, CombatSimulation } from '../domain/CombatSimulation'
import { HealingItem } from '../domain/HealingItem'
import { enemyRegistry } from '../content/combat'
import { activities } from '../content/activities'
import { questRegistry } from '../content/quests'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { PharmaceuticalItem } from '../domain/PharmaceuticalItem'
import { QuestJournal } from '../domain/QuestJournal'
import { InstallationBays } from '../domain/InstallationBays'
import { installationRegistry } from '../content/installations'
import { GearRental } from '../domain/GearRental'
import { compareVersions, currentVersion, legacyVersion } from '../content/patchNotes'
import { PetCollection } from '../domain/PetCollection'
import { TutorialReplay } from '../domain/TutorialReplay'
import { FactionNetwork } from '../domain/FactionNetwork'
import { PerformanceTracker } from '../domain/PerformanceTracker'
import { ProcurementMarket, initialProcurementState } from '../domain/ProcurementMarket'
import { isLegacyDelivery, migrateLegacyDeliveries } from '../domain/ProcurementMigration'

export function experienceRequired(level: number): number {
  return new SkillProgression(createInitialState(0)).experienceRequired(level)
}

export function addExperience(state: PlayerState, skillId: string, amount: number): number {
  return new SkillProgression(state).addExperience(skillId, amount)
}

export function createBoostState(now: number) {
  const delay = 60000 + (Math.abs(now) % 30001)
  const readyAt = now + delay
  return { readyAt, expiresAt: readyAt + 20000, activeUntil: 0 }
}

export function createInitialState(now: number = Date.now()): PlayerState {
  const state: PlayerState = {
    schemaVersion: 1,
    lastSeenVersion: currentVersion,
    tutorial: { stage: 0, fieldGuideUnlocked: false, autoOnboarding: true },
    fontStyle: 'circuit',
    colorScheme: 'neon',
    textSize: 'medium',
    panelSize: 'medium',
    credits: 50,
    inventory: {},
    inventoryCapacity: InventoryExpansion.startingSlots,
    inventoryModel: 'slots',
    skills: Object.fromEntries(skillRegistry.all().map((skill) =>
      [skill.id, { level: 1, experience: 0, mastery: 0 }],
    )),
    activeActivityId: null,
    activityProgressMs: 0,
    lastUpdatedAt: now,
    discoveries: [],
    secretDiscoveries: [],
    activityMastery: {},
    equipment: {},
    weaponState: null,
    itemCharges: {},
    combat: initialCombatState(),
    installations: [],
    commissionedInstallations: [],
    gearLeases: {},
    pets: PetCollection.restore(undefined),
    boost: createBoostState(now),
    factionState: FactionNetwork.restore(undefined),
    performance: PerformanceTracker.empty(now),
  }
  new QuestJournal(state).update()
  return state
}

export function upgradePlayerState(state: PlayerState): PlayerState {
  if (state.schemaVersion !== 1) throw new Error('Unsupported save version')
  if (state.activityStopReason !== undefined &&
    !['manual', 'combat', 'completed', 'interrupted'].includes(state.activityStopReason)) {
    throw new Error('Invalid saved activity stop reason')
  }
  const lastSeenVersion = state.lastSeenVersion === undefined ? legacyVersion : state.lastSeenVersion
  if (typeof lastSeenVersion !== 'string' || compareVersions(lastSeenVersion, currentVersion) > 0) throw new Error('Unsupported saved game version')
  if (state.fontStyle !== undefined && state.fontStyle !== 'circuit' && state.fontStyle !== 'classic') throw new Error('Invalid saved font style')
  if (state.colorScheme !== undefined && state.colorScheme !== 'neon' && state.colorScheme !== 'contrast' && state.colorScheme !== 'ember') throw new Error('Invalid saved colour scheme')
  if (state.textSize !== undefined && state.textSize !== 'small' && state.textSize !== 'medium' && state.textSize !== 'large') throw new Error('Invalid saved text size')
  if (state.panelSize !== undefined && state.panelSize !== 'small' && state.panelSize !== 'medium' && state.panelSize !== 'large') throw new Error('Invalid saved panel size')
  if (state.trackedContractId !== undefined && (typeof state.trackedContractId !== 'string' || !questRegistry.has(state.trackedContractId))) throw new Error('Invalid tracked contract')
  if (state.boostGuidanceSeen !== undefined && (!state.boostGuidanceSeen ||
    typeof state.boostGuidanceSeen.activity !== 'boolean' || typeof state.boostGuidanceSeen.combat !== 'boolean')) {
    throw new Error('Invalid saved BOOST guidance state')
  }
  if (state.activityActionsRemaining !== undefined && !isLegacyDelivery(state.activeActivityId)) {
    const activity = state.activeActivityId ? activities[state.activeActivityId] : undefined
    if (!Number.isSafeInteger(state.activityActionsRemaining) || state.activityActionsRemaining < 1 ||
      !activity || activity instanceof CombatActivityDefinition || (!activity.inputs.length && !activity.currencyCost)) {
      throw new Error('Invalid saved activity quantity')
    }
  }
  const upgraded = { ...state, skills: { ...state.skills }, activityMastery: { ...state.activityMastery }, equipment: { ...state.equipment },
    lastSeenVersion, fontStyle: state.fontStyle ?? 'circuit',
    colorScheme: state.colorScheme ?? 'neon', textSize: state.textSize ?? 'medium', panelSize: state.panelSize ?? 'medium',
    weaponState: state.weaponState ? { ...state.weaponState } : null,
    itemCharges: Object.fromEntries(Object.entries(state.itemCharges ?? {}).map(([id, charges]) => [id, [...charges]])),
    combat: { ...initialCombatState(), ...state.combat } }
  const migrationNotice = migrateLegacyDeliveries(upgraded)
  if (upgraded.activeActivityId) delete upgraded.activityStopReason
  upgraded.performance = upgraded.performance === undefined ? undefined : PerformanceTracker.restore(upgraded.performance, upgraded)
  const tutorial = state.tutorial
  if (tutorial !== undefined && (!tutorial || !Number.isSafeInteger(tutorial.stage) || tutorial.stage < 0 || tutorial.stage > 5 ||
    typeof tutorial.fieldGuideUnlocked !== 'boolean' ||
    (tutorial.autoOnboarding !== undefined && typeof tutorial.autoOnboarding !== 'boolean'))) throw new Error('Invalid saved tutorial state')
  const replay = tutorial?.replay === undefined ? undefined : TutorialReplay.restore(tutorial.replay)
  if (replay && (tutorial?.stage === 5 || !tutorial?.fieldGuideUnlocked)) throw new Error('Invalid saved tutorial replay access')
  const tutorialInProgress = tutorial !== undefined && tutorial.stage > 0 && tutorial.stage < 5
  upgraded.tutorial = tutorial && (tutorial.autoOnboarding || replay || tutorialInProgress)
    ? { ...tutorial, ...(replay ? { replay } : {}) }
    : { stage: 5, fieldGuideUnlocked: true }
  if (!state.boost) upgraded.boost = createBoostState(Date.now())
  else if (!Number.isFinite(state.boost.readyAt) || !Number.isFinite(state.boost.expiresAt) ||
    !Number.isFinite(state.boost.activeUntil) ||
    (state.boost.activeFrom !== undefined && (!Number.isFinite(state.boost.activeFrom) ||
      state.boost.activeFrom > state.boost.activeUntil))) throw new Error('Invalid saved boost state')
  Inventory.validate(upgraded, (id) => itemRegistry.has(id))
  if (upgraded.inventoryModel !== 'slots') {
    upgraded.inventoryCapacity = InventoryExpansion.fromLegacyUnits(upgraded.inventoryCapacity, Inventory.slotsUsed(upgraded.inventory))
    upgraded.inventoryModel = 'slots'
  }
  for (const skill of skillRegistry.all()) {
    upgraded.skills[skill.id] ??= { level: 1, experience: 0, mastery: 0 }
  }
  upgraded.gearLeases = GearRental.restore(state.gearLeases, upgraded.equipment)
  for (const [slot, id] of Object.entries(upgraded.equipment)) {
    const item = itemRegistry.get(id)
    if (!equipmentSlots.some((supported) => supported === slot) || !(item instanceof EquipmentItem) || item.slot !== slot) {
      throw new Error(`Invalid saved equipment: ${id} in ${slot}`)
    }
    if (item.requirements.some((requirement) => upgraded.skills[requirement.skillId].level < requirement.level)) {
      throw new Error(`Saved equipment requirements are not met for ${item.name}`)
    }
  }
  const combat = upgraded.combat
  combat.experienceBySkill = { ...combat.experienceBySkill }
  combat.events = [...(combat.events ?? [])]
  const validCounts = (value: unknown, hasId: (id: string) => boolean): value is Record<string, number> =>
    typeof value === 'object' && value !== null && !Array.isArray(value) &&
    Object.entries(value).every(([id, count]) => hasId(id) && typeof count === 'number' && Number.isSafeInteger(count) && count >= 0)
  if (!validCounts(combat.enemyDefeats, (id) => enemyRegistry.has(id)) ||
    !validCounts(combat.consumablesUsed, (id) => itemRegistry.has(id))) throw new Error('Invalid saved combat tracker')
  combat.enemyDefeats = { ...combat.enemyDefeats }
  combat.consumablesUsed = { ...combat.consumablesUsed }
  if (combat.activePharmaceutical) combat.activePharmaceutical = { ...combat.activePharmaceutical }
  if ([combat.health, combat.enemyHealth, combat.enemyAttackProgressMs].some((value) => !Number.isFinite(value) || value < 0) ||
    !Number.isSafeInteger(combat.defeats) || combat.defeats < 0 ||
    (combat.restReadyAt !== undefined && (!Number.isFinite(combat.restReadyAt) || combat.restReadyAt < 0))) throw new Error('Invalid saved combat statistics')
  if (!Number.isSafeInteger(combat.victories ?? 0) || (combat.victories ?? 0) < 0 ||
    combat.events.some((event) => typeof event !== 'string') ||
    Object.entries(combat.experienceBySkill).some(([id, amount]) => !skillRegistry.has(id) || !Number.isSafeInteger(amount) || amount < 0)) throw new Error('Invalid saved combat outcomes')
  if (combat.healingItemId !== null && !(itemRegistry.get(combat.healingItemId) instanceof HealingItem)) {
    throw new Error('Invalid saved medical supply')
  }
  const threshold = combat.healingThresholdPercent ?? 50
  if (!Number.isInteger(threshold) || threshold < 1 || threshold > 95) throw new Error('Invalid saved healing threshold')
  if (combat.pharmaceuticalId != null && !(itemRegistry.get(combat.pharmaceuticalId) instanceof PharmaceuticalItem)) throw new Error('Invalid saved pharmaceutical')
  if (combat.activePharmaceutical && (!(itemRegistry.get(combat.activePharmaceutical.itemId) instanceof PharmaceuticalItem) ||
    !Number.isFinite(combat.activePharmaceutical.expiresAt) || combat.activePharmaceutical.expiresAt < 0)) throw new Error('Invalid saved pharmaceutical timer')
  if (upgraded.weaponState) {
    const weapon = itemRegistry.get(upgraded.weaponState.itemId)
    if (!(weapon instanceof EquipmentItem) || weapon.id !== upgraded.equipment.weapon ||
      !Number.isSafeInteger(upgraded.weaponState.ammunition) || upgraded.weaponState.ammunition < 0 || upgraded.weaponState.ammunition > (weapon.weapon?.magazineCapacity ?? 0) ||
      !Number.isSafeInteger(upgraded.weaponState.charges) || upgraded.weaponState.charges < 0 || upgraded.weaponState.charges > (weapon.weapon?.chargeCapacity ?? 0)) throw new Error('Invalid saved weapon supplies')
  }
  for (const [id, charges] of Object.entries(upgraded.itemCharges)) {
    const weapon = itemRegistry.get(id)
    if (!(weapon instanceof EquipmentItem) || !weapon.weapon?.chargeCapacity || charges.length > (upgraded.inventory[id] ?? 0) ||
      charges.some((charge) => !Number.isSafeInteger(charge) || charge < 0 || charge > (weapon.weapon?.chargeCapacity ?? 0))) throw new Error('Invalid saved inventory weapon charges')
  }
  if (combat.enemyId !== null) {
    const enemy = enemyRegistry.get(combat.enemyId)
    const activity = combat.activityId ? activities[combat.activityId] : undefined
    if (!enemy || !(activity instanceof CombatActivityDefinition) || activity.enemyId !== enemy.id ||
      combat.enemyHealth > enemy.statistics.maximumHealth || combat.enemyAttackProgressMs >= enemy.statistics.attackIntervalMs) {
      throw new Error('Invalid saved combat encounter')
    }
  }
  combat.health = Math.min(combat.health, new CombatSimulation().maximumHealth(upgraded))
  const questProgress = QuestJournal.restore(state.questProgress)
  upgraded.questProgress = questProgress
  if (replay && Object.entries(replay.acquiredItems).some(([id, count]) =>
    count > (questProgress.acquiredItems[id] ?? 0))) throw new Error('Invalid saved tutorial replay history')
  upgraded.installations = InstallationBays.restore(state.installations, installationRegistry)
  upgraded.commissionedInstallations = InstallationBays.restoreCommissioned(state.commissionedInstallations, upgraded.installations, installationRegistry)
  upgraded.pets = PetCollection.restore(state.pets)
  upgraded.procurement = ProcurementMarket.restore(state.procurement, upgraded.pets.ownedIds)
  if (migrationNotice) {
    upgraded.procurement ??= initialProcurementState()
    upgraded.procurement.migrationNotice = migrationNotice
  }
  const savedSecretDiscoveries: unknown = state.secretDiscoveries ?? []
  const validSecretDiscoveries = new Set<string>([
    'prismatic_slime',
    ...petRegistry.all()
      .filter((pet) => pet.palettes.some((palette) => palette.id === 'golden'))
      .map((pet) => `golden_palette:${pet.id}`),
  ])
  const isValidSecretDiscovery = (id: unknown): id is SecretDiscoveryId =>
    typeof id === 'string' && validSecretDiscoveries.has(id)
  if (!Array.isArray(savedSecretDiscoveries) ||
    savedSecretDiscoveries.some((id) => !isValidSecretDiscovery(id)) ||
    new Set(savedSecretDiscoveries).size !== savedSecretDiscoveries.length) {
    throw new Error('Invalid saved secret discoveries')
  }
  const secretDiscoveries = new Set<SecretDiscoveryId>(savedSecretDiscoveries)
  secretDiscoveries.delete('golden_palette:prismatic_slime')
  for (const [id, palette] of Object.entries(upgraded.pets.palettes)) {
    const pet = petRegistry.get(id)
    if (palette === 'golden' && pet && PetCollection.hasGoldenPaletteDiscovery(pet)) secretDiscoveries.add(`golden_palette:${id}`)
  }
  if (upgraded.pets.ownedIds.includes('prismatic_slime')) secretDiscoveries.add('prismatic_slime')
  upgraded.secretDiscoveries = [...secretDiscoveries]
  upgraded.factionState = FactionNetwork.restore(state.factionState)
  const factionErrors = new FactionNetwork(upgraded).validate(upgraded.factionState!)
  if (factionErrors.length) throw new Error(`Invalid faction state: ${factionErrors.join('; ')}`)
  new FactionNetwork(upgraded).refresh(upgraded.lastUpdatedAt)
  const journal = new QuestJournal(upgraded)
  if (!state.questProgress) journal.seedLegacyHistory()
  journal.restorePetRewards()
  if (state.performance === undefined) {
    const earnedDuringUpgrade = upgraded.performance?.currencyEarned
    upgraded.performance = PerformanceTracker.restore(undefined, upgraded)
    if (earnedDuringUpgrade) upgraded.performance.currencyEarned = { ...earnedDuringUpgrade }
  }
  return upgraded
}

export function inventoryCount(state: PlayerState): number {
  return new Inventory(state).count()
}

export function inventorySlotsUsed(state: PlayerState): number {
  return new Inventory(state).usedSlots()
}

export function addItem(state: PlayerState, itemId: string, quantity: number): boolean {
  return new Inventory(state).add(itemId, quantity)
}

export function processElapsed(
  state: PlayerState,
  elapsedMs: number,
  rng: Rng = Math.random,
  now = Date.now(),
): SimulationSummary {
  return new GameSimulation(rng).processElapsed(state, elapsedMs, now)
}
