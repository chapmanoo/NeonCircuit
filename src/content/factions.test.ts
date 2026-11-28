import { describe, expect, it } from 'vitest'
import { factionContractRegistry, factionRegistry } from './factions'
import { itemRegistry } from './items'
import { progressionActivities, progressionLevels } from './progressionContent'
import { activityRegistry } from './activities'
import { ArbitrageAudit } from '../domain/Market'

describe('faction contract catalog', () => {
  it('covers every generated item family at all district tiers for both factions, unlocked by reputation', () => {
    const families = ['salvage', 'ore', 'data', 'culture', 'intel', 'ammo', 'energy', 'alloy', 'circuit',
      'software', 'medicine', 'overclock', 'aegis', 'weapon_melee', 'weapon_ballistic', 'weapon_tech',
      'weapon_energy_sword', 'armour', 'deck', 'implant', 'drone', 'workstation']
    for (const faction of factionRegistry.all()) {
      for (const tier of progressionLevels.keys()) {
        for (const family of families) {
          const itemId = `${family}_t${tier}`
          const contract = factionContractRegistry.get(`${faction.id}_${family}_t${tier}`)
          expect(contract?.minimumTier).toBe(tier < 3 ? 0 : tier < 6 ? 1 : 2)
          expect(contract?.requirements).toEqual([{ itemId, quantity: expect.any(Number) }])
          expect(progressionActivities.some((activity) =>
            activity.guaranteedDrops.some((drop) => drop.itemId === itemId))).toBe(true)
        }
      }
    }
  })

  it('requests fewer items and pays more per turn-in and above fencing along production chains', () => {
    for (const contract of factionContractRegistry.all()) {
      const fenceValue = contract.requirements.reduce((sum, requirement) =>
        sum + itemRegistry.get(requirement.itemId)!.baseValue * requirement.quantity, 0)
      expect(contract.currencyReward, contract.id).toBeGreaterThan(fenceValue)
    }
    for (const faction of factionRegistry.all()) {
      for (const tier of progressionLevels.keys()) {
        const links = [
          ['data', 'intel'], ['ore', 'alloy'], ['salvage', 'alloy'], ['alloy', 'circuit'], ['salvage', 'circuit'],
          ['alloy', 'ammo'], ['alloy', 'energy'], ['circuit', 'energy'], ['circuit', 'software'],
          ['data', 'software'], ['culture', 'medicine'], ['data', 'medicine'],
          ['culture', 'overclock'], ['data', 'overclock'], ['culture', 'aegis'], ['data', 'aegis'],
          ...['weapon_melee', 'weapon_ballistic', 'weapon_tech', 'weapon_energy_sword', 'deck', 'implant', 'drone', 'workstation']
            .flatMap((key) => [['alloy', key], ['circuit', key]]),
          ['alloy', 'armour'], ['salvage', 'armour'], ['culture', 'implant'],
        ]
        for (const [earlier, later] of links) {
          const low = factionContractRegistry.get(`${faction.id}_${earlier}_t${tier}`)!
          const high = factionContractRegistry.get(`${faction.id}_${later}_t${tier}`)!
          const lowValue = itemRegistry.get(low.requirements[0].itemId)!.baseValue * low.requirements[0].quantity
          const highValue = itemRegistry.get(high.requirements[0].itemId)!.baseValue * high.requirements[0].quantity
          expect(low.requirements[0].quantity, `${earlier} -> ${later}`).toBeGreaterThan(high.requirements[0].quantity)
          expect(high.currencyReward, `${earlier} -> ${later}`).toBeGreaterThan(low.currencyReward)
          expect(high.reputationReward, `${earlier} -> ${later}`).toBeGreaterThan(low.reputationReward)
          expect(high.currencyReward / highValue, `${earlier} -> ${later}`).toBeGreaterThan(low.currencyReward / lowValue)
        }
        const circuit = factionContractRegistry.get(`${faction.id}_circuit_t${tier}`)!
        const workstation = factionContractRegistry.get(`${faction.id}_workstation_t${tier}`)!
        const cost = progressionActivities.find((activity) => activity.id === `build_workstation_t${tier}`)!.currencyCost
        expect(workstation.currencyReward - cost * workstation.requirements[0].quantity).toBeGreaterThan(circuit.currencyReward)
      }
    }
  })

  it('keeps representative raw deliveries faster and better for reputation per production time', () => {
    const sources: Record<string, string> = {
      ore: 'extract_ore', salvage: 'salvage_run', data: 'harvest_data', culture: 'grow_culture',
      alloy: 'refine_alloy', circuit: 'assemble_tier_circuit', ammo: 'make_ammo', energy: 'make_energy',
      software: 'write_software', medicine: 'make_medicine', weapon_ballistic: 'fabricate_ballistic',
    }
    for (const tier of progressionLevels.keys()) {
      const duration = (family: string, quantity: number) => {
        const inventory: Record<string, number> = {}
        let elapsed = 0
        const consume = (key: string, amount: number) => {
          const itemId = `${key}_t${tier}`
          const missing = amount - (inventory[itemId] ?? 0)
          if (missing > 0) {
            const activity = progressionActivities.find((entry) => entry.id === `${sources[key]}_t${tier}`)!
            const yieldPerAction = activity.guaranteedDrops.find((drop) => drop.itemId === itemId)!.quantity
            const actions = Math.ceil(missing / yieldPerAction)
            for (const input of activity.inputs) consume(input.itemId.replace(/_t\d+$/, ''), input.quantity * actions)
            for (const drop of activity.guaranteedDrops) inventory[drop.itemId] = (inventory[drop.itemId] ?? 0) + drop.quantity * actions
            elapsed += activity.durationMs * actions
          }
          inventory[itemId] -= amount
        }
        consume(family, quantity)
        return elapsed
      }
      const raw = factionContractRegistry.get(`scrap_syndicate_ore_t${tier}`)!
      const rawDuration = duration('ore', raw.requirements[0].quantity)
      for (const family of ['alloy', 'circuit', 'ammo', 'energy', 'software', 'medicine', 'weapon_ballistic']) {
        const contract = factionContractRegistry.get(`scrap_syndicate_${family}_t${tier}`)!
        const elapsed = duration(family, contract.requirements[0].quantity)
        expect(elapsed, `${family} tier ${tier}`).toBeGreaterThan(rawDuration)
        expect(raw.reputationReward / rawDuration, `${family} tier ${tier}`)
          .toBeGreaterThan(contract.reputationReward / elapsed)
      }
    }
  })

  it('does not make contracts profitable from exclusively purchased inputs', () => {
    const costs = new ArbitrageAudit(activityRegistry.all(), itemRegistry).currencyCosts()
    for (const contract of factionContractRegistry.all()) {
      const units = contract.requirements.map((requirement) => costs.get(requirement.itemId))
      if (units.every((cost) => cost !== undefined)) {
        const inputCost = contract.requirements.reduce((sum, requirement, index) =>
          sum + units[index]! * requirement.quantity, 0)
        expect(contract.currencyReward, contract.id).toBeLessThan(inputCost)
      }
    }
  })
})
