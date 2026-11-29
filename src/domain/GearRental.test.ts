import { describe, expect, it } from 'vitest'
import { createInitialState, processElapsed, upgradePlayerState } from '../engine/progression'
import { Equipment } from './Equipment'
import { GearRental } from './GearRental'

const hour = GearRental.hourMs

function operator() {
  const state = createInitialState(0)
  state.activeActivityId = null
  state.credits = 1_000_000
  state.skills.hacking.level = 10
  state.skills.ballistics.level = 10
  return state
}

describe('GearRental', () => {
  it.each([[1, 0, 1600], [2, 0, 1600], [3, 1, 1584], [80, 39, 976], [81, 40, 960], [99, 40, 960]])(
    'applies a level %i Procurement discount of %i percent at %i PLS per hour',
    (level, discount, rate) => {
      const state = operator()
      state.skills.procurement.level = level
      const rental = new GearRental(state)
      expect(rental.discountPercent()).toBe(discount)
      expect(rental.fee('weapon_ballistic_t1', 1)).toBe(rate)
      expect(rental.fee('weapon_ballistic_t1', 4)).toBe(rate * 4)
    },
  )

  it('uses the discounted price for affordability, payment and later extensions', () => {
    const state = operator()
    state.skills.procurement.level = 81
    const rental = new GearRental(state)
    const fee = rental.fee('weapon_ballistic_t1', 1)
    state.credits = fee - 1
    expect(rental.rent('weapon_ballistic_t1', 1, 0).success).toBe(false)
    expect(state.credits).toBe(fee - 1)
    state.credits = fee
    expect(rental.rent('weapon_ballistic_t1', 1, 0).success).toBe(true)
    expect(state.credits).toBe(0)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(hour * 1.2)
    state.skills.procurement.level = 1
    const extensionFee = rental.fee('weapon_ballistic_t1', 4)
    state.credits = extensionFee
    expect(rental.rent('weapon_ballistic_t1', 4, 0).success).toBe(true)
    expect(state.credits).toBe(0)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(5.2 * hour)
    expect(state.performance!.currencySpent['Gear leases']).toBe(fee + extensionFee)
    expect(state.performance!.milestones['Gear leased']).toBe(1)
    expect(state.performance!.milestones['Gear leases extended']).toBe(1)
  })

  it.each([[1, 0, 60], [19, 0, 60], [20, 5, 63], [39, 5, 63], [40, 10, 66],
    [59, 10, 66], [60, 15, 69], [79, 15, 69], [80, 20, 72], [98, 20, 72], [99, 25, 75]])(
    'grants level %i Procurement a %i percent rental time bonus',
    (level, bonus, minutes) => {
      const state = operator()
      state.skills.procurement.level = level
      const rental = new GearRental(state)
      expect(rental.durationBonusPercent()).toBe(bonus)
      expect(rental.durationMs(1)).toBe(minutes * 60_000)
      expect(rental.durationMs(4)).toBe(minutes * 4 * 60_000)
    },
  )

  it('applies the current bonus to new leases and extensions without changing existing expiry', () => {
    const state = operator()
    const rental = new GearRental(state)
    state.skills.procurement.level = 20
    const fee = rental.fee('weapon_ballistic_t1', 1)
    expect(rental.rent('weapon_ballistic_t1', 1, 0).message).toContain('1h 3m')
    expect(state.credits).toBe(1_000_000 - fee)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(63 * 60_000)
    state.skills.procurement.level = 99
    expect(state.gearLeases?.weapon?.expiresAt).toBe(63 * 60_000)
    expect(rental.rent('weapon_ballistic_t1', 4, 0).message).toContain('5h')
    expect(state.gearLeases?.weapon?.expiresAt).toBe(63 * 60_000 + 5 * hour)
  })

  it('checks the actual bonus-adjusted extension against the remaining-time cap', () => {
    const state = operator()
    state.skills.procurement.level = 99
    const rental = new GearRental(state)
    expect(rental.rent('weapon_ballistic_t1', 4, 0).success).toBe(true)
    state.gearLeases!.weapon!.expiresAt = 19 * hour
    expect(rental.rent('weapon_ballistic_t1', 4, 0).success).toBe(true)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(24 * hour)
    const credits = state.credits
    expect(rental.rent('weapon_ballistic_t1', 1, 0).message).toMatch(/24 hours remaining/)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(24 * hour)
    expect(state.credits).toBe(credits)
  })

  it('leases gear the operator can wield but not build, without it entering the stash or contracts', () => {
    const state = operator()
    const rental = new GearRental(state)
    const result = rental.rent('weapon_ballistic_t1', 1, 0)
    expect(result.success).toBe(true)
    expect(state.credits).toBe(1_000_000 - rental.fee('weapon_ballistic_t1', 1))
    expect(state.equipment?.weapon).toBe('weapon_ballistic_t1')
    expect(state.inventory.weapon_ballistic_t1).toBeUndefined()
    expect(state.questProgress?.acquiredItems.weapon_ballistic_t1).toBeUndefined()

    expect(rental.rent('weapon_ballistic_t1', 4, 0).success).toBe(true)
    expect(state.gearLeases?.weapon?.expiresAt).toBe(5 * hour)
  })

  it('refuses gear the operator could already build or is not cleared to wield', () => {
    const state = operator()
    state.skills.fabrication.level = 10
    expect(new GearRental(state).rent('weapon_ballistic_t1', 1, 0).message).toMatch(/build .* yourself/)
    expect(new GearRental(state).rent('weapon_ballistic_t2', 1, 0).message).toMatch(/Ballistics level 25/)
    expect(state.credits).toBe(1_000_000)
  })

  it('returns leased gear to the desk rather than the locker', () => {
    const state = operator()
    new GearRental(state).rent('deck_t1', 1, 0)
    const result = new Equipment(state).unequip('cyberdeck')
    expect(result.message).toMatch(/rental desk/)
    expect(state.equipment?.cyberdeck).toBeUndefined()
    expect(state.inventory.deck_t1).toBeUndefined()
    expect(state.gearLeases?.cyberdeck).toBeUndefined()
  })

  it('expires a lease part-way through offline progress and stops gigs that needed it', () => {
    const state = operator()
    state.skills.procurement.level = 20
    state.inventory.software_t1 = 5000
    new GearRental(state).rent('deck_t1', 1, 0)
    state.activeActivityId = 'hack_network_t1'
    const summary = processElapsed(state, 3 * hour, () => 0.99, 3 * hour)
    expect(summary.gearReturned).toEqual(['deck_t1'])
    expect(summary.interruption).toBe('requirements-unmet')
    expect(summary.simulatedMs).toBeGreaterThan(hour)
    expect(summary.simulatedMs).toBeLessThanOrEqual(63 * 60_000 + 10_000)
    expect(state.equipment?.cyberdeck).toBeUndefined()
    expect(state.activeActivityId).toBeNull()
  })

  it('preserves work during a lease before a long absence and expires later wall-clock leases', () => {
    const state = operator()
    state.inventory.software_t1 = 5000
    expect(new GearRental(state).rent('deck_t1', 1, 0).success).toBe(true)
    state.activeActivityId = 'hack_network_t1'
    const reference = structuredClone(state)
    const expected = processElapsed(reference, 3 * hour, () => 0.99, 3 * hour)

    const result = processElapsed(state, 48 * hour, () => 0.99, 48 * hour)
    expect(result.actionsCompleted).toBeGreaterThan(0)
    expect(result.actionsCompleted).toBe(expected.actionsCompleted)
    expect(result.experienceGained).toBe(expected.experienceGained)
    expect(result.gearReturned).toEqual(['deck_t1'])
    expect(result.interruption).toBe('requirements-unmet')
    expect(state.equipment?.cyberdeck).toBeUndefined()

    const later = operator()
    expect(new GearRental(later).rent('deck_t1', 1, 0).success).toBe(true)
    later.gearLeases!.cyberdeck!.expiresAt = 30 * hour
    later.activeActivityId = 'relay_chain'
    const laterResult = processElapsed(later, 48 * hour, () => 0.99, 48 * hour)
    expect(laterResult.simulatedMs).toBe(24 * hour)
    expect(laterResult.gearReturned).toEqual(['deck_t1'])
    expect(later.equipment?.cyberdeck).toBeUndefined()
  })

  it('round-trips active leases through save upgrades and rejects mismatched ones', () => {
    const state = operator()
    state.skills.defence.level = 10
    new GearRental(state).rent('armour_t1', 1, 0)
    expect(upgradePlayerState(structuredClone(state)).gearLeases?.body?.itemId).toBe('armour_t1')
    state.equipment = {}
    expect(() => upgradePlayerState(structuredClone(state))).toThrow('Invalid saved gear leases')
  })
})
