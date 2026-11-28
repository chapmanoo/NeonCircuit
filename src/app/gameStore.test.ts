import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from './gameStore'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import { loadGame, saveGame } from '../engine/persistence'
import { currentVersion } from '../content/patchNotes'
import { SkillProgression } from '../domain/SkillProgression'
import { FactionNetwork } from '../domain/FactionNetwork'

vi.mock('../engine/persistence', () => ({
  saveGame: vi.fn(async () => {}),
  loadGame: vi.fn(async () => null),
}))

beforeEach(() => {
  vi.clearAllMocks()
  useGameStore.setState({ state: createInitialState(0), hydrated: true, notice: null, offlineSummary: null })
})

describe('production commands', () => {
  it('persists faction tracking independently of quest tracking and refuses missing offers', () => {
    const now = 60 * 60 * 1000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.skills.scavenging.level = 10
      new FactionNetwork(state).refresh(now)
      state.trackedContractId = 'salvage_sweep'
      useGameStore.setState({ state })
      const offer = state.factionState!.availableOffers[0]
      expect(new FactionNetwork(state).accept(offer.offerId, now).success).toBe(true)
      useGameStore.getState().setTrackedFactionOffer(offer.offerId)
      expect(saveGame).toHaveBeenCalledOnce()
      expect(vi.mocked(saveGame).mock.calls[0][0]).toMatchObject({
        trackedContractId: 'salvage_sweep', factionState: { trackedOfferId: offer.offerId },
      })
      useGameStore.getState().setTrackedFactionOffer('missing')
      expect(useGameStore.getState().notice).toMatchObject({ success: false })
      expect(saveGame).toHaveBeenCalledOnce()
      expect(state.factionState!.trackedOfferId).toBe(offer.offerId)
      useGameStore.getState().setTrackedFactionOffer(null)
      expect(state.factionState!.trackedOfferId).toBeUndefined()
      expect(state.trackedContractId).toBe('salvage_sweep')
      expect(saveGame).toHaveBeenCalledTimes(2)
    } finally {
      clock.mockRestore()
    }
  })

  it('persists direct faction completion without placing the offer in accepted contracts', () => {
    const now = 60 * 60 * 1000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.skills.scavenging.level = 10
      new FactionNetwork(state).refresh(now)
      const offer = state.factionState!.availableOffers[0]
      for (const requirement of offer.requirements) state.inventory[requirement.itemId] = requirement.quantity
      useGameStore.setState({ state })
      const credits = state.credits
      useGameStore.getState().acceptAndCompleteFactionContract(offer.offerId)
      expect(saveGame).toHaveBeenCalledOnce()
      expect(state.credits).toBe(credits + offer.currencyReward)
      expect(state.factionState!.acceptedContracts).toHaveLength(0)
      expect(state.factionState!.completedOfferIds).toContain(offer.offerId)
      expect(state.factionState!.completionTimestamps?.[offer.factionId]).toEqual([now])
      useGameStore.getState().acceptAndCompleteFactionContract(offer.offerId)
      expect(useGameStore.getState().notice).toMatchObject({ success: false })
      expect(saveGame).toHaveBeenCalledOnce()
    } finally {
      clock.mockRestore()
    }
  })

  it('persists mulligans and cancellations with their cooldown and reputation changes', () => {
    const now = 60 * 60 * 1000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.skills.scavenging.level = 10
      new FactionNetwork(state).refresh(now)
      state.factionState!.reputation.scrap_syndicate = 100
      useGameStore.setState({ state })
      const offer = state.factionState!.availableOffers[0]
      useGameStore.getState().mulliganFactionOffer(offer.offerId)
      expect(saveGame).toHaveBeenCalledTimes(1)
      expect(state.factionState!.mulliganReadyAt).toEqual([now + 6 * 60 * 60 * 1000])
      const next = state.factionState!.availableOffers[0]
      useGameStore.getState().acceptFactionContract(next.offerId)
      useGameStore.getState().cancelFactionContract(next.offerId)
      expect(saveGame).toHaveBeenCalledTimes(3)
      expect(state.factionState!.acceptedContracts).toHaveLength(0)
      expect(state.factionState!.reputation.scrap_syndicate).toBe(100 - next.reputationReward / 2)
    } finally {
      clock.mockRestore()
    }
  })

  it('persists faction quota usage with the payout and refuses a ninth delivery without saving', () => {
    const now = 60 * 60 * 1000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.skills.scavenging.level = 10
      const network = new FactionNetwork(state)
      network.refresh(now)
      const offer = state.factionState!.availableOffers[0]
      network.accept(offer.offerId, now)
      state.inventory[offer.requirements[0].itemId] = offer.requirements[0].quantity
      state.factionState!.completionTimestamps = { scrap_syndicate: Array(7).fill(now - 1) }
      useGameStore.setState({ state })
      const credits = state.credits
      useGameStore.getState().submitFactionContract(offer.offerId)
      expect(saveGame).toHaveBeenCalledOnce()
      expect(vi.mocked(saveGame).mock.calls[0][0].factionState?.completionTimestamps?.scrap_syndicate).toHaveLength(8)
      expect(state.credits).toBe(credits + offer.currencyReward)

      const next = state.factionState!.availableOffers[0]
      network.accept(next.offerId, now)
      state.inventory[next.requirements[0].itemId] = next.requirements[0].quantity
      useGameStore.getState().submitFactionContract(next.offerId)
      expect(useGameStore.getState().notice).toMatchObject({ success: false, message: expect.stringContaining('delivery limit') })
      expect(saveGame).toHaveBeenCalledOnce()
      expect(state.inventory[next.requirements[0].itemId]).toBe(next.requirements[0].quantity)
    } finally {
      clock.mockRestore()
    }
  })

  it('shares concurrent startup hydration and restores saved display preferences', async () => {
    const saved = createInitialState(Date.now())
    saved.colorScheme = 'ember'
    saved.textSize = 'large'
    saved.panelSize = 'small'
    saved.fontStyle = 'classic'
    let resolveLoad!: (state: typeof saved) => void
    vi.mocked(loadGame).mockImplementationOnce(() => new Promise((resolve) => { resolveLoad = resolve }))
    useGameStore.setState({ hydrated: false })
    const first = useGameStore.getState().hydrate()
    const second = useGameStore.getState().hydrate()
    expect(second).toBe(first)
    expect(loadGame).toHaveBeenCalledTimes(1)
    resolveLoad(saved)
    await first
    expect(useGameStore.getState().state).toMatchObject({
      colorScheme: 'ember', textSize: 'large', panelSize: 'small', fontStyle: 'classic',
    })
  })

  it('reports a display preference save failure instead of implying it persisted', async () => {
    vi.mocked(saveGame).mockRejectedValueOnce(new Error('storage unavailable'))
    useGameStore.getState().setColorScheme('contrast')
    await vi.waitFor(() => expect(useGameStore.getState().notice).toEqual({
      success: false, message: 'Memory sync failed: storage unavailable',
    }))
  })

  it('grants level-scaled combat XP once per prompt and persists it with the cooldown', () => {
    const now = 100000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.activeActivityId = 'combat_close_quarters_t0'
      state.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      state.skills.defence.level = 50
      state.skills.vitality.level = 10
      state.pets!.ownedIds = ['green_slime']
      state.pets!.activeId = 'green_slime'
      state.pets!.progress.green_slime = { level: 1, experience: 0 }
      useGameStore.setState({ state })

      useGameStore.getState().activateBoost()
      const defence = Math.floor(SkillProgression.experienceRequired(50) / 100)
      const vitality = Math.floor(SkillProgression.experienceRequired(10) / 100)
      expect(state.skills.defence.experience).toBe(defence)
      expect(state.skills.vitality.experience).toBe(vitality)
      expect(state.combat!.experienceBySkill).toMatchObject({ defence, vitality })
      expect(state.pets!.progress.green_slime).toEqual({ level: 2,
        experience: Math.floor(defence / 2) + Math.floor(vitality / 2) - SkillProgression.experienceRequired(1) })
      expect(state.boost!.activeUntil).toBe(0)
      expect(state.boost!.readyAt - now).toBeGreaterThanOrEqual(60000)
      expect(state.boost!.readyAt - now).toBeLessThanOrEqual(90000)
      expect(useGameStore.getState().notice?.message).toContain(`+${defence} Defence XP, +${vitality} Vitality XP`)
      expect(useGameStore.getState().notice?.message).toContain('Green Slime reached level 2')
      expect(saveGame).toHaveBeenCalledTimes(1)
      expect(saveGame).toHaveBeenCalledWith(state)
      const restored = upgradePlayerState(structuredClone(state))
      expect(restored.boost).toEqual(state.boost)
      expect(restored.skills.defence).toEqual(state.skills.defence)
      expect(restored.combat!.experienceBySkill).toEqual(state.combat!.experienceBySkill)
      useGameStore.getState().activateBoost()
      expect(state.skills.defence.experience).toBe(defence)
      expect(state.skills.vitality.experience).toBe(vitality)
      expect(saveGame).toHaveBeenCalledTimes(1)
      expect(useGameStore.getState().notice?.success).toBe(false)
    } finally {
      clock.mockRestore()
    }
  })

  it('respects skill caps, level-ups, and expired combat prompts', () => {
    const now = 100000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.activeActivityId = 'combat_close_quarters_t0'
      state.boost = { readyAt: now - 2000, expiresAt: now - 1, activeUntil: 0 }
      state.skills.defence = { level: 1, experience: SkillProgression.experienceRequired(1) - 1, mastery: 0 }
      state.skills.vitality.level = 99
      useGameStore.setState({ state })
      useGameStore.getState().activateBoost()
      expect(state.skills.defence.level).toBe(1)
      expect(saveGame).not.toHaveBeenCalled()
      state.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.getState().activateBoost()
      expect(state.skills.defence).toMatchObject({ level: 2, experience: 0 })
      expect(state.skills.vitality).toMatchObject({ level: 99, experience: 0 })
      expect(state.combat!.experienceBySkill).toMatchObject({ defence: 1 })
      expect(state.combat!.experienceBySkill?.vitality).toBeUndefined()
      const capped = useGameStore.getState().state
      capped.skills.defence = { level: 99, experience: 0, mastery: 0 }
      capped.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.getState().activateBoost()
      expect(useGameStore.getState().notice?.message).toContain('+0 Defence XP, +0 Vitality XP')
      expect(capped.combat!.experienceBySkill).toMatchObject({ defence: 1 })
    } finally {
      clock.mockRestore()
    }
  })

  it('keeps the existing non-combat speed boost without awarding combat XP', () => {
    const now = 100000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = createInitialState(now)
      state.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.setState({ state })
      useGameStore.getState().activateBoost()
      expect(state.boost!.activeFrom).toBe(now)
      expect(state.boost!.activeUntil).toBe(now + 15000)
      expect(state.combat!.experienceBySkill).toEqual({})
      expect(state.skills.defence.experience).toBe(0)
      expect(state.skills.vitality.experience).toBe(0)
    } finally {
      clock.mockRestore()
    }
  })

  it('processes the active boost before rescheduling an expired prompt after a long tick', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(100000)
    try {
      const state = createInitialState(0)
      state.activeActivityId = 'relay_chain'
      state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 0, activeUntil: 15000 }
      useGameStore.setState({ state })
      const summary = useGameStore.getState().tick(100000)
      expect(summary?.actionsCompleted).toBe(3)
      expect(state.activityProgressMs).toBe(25000)
      expect(state.boost!.readyAt).toBeGreaterThan(100000)
    } finally {
      clock.mockRestore()
    }
  })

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
