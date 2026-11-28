import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from './gameStore'
import { createInitialState } from '../engine/progression'
import { loadGame, saveGame } from '../engine/persistence'
import { currentVersion } from '../content/patchNotes'

vi.mock('../engine/persistence', () => ({
  saveGame: vi.fn(async () => {}),
  loadGame: vi.fn(async () => null),
}))

beforeEach(() => {
  vi.clearAllMocks()
  useGameStore.setState({ state: createInitialState(0), hydrated: true, notice: null, offlineSummary: null })
})

describe('production commands', () => {
  it('keeps new notes pending across saves until the player acknowledges them', async () => {
    const legacy = createInitialState(Date.now())
    delete legacy.lastSeenVersion
    vi.mocked(loadGame).mockResolvedValueOnce(legacy)
    await useGameStore.getState().hydrate()
    expect(useGameStore.getState().state.lastSeenVersion).toBe('0.0.1')
    useGameStore.getState().setTextSize('large')
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: '0.0.1' }))
    useGameStore.getState().dismissPatchNotes()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: currentVersion, textSize: 'large' }))
    vi.mocked(loadGame).mockResolvedValueOnce(structuredClone(useGameStore.getState().state))
    await useGameStore.getState().hydrate()
    expect(useGameStore.getState().state.lastSeenVersion).toBe(currentVersion)
  })

  it('reports a newer-version save without overwriting it', async () => {
    vi.mocked(loadGame).mockResolvedValueOnce({ ...createInitialState(), lastSeenVersion: '0.2.0' })
    useGameStore.setState({ hydrated: false })
    await useGameStore.getState().hydrate()
    expect(useGameStore.getState().hydrated).toBe(false)
    expect(useGameStore.getState().notice?.message).toContain('Unsupported saved game version')
    expect(saveGame).not.toHaveBeenCalled()
  })

  it('persists missing archived-contract pets on hydration even with no elapsed time', async () => {
    const now = Date.now()
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const saved = createInitialState(now)
      saved.activeActivityId = null
      saved.questProgress = {
        acquiredItems: { scrap_metal: 24 },
        objectives: { salvage_sweep: { scrap: 24 } },
        completedIds: ['salvage_sweep'],
      }
      vi.mocked(loadGame).mockResolvedValueOnce(saved)
      await useGameStore.getState().hydrate()
      const restored = useGameStore.getState().state
      expect(restored.pets!.ownedIds).toEqual(['green_slime'])
      expect(restored.credits).toBe(saved.credits)
      expect(restored.skills).toEqual(saved.skills)
      expect(saveGame).toHaveBeenCalledWith(restored)
      expect(saved.pets!.ownedIds).toEqual([])
      vi.clearAllMocks()
      vi.mocked(loadGame).mockResolvedValueOnce(structuredClone(restored))
      await useGameStore.getState().hydrate()
      expect(useGameStore.getState().state.pets).toEqual(restored.pets)
      expect(saveGame).not.toHaveBeenCalled()
    } finally {
      clock.mockRestore()
    }
  })

  it('persists a completed contract and its payout together without paying it again', () => {
    const state = useGameStore.getState().state
    useGameStore.getState().tick(60000)
    expect(state.questProgress!.completedIds).toContain('salvage_sweep')
    expect(state.credits).toBe(55)
    expect(saveGame).toHaveBeenCalledWith(state)
    expect(useGameStore.getState().notice?.message).toContain('Contract complete')
    useGameStore.getState().stopActivity()
    useGameStore.getState().tick(60000)
    expect(state.credits).toBe(55)
  })
  it('charges for storage expansion only when it can be purchased', () => {
    useGameStore.getState().expandInventory()
    expect(useGameStore.getState().notice?.success).toBe(false)
    expect(useGameStore.getState().state.inventoryCapacity).toBe(24)
    expect(useGameStore.getState().state.credits).toBe(50)
    useGameStore.getState().state.credits = 500
    useGameStore.getState().expandInventory()
    expect(useGameStore.getState().state.inventoryCapacity).toBe(30)
    expect(useGameStore.getState().notice?.message).toBe('Locker lease extended: storage expanded to 30 slots.')
    expect(useGameStore.getState().state.credits).toBe(400)
    useGameStore.getState().expandInventory()
    expect(useGameStore.getState().state.credits).toBe(117)
    useGameStore.getState().state.inventoryCapacity = 240
    useGameStore.getState().expandInventory()
    expect(useGameStore.getState().state.credits).toBe(117)
    expect(useGameStore.getState().notice?.success).toBe(false)
  })
  it('shows why crafting cannot start and preserves the previous activity', () => {
    const store = useGameStore.getState()
    store.startActivity('craft_salvage_tool')
    expect(useGameStore.getState().notice?.success).toBe(false)
    expect(useGameStore.getState().notice?.message).toContain('input materials')
    expect(useGameStore.getState().state.activeActivityId).toBe('abandoned_alleyways')
  })

  it('shows a shortage notification after a completed recipe consumes the last inputs', () => {
    const state = useGameStore.getState().state
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    useGameStore.getState().startActivity('craft_salvage_tool')
    useGameStore.getState().tick(10000)
    expect(useGameStore.getState().notice?.message).toContain('input materials')
    expect(useGameStore.getState().state.inventory.salvage_tool).toBe(1)
    expect(useGameStore.getState().state.activeActivityId).toBe('relay_chain')
    expect(useGameStore.getState().notice?.message).toContain('Automatically switched to Relay Chain')
  })

  it('keeps the player idle after manually stopping automatic recovery', () => {
    useGameStore.getState().state.inventory = { alloy_ingot: 2, circuit: 1 }
    useGameStore.getState().startActivity('craft_salvage_tool')
    useGameStore.getState().tick(10000)
    useGameStore.getState().stopActivity()
    const balance = useGameStore.getState().state.credits
    const summary = useGameStore.getState().tick(60000)
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(useGameStore.getState().state.activityProgressMs).toBe(0)
    expect(useGameStore.getState().state.credits).toBe(balance)
    expect(summary?.actionsCompleted).toBe(0)
  })

  it('does not sell an equipped tool or turn fractional quantities into invalid balances', () => {
    const state = useGameStore.getState().state
    state.inventory = { salvage_tool: 1, scrap_metal: 2 }
    const store = useGameStore.getState()
    store.equipItem('salvage_tool')
    store.sellItem('salvage_tool', 1)
    store.sellItem('scrap_metal', 0.5)
    expect(state.equipment?.utility).toBe('salvage_tool')
    expect(state.inventory.scrap_metal).toBe(2)
    expect(state.credits).toBe(50)
    expect(useGameStore.getState().notice?.success).toBe(false)
  })
  it('removes sold charged-copy metadata so remaining copies cannot gain free charges', () => {
    const state = useGameStore.getState().state
    state.inventory.weapon_energy_sword_t0 = 3
    state.itemCharges = { weapon_energy_sword_t0: [0, 4, 9] }
    useGameStore.getState().sellItem('weapon_energy_sword_t0', 2)
    expect(state.inventory.weapon_energy_sword_t0).toBe(1)
    expect(state.itemCharges.weapon_energy_sword_t0).toEqual([9])
    useGameStore.getState().equipItem('weapon_energy_sword_t0')
    expect(useGameStore.getState().state.weaponState!.charges).toBe(9)
  })
})
