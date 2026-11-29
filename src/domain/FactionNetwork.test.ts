import { describe, expect, it } from 'vitest'
import { FactionNetwork } from './FactionNetwork'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import { addItem } from '../engine/progression'
import { factionContractRegistry } from '../content/factions'

const hour = 60 * 60 * 1000

describe('faction network', () => {
  it('unlock is hidden below the skill threshold and queues first-onboarding at the exact threshold', () => {
    const state = createInitialState(0)
    const network = new FactionNetwork(state)

    expect(network.refresh(1000)).toBe(false)
    expect(state.factionState?.unlockedFactionIds).toEqual([])

    state.skills.scavenging.level = 10
    expect(network.refresh(1000)).toBe(true)
    expect(state.factionState?.unlockedFactionIds).toContain('scrap_syndicate')
    expect(state.factionState?.pendingFirstFactionId).toBe('scrap_syndicate')
    expect(state.factionState?.availableOffers).toHaveLength(FactionNetwork.maximumAvailableOffers)
  })

  it('expires unaccepted offers and deterministically refills the limited queue', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]

    expect(network.refresh(offer.expiresAt! + 1)).toBe(true)
    expect(state.factionState!.availableOffers).toHaveLength(FactionNetwork.maximumAvailableOffers)
    expect(state.factionState!.availableOffers.some((entry) => entry.offerId === offer.offerId)).toBe(false)
  })

  it('gives unlocks, refills and mulligans a full offer window even near a cycle boundary', () => {
    const now = 6 * hour - 1
    const state = createInitialState(now)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(now)
    const first = state.factionState!.availableOffers[0]
    const originalIds = state.factionState!.availableOffers.map((offer) => offer.offerId)
    expect(first).toMatchObject({ offeredAt: now, expiresAt: now + FactionNetwork.offerDurationMs })
    expect(network.accept(first.offerId, now).success).toBe(true)
    const refill = state.factionState!.availableOffers.find((offer) => !originalIds.includes(offer.offerId))!
    expect(refill).toMatchObject({ offeredAt: now, expiresAt: now + FactionNetwork.offerDurationMs })
    expect(network.mulligan(refill.offerId, now + 1).success).toBe(true)
    const replacement = state.factionState!.availableOffers.find((offer) => offer.offeredAt === now + 1)!
    expect(replacement.expiresAt).toBe(now + 1 + FactionNetwork.offerDurationMs)
    network.refresh(6 * hour)
    expect(state.factionState!.availableOffers).toContainEqual(replacement)
    const restored = upgradePlayerState(structuredClone(state))
    expect(restored.factionState!.availableOffers.find((offer) => offer.offerId === replacement.offerId)).toEqual(replacement)
  })

  it('accepts once, replaces the offer and permits late submission', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    const accepted = network.accept(offer.offerId, 2000)

    expect(accepted.success).toBe(true)
    expect(state.factionState!.acceptedContracts).toHaveLength(1)
    expect(state.factionState!.availableOffers).toHaveLength(FactionNetwork.maximumAvailableOffers)
    expect(state.factionState!.acceptedContracts[0].expiresAt).toBeUndefined()

    const contract = state.factionState!.acceptedContracts[0]
    expect(network.submit(contract.offerId, 2000 + 24 * 60 * 60 * 1000).success).toBe(false)

    for (const requirement of contract.requirements) addItem(state, requirement.itemId, requirement.quantity)
    expect(network.submit(contract.offerId, 2000 + 24 * 60 * 60 * 1000).success).toBe(true)
    expect(state.factionState!.acceptedContracts).toHaveLength(0)
    expect(state.factionState!.completedOfferIds).toContain(contract.offerId)
    expect(network.submit(contract.offerId, 2000 + 48 * 60 * 60 * 1000).success).toBe(false)
  })

  it('uses exact inventory bundles and pays PLS and reputation once', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const contract = state.factionState!.availableOffers[0]
    network.accept(contract.offerId, 2000)
    const accepted = state.factionState!.acceptedContracts[0]
    for (const requirement of accepted.requirements) addItem(state, requirement.itemId, requirement.quantity)

    const creditsBefore = state.credits
    const reputationBefore = state.factionState!.reputation.scrap_syndicate ?? 0
    expect(network.submit(accepted.offerId, 3000).success).toBe(true)
    expect(state.credits).toBe(creditsBefore + accepted.currencyReward)
    expect(state.factionState!.reputation.scrap_syndicate).toBe(reputationBefore + accepted.reputationReward)
  })

  it('restores legacy faction state hidden and upgrades saves that already meet thresholds', () => {
    const legacy = createInitialState(0)
    delete legacy.factionState
    legacy.skills.scavenging.level = 9
    const hidden = upgradePlayerState(structuredClone(legacy))
    expect(hidden.factionState?.unlockedFactionIds).toEqual([])

    legacy.skills.scavenging.level = 10
    const unlocked = upgradePlayerState(structuredClone(legacy))
    expect(unlocked.factionState?.unlockedFactionIds).toContain('scrap_syndicate')
  })

  it('limits each faction independently, preserves goods on refusal and resets at the UTC boundary', () => {
    const now = hour
    const state = createInitialState(now)
    state.skills.scavenging.level = 10
    state.skills.streetwise.level = 15
    const network = new FactionNetwork(state)
    network.refresh(now)

    const accept = (factionId: string) => {
      for (let attempt = 0; attempt < 20; attempt++) {
        const offers = state.factionState!.availableOffers
        const offer = offers.find((entry) => entry.factionId === factionId) ?? offers[0]
        expect(network.accept(offer.offerId, now).success).toBe(true)
        if (offer.factionId === factionId) return offer.offerId
      }
      throw new Error(`No offer for ${factionId}`)
    }
    const stock = (id: string) => {
      const contract = state.factionState!.acceptedContracts.find((entry) => entry.offerId === id)!
      for (const requirement of contract.requirements) addItem(state, requirement.itemId, requirement.quantity)
    }
    for (let index = 0; index < 8; index++) {
      const id = accept('scrap_syndicate')
      stock(id)
      expect(network.submit(id, now).success).toBe(true)
    }
    expect(network.completionQuota('scrap_syndicate', now)).toMatchObject({ used: 8, limit: 8, cycleHours: 6, resetsAt: 6 * hour })
    const blockedId = accept('scrap_syndicate')
    stock(blockedId)
    const before = structuredClone(state)
    expect(network.submit(blockedId, 6 * hour - 1)).toMatchObject({ success: false, message: expect.stringContaining('delivery limit') })
    expect(state).toEqual(before)

    const otherId = accept('deadlight_network')
    stock(otherId)
    expect(network.submit(otherId, now).success).toBe(true)
    expect(network.completionQuota('deadlight_network', now).used).toBe(1)
    expect(network.completionQuota('scrap_syndicate', now).used).toBe(8)
    expect(network.submit(blockedId, 6 * hour).success).toBe(true)
    expect(network.completionQuota('scrap_syndicate', 6 * hour).used).toBe(1)
  })

  it('immediately re-aligns a promoted tier while counting turn-ins within its shorter cycle', () => {
    const now = 7 * hour
    const state = createInitialState(now)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(now)
    state.factionState!.reputation.scrap_syndicate = 260
    state.factionState!.completionTimestamps = { scrap_syndicate: [hour, 6 * hour, now - 1] }
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, now)
    for (const requirement of offer.requirements) addItem(state, requirement.itemId, requirement.quantity)

    expect(network.submit(offer.offerId, now).success).toBe(true)
    expect(network.completionQuota('scrap_syndicate', now)).toMatchObject({
      used: 3, cycleStart: 6 * hour, resetsAt: 12 * hour, cycleHours: 6,
    })
    state.factionState!.reputation.scrap_syndicate = 750
    expect(network.completionQuota('scrap_syndicate', now)).toMatchObject({
      used: 3, cycleStart: 6 * hour, resetsAt: 9 * hour, cycleHours: 3,
    })
  })

  it('restores quota history independently of offline time and rejects invalid timestamps', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    state.factionState!.completionTimestamps = { scrap_syndicate: Array(8).fill(hour) }
    const restored = upgradePlayerState(structuredClone(state))
    expect(new FactionNetwork(restored).completionQuota('scrap_syndicate', 2 * hour).used).toBe(8)
    expect(new FactionNetwork(restored).completionQuota('scrap_syndicate', 12 * hour).used).toBe(0)
    delete state.factionState!.completionTimestamps
    expect(upgradePlayerState(state).factionState?.completionTimestamps).toEqual({})
    state.factionState!.completionTimestamps = { scrap_syndicate: [-1] }
    expect(() => upgradePlayerState(state)).toThrow(/faction completion timestamps/i)
  })

  it('refills freed offer slots from factions still willing to receive deliveries', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    state.skills.streetwise.level = 15
    network.refresh(hour)
    state.factionState!.completionTimestamps = { scrap_syndicate: Array(8).fill(hour) }
    const cappedOffer = state.factionState!.availableOffers[0]
    expect(network.accept(cappedOffer.offerId, hour + 1).success).toBe(true)
    expect(state.factionState!.availableOffers).toHaveLength(3)
    expect(state.factionState!.availableOffers.some((offer) => offer.factionId === 'deadlight_network')).toBe(true)
    expect(state.factionState!.acceptedContracts.some((contract) => contract.offerId === cappedOffer.offerId)).toBe(true)
  })

  it('varies offers on repeated acceptance and preserves existing contract snapshots', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const templates = new Set<string>()
    for (let index = 0; index < 12; index++) {
      const offer = state.factionState!.availableOffers[0]
      templates.add(offer.templateId)
      expect(network.accept(offer.offerId, hour + index).success).toBe(true)
    }
    expect(templates.size).toBeGreaterThan(3)
    const accepted = state.factionState!.acceptedContracts[0]
    accepted.currencyReward = 123
    const restored = upgradePlayerState(structuredClone(state))
    expect(restored.factionState!.acceptedContracts[0].currencyReward).toBe(123)
  })

  it('spends shared mulligan charges, replaces the offer, and recharges sequentially across saves', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const first = state.factionState!.availableOffers[0]
    expect(network.mulligan(first.offerId, hour).success).toBe(true)
    expect(state.factionState!.availableOffers).toHaveLength(3)
    expect(state.factionState!.availableOffers.some((offer) => offer.templateId === first.templateId)).toBe(false)
    expect(network.mulligan(first.offerId, hour).success).toBe(false)
    expect(network.mulligan(state.factionState!.availableOffers[0].offerId, hour).success).toBe(true)
    expect(network.mulliganStatus(hour)).toMatchObject({ available: 0, capacity: 2, rechargeHours: 6, nextReadyAt: 7 * hour })
    const before = structuredClone(state)
    expect(network.mulligan(state.factionState!.availableOffers[0].offerId, hour).success).toBe(false)
    expect(state).toEqual(before)
    const restored = upgradePlayerState(structuredClone(state))
    const restoredNetwork = new FactionNetwork(restored)
    expect(restoredNetwork.mulliganStatus(7 * hour).available).toBe(1)
    expect(restoredNetwork.mulliganStatus(13 * hour).available).toBe(2)
    restored.skills.streetwise.level = 80
    expect(restoredNetwork.mulliganStatus(hour)).toMatchObject({ available: 4, capacity: 6, rechargeHours: 2 })
    expect(restoredNetwork.mulliganStatus(hour).nextReadyAt).toBe(7 * hour)
    restored.skills.streetwise.level = 19
    expect(restoredNetwork.mulliganStatus(hour)).toMatchObject({ capacity: 2, rechargeHours: 6 })
    restored.skills.streetwise.level = 20
    expect(restoredNetwork.mulliganStatus(hour)).toMatchObject({ capacity: 3, rechargeHours: 5 })
    delete state.factionState!.mulliganReadyAt
    delete state.factionState!.offerSequence
    expect(upgradePlayerState(structuredClone(state)).factionState!.mulliganReadyAt).toEqual([])
    state.factionState!.mulliganReadyAt = [hour, hour]
    expect(() => upgradePlayerState(structuredClone(state))).toThrow(/mulligan deadlines/i)
  })

  it('only cancels accepted contracts, charges half their snapshot reward, and floors reputation at zero', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    expect(network.cancel(offer.offerId, hour).success).toBe(false)
    network.accept(offer.offerId, hour)
    expect(network.mulligan(offer.offerId, hour).success).toBe(false)
    const contract = state.factionState!.acceptedContracts[0]
    contract.reputationReward = 55
    state.factionState!.reputation.scrap_syndicate = 310
    const higherTemplate = factionContractRegistry.get('scrap_syndicate_ore_t3')!
    const withdrawn = state.factionState!.availableOffers[0]
    withdrawn.templateId = higherTemplate.id
    withdrawn.requirements = higherTemplate.requirements.map((requirement) => ({ ...requirement }))
    const retainedOffer = state.factionState!.availableOffers[1]
    network.accept(retainedOffer.offerId, hour)
    const retained = state.factionState!.acceptedContracts.find((entry) => entry.offerId === retainedOffer.offerId)!
    retained.templateId = higherTemplate.id
    expect(network.cancel(contract.offerId, hour).success).toBe(true)
    expect(state.factionState!.reputation.scrap_syndicate).toBe(282.5)
    expect(network.tierIndex('scrap_syndicate')).toBe(0)
    expect(state.factionState!.availableOffers.some((entry) => entry.offerId === withdrawn.offerId)).toBe(false)
    expect(state.factionState!.acceptedContracts.some((entry) => entry.offerId === retained.offerId)).toBe(true)
    expect(state.factionState!.availableOffers.every((entry) =>
      !entry.requirements.some((requirement) => /_t[3-7]$/.test(requirement.itemId)))).toBe(true)
    expect(upgradePlayerState(structuredClone(state)).factionState!.reputation.scrap_syndicate).toBe(282.5)
    expect(network.cancel(contract.offerId, hour).success).toBe(false)
    const second = state.factionState!.availableOffers[0]
    network.accept(second.offerId, hour)
    state.factionState!.reputation.scrap_syndicate = 1
    expect(network.cancel(second.offerId, hour).message).toContain('-1 reputation')
    expect(state.factionState!.reputation.scrap_syndicate).toBe(0)
  })

  it('tracks an accepted contract through reload, then clears it on delivery without changing quest tracking', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    state.trackedContractId = 'salvage_sweep'
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    expect(network.track(offer.offerId).success).toBe(false)
    expect(network.accept(offer.offerId, hour).success).toBe(true)
    expect(network.track(offer.offerId).success).toBe(true)
    const restored = upgradePlayerState(structuredClone(state))
    expect(restored.factionState!.trackedOfferId).toBe(offer.offerId)
    expect(restored.trackedContractId).toBe('salvage_sweep')
    for (const requirement of offer.requirements) addItem(restored, requirement.itemId, requirement.quantity)
    expect(new FactionNetwork(restored).submit(offer.offerId, hour).success).toBe(true)
    expect(restored.factionState!.trackedOfferId).toBeUndefined()
    expect(restored.trackedContractId).toBe('salvage_sweep')
  })

  it('clears tracking when an accepted contract is cancelled', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    expect(network.accept(offer.offerId, hour).success).toBe(true)
    expect(network.track(offer.offerId).success).toBe(true)
    expect(network.cancel(offer.offerId, hour).success).toBe(true)
    expect(state.factionState!.trackedOfferId).toBeUndefined()
  })

  it('switches tracked accepted contracts and retains them after demotion', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    state.factionState!.reputation.scrap_syndicate = 300
    const first = state.factionState!.availableOffers[0]
    const second = state.factionState!.availableOffers[1]
    second.templateId = 'scrap_syndicate_ore_t3'
    expect(network.accept(first.offerId, hour).success).toBe(true)
    expect(network.accept(second.offerId, hour).success).toBe(true)
    expect(network.track(first.offerId).success).toBe(true)
    expect(network.track(second.offerId).success).toBe(true)
    expect(state.factionState!.trackedOfferId).toBe(second.offerId)
    state.factionState!.reputation.scrap_syndicate = 299
    network.refresh(hour)
    expect(state.factionState!.trackedOfferId).toBe(second.offerId)
    expect(state.factionState!.acceptedContracts.some((entry) => entry.offerId === second.offerId)).toBe(true)
  })

  it('rejects invalid tracking and corrupt saves, while old saves need no tracking field', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    expect(network.track('missing').success).toBe(false)
    expect(network.track(offer.offerId).success).toBe(false)
    expect(upgradePlayerState(structuredClone(state)).factionState!.trackedOfferId).toBeUndefined()
    state.factionState!.trackedOfferId = offer.offerId
    expect(upgradePlayerState(structuredClone(state)).factionState!.trackedOfferId).toBeUndefined()
    state.factionState!.trackedOfferId = 'missing'
    expect(() => upgradePlayerState(structuredClone(state))).toThrow(/tracked faction offer/i)
  })

  it.each(['availableOffers', 'acceptedContracts'] as const)('rejects empty or malformed requirements in saved %s', (collection) => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    network.accept(state.factionState!.availableOffers[0].offerId, hour)
    for (const requirements of [[], null, [null], [{ itemId: 'scrap_metal', quantity: 1 }, null]]) {
      const saved = structuredClone(state)
      saved.factionState![collection][0].requirements = JSON.parse(JSON.stringify(requirements))
      expect(() => upgradePlayerState(saved)).toThrow(/invalid faction contract/i)
    }
    state.factionState![collection][0].requirements = []
    const offerId = state.factionState![collection][0].offerId
    const result = collection === 'availableOffers' ? network.acceptAndComplete(offerId, hour) : network.submit(offerId, hour)
    expect(result).toMatchObject({ success: false, message: expect.stringContaining('no delivery requirements') })
  })

  it('completes an available offer directly, using its saved terms and recording one turn-in', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    offer.currencyReward = 123
    for (const requirement of offer.requirements) addItem(state, requirement.itemId, requirement.quantity + 1)
    const credits = state.credits
    const reputation = state.factionState!.reputation[offer.factionId]
    expect(network.acceptAndComplete(offer.offerId, hour).success).toBe(true)
    expect(state.credits).toBe(credits + 123)
    expect(state.factionState!.reputation[offer.factionId]).toBe(reputation + offer.reputationReward)
    expect(state.factionState!.acceptedContracts).toHaveLength(0)
    expect(state.factionState!.availableOffers).toHaveLength(3)
    expect(state.factionState!.availableOffers.some((entry) => entry.offerId === offer.offerId)).toBe(false)
    expect(state.factionState!.completedOfferIds).toContain(offer.offerId)
    expect(state.performance!.currencyEarned['Faction contracts']).toBe(123)
    expect(state.performance!.milestones['Faction contracts accepted']).toBe(1)
    expect(state.performance!.milestones['Faction contracts completed']).toBe(1)
    for (const requirement of offer.requirements) expect(state.performance!.itemsConsumed[requirement.itemId]).toBe(requirement.quantity)
    expect(network.completionQuota(offer.factionId, hour).used).toBe(1)
    for (const requirement of offer.requirements) expect(state.inventory[requirement.itemId]).toBe(1)
    expect(network.acceptAndComplete(offer.offerId, hour).success).toBe(false)
    expect(state.credits).toBe(credits + 123)
  })

  it('refuses direct completion atomically for missing goods, expired offers, and a full faction quota', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    const empty = structuredClone(state)
    expect(network.acceptAndComplete(offer.offerId, hour)).toMatchObject({ success: false, message: expect.stringContaining('missing') })
    expect(state).toEqual(empty)
    for (const requirement of offer.requirements) addItem(state, requirement.itemId, requirement.quantity)
    const stocked = structuredClone(state)
    expect(network.acceptAndComplete(offer.offerId, offer.expiresAt!).success).toBe(false)
    expect(state).toEqual(stocked)
    state.factionState!.completionTimestamps = { [offer.factionId]: Array(8).fill(hour) }
    const capped = structuredClone(state)
    expect(network.acceptAndComplete(offer.offerId, hour)).toMatchObject({ success: false, message: expect.stringContaining('delivery limit') })
    expect(state).toEqual(capped)
  })

  it('counts duplicate item requirements together before consuming anything', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const offer = state.factionState!.availableOffers[0]
    const requirement = offer.requirements[0]
    offer.requirements = [{ ...requirement }, { ...requirement }]
    addItem(state, requirement.itemId, requirement.quantity)
    const before = structuredClone(state)
    expect(network.acceptAndComplete(offer.offerId, hour)).toMatchObject({
      success: false, message: expect.stringContaining(`missing ${requirement.quantity}`),
    })
    expect(state).toEqual(before)
  })

  it('permits direct completion with another faction when one has reached its limit', () => {
    const state = createInitialState(hour)
    state.skills.scavenging.level = 10
    state.skills.streetwise.level = 15
    const network = new FactionNetwork(state)
    network.refresh(hour)
    const blocked = state.factionState!.availableOffers.find((offer) => offer.factionId === 'scrap_syndicate')!
    const allowed = state.factionState!.availableOffers.find((offer) => offer.factionId === 'deadlight_network')!
    for (const requirement of allowed.requirements) addItem(state, requirement.itemId, requirement.quantity)
    state.factionState!.completionTimestamps = { scrap_syndicate: Array(8).fill(hour) }
    expect(network.acceptAndComplete(blocked.offerId, hour).success).toBe(false)
    expect(network.acceptAndComplete(allowed.offerId, hour).success).toBe(true)
    expect(network.completionQuota('deadlight_network', hour).used).toBe(1)
    expect(network.completionQuota('scrap_syndicate', hour).used).toBe(8)
  })
})
