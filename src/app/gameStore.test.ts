import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from './gameStore'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import { loadGame, saveGame } from '../engine/persistence'
import { currentVersion } from '../content/patchNotes'
import { SkillProgression } from '../domain/SkillProgression'
import { PetProgression } from '../domain/PetProgression'
import { FactionNetwork } from '../domain/FactionNetwork'
import { QuestJournal } from '../domain/QuestJournal'
import type { PlayerState } from '../engine/types'

vi.mock('../engine/persistence', () => ({
  saveGame: vi.fn(async () => {}),
  loadGame: vi.fn(async () => null),
}))

beforeEach(() => {
  vi.clearAllMocks()
  const state = createInitialState(0)
  state.activeActivityId = 'abandoned_alleyways'
  useGameStore.setState({ state, hydrated: true, notice: null, offlineSummary: null })
})

function unlockFabrication(state: PlayerState) {
  state.questProgress!.acquiredItems = { scrap_metal: 24, alloy_ingot: 3, wire_bundle: 2, circuit: 1 }
  new QuestJournal(state).update()
}

describe('production commands', () => {
  it('starts encounters using the target counter skill without forcing a matching weapon', () => {
    const state = useGameStore.getState().state
    state.questProgress!.completedIds.push('armour_up')
    state.skills.ballistics.level = 10
    state.equipment = { weapon: 'weapon_melee_t0' }
    useGameStore.getState().startActivity('battle_enemy_tech_t1')
    expect(useGameStore.getState().state.activeActivityId).toBe('battle_enemy_tech_t1')
    useGameStore.getState().startActivity('battle_enemy_ballistic_t1')
    expect(useGameStore.getState().state.activeActivityId).toBe('battle_enemy_tech_t1')
    expect(useGameStore.getState().notice?.message).toContain('requires Close Quarters level 10')
  })

  it('validates, saves, switches and stops limited gigs without leaking the limit', () => {
    const state = useGameStore.getState().state
    state.activeActivityId = 'abandoned_alleyways'
    unlockFabrication(state)
    state.inventory = { scrap_metal: 20 }
    useGameStore.getState().startActivity('smelt_scrap', 0)
    expect(useGameStore.getState().notice?.success).toBe(false)
    expect(state.activeActivityId).toBe('abandoned_alleyways')
    useGameStore.getState().startActivity('abandoned_alleyways', 2)
    expect(useGameStore.getState().notice?.success).toBe(false)
    useGameStore.getState().startActivity('smelt_scrap', 2)
    expect(useGameStore.getState().state.activityActionsRemaining).toBe(2)
    expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activityActionsRemaining: 2 }))
    useGameStore.getState().startActivity('abandoned_alleyways')
    expect(useGameStore.getState().state.activityActionsRemaining).toBeUndefined()
    useGameStore.getState().startActivity('smelt_scrap', 1)
    useGameStore.getState().stopActivity()
    expect(useGameStore.getState().state.activityActionsRemaining).toBeUndefined()
  })

  it('caps a requested count to the limiting material or currency', () => {
    const state = useGameStore.getState().state
    unlockFabrication(state)
    state.inventory = { alloy_ingot: 10, circuit: 4 }
    state.credits = 12
    useGameStore.getState().startActivity('craft_salvage_tool', 100)
    expect(useGameStore.getState().state.activityActionsRemaining).toBe(2)
    expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activityActionsRemaining: 2 }))
  })

  it('saves limited progress after a tick and offline completion during hydration', async () => {
    const now = 120000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const state = useGameStore.getState().state
      unlockFabrication(state)
      state.inventory = { scrap_metal: 12 }
      useGameStore.getState().startActivity('smelt_scrap', 2)
      vi.mocked(saveGame).mockClear()
      useGameStore.getState().tick(6000)
      expect(useGameStore.getState().state.activityActionsRemaining).toBe(1)
      expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activityActionsRemaining: 1 }))
      const saved = structuredClone(useGameStore.getState().state)
      saved.lastUpdatedAt = now - 12000
      vi.mocked(loadGame).mockResolvedValueOnce(saved)
      vi.mocked(saveGame).mockClear()
      useGameStore.setState({ hydrated: false })
      await useGameStore.getState().hydrate()
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(useGameStore.getState().offlineSummary?.completionMessage).toContain('requested actions complete')
      expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activeActivityId: null }))
    } finally {
      clock.mockRestore()
    }
  })

  it('clears and persists log counters without resetting gameplay or combat XP', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(123456)
    try {
      const state = useGameStore.getState().state
      state.inventory.scrap_metal = 3
      state.skills.scavenging.experience = 5
      state.combat!.health = 72
      state.combat!.victories = 4
      state.combat!.defeats = 2
      state.combat!.enemyDefeats = { enemy_tech_t0: 4 }
      state.combat!.consumablesUsed = { ammo_t0: 3 }
      state.combat!.experienceBySkill = { defence: 12 }
      state.performance!.itemsAcquired = { scrap_metal: 10 }
      state.performance!.combat.damageDealt = 30
      const before = structuredClone(state)
      useGameStore.getState().resetPerformanceLog()
      const cleared = useGameStore.getState().state
      expect(cleared.performance).toMatchObject({ trackedFrom: 123456, itemsAcquired: {}, combat: { damageDealt: 0 } })
      expect(cleared.combat).toMatchObject({ health: 72, victories: 0, defeats: 0, enemyDefeats: {}, consumablesUsed: {}, experienceBySkill: { defence: 12 } })
      expect(cleared.inventory).toEqual(before.inventory)
      expect(cleared.skills).toEqual(before.skills)
      expect(cleared.questProgress).toEqual(before.questProgress)
      expect(cleared.activeActivityId).toBe(before.activeActivityId)
      expect(saveGame).toHaveBeenCalledWith(cleared)
      const reloaded = upgradePlayerState(structuredClone(cleared))
      expect(reloaded.performance).toEqual(cleared.performance)
      expect(reloaded.combat!.victories).toBe(0)
      new QuestJournal(reloaded).acquire('scrap_metal', 1)
      expect(reloaded.performance!.itemsAcquired.scrap_metal).toBe(1)
      expect(reloaded.performance!.trackedFrom).toBe(123456)
    } finally {
      clock.mockRestore()
    }
  })

  it('stops and persists a locked gig on load without simulating its offline progress', async () => {
    const saved = createInitialState(Date.now() - 60000)
    saved.skills.hacking.level = 10
    saved.activeActivityId = 'hack_network_t0'
    saved.activityProgressMs = 1000
    vi.mocked(loadGame).mockResolvedValueOnce(saved)
    useGameStore.setState({ hydrated: false })
    await useGameStore.getState().hydrate()
    const loaded = useGameStore.getState()
    expect(loaded.state.activeActivityId).toBeNull()
    expect(loaded.state.activityProgressMs).toBe(0)
    expect(loaded.state.skills.hacking.level).toBe(10)
    expect(loaded.notice?.message).toContain('Open Channel')
    expect(loaded.offlineSummary?.actionsCompleted).toBe(0)
    expect(loaded.offlineSummary?.interruptionMessage).toContain('Open Channel')
    expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activeActivityId: null }))
  })

  it('recovers a rested legacy operator after processing offline idle time without mining rewards', async () => {
    const now = 120000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const saved = createInitialState(now - 60000)
      saved.activityMastery = { relay_chain: 3 }
      saved.questProgress!.acquiredItems.scrap_metal = 24
      saved.questProgress!.objectives.salvage_sweep = { scrap: 24 }
      saved.questProgress!.objectives.relay_lifeline = { block: 1 }
      saved.questProgress!.completedIds.push('salvage_sweep', 'relay_lifeline')
      saved.skills.crypto_mining.level = 25
      saved.combat!.defeats = 1
      const priorCredits = saved.credits
      const priorProgress = structuredClone(saved.questProgress)
      vi.mocked(loadGame).mockResolvedValueOnce(saved)
      useGameStore.setState({ hydrated: false })
      await useGameStore.getState().hydrate()
      const restored = useGameStore.getState()
      expect(restored.state.activeActivityId).toBe('prism_chain')
      expect(restored.state.lastUpdatedAt).toBe(now)
      expect(restored.state.credits).toBe(priorCredits)
      expect(restored.state.skills.crypto_mining.experience).toBe(0)
      expect(restored.state.questProgress).toEqual(priorProgress)
      expect(restored.offlineSummary).toMatchObject({ actionsCompleted: 0, currencyGained: 0, experienceGained: 0 })
      expect(useGameStore.getState().notice?.message).toContain('Prism Chain')
      expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activeActivityId: 'prism_chain' }))
      clock.mockReturnValue(now + 24000)
      expect(useGameStore.getState().tick(24000)?.actionsCompleted).toBe(1)
      expect(useGameStore.getState().state.credits).toBeGreaterThan(priorCredits)
    } finally {
      clock.mockRestore()
    }
  })

  it('keeps a legacy combat-defeat save idle instead of recovering it to Crypto-mining', async () => {
    const now = 120000
    const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
    try {
      const saved = createInitialState(now)
      saved.activityMastery = { relay_chain: 3 }
      saved.questProgress!.acquiredItems.scrap_metal = 24
      saved.questProgress!.objectives.salvage_sweep = { scrap: 24 }
      saved.questProgress!.objectives.relay_lifeline = { block: 1 }
      saved.questProgress!.completedIds.push('salvage_sweep', 'relay_lifeline')
      saved.combat!.defeats = 1
      saved.combat!.health = 0
      vi.mocked(loadGame).mockResolvedValueOnce(saved)
      useGameStore.setState({ hydrated: false })
      await useGameStore.getState().hydrate()
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(useGameStore.getState().state.activityStopReason).toBeUndefined()
    } finally {
      clock.mockRestore()
    }
  })

  it('keeps a combat supply interruption idle even with health remaining', async () => {
    const saved = createInitialState(Date.now() - 60000)
    saved.activityMastery = { relay_chain: 3 }
    saved.questProgress!.objectives.salvage_sweep = { scrap: 24 }
    saved.questProgress!.completedIds.push('salvage_sweep')
    saved.combat!.health = 40
    saved.activityStopReason = 'combat'
    vi.mocked(loadGame).mockResolvedValueOnce(saved)
    useGameStore.setState({ hydrated: false })
    await useGameStore.getState().hydrate()
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(useGameStore.getState().state.activityStopReason).toBe('combat')
  })

  it('stops and persists combat before a swapped weapon can train a locked skill', () => {
    const state = useGameStore.getState().state
    state.questProgress!.completedIds.push('industrial_backbone')
    state.activeActivityId = 'battle_enemy_tech_t0'
    state.equipment!.weapon = 'weapon_melee_t0'
    state.inventory = { weapon_ballistic_t0: 1, ammo_t0: 20 }
    state.combat!.activityId = state.activeActivityId
    state.combat!.enemyId = 'enemy_tech_t0'
    state.combat!.enemyHealth = 10
    useGameStore.getState().equipItem('weapon_ballistic_t0')
    expect(useGameStore.getState().notice?.success).toBe(true)
    const equipped = useGameStore.getState().state
    vi.mocked(saveGame).mockClear()

    const summary = useGameStore.getState().tick(10000)
    expect(summary).toMatchObject({ actionsCompleted: 0, interruption: 'activity-invalid' })
    expect(summary?.interruptionMessage).toContain('Ballistics')
    expect(equipped.skills.ballistics.experience).toBe(0)
    expect(equipped.inventory.ammo_t0).toBe(20)
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(useGameStore.getState().state.combat).toMatchObject({ activityId: null, enemyId: null })
    expect(useGameStore.getState().notice).toMatchObject({ success: false, message: expect.stringContaining('Ballistics') })
    expect(saveGame).toHaveBeenCalledWith(expect.objectContaining({ activeActivityId: null }))
  })

  it('continues combat after swapping to a weapon whose skill is unlocked', () => {
    const state = useGameStore.getState().state
    state.questProgress!.completedIds.push('industrial_backbone', 'armour_up')
    state.activeActivityId = 'battle_enemy_tech_t0'
    state.equipment!.weapon = 'weapon_melee_t0'
    state.inventory = { weapon_ballistic_t0: 1, ammo_t0: 20 }
    useGameStore.getState().equipItem('weapon_ballistic_t0')
    expect(useGameStore.getState().notice?.success).toBe(true)
    const summary = useGameStore.getState().tick(3000)
    expect(summary?.interruption).toBe('none')
    expect(useGameStore.getState().state.activeActivityId).toBe('battle_enemy_tech_t0')
    expect(summary?.itemsConsumed.ammo_t0).toBeGreaterThan(0)
  })

  it('rejects attempts to start a gig before its skill contract is open', () => {
    useGameStore.getState().state.activeActivityId = 'abandoned_alleyways'
    useGameStore.getState().startActivity('smelt_scrap')
    expect(useGameStore.getState().state.activeActivityId).toBe('abandoned_alleyways')
    expect(useGameStore.getState().notice?.message).toContain('Wire the Bench')
    const state = useGameStore.getState().state
    new QuestJournal(state).acquire('scrap_metal', 24)
    new QuestJournal(state).update()
    state.inventory.scrap_metal = 4
    useGameStore.getState().startActivity('smelt_scrap')
    expect(useGameStore.getState().state.activeActivityId).toBe('smelt_scrap')
  })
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
      expect(useGameStore.getState().state.factionState!.trackedOfferId).toBe(offer.offerId)
      useGameStore.getState().setTrackedFactionOffer(null)
      expect(useGameStore.getState().state.factionState!.trackedOfferId).toBeUndefined()
      expect(useGameStore.getState().state.trackedContractId).toBe('salvage_sweep')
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
      const completed = useGameStore.getState().state
      expect(completed.credits).toBe(credits + offer.currencyReward)
      expect(completed.factionState!.acceptedContracts).toHaveLength(0)
      expect(completed.factionState!.completedOfferIds).toContain(offer.offerId)
      expect(completed.factionState!.completionTimestamps?.[offer.factionId]).toEqual([now])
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
      expect(useGameStore.getState().state.factionState!.mulliganReadyAt).toEqual([now + 6 * 60 * 60 * 1000])
      const next = useGameStore.getState().state.factionState!.availableOffers[0]
      useGameStore.getState().acceptFactionContract(next.offerId)
      useGameStore.getState().cancelFactionContract(next.offerId)
      expect(saveGame).toHaveBeenCalledTimes(3)
      const cancelled = useGameStore.getState().state
      expect(cancelled.factionState!.acceptedContracts).toHaveLength(0)
      expect(cancelled.factionState!.reputation.scrap_syndicate).toBe(100 - next.reputationReward / 2)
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
      expect(useGameStore.getState().state.credits).toBe(credits + offer.currencyReward)

      const afterSubmit = useGameStore.getState().state
      const next = afterSubmit.factionState!.availableOffers[0]
      new FactionNetwork(afterSubmit).accept(next.offerId, now)
      afterSubmit.inventory[next.requirements[0].itemId] = next.requirements[0].quantity
      useGameStore.setState({ state: afterSubmit })
      useGameStore.getState().submitFactionContract(next.offerId)
      expect(useGameStore.getState().notice).toMatchObject({ success: false, message: expect.stringContaining('delivery limit') })
      expect(saveGame).toHaveBeenCalledOnce()
      expect(useGameStore.getState().state.inventory[next.requirements[0].itemId]).toBe(next.requirements[0].quantity)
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

      expect(useGameStore.getState().activateBoost()).toBe('combat')
      const defence = Math.floor(SkillProgression.experienceRequired(50) / 100)
      const vitality = Math.floor(SkillProgression.experienceRequired(10) / 100)
      const boosted = useGameStore.getState().state
      expect(boosted.skills.defence.experience).toBe(defence)
      expect(boosted.skills.vitality.experience).toBe(vitality)
      expect(boosted.combat!.experienceBySkill).toMatchObject({ defence, vitality })
      expect(boosted.pets!.progress.green_slime).toEqual({ level: 1,
        experience: Math.floor(defence * PetProgression.activeExperiencePercent / 100) +
          Math.floor(vitality * PetProgression.activeExperiencePercent / 100) })
      expect(boosted.boost!.activeUntil).toBe(0)
      expect(boosted.boost!.readyAt - now).toBeGreaterThanOrEqual(60000)
      expect(boosted.boost!.readyAt - now).toBeLessThanOrEqual(90000)
      expect(useGameStore.getState().notice?.message).toContain(`+${defence} Defence XP, +${vitality} Vitality XP`)
      expect(saveGame).toHaveBeenCalledTimes(1)
      expect(saveGame).toHaveBeenCalledWith(boosted)
      const restored = upgradePlayerState(structuredClone(boosted))
      expect(restored.boost).toEqual(boosted.boost)
      expect(restored.boostGuidanceSeen).toEqual({ activity: false, combat: true })
      expect(restored.skills.defence).toEqual(boosted.skills.defence)
      expect(restored.combat!.experienceBySkill).toEqual(boosted.combat!.experienceBySkill)
      expect(useGameStore.getState().activateBoost()).toBeNull()
      expect(useGameStore.getState().state.skills.defence.experience).toBe(defence)
      expect(useGameStore.getState().state.skills.vitality.experience).toBe(vitality)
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
      expect(useGameStore.getState().activateBoost()).toBeNull()
      expect(state.skills.defence.level).toBe(1)
      expect(saveGame).not.toHaveBeenCalled()
      state.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.getState().activateBoost()
      const afterBoost = useGameStore.getState().state
      expect(afterBoost.skills.defence).toMatchObject({ level: 2, experience: 0 })
      expect(afterBoost.skills.vitality).toMatchObject({ level: 99, experience: 0 })
      expect(afterBoost.combat!.experienceBySkill).toMatchObject({ defence: 1 })
      expect(afterBoost.combat!.experienceBySkill?.vitality).toBeUndefined()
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
      state.activeActivityId = 'abandoned_alleyways'
      state.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.setState({ state })
      expect(useGameStore.getState().activateBoost()).toBe('activity')
      const boosted = useGameStore.getState().state
      expect(boosted.boost!.activeFrom).toBe(now)
      expect(boosted.boost!.activeUntil).toBe(now + 15000)
      expect(boosted.combat!.experienceBySkill).toEqual({})
      expect(boosted.skills.defence.experience).toBe(0)
      expect(boosted.skills.vitality.experience).toBe(0)
      const current = useGameStore.getState().state
      current.boost = { readyAt: now - 1, expiresAt: now + 1000, activeUntil: 0 }
      useGameStore.setState({ state: { ...current } })
      expect(useGameStore.getState().activateBoost()).toBeNull()
      expect(useGameStore.getState().state.boostGuidanceSeen).toEqual({ activity: true, combat: false })
    } finally {
      clock.mockRestore()
    }
  })

  it('processes the active boost before rescheduling an expired prompt after a long tick', () => {
    const clock = vi.spyOn(Date, 'now').mockReturnValue(100000)
    try {
      const state = createInitialState(0)
      state.activeActivityId = 'relay_chain'
      state.questProgress!.completedIds.push('salvage_sweep')
      state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 0, activeUntil: 15000 }
      useGameStore.setState({ state })
      const summary = useGameStore.getState().tick(100000)
      expect(summary?.actionsCompleted).toBe(3)
      const ticked = useGameStore.getState().state
      expect(ticked.activityProgressMs).toBe(25000)
      expect(ticked.boost!.readyAt).toBeGreaterThan(100000)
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

  it('resumes a saved in-progress tutorial after an update and preserves it when notes are acknowledged', async () => {
    const state = createInitialState(Date.now())
    state.lastSeenVersion = '0.1.4'
    state.tutorial = { stage: 2, fieldGuideUnlocked: false }
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    useGameStore.setState({ hydrated: false })

    await useGameStore.getState().hydrate()

    expect(useGameStore.getState().state.tutorial).toEqual({ stage: 2, fieldGuideUnlocked: false })
    useGameStore.getState().dismissPatchNotes()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      lastSeenVersion: currentVersion,
      tutorial: { stage: 2, fieldGuideUnlocked: false },
    }))
  })

  it('reports a newer-version save without overwriting it', async () => {
    vi.mocked(loadGame).mockResolvedValueOnce({ ...createInitialState(), lastSeenVersion: '0.3.0' })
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
    useGameStore.getState().tick(60000)
    const completed = useGameStore.getState().state
    expect(completed.questProgress!.completedIds).toContain('salvage_sweep')
    expect(completed.credits).toBe(55)
    expect(saveGame).toHaveBeenCalledWith(completed)
    expect(useGameStore.getState().notice?.message).toContain('Contract complete')
    useGameStore.getState().stopActivity()
    useGameStore.getState().tick(60000)
    expect(useGameStore.getState().state.credits).toBe(55)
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
    store.state.activeActivityId = 'abandoned_alleyways'
    unlockFabrication(store.state)
    store.startActivity('craft_salvage_tool')
    expect(useGameStore.getState().notice?.success).toBe(false)
    expect(useGameStore.getState().notice?.message).toContain('input materials')
    expect(useGameStore.getState().state.activeActivityId).toBe('abandoned_alleyways')
  })

  it('shows a shortage notification after a completed recipe consumes the last inputs', () => {
    const state = useGameStore.getState().state
    unlockFabrication(state)
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    useGameStore.getState().startActivity('craft_salvage_tool')
    useGameStore.getState().tick(10000)
    expect(useGameStore.getState().notice?.message).toContain('input materials')
    expect(useGameStore.getState().state.inventory.salvage_tool).toBe(1)
    expect(useGameStore.getState().state.activeActivityId).toBe('relay_chain')
    expect(useGameStore.getState().notice?.message).toContain('Automatically switched to Relay Chain')
  })

  it('keeps the player idle after manually stopping automatic recovery', () => {
    unlockFabrication(useGameStore.getState().state)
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
    const unchanged = useGameStore.getState().state
    expect(unchanged.equipment?.utility).toBe('salvage_tool')
    expect(unchanged.inventory.scrap_metal).toBe(2)
    expect(unchanged.credits).toBe(50)
    expect(useGameStore.getState().notice?.success).toBe(false)
  })
  it('removes sold charged-copy metadata so remaining copies cannot gain free charges', () => {
    const state = useGameStore.getState().state
    state.inventory.weapon_energy_sword_t0 = 3
    state.itemCharges = { weapon_energy_sword_t0: [0, 4, 9] }
    useGameStore.getState().sellItem('weapon_energy_sword_t0', 2)
    expect(useGameStore.getState().state.inventory.weapon_energy_sword_t0).toBe(1)
    expect(useGameStore.getState().state.itemCharges?.weapon_energy_sword_t0).toEqual([9])
    useGameStore.getState().equipItem('weapon_energy_sword_t0')
    expect(useGameStore.getState().state.weaponState!.charges).toBe(9)
  })
})

describe('autosave', () => {
  it('skips unchanged idle sessions and writes after meaningful changes', () => {
    useGameStore.getState().stopActivity()
    useGameStore.getState().tick(250)
    useGameStore.getState().autosave()
    vi.mocked(saveGame).mockClear()
    useGameStore.getState().tick(250)
    useGameStore.getState().tick(250)
    useGameStore.getState().autosave()
    expect(saveGame).not.toHaveBeenCalled()

    useGameStore.getState().startActivity('abandoned_alleyways')
    vi.mocked(saveGame).mockClear()
    useGameStore.getState().tick(250)
    useGameStore.getState().autosave()
    expect(saveGame).toHaveBeenCalledTimes(1)
    useGameStore.getState().autosave()
    expect(saveGame).toHaveBeenCalledTimes(1)
  })

  it('retries a failed autosave and reports the failure', async () => {
    useGameStore.getState().tick(250)
    vi.mocked(saveGame).mockClear()
    vi.mocked(saveGame).mockRejectedValueOnce(new Error('disk full'))
    useGameStore.getState().autosave()
    await vi.waitFor(() => expect(useGameStore.getState().notice?.message).toContain('Autosave glitched: disk full'))
    useGameStore.getState().autosave()
    expect(saveGame).toHaveBeenCalledTimes(2)
  })

  it('publishes successful commands on new state snapshots and leaves failed commands unchanged', () => {
    const live = useGameStore.getState().state
    const liveInventory = live.inventory
    useGameStore.getState().sellItem('missing_item', 1)
    expect(useGameStore.getState().state).toBe(live)
    expect(useGameStore.getState().state.inventory).toBe(liveInventory)
    expect(saveGame).not.toHaveBeenCalled()

    live.inventory = { scrap_metal: 2 }
    useGameStore.setState({ state: live })
    vi.mocked(saveGame).mockClear()
    useGameStore.getState().sellItem('scrap_metal', 1)
    const published = useGameStore.getState().state
    expect(published).not.toBe(live)
    expect(published.inventory).not.toBe(liveInventory)
    expect(published.inventory.scrap_metal).toBe(1)
    expect(live.inventory.scrap_metal).toBe(2)
    expect(saveGame).toHaveBeenCalledTimes(1)
  })
})

describe('procurement market', () => {
  const visitingState = () => {
    const state = createInitialState(0)
    state.skills.procurement.level = 25
    state.credits = 1_000_000
    state.questProgress!.completedIds.push('specialist_procurement')
    useGameStore.setState({ state, hydrated: true, notice: null })
    return state
  }
  const setVisibility = (value: 'visible' | 'hidden') => vi.stubGlobal('document', { visibilityState: value })
  const advance = (ticks: number) => { for (let index = 0; index < ticks; index++) useGameStore.getState().tick(5000) }

  beforeEach(() => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5)
    setVisibility('visible')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    useGameStore.getState().setMarketScreenOpen(false)
  })

  it('starts a visit in the selected district, travels explicitly and ends the visit when travelling', () => {
    visitingState()
    useGameStore.getState().startActivity('visit_market_t1')
    expect(useGameStore.getState().state.activeActivityId).toBe('visit_market_t1')
    expect(useGameStore.getState().state.procurement?.districtId).toBe('rust_district')
    useGameStore.getState().travelToDistrict('undercity')
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(useGameStore.getState().state.procurement?.districtId).toBe('undercity')
    useGameStore.getState().travelToDistrict('citadel')
    expect(useGameStore.getState().notice?.success).toBe(false)
    expect(useGameStore.getState().state.procurement?.districtId).toBe('undercity')
    useGameStore.getState().startActivity('visit_market_t7')
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
  })

  it('only creates offers while the market screen is open, visible and a visit is running', () => {
    visitingState()
    useGameStore.getState().startActivity('visit_market_t0')
    advance(60)
    expect(useGameStore.getState().state.procurement?.offers ?? []).toEqual([])

    useGameStore.getState().setMarketScreenOpen(true)
    setVisibility('hidden')
    advance(60)
    expect(useGameStore.getState().state.procurement?.offers ?? []).toEqual([])
    expect(useGameStore.getState().state.procurement?.arrivalProgressMs).toBe(0)

    setVisibility('visible')
    advance(60)
    expect(useGameStore.getState().state.procurement!.offers.length).toBeGreaterThan(0)
    const before = useGameStore.getState().state.procurement!.offers.length
    useGameStore.getState().setMarketScreenOpen(false)
    advance(120)
    expect(useGameStore.getState().state.procurement!.offers.length).toBeLessThanOrEqual(before)
  })

  it('persists a purchase once and leaves failed purchases unchanged and unsaved', () => {
    const state = visitingState()
    state.procurement = {
      districtId: 'undercity', districts: {}, contacts: [], offerSequence: 1, arrivalProgressMs: 0, nextArrivalMs: 240_000, recentFinds: [],
      offers: [{ id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'flash',
        reward: { type: 'item', itemId: 'ore_t0', quantity: 4 }, price: 30, experience: 20, createdAt: 0, expiresAt: Date.now() + 600_000 }],
    }
    useGameStore.getState().buyMarketOffer('missing')
    expect(saveGame).not.toHaveBeenCalled()
    expect(useGameStore.getState().state).toBe(state)
    useGameStore.getState().buyMarketOffer('offer_1')
    const bought = useGameStore.getState().state
    expect(bought).not.toBe(state)
    expect(bought.inventory.ore_t0).toBe(4)
    expect(bought.credits).toBe(1_000_000 - 30)
    expect(bought.procurement!.offers).toEqual([])
    expect(saveGame).toHaveBeenCalledTimes(1)
    useGameStore.getState().buyMarketOffer('offer_1')
    expect(useGameStore.getState().state.credits).toBe(1_000_000 - 30)
    expect(saveGame).toHaveBeenCalledTimes(1)
  })

  it('announces a newly established contact from running checks', () => {
    visitingState()
    useGameStore.getState().startActivity('visit_market_t0')
    const state = useGameStore.getState().state
    state.procurement!.districts.undercity = { checks: 24, purchases: 0, drought: 0 }
    advance(7)
    expect(useGameStore.getState().notice?.message).toContain('New market contact: Sister Valve')
  })
})
