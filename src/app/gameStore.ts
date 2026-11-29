import { create } from 'zustand'
import { activities } from '../content/activities'
import { items } from '../content/items'
import {
  createInitialState,
  createBoostState,
  processElapsed,
  upgradePlayerState,
} from '../engine/progression'
import { loadGame, saveGame } from '../engine/persistence'
import type { ColorScheme, DisplaySize, FontStyle, PetPalette, PlayerState, SimulationSummary } from '../engine/types'
import type { CommandResult } from '../engine/types'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { ActivitySupplyEstimate } from '../domain/ActivitySupplyEstimate'
import { Equipment } from '../domain/Equipment'
import type { EquipmentSlot } from '../domain/EquipmentItem'
import { validateContent } from '../content/validateContent'
import { InventoryExpansion } from '../domain/InventoryExpansion'
import { CombatSimulation, initialCombatState } from '../domain/CombatSimulation'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { HealingItem } from '../domain/HealingItem'
import { PharmaceuticalItem } from '../domain/PharmaceuticalItem'
import { ItemSale } from '../domain/ItemSale'
import { currency } from '../content/currency'
import { QuestJournal } from '../domain/QuestJournal'
import { questRegistry } from '../content/quests'
import { InstallationBays } from '../domain/InstallationBays'
import { installationRegistry } from '../content/installations'
import { itemRegistry } from '../content/items'
import { GearRental } from '../domain/GearRental'
import { currentVersion } from '../content/patchNotes'
import { PetCollection } from '../domain/PetCollection'
import { petRegistry } from '../content/pets'
import { boostDurationMs } from '../engine/boost'
import { TutorialReplay } from '../domain/TutorialReplay'
import { FactionNetwork } from '../domain/FactionNetwork'
import { SkillUnlocks, stopLockedActivity } from '../domain/SkillUnlocks'
import { PerformanceTracker } from '../domain/PerformanceTracker'
import { resumeProgressedIdleOperator } from '../domain/ActivityRecovery'

interface GameStore {
  state: PlayerState
  offlineSummary: SimulationSummary | null
  hydrated: boolean
  activeTab: 'overview' | 'skills' | 'quests' | 'combat' | 'inventory' | 'equipment' | 'pets' | 'factions' | 'lumen-field-guide' | 'performance-log' | 'settings'
  notice: CommandResult | null
  dismissNotice: () => void
  resetPerformanceLog: () => void
  dismissPatchNotes: () => void
  equipItem: (itemId: string) => void
  unequipItem: (slot: EquipmentSlot) => void
  rentGear: (itemId: string, hours: number) => void
  setTab: (tab: GameStore['activeTab']) => void
  setFontStyle: (fontStyle: FontStyle) => void
  setColorScheme: (colorScheme: ColorScheme) => void
  setTextSize: (textSize: DisplaySize) => void
  setPanelSize: (panelSize: DisplaySize) => void
  hydrate: () => Promise<void>
  tick: (elapsedMs: number) => SimulationSummary | null
  startActivity: (activityId: string, actions?: number) => void
  stopActivity: () => void
  sellItem: (itemId: string, quantity: number) => void
  reset: () => void
  expandInventory: () => void
  rest: () => void
  selectMedicine: (id: string | null) => void
  setHealingThreshold: (percent: number) => void
  selectPharmaceutical: (id: string | null) => void
  buildInstallation: (bay: number, installationId: string) => void
  startInstallation: (bay: number) => void
  collectInstallation: (bay: number) => void
  collectAllInstallations: () => void
  decommissionInstallation: (bay: number) => void
  setActivePet: (id: string | null) => void
  setPetFeedItem: (id: string, itemId: string | null) => void
  setPetPalette: (id: string, palette: PetPalette) => void
  purchasePet: (id: string) => void
  mergePets: (id: string) => void
  activateBoost: () => 'activity' | 'combat' | null
  setTutorialStage: (stage: number) => void
  startTutorialReplay: () => void
  advanceTutorialReplay: () => void
  setTrackedContract: (contractId: string | null) => void
  setTrackedFactionOffer: (offerId: string | null) => void
  acceptFactionContract: (offerId: string) => void
  acceptAndCompleteFactionContract: (offerId: string) => void
  submitFactionContract: (offerId: string) => void
  mulliganFactionOffer: (offerId: string) => void
  cancelFactionContract: (offerId: string) => void
  dismissFactionOnboarding: () => void
}

const bays = (state: PlayerState) => new InstallationBays(state, installationRegistry, itemRegistry)

const contentErrors = validateContent()
if (contentErrors.length) throw new Error(`Invalid game content:\n${contentErrors.join('\n')}`)

export const useGameStore = create<GameStore>((set, get) => {
  let hydration: Promise<void> | null = null
  const snapshot = (state: PlayerState): PlayerState => {
    new QuestJournal(state).update()
    new FactionNetwork(state).refresh(Date.now())
    return { ...state }
  }
  const persist = (state: PlayerState) => {
    void saveGame(state).catch((error: unknown) => set({
      notice: { success: false, message: `Memory sync failed: ${error instanceof Error ? error.message : String(error)}` },
    }))
  }
  const command = (run: (state: PlayerState) => CommandResult) => {
    const state = get().state
    const notice = run(state)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  }
  return ({
  state: createInitialState(),
  offlineSummary: null,
  hydrated: false,
  activeTab: 'overview',
  notice: null,
  dismissNotice: () => set({ notice: null }),
  resetPerformanceLog: () => {
    const previous = get().state
    const state = {
      ...previous,
      performance: PerformanceTracker.empty(),
      combat: previous.combat ? { ...previous.combat, victories: 0, defeats: 0, enemyDefeats: {}, consumablesUsed: {} } : undefined,
    }
    set({ state, notice: { success: true, message: 'Performance log cleared. Tracking has restarted.' } })
    persist(state)
  },
  dismissPatchNotes: () => {
    const state = { ...get().state, lastSeenVersion: currentVersion }
    set({ state })
    persist(state)
  },
  setTab: (activeTab) => set({ activeTab }),
  setFontStyle: (fontStyle) => {
    const state = { ...get().state, fontStyle }
    set({ state })
    persist(state)
  },
  setColorScheme: (colorScheme) => {
    const state = { ...get().state, colorScheme }
    set({ state })
    persist(state)
  },
  setTextSize: (textSize) => {
    const state = { ...get().state, textSize }
    set({ state })
    persist(state)
  },
  setPanelSize: (panelSize) => {
    const state = { ...get().state, panelSize }
    set({ state })
    persist(state)
  },
  setTutorialStage: (stage) => {
    if (!Number.isSafeInteger(stage) || stage < 0 || stage > 5) return
    const current = { ...get().state }
    if (stage === 1) new TutorialReplay(current).begin()
    const { replay, ...tutorial } = current.tutorial ?? { stage: 5, fieldGuideUnlocked: true }
    const state = { ...current, tutorial: {
      ...tutorial, stage, fieldGuideUnlocked: tutorial.fieldGuideUnlocked || stage >= 5,
      ...(replay && stage < 5 ? { replay } : {}),
    } }
    set({ state })
    persist(state)
  },
  startTutorialReplay: () => {
    const state = { ...get().state }
    new TutorialReplay(state).start()
    set({ state })
    persist(state)
  },
  advanceTutorialReplay: () => {
    const state = { ...get().state }
    if (!new TutorialReplay(state).advance()) return
    set({ state })
    persist(state)
  },
  setTrackedContract: (contractId) => {
    if (contractId !== null && !questRegistry.has(contractId)) return
    const state = { ...get().state, trackedContractId: contractId ?? undefined }
    set({ state })
    persist(state)
  },
  setTrackedFactionOffer: (offerId) => command((state) => new FactionNetwork(state).track(offerId)),
  acceptFactionContract: (offerId) => {
    const state = get().state
    const notice = new FactionNetwork(state).accept(offerId)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  acceptAndCompleteFactionContract: (offerId) => command((state) => new FactionNetwork(state).acceptAndComplete(offerId)),
  submitFactionContract: (offerId) => {
    const state = get().state
    const notice = new FactionNetwork(state).submit(offerId)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  mulliganFactionOffer: (offerId) => command((state) => new FactionNetwork(state).mulligan(offerId)),
  cancelFactionContract: (offerId) => command((state) => new FactionNetwork(state).cancel(offerId)),
  dismissFactionOnboarding: () => {
    const state = { ...get().state }
    new FactionNetwork(state).dismissOnboarding()
    set({ state })
    persist(state)
  },

  hydrate: () => {
    if (hydration) return hydration
    const pending = (async () => {
      try {
        const loaded = await loadGame()
        const saved = loaded ? upgradePlayerState(loaded) : null
        if (saved) {
          const stopped = stopLockedActivity(saved)
          const wasIdle = !saved.activeActivityId && !stopped
          const now = Date.now()
          const elapsed = Math.max(0, now - saved.lastUpdatedAt)
          const summary = processElapsed(saved, elapsed, undefined, now)
          const resumed = wasIdle ? resumeProgressedIdleOperator(saved) : undefined
          if (stopped) {
            summary.interruption = 'activity-invalid'
            summary.interruptionMessage = stopped
          }
          const ready = bays(saved).readyCount(Date.now())
          const readyNotice = ready && new SkillUnlocks(saved).isUnlocked('automation')
            ? { success: true, message: `Rig grid ping: ${ready} installation${ready === 1 ? ' has a haul' : 's have hauls'} ready to collect in Automation.` } : null
          set({ state: saved, offlineSummary: elapsed > 1000 ? summary : null, hydrated: true,
            notice: stopped ? { success: false, message: stopped } :
              summary.interruptionMessage ? { success: false, message: summary.interruptionMessage } :
              summary.completionMessage ? { success: true, message: summary.completionMessage } :
              resumed ? { success: true, message: `Existing operator recovered: ${resumed.name} (Crypto-mining) is online.` } : readyNotice })
          if (!loaded?.questProgress || loaded.tutorial?.stage !== saved.tutorial?.stage ||
            loaded.tutorial?.fieldGuideUnlocked !== saved.tutorial?.fieldGuideUnlocked ||
            JSON.stringify(loaded.factionState) !== JSON.stringify(saved.factionState) ||
            stopped || resumed || (loaded.activityActionsRemaining !== undefined && summary.actionsCompleted > 0) ||
            summary.questsCompleted?.length || summary.petsAcquired?.length ||
            saved.pets!.ownedIds.length > (loaded.pets?.ownedIds.length ?? 0)) persist(saved)
        } else {
          set({ state: createInitialState(), hydrated: true })
        }
      } catch (error: unknown) {
        set({ notice: { success: false, message: `Memory shard failed to load: ${error instanceof Error ? error.message : String(error)}. Your existing save is untouched.` } })
      }
    })()
    hydration = pending
    const clearHydration = () => { if (hydration === pending) hydration = null }
    void pending.then(clearHydration, clearHydration)
    return pending
  },

  tick: (elapsedMs) => {
    if (!get().hydrated) return null
    const state = get().state
    const now = Date.now()
    const hadActionLimit = state.activityActionsRemaining !== undefined
    const factionBefore = JSON.stringify(state.factionState)
    const stopped = stopLockedActivity(state)
    const summary = processElapsed(state, elapsedMs, undefined, now)
    if (stopped) {
      summary.interruption = 'activity-invalid'
      summary.interruptionMessage = stopped
    }
    if (state.boost && state.boost.activeUntil <= now && state.boost.expiresAt <= now) {
      state.boost = createBoostState(now)
    }
    const returned = summary.gearReturned?.length ? ` Lease up: ${summary.gearReturned.map((id) => items[id]?.name ?? id).join(', ')} went back to the rental desk.` : ''
    const acquiredPets = (summary.petsAcquired ?? []).map((id) => petRegistry.get(id)?.name ?? id)
    const levelledPets = Object.entries(summary.petLevelsGained ?? {}).map(([id, level]) =>
      `${petRegistry.get(id)?.name ?? id} reached level ${level}`)
    const petMessages = [
      ...(acquiredPets.length ? [`Companion secured: ${acquiredPets.join(', ')}.`] : []),
      ...levelledPets,
    ]
    const petNotice = petMessages.length ? ` ${petMessages.join('. ')}.` : ''
    const notice = summary.interruptionMessage ? { success: false, message: summary.interruptionMessage + returned + petNotice } :
      summary.completionMessage ? { success: true, message: summary.completionMessage + returned + petNotice } :
      returned ? { success: true, message: `${returned.trim()}${petNotice}` } :
      summary.questsCompleted?.length ? { success: true,
        message: `Contract complete: ${summary.questsCompleted.map((id) => questRegistry.get(id)!.name).join(', ')}. Your fixer wired the PLS and the skill XP is in your head.${petNotice}` } :
      acquiredPets.length || levelledPets.length ? { success: true, message: petNotice.trim() } : null
    set({ state: { ...state }, ...(notice ? { notice } : {}) })
    if (stopped || (hadActionLimit && (summary.actionsCompleted > 0 || state.activityActionsRemaining === undefined)) ||
      summary.questsCompleted?.length || summary.petsAcquired?.length ||
      factionBefore !== JSON.stringify(state.factionState)) persist(state)
    return summary
  },

  startActivity: (activityId, actions) => {
    if (!activities[activityId]) {
      set({ notice: { success: false, message: 'That gig is off the grid.' } })
      return
    }
    const state = get().state
    const activity = activities[activityId]
    if (actions !== undefined && (!Number.isSafeInteger(actions) || actions < 1 ||
      activity instanceof CombatActivityDefinition || (!activity.inputs.length && !activity.currencyCost))) {
      set({ notice: { success: false, message: 'Choose a positive whole number of actions for a gig that consumes resources.' } })
      return
    }
    const skillId = activity instanceof CombatActivityDefinition ? new CombatSimulation().skillId(state) : activity.skillId
    const unlocks = new SkillUnlocks(state)
    if (!unlocks.isUnlocked(skillId)) {
      set({ notice: { success: false, message: `${unlocks.requirement(skillId)} ${activity.name} is not available yet.` } })
      return
    }
    const check = new ActivityRequirements().check(activity, state)
    if (check.reason !== 'none') {
      set({ notice: { success: false, message: check.message ?? 'You do not have what this gig needs yet.' } })
      return
    }
    state.activeActivityId = activityId
    delete state.activityStopReason
    if (actions === undefined) delete state.activityActionsRemaining
    else {
      const maxActions = new ActivitySupplyEstimate().estimate(activity, state)?.actions
      if (maxActions === undefined) throw new Error('Missing supply estimate for limited activity')
      state.activityActionsRemaining = Math.min(actions, maxActions)
    }
    new CombatSimulation().resetEncounter(state)
    state.activityProgressMs = 0
    set({ state: snapshot(state), notice: null })
    persist(state)
  },

  stopActivity: () => {
    const state = get().state
    state.activeActivityId = null
    state.activityStopReason = 'manual'
    delete state.activityActionsRemaining
    new CombatSimulation().resetEncounter(state)
    state.activityProgressMs = 0
    set({ state: snapshot(state) })
    persist(state)
  },

  activateBoost: () => {
    const state = get().state
    const now = Date.now()
    const activity = state.activeActivityId ? activities[state.activeActivityId] : undefined
    if (!get().hydrated || !activity || !state.boost ||
      now < state.boost.readyAt || now > state.boost.expiresAt ||
      state.boost.activeUntil > now) {
      set({ notice: { success: false, message: 'That boost is no longer available.' } })
      return null
    }
    const guidanceContext = activity instanceof CombatActivityDefinition ? 'combat' : 'activity'
    const shouldExplain = !state.boostGuidanceSeen?.[guidanceContext]
    state.boostGuidanceSeen = {
      activity: state.boostGuidanceSeen?.activity ?? false,
      combat: state.boostGuidanceSeen?.combat ?? false,
      [guidanceContext]: true,
    }
    let message = 'Overclock engaged: gig actions are 2x faster for 15 seconds.'
    if (activity instanceof CombatActivityDefinition) {
      const summary = new CombatSimulation().awardBoostExperience(state)
      const defence = summary.skillExperienceGained?.defence ?? 0
      const vitality = summary.skillExperienceGained?.vitality ?? 0
      const petLevels = Object.entries(summary.petLevelsGained ?? {}).map(([id, level]) =>
        `${petRegistry.get(id)?.name ?? id} reached level ${level}`)
      message = `Combat boost: +${defence} Defence XP, +${vitality} Vitality XP.${petLevels.length ? ` ${petLevels.join('. ')}.` : ''}`
      state.boost = createBoostState(now)
    } else {
      state.boost = { ...createBoostState(now), activeFrom: now, activeUntil: now + boostDurationMs }
    }
    new PerformanceTracker(state).add('milestones', 'Boosts activated', 1)
    set({ state: snapshot(state), notice: { success: true, message } })
    persist(state)
    return shouldExplain ? guidanceContext : null
  },

  sellItem: (itemId, quantity) => {
    const state = get().state
    const item = items[itemId]
    const available = state.inventory[itemId] ?? 0
    if (!item || !Number.isSafeInteger(quantity) || quantity < 1 || available === 0) {
      set({ notice: { success: false, message: 'The fence wants a positive whole quantity of something in your stash. Move equipped gear to your locker before selling it. Leased gear belongs to the rental desk.' } })
      return
    }
    const sold = new ItemSale(state, item).sell(quantity)
    set({ state: snapshot(state), notice: { success: true, message: `Fenced ${sold.toLocaleString()} ${item.name} for ${(sold * item.baseValue).toLocaleString()} ${currency.symbol}. No questions asked.` } })
    persist(state)
  },

  equipItem: (itemId) => {
    const state = get().state
    const notice = new Equipment(state).equip(itemId)
    if (notice.success) new TutorialReplay(state).confirmEquipment(itemId)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  unequipItem: (slot) => {
    const state = get().state
    const notice = new Equipment(state).unequip(slot)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  rentGear: (itemId, hours) => command((state) => new GearRental(state).rent(itemId, hours, Date.now())),
  expandInventory: () => {
    const state = get().state
    const notice = new InventoryExpansion(state).purchase()
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  rest: () => {
    const state = get().state
    const notice = new CombatSimulation().rest(state)
    set({ state: notice.success ? snapshot(state) : { ...state }, notice })
    if (notice.success) persist(state)
  },
  selectMedicine: (id) => {
    if (id !== null && !(items[id] instanceof HealingItem)) {
      set({ notice: { success: false, message: 'That is not a medical supply your auto-injector can use.' } })
      return
    }
    const state = get().state
    state.combat ??= initialCombatState()
    state.combat.healingItemId = id
    set({ state: snapshot(state), notice: null })
    persist(state)
  },
  setHealingThreshold: (percent) => {
    if (!Number.isInteger(percent) || percent < 1 || percent > 95) {
      set({ notice: { success: false, message: 'Auto-injector threshold must be a whole percentage from 1 to 95.' } })
      return
    }
    const state = get().state
    state.combat ??= initialCombatState()
    state.combat.healingThresholdPercent = percent
    set({ state: snapshot(state), notice: null })
    persist(state)
  },
  selectPharmaceutical: (id) => {
    if (id !== null && !(items[id] instanceof PharmaceuticalItem)) {
      set({ notice: { success: false, message: 'That is not a combat stim your auto-injector can dose.' } })
      return
    }
    const state = get().state
    state.combat ??= initialCombatState()
    state.combat.pharmaceuticalId = id
    set({ state: snapshot(state), notice: null })
    persist(state)
  },
  reset: () => {
    const state = createInitialState()
    set({ state, offlineSummary: null, notice: null })
    persist(state)
  },
  buildInstallation: (bay, installationId) => command((state) => bays(state).build(bay, installationId, Date.now())),
  startInstallation: (bay) => command((state) => bays(state).start(bay, Date.now())),
  collectInstallation: (bay) => command((state) => bays(state).collect(bay, Date.now())),
  collectAllInstallations: () => command((state) => bays(state).collectAll(Date.now())),
  decommissionInstallation: (bay) => command((state) => bays(state).decommission(bay)),
  setActivePet: (id) => command((state) => new PetCollection(state).activate(id, Date.now())),
  setPetFeedItem: (id, itemId) => command((state) => new PetCollection(state).setFeedItem(id, itemId, Date.now())),
  setPetPalette: (id, palette) => command((state) => new PetCollection(state).setPalette(id, palette)),
  purchasePet: (id) => command((state) => new PetCollection(state).purchase(id, Date.now())),
  mergePets: (id) => command((state) => new PetCollection(state).merge(id)),
  })
})
