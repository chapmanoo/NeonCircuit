import { create } from 'zustand'
import { activities } from '../content/activities'
import { items } from '../content/items'
import {
  createInitialState,
  processElapsed,
  upgradePlayerState,
} from '../engine/progression'
import { loadGame, saveGame } from '../engine/persistence'
import type { ColorScheme, DisplaySize, FontStyle, PlayerState, SimulationSummary } from '../engine/types'
import type { CommandResult } from '../engine/types'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { Equipment } from '../domain/Equipment'
import type { EquipmentSlot } from '../domain/EquipmentItem'
import { validateContent } from '../content/validateContent'
import { InventoryExpansion } from '../domain/InventoryExpansion'
import { CombatSimulation, initialCombatState } from '../domain/CombatSimulation'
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

interface GameStore {
  state: PlayerState
  offlineSummary: SimulationSummary | null
  hydrated: boolean
  activeTab: 'overview' | 'skills' | 'quests' | 'combat' | 'inventory' | 'equipment' | 'wiki' | 'settings'
  notice: CommandResult | null
  dismissNotice: () => void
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
  startActivity: (activityId: string) => void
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
}

const bays = (state: PlayerState) => new InstallationBays(state, installationRegistry, itemRegistry)

const contentErrors = validateContent()
if (contentErrors.length) throw new Error(`Invalid game content:\n${contentErrors.join('\n')}`)

export const useGameStore = create<GameStore>((set, get) => {
  const snapshot = (state: PlayerState): PlayerState => {
    new QuestJournal(state).update()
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

  hydrate: async () => {
    try {
      const loaded = await loadGame()
      const saved = loaded ? upgradePlayerState(loaded) : null
      if (saved) {
        const elapsed = Math.max(0, Date.now() - saved.lastUpdatedAt)
        const summary = processElapsed(saved, elapsed)
        const ready = bays(saved).readyCount(Date.now())
        const readyNotice = ready ? { success: true, message: `Rig grid ping: ${ready} installation${ready === 1 ? ' has a haul' : 's have hauls'} ready to collect in Automation.` } : null
        set({ state: saved, offlineSummary: elapsed > 1000 ? summary : null, hydrated: true,
          notice: summary.interruptionMessage ? { success: false, message: summary.interruptionMessage } : readyNotice })
        if (!loaded?.questProgress || summary.questsCompleted?.length) persist(saved)
      } else {
        set({ state: createInitialState(), hydrated: true })
      }
    } catch (error: unknown) {
      set({ notice: { success: false, message: `Memory shard failed to load: ${error instanceof Error ? error.message : String(error)}. Your existing save is untouched.` } })
    }
  },

  tick: (elapsedMs) => {
    if (!get().hydrated) return null
    const state = get().state
    const summary = processElapsed(state, elapsedMs)
    const returned = summary.gearReturned?.length ? ` Lease up: ${summary.gearReturned.map((id) => items[id]?.name ?? id).join(', ')} went back to the rental desk.` : ''
    const notice = summary.interruptionMessage ? { success: false, message: summary.interruptionMessage + returned } :
      returned ? { success: true, message: returned.trim() } :
      summary.questsCompleted?.length ? { success: true,
        message: `Contract complete: ${summary.questsCompleted.map((id) => questRegistry.get(id)!.name).join(', ')}. Your fixer wired the PLS and the skill XP is in your head.` } : null
    set({ state: { ...state }, ...(notice ? { notice } : {}) })
    if (summary.questsCompleted?.length) persist(state)
    return summary
  },

  startActivity: (activityId) => {
    if (!activities[activityId]) {
      set({ notice: { success: false, message: 'That gig is off the grid.' } })
      return
    }
    const state = get().state
    const activity = activities[activityId]
    const check = new ActivityRequirements().check(activity, state)
    if (check.reason !== 'none') {
      set({ notice: { success: false, message: check.message ?? 'You do not have what this gig needs yet.' } })
      return
    }
    state.activeActivityId = activityId
    new CombatSimulation().resetEncounter(state)
    state.activityProgressMs = 0
    set({ state: snapshot(state), notice: null })
    persist(state)
  },

  stopActivity: () => {
    const state = get().state
    state.activeActivityId = null
    new CombatSimulation().resetEncounter(state)
    state.activityProgressMs = 0
    set({ state: snapshot(state) })
    persist(state)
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
  })
})
