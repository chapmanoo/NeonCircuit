import { describe, expect, it } from 'vitest'
import { activities } from '../content/activities'
import { itemRegistry } from '../content/items'
import { factionContractRegistry } from '../content/factions'
import { petRegistry } from '../content/pets'
import {
  cardEligible, districtExpectation, districtPool, districts, factionPayoutRatio, marketRules, meanOrdinaryQuantity,
  protectedValuableChance, rollOrdinaryQuantity, valuableChance,
} from '../content/procurement'
import { createInitialState, processElapsed, upgradePlayerState } from '../engine/progression'
import type { PlayerState } from '../engine/types'
import { ActivityModifiers } from './ActivityModifiers'
import { ActivityRequirements } from './ActivityRequirements'
import { MarketVisitActivity } from './MarketVisitActivity'
import { PetCollection } from './PetCollection'
import { ProcurementMarket, initialProcurementState } from './ProcurementMarket'

const visit = (tier: number) => activities[`visit_market_t${tier}`] as MarketVisitActivity
const checkMs = marketRules.checkIntervalMs

function visiting(tier = 0, credits = 1_000_000): PlayerState {
  const state = createInitialState(0)
  state.skills.procurement.level = districts[tier].level
  state.credits = credits
  state.inventoryCapacity = 200
  state.activeActivityId = visit(tier).id
  new ProcurementMarket(state).beginVisit(visit(tier))
  return state
}

/** Walks the market clock forward in the same slices the store uses; a fixed clock stops cards from expiring. */
function watch(state: PlayerState, totalMs: number, rng: () => number, start = 1_000_000, fixedClock = false) {
  const market = new ProcurementMarket(state)
  const created = []
  for (let elapsed = 0; elapsed < totalMs; elapsed += 1000) created.push(...market.watch(1000, start + (fixedClock ? 0 : elapsed), rng))
  return created
}

describe('market content', () => {
  it('assigns every tradable item to a district or explicitly excludes it', () => {
    const stocked = new Set(districts.flatMap((district) => [...district.ordinary, ...district.valuable].map((entry) => entry.itemId)))
    expect(itemRegistry.all().filter((item) => !stocked.has(item.id)).map((item) => item.id)).toEqual([])
  })

  it('keeps every item practically obtainable and cheaper goods more frequent than expensive ones', () => {
    const passiveWindowChecks = 72 * 3600 * 1000 / checkMs
    for (const district of districts) {
      const pool = districtPool(district)
      expect(pool.filter((entry) => entry.checksPerFind > passiveWindowChecks).map((entry) => entry.itemId), district.id).toEqual([])
      const price = (itemId: string) => itemRegistry.get(itemId)!.baseValue * Math.max(1, factionPayoutRatio(itemId))
      const [cheap, dear] = [...district.valuable].sort((left, right) => price(left.itemId) * left.quantity - price(right.itemId) * right.quantity)
        .filter((_, index, list) => index === 0 || index === list.length - 1)
      expect(cheap.weight, district.id).toBeGreaterThan(dear.weight)
    }
  })

  it('breaks even on average when fenced and bounds faction turn-in value, which quotas cap', () => {
    for (const district of districts) {
      const expectation = districtExpectation(district)
      expect(expectation.fenceValue / district.fee, district.id).toBeCloseTo(1, 6)
      expect(expectation.turnInValue, district.id).toBeLessThan(district.fee * 1.5)
      expect(expectation.valuableChance, district.id).toBeGreaterThan(0.02)
      expect(expectation.valuableChance, district.id).toBeLessThan(0.15)
    }
  })

  it('prices cards above every faction turn-in payout', () => {
    for (const contract of factionContractRegistry.all()) {
      const requirement = contract.requirements[0]
      for (const multiplier of Object.values(marketRules.kindMultiplier)) {
        if (cardEligible(requirement.itemId, multiplier)) {
          expect(multiplier * itemRegistry.get(requirement.itemId)!.baseValue * requirement.quantity, contract.id)
            .toBeGreaterThan(contract.currencyReward)
        }
      }
    }
  })

  it('raises the valuable chance only after a long drought, up to a ceiling', () => {
    const district = districts[2]
    const base = valuableChance(district)
    expect(protectedValuableChance(district, 0)).toBe(base)
    expect(protectedValuableChance(district, marketRules.droughtThresholdChecks)).toBe(base)
    const midway = protectedValuableChance(district, marketRules.droughtThresholdChecks + marketRules.droughtRampChecks / 2)
    expect(midway).toBeGreaterThan(base)
    expect(protectedValuableChance(district, 10_000)).toBeCloseTo(marketRules.droughtChanceCeiling)
    expect(midway).toBeLessThan(marketRules.droughtChanceCeiling)
  })
})

describe('paid checks', () => {
  it('charges once, grants XP and always delivers one to five of an ordinary item', () => {
    const state = visiting()
    const result = processElapsed(state, checkMs, () => 0.5, checkMs)
    expect(result.actionsCompleted).toBe(1)
    expect(result.currencySpent).toBe(districts[0].fee)
    expect(state.credits).toBe(1_000_000 - districts[0].fee)
    expect(result.experienceGained).toBe(districts[0].experiencePerCheck)
    expect(Object.values(result.itemsAcquired).reduce((total, count) => total + count, 0)).toBeGreaterThanOrEqual(1)
    expect(state.procurement!.districts.undercity.checks).toBe(1)
  })

  it('rolls ordinary quantities from one to five at the configured weights', () => {
    const { sizes, weights } = marketRules.ordinaryQuantity
    const total = weights.reduce((sum, weight) => sum + weight, 0)
    const samples = 100_000
    const seen = new Map<number, number>()
    for (let index = 0; index < samples; index++) {
      const size = rollOrdinaryQuantity((index + 0.5) / samples)
      seen.set(size, (seen.get(size) ?? 0) + 1)
    }
    expect([...seen.keys()].sort()).toEqual([...sizes])
    for (const [index, size] of sizes.entries()) expect(seen.get(size)! / samples).toBeCloseTo(weights[index] / total, 3)
    expect(rollOrdinaryQuantity(0)).toBe(1)
    expect(rollOrdinaryQuantity(0.999999)).toBe(5)
    expect(meanOrdinaryQuantity()).toBeCloseTo(1.85, 2)
  })

  it('delivers varied ordinary quantities in live checks', () => {
    const state = visiting(0, 10_000_000)
    let step = 0
    const rng = () => [0.5, 0, 0.99, 0.2, 0.7, 0.95][step++ % 6]
    const result = processElapsed(state, 4 * checkMs, rng, 4 * checkMs)
    expect(result.actionsCompleted).toBe(4)
    const quantities = state.procurement!.recentFinds.filter((find) => !find.valuable).map((find) => find.quantity)
    expect(quantities.length).toBe(4)
    expect(Math.min(...quantities)).toBeGreaterThanOrEqual(1)
    expect(Math.max(...quantities)).toBeLessThanOrEqual(5)
    expect(new Set(quantities).size).toBeGreaterThan(1)
  })

  it('never charges for time beyond the 24-hour cap and never creates offers offline', () => {
    const state = visiting(0, 10_000_000)
    const hours = 48
    const result = processElapsed(state, hours * 3_600_000, () => 0.5, hours * 3_600_000)
    expect(result.actionsCompleted).toBe(24 * 3_600_000 / checkMs)
    expect(result.currencySpent).toBe(result.actionsCompleted * districts[0].fee)
    expect(state.procurement!.offers).toEqual([])
  })

  it('stops before charging when the wallet cannot pay and never overdrafts', () => {
    const state = visiting(0, districts[0].fee - 1)
    const result = processElapsed(state, 5 * checkMs, () => 0.5, 5 * checkMs)
    expect(result.actionsCompleted).toBe(0)
    expect(state.credits).toBe(districts[0].fee - 1)
    expect(result.interruption).toBe('resources-depleted')
    expect(result.experienceGained).toBe(0)
  })

  it('holds a result that does not fit instead of rerolling or charging again', () => {
    const state = visiting(0, 10_000)
    state.inventoryCapacity = 1
    const first = processElapsed(state, checkMs, () => 0, checkMs)
    expect(first.actionsCompleted).toBe(1)
    expect(first.interruption).toBe('inventory-full')
    expect(state.procurement!.pending?.items.length).toBe(2)
    expect(Object.keys(state.inventory)).toEqual([])
    const spent = 10_000 - state.credits
    state.activeActivityId = visit(0).id
    const second = processElapsed(state, 3 * checkMs, () => 0, 4 * checkMs)
    expect(second.actionsCompleted).toBe(0)
    expect(second.interruption).toBe('inventory-full')
    expect(10_000 - state.credits).toBe(spent)

    state.inventoryCapacity = 5
    state.activeActivityId = visit(0).id
    const third = processElapsed(state, checkMs, () => 0.5, 6 * checkMs)
    expect(state.procurement!.pending).toBeUndefined()
    expect(Object.keys(third.itemsAcquired).length).toBeGreaterThanOrEqual(2)
    expect(third.actionsCompleted).toBe(1)
  })

  it('pauses before charging when no ordinary goods fit', () => {
    const state = visiting(0, 1000)
    state.inventoryCapacity = 0
    const check = new ActivityRequirements().check(visit(0), state)
    expect(check.reason).toBe('inventory-full')
    const result = processElapsed(state, checkMs, () => 0.5, checkMs)
    expect(result.currencySpent).toBe(0)
    expect(state.credits).toBe(1000)
  })

  it('tracks drought per district and resets it only on a valuable find', () => {
    const state = visiting(0)
    processElapsed(state, 3 * checkMs, () => 0.99, 3 * checkMs)
    expect(state.procurement!.districts.undercity.drought).toBe(3)
    state.procurement!.districts.rust_district = { checks: 0, purchases: 0, drought: 7 }
    processElapsed(state, checkMs, () => 0, 4 * checkMs)
    expect(state.procurement!.districts.undercity.drought).toBe(0)
    expect(state.procurement!.districts.rust_district.drought).toBe(7)
  })

  it('keeps the posted cadence and fee while pet and muscle-memory bonuses become XP', () => {
    const state = visiting(0)
    const modifiers = new ActivityModifiers()
    const plain = modifiers.resolveDuration(visit(0), state)
    new PetCollection(state).acquire('cockatiel', 0)
    state.pets!.fedUntil.cockatiel = Number.MAX_SAFE_INTEGER
    state.activityMastery = { [visit(0).id]: 600 }
    const boosted = modifiers.resolveDuration(visit(0), state, 1)
    expect(boosted.durationMs).toBe(plain.durationMs)
    expect(boosted.reductionPercent).toBe(7)
    expect(modifiers.experienceMultiplier(visit(0), state, 1)).toBeCloseTo(1.07)
    const result = processElapsed(state, checkMs, () => 0.5, checkMs)
    expect(result.currencySpent).toBe(districts[0].fee)
    expect(result.experienceGained).toBe(Math.round(districts[0].experiencePerCheck * 1.07))
  })

  it('turns BOOST time into proportional XP wherever the checks fall, without changing cadence or fees', () => {
    const plain = processElapsed(visiting(0), 2 * checkMs, () => 0.5, 2 * checkMs)
    for (const start of [0, 10_000, 20_000, 45_000]) {
      const state = visiting(0)
      state.boost = { readyAt: 0, expiresAt: 0, activeFrom: start, activeUntil: start + 15_000 }
      const result = processElapsed(state, 2 * checkMs, () => 0.5, 2 * checkMs)
      expect(result.actionsCompleted, `boost at ${start}`).toBe(plain.actionsCompleted)
      expect(result.currencySpent).toBe(plain.currencySpent)
      expect(state.credits).toBe(1_000_000 - plain.currencySpent)
      expect(result.experienceGained - plain.experienceGained, `boost at ${start}`)
        .toBeCloseTo(districts[0].experiencePerCheck * 15_000 / checkMs, 5)
    }
  })

  it('only ever awards the passive market companion, never the Black Slime, from paid checks', () => {
    const state = visiting(0)
    const result = processElapsed(state, 2 * checkMs, () => 0, 2 * checkMs)
    expect(result.petsAcquired).toEqual(['pocket_pangolin'])
    expect(state.pets!.ownedIds).not.toContain('black_slime')
    expect(petRegistry.get('pocket_pangolin')?.marketSource).toEqual({ kind: 'passive' })
  })

  it('establishes specialist contacts permanently by paid checks', () => {
    const state = visiting(0)
    const market = new ProcurementMarket(state)
    const quartermaster = districts[0].contacts[1]
    expect(market.isEstablished(districts[0].contacts[0])).toBe(true)
    expect(market.isEstablished(quartermaster)).toBe(false)
    const result = processElapsed(state, quartermaster.checks * checkMs, () => 0.5, quartermaster.checks * checkMs)
    expect(result.contactsEstablished).toEqual([quartermaster.name])
    expect(new ProcurementMarket(state).isEstablished(quartermaster)).toBe(true)
  })
})

describe('market board', () => {
  it('only counts time during a visit and never banks more than one arrival', () => {
    const state = createInitialState(0)
    const market = new ProcurementMarket(state)
    expect(market.watch(1000, 0, () => 0.5)).toEqual([])
    expect(state.procurement).toBeUndefined()
    const running = visiting()
    const slow = new ProcurementMarket(running)
    slow.watch(60 * 60 * 1000, 1, () => 0.5)
    expect(running.procurement!.arrivalProgressMs).toBe(marketRules.maxWatchStepMs)
    expect(running.procurement!.offers).toEqual([])
  })

  it('creates ordinary cards with absolute expiry, caps the board and never replaces cards', () => {
    const state = visiting(2)
    state.skills.procurement.level = 40
    for (const contact of districts[2].contacts) new ProcurementMarket(state).data.contacts.push(contact.id)
    const rng = () => 0.5
    const created = watch(state, 6 * 3_600_000, rng, 1_000_000, true)
    const board = state.procurement!.offers
    expect(created.length).toBe(marketRules.boardLimit)
    expect(board.length).toBe(marketRules.boardLimit)
    for (const offer of board.filter((entry) => entry.kind !== 'pet')) {
      expect(offer.expiresAt).toBeGreaterThan(offer.createdAt)
      expect(offer.price).toBeGreaterThan(itemRegistry.get((offer.reward as { itemId: string }).itemId)!.baseValue)
    }
    const ids = board.map((offer) => offer.id)
    watch(state, 3_600_000, rng, 1_000_000, true)
    expect(state.procurement!.offers.map((offer) => offer.id)).toEqual(ids)
  })

  it('expires ordinary cards but keeps pet cards until bought or dismissed', () => {
    const state = visiting(0)
    state.skills.procurement.level = 10
    watch(state, 30 * 60 * 1000, () => 0)
    const market = new ProcurementMarket(state)
    const pet = state.procurement!.offers.filter((offer) => offer.kind === 'pet')
    expect(pet.map((offer) => offer.reward)).toEqual([{ type: 'pet', petId: 'gutter_rat' }])
    expect(pet[0].expiresAt).toBeUndefined()
    market.expire(Number.MAX_SAFE_INTEGER)
    expect(new ProcurementMarket(state).data.offers.map((offer) => offer.kind)).toEqual(['pet'])
  })

  it('gates each district pet on the next market tier and its home district', () => {
    const state = visiting(0)
    state.skills.procurement.level = 9
    watch(state, 3_600_000, () => 0)
    expect(state.procurement!.offers.some((offer) => offer.kind === 'pet')).toBe(false)
    state.skills.procurement.level = 10
    const away = visiting(1)
    away.skills.procurement.level = 10
    watch(away, 3_600_000, () => 0)
    expect(away.procurement!.offers.some((offer) => offer.reward.type === 'pet' && offer.reward.petId === 'gutter_rat')).toBe(false)
    const citadel = visiting(7)
    watch(citadel, 3_600_000, () => 0)
    expect(citadel.procurement!.offers.some((offer) => offer.reward.type === 'pet' && offer.reward.petId === 'crown_fox')).toBe(true)
  })

  it('ignores drought, dismissals and failed rolls when rolling pet offers, and limits live pet cards', () => {
    const state = visiting(0)
    state.skills.procurement.level = 10
    state.procurement!.districts.undercity = { checks: 9999, purchases: 0, drought: 9999 }
    watch(state, 3_600_000, () => 0.5)
    expect(state.procurement!.offers.some((offer) => offer.kind === 'pet')).toBe(false)
    const market = new ProcurementMarket(state)
    for (const tier of [0, 1, 2, 3, 4]) {
      const home = districts[tier]
      state.skills.procurement.level = 99
      state.activeActivityId = home.activityId
      market.beginVisit(activities[home.activityId] as MarketVisitActivity)
      watch(state, 600_000, () => 0, 2_000_000 + tier * 10_000_000)
    }
    expect(state.procurement!.offers.filter((offer) => offer.kind === 'pet').length).toBe(marketRules.petCardLimit)
  })

  it('buys one validated card once, awards XP and never double-charges', () => {
    const state = visiting(0)
    const market = new ProcurementMarket(state)
    const offer = (expiresAt: number) => ({
      id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'flash' as const,
      reward: { type: 'item' as const, itemId: 'ore_t0', quantity: 4 }, price: 30, experience: 55, createdAt: 0, expiresAt,
    })
    state.procurement = { ...initialProcurementState(), offers: [offer(10_000)], offerSequence: 1 }
    expect(market.buy('offer_1', 10_000).success).toBe(false)
    expect(state.credits).toBe(1_000_000)
    state.procurement.offers.push(offer(20_000))
    const result = market.buy('offer_1', 10_000)
    expect(result.success).toBe(true)
    expect(state.credits).toBe(1_000_000 - 30)
    expect(state.inventory.ore_t0).toBe(4)
    expect(state.performance!.experienceBySkill.procurement).toBe(55)
    expect(state.skills.procurement.level).toBe(2)
    expect(market.buy('offer_1', 10_001).success).toBe(false)
    expect(state.credits).toBe(1_000_000 - 30)
  })

  it('requires being in the offer district, enough PLS and stash space', () => {
    const state = visiting(0, 20)
    state.procurement = { ...initialProcurementState(), districtId: 'rust_district', offers: [{
      id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'flash',
      reward: { type: 'item', itemId: 'ore_t0', quantity: 4 }, price: 30, experience: 5, createdAt: 0, expiresAt: 99_999,
    }], offerSequence: 1 }
    const market = new ProcurementMarket(state)
    expect(market.buy('offer_1', 1).message).toMatch(/Travel to Undercity/)
    state.procurement.districtId = 'undercity'
    expect(market.buy('offer_1', 1).message).toMatch(/short/)
    state.credits = 100
    state.inventoryCapacity = 0
    expect(market.buy('offer_1', 1).success).toBe(false)
    expect(state.credits).toBe(100)
  })

  it('sells each pet once and removes redundant offers', () => {
    const state = visiting(0, 500_000)
    const offer = (id: string) => ({
      id, districtId: 'undercity', contactId: 'undercity:supplier', kind: 'pet' as const,
      reward: { type: 'pet' as const, petId: 'gutter_rat' }, price: 12_000, experience: 0, createdAt: 0,
    })
    state.procurement = { ...initialProcurementState(), offers: [offer('offer_1')], offerSequence: 1 }
    const market = new ProcurementMarket(state)
    expect(market.buy('offer_1', 1).success).toBe(true)
    expect(state.credits).toBe(488_000)
    expect(state.pets!.ownedIds).toContain('gutter_rat')
    expect(state.procurement.offers).toEqual([])
    state.procurement.offers.push(offer('offer_2'))
    expect(market.buy('offer_2', 1).success).toBe(false)
    expect(state.credits).toBe(488_000)
    expect(market.petOfferEligible(districts[0])).toBe(false)
  })

  it('lets dismissed pet offers be rolled again', () => {
    const state = visiting(0)
    state.skills.procurement.level = 10
    watch(state, 30 * 60 * 1000, () => 0)
    const market = new ProcurementMarket(state)
    const pet = state.procurement!.offers.find((offer) => offer.kind === 'pet')!
    expect(market.dismiss(pet.id).success).toBe(true)
    expect(market.petOfferEligible(districts[0])).toBe(true)
  })
})

describe('saved market state', () => {
  it('round-trips and validates through the save upgrade', () => {
    const state = visiting(0)
    state.skills.procurement.level = 10
    watch(state, 30 * 60 * 1000, () => 0)
    processElapsed(state, 3 * checkMs, () => 0.5, 5_000_000)
    const upgraded = upgradePlayerState(JSON.parse(JSON.stringify(state)) as PlayerState)
    expect(upgraded.procurement).toEqual(state.procurement)
  })

  it('rejects malformed market data without losing the current save', () => {
    const state = visiting(0)
    state.procurement = { ...initialProcurementState(), offers: [{
      id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'flash',
      reward: { type: 'item', itemId: 'nothing', quantity: 1 }, price: 5, experience: 1, createdAt: 0, expiresAt: 1,
    }], offerSequence: 1 }
    expect(() => upgradePlayerState(JSON.parse(JSON.stringify(state)) as PlayerState)).toThrow(/Procurement market/)
    for (const mutate of [
      (saved: PlayerState) => { saved.procurement = { ...initialProcurementState(), districtId: 'nowhere' } },
      (saved: PlayerState) => { saved.procurement = { ...initialProcurementState(), pending: { districtId: 'undercity', items: [{ itemId: 'x', quantity: 1 }] } } },
      (saved: PlayerState) => { saved.procurement = { ...initialProcurementState(), nextArrivalMs: 1 } },
      (saved: PlayerState) => { saved.procurement = { ...initialProcurementState(), contacts: ['undercity:supplier'] } },
      (saved: PlayerState) => { saved.procurement = { ...initialProcurementState(), districts: { undercity: { checks: -1, purchases: 0, drought: 0 } } } },
    ]) {
      const saved = JSON.parse(JSON.stringify(createInitialState(0))) as PlayerState
      mutate(saved)
      expect(() => upgradePlayerState(saved)).toThrow(/Procurement market/)
    }
  })

  it('drops stale pet offers for companions that are already owned', () => {
    const state = visiting(0)
    state.procurement = { ...initialProcurementState(), offers: [{
      id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'pet',
      reward: { type: 'pet', petId: 'gutter_rat' }, price: 12_000, experience: 0, createdAt: 0,
    }], offerSequence: 1 }
    new PetCollection(state).acquire('gutter_rat', 0)
    expect(upgradePlayerState(JSON.parse(JSON.stringify(state)) as PlayerState).procurement!.offers).toEqual([])
  })
})

describe('retired delivery gigs', () => {
  it('stops a running delivery, keeps history on the visit and invents nothing', () => {
    const legacy = createInitialState(0)
    legacy.activeActivityId = 'buy_ore_t0'
    legacy.activityActionsRemaining = 5
    legacy.activityMastery = { buy_ore_t0: 30, buy_data_t0: 90, buy_culture_t3: 12, extract_ore_t0: 6 }
    legacy.performance!.activitiesCompleted = { buy_ore_t0: 10, buy_data_t0: 30, extract_ore_t0: 2 }
    const credits = legacy.credits
    const upgraded = upgradePlayerState(JSON.parse(JSON.stringify(legacy)) as PlayerState)
    expect(upgraded.activeActivityId).toBeNull()
    expect(upgraded.activityActionsRemaining).toBeUndefined()
    expect(upgraded.activityStopReason).toBe('interrupted')
    expect(upgraded.procurement!.migrationNotice).toMatch(/Your old delivery gig was stopped/)
    expect(upgraded.activityMastery).toEqual({ visit_market_t0: 90, visit_market_t3: 12, extract_ore_t0: 6 })
    expect(upgraded.performance!.activitiesCompleted).toEqual({ visit_market_t0: 40, extract_ore_t0: 2 })
    expect(upgraded.credits).toBe(credits)
    expect(upgraded.procurement!.districts).toEqual({})
  })
})
