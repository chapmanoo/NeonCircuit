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
    state.inventory.software_t1 = 5000
    new GearRental(state).rent('deck_t1', 1, 0)
    state.activeActivityId = 'hack_network_t1'
    const summary = processElapsed(state, 3 * hour, () => 0.99, 3 * hour)
    expect(summary.gearReturned).toEqual(['deck_t1'])
    expect(summary.interruption).toBe('requirements-unmet')
    expect(summary.simulatedMs).toBeLessThanOrEqual(hour + 10_000)
    expect(state.equipment?.cyberdeck).toBeUndefined()
    expect(state.activeActivityId).toBeNull()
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
