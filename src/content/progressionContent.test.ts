import { describe, expect, it } from 'vitest'
import { EquipmentItem } from '../domain/EquipmentItem'
import { HealingItem } from '../domain/HealingItem'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { Equipment } from '../domain/Equipment'
import { createInitialState, processElapsed } from '../engine/progression'
import { progressionActivities, progressionItems, progressionLevels } from './progressionContent'
import { activityRegistry } from './activities'
import { ActivityDefinition } from '../domain/Activity'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { ItemSale } from '../domain/ItemSale'
import { ArbitrageAudit } from '../domain/Market'

const noncombat = [
  'scavenging', 'extraction', 'data_mining', 'biocultivation', 'procurement',
  'refining', 'electronics', 'fabrication', 'cybernetics', 'pharmacology', 'programming', 'robotics',
  'hacking', 'infiltration', 'streetwise', 'operations', 'crypto_mining',
]
const contract = [
  'ore', 'data', 'culture', 'alloy', 'circuit', 'medicine', 'ammo', 'energy',
  'weapon_melee', 'weapon_ballistic', 'weapon_tech', 'armour', 'deck', 'implant', 'drone', 'software', 'intel',
]
const items = new Map(progressionItems.map((item) => [item.id, item]))

describe('tiered progression content', () => {
  it('covers every noncombat skill through 99 with increasingly rewarding activities', () => {
    for (const skill of noncombat) {
      const actions = progressionActivities.filter((activity) => activity.skillId === skill)
      const expected = skill === 'crypto_mining' ? progressionLevels.slice(3) : progressionLevels
      expect([...new Set(actions.map((action) => action.requiredLevel))]).toEqual([...expected])
      for (let i = 1; i < expected.length; i++) {
        const previous = actions.find((action) => action.requiredLevel === expected[i - 1])!
        const current = actions.find((action) => action.requiredLevel === expected[i])!
        expect(current.experience / current.durationMs).toBeGreaterThan(previous.experience / previous.durationMs)
      }
    }
  })

  it('reduces top-tier XP per hour while keeping each tier more rewarding than the last', () => {
    const tierTwo = progressionActivities.find((activity) => activity.id === 'salvage_run_t2')!
    const topTier = progressionActivities.find((activity) => activity.id === 'salvage_run_t7')!
    const topTierExperiencePerHour = Math.floor(topTier.experience * 3_600_000 / topTier.durationMs)

    expect(tierTwo.experience).toBe(83)
    expect(topTier.experience).toBe(383)
    expect(topTierExperiencePerHour).toBeLessThan(160_000)
    expect(topTier.experience / topTier.durationMs).toBeGreaterThan(tierTwo.experience / tierTwo.durationMs)
  })

  it('has a guaranteed renewable, noncircular production path for every contract item at each tier', () => {
    for (const [tier, level] of progressionLevels.entries()) {
      const available = new Set<string>()
      const slots = new Set<string>()
      // Mining is free at level 1, so a supplier can always be paid. Never rely on rare drops.
      for (let pass = 0; pass < progressionActivities.length; pass++) {
        let changed = false
        for (const action of progressionActivities) {
          if (action.requiredLevel > level || action.requiredSkills.some((r) => r.level > level)) continue
          if (action.requiredEquipment.some((id) => !available.has(id))) continue
          if (action.requiredSlots.some((slot) => !slots.has(slot))) continue
          if (action.inputs.some((input) => !available.has(input.itemId))) continue
          for (const output of action.guaranteedDrops) {
            if (!available.has(output.itemId)) {
              available.add(output.itemId)
              const item = items.get(output.itemId)
              if (item instanceof EquipmentItem && item.requirements.every((r) => r.level <= level)) slots.add(item.slot)
              changed = true
            }
          }
        }
        if (!changed) break
      }
      for (const prefix of contract) expect(available.has(`${prefix}_t${tier}`), `${prefix}_t${tier}`).toBe(true)
    }
  })

  it('delivers each purchased resource faster than its matching gathering activity at the speed cap', () => {
    for (const tier of progressionLevels.keys()) {
      for (const [buy, gather, item] of [
        ['buy_ore', 'extract_ore', 'ore'],
        ['buy_data', 'harvest_data', 'data'],
        ['buy_culture', 'grow_culture', 'culture'],
      ] as const) {
        const delivery = progressionActivities.find((activity) => activity.id === `${buy}_t${tier}`)!
        const gathering = progressionActivities.find((activity) => activity.id === `${gather}_t${tier}`)!
        const delivered = delivery.guaranteedDrops.find((drop) => drop.itemId === `${item}_t${tier}`)!
        const gathered = gathering.guaranteedDrops.find((drop) => drop.itemId === delivered.itemId)!
        const fastestGathering = Math.max(1, Math.round(gathering.durationMs * (1 - ActivityModifiers.maximumReductionPercent / 100)))

        expect(delivery.durationMs, delivery.id).toBeLessThan(fastestGathering)
        expect(delivered.quantity / delivery.durationMs, delivery.id).toBeGreaterThan(gathered.quantity / fastestGathering)
        expect(Math.abs(delivery.experience / delivery.durationMs / (gathering.experience / gathering.durationMs) - 1), delivery.id).toBeLessThan(0.05)

        const state = createInitialState(0)
        state.questProgress!.completedIds.push('specialist_procurement')
        state.skills.procurement.level = delivery.requiredLevel
        state.activeActivityId = delivery.id
        state.credits = delivery.currencyCost
        const result = processElapsed(state, delivery.durationMs, () => 1, delivery.durationMs)
        expect(result.actionsCompleted, delivery.id).toBe(1)
        expect(result.currencySpent, delivery.id).toBe(delivery.currencyCost)
        expect(state.inventory[delivered.itemId], delivery.id).toBe(delivered.quantity)
        const beforeSale = state.credits
        expect(new ItemSale(state, items.get(delivered.itemId)!).sell(delivered.quantity)).toBe(delivered.quantity)
        expect(state.credits - beforeSale, delivery.id).toBeLessThan(delivery.currencyCost)
      }
    }
  })

  it('prevents supplier resale arbitrage and preserves modest one-PLS mining', () => {
    for (const action of progressionActivities.filter((a) => a.skillId === 'procurement')) {
      const resale = action.guaranteedDrops.reduce((total, drop) => total + items.get(drop.itemId)!.baseValue * drop.quantity, 0)
      expect(action.currencyCost).toBeGreaterThanOrEqual(resale * 2 + 5)
      expect(action.guaranteedDrops[0].quantity).toBe(6)
    }
    expect(new ArbitrageAudit(activityRegistry.all(), items).findings()).toEqual([])
    const cheapOre = new ActivityDefinition('cheap_ore', 'Cheap Ore', '', 'procurement', 1, 1000, 1, 1, [{ itemId: 'ore_t0', quantity: 3 }], [], 0, [], { currency: 20 })
    const refine = new ActivityDefinition('refine_ore', 'Refine', '', 'refining', 1, 1000, 1, 1, [{ itemId: 'alloy_t0', quantity: 2 }], [], 0, [], { items: [{ itemId: 'ore_t0', quantity: 3 }] })
    expect(new ArbitrageAudit([cheapOre, refine], items).findings().map((finding) => finding.activityId)).toEqual(['refine_ore'])
    for (const action of progressionActivities.filter((a) => a.skillId === 'crypto_mining')) {
      expect(action.currencyReward).toBe(1)
      expect(action.inputs).toEqual([])
      expect(action.requiredSlots).toEqual([])
      expect(action.requiredEquipment).toEqual([])
      expect(action.currencyCost).toBe(0)
      expect(action.durationMs).toBeGreaterThanOrEqual(17000)
      expect(action.durationMs).toBeLessThan(24000)
      for (const bonus of action.masteryBonuses) {
        expect(bonus.durationReductionPercent).toBeLessThanOrEqual(1)
        expect(bonus.targetCategories).not.toContain('combat')
      }
    }
  })

  it('requires expendable supplies and persistent appropriate gear for utility loops', () => {
    for (const tier of progressionLevels.keys()) {
      const action = (id: string) => progressionActivities.find((a) => a.id === `${id}_t${tier}`)!
      expect(action('hack_network').inputs).toContainEqual({ itemId: `software_t${tier}`, quantity: 1 })
      expect(action('hack_network').requiredSlots).toContain('cyberdeck')
      expect(action('infiltrate_site').inputs.some((input) => input.itemId === `intel_t${tier}`)).toBe(true)
      expect(action('infiltrate_site').requiredSlots).toContain('implant')
      expect(action('contact_contract').currencyReward).toBeGreaterThan(0)
      expect(action('run_business').requiredSlots).toContain('drone')
      expect(action('run_business').inputs.length).toBeGreaterThan(0)
    }
  })

  it('improves repeatable contact and business cash rewards across the progression ladder', () => {
    for (const tier of [0, 3, 7]) {
      for (const [key, baseReward] of [
        ['contact_contract', 15 + tier * 10],
        ['run_business', 5 + tier * 3],
      ] as const) {
        const action = progressionActivities.find((entry) => entry.id === `${key}_t${tier}`)!
        expect(action.currencyReward).toBe(Math.ceil(baseReward * 1.25))

        const state = createInitialState(0)
        for (const skill of Object.values(state.skills)) skill.level = 99
        state.credits = 0
        state.inventoryCapacity = 5000
        state.inventory = Object.fromEntries(progressionItems.map((item) => [item.id, 10_000]))
        if (key === 'run_business') state.equipment = { drone: `drone_t${tier}` }
        state.activeActivityId = action.id
        const result = processElapsed(state, 3_600_000, () => 1, 3_600_000)
        expect(result.actionsCompleted).toBeGreaterThan(0)
        expect(result.currencyGained).toBeGreaterThanOrEqual(action.currencyReward * result.actionsCompleted)
      }
    }
  })

  it('provides scaling combat equipment and actual healing items', () => {
    for (const [tier, level] of progressionLevels.entries()) {
      for (const id of ['weapon_melee', 'weapon_ballistic', 'weapon_tech', 'armour', 'deck', 'implant', 'drone']) {
        const item = items.get(`${id}_t${tier}`)
        expect(item).toBeInstanceOf(EquipmentItem)
        expect((item as EquipmentItem).requirements[0].level).toBe(level)
        for (const modifier of (item as EquipmentItem).modifiers) expect(modifier.durationReductionPercent).toBeLessThanOrEqual(25)
      }
      expect(items.get(`medicine_t${tier}`)).toBeInstanceOf(HealingItem)
      const melee = items.get(`weapon_melee_t${tier}`) as EquipmentItem
      const ballistic = items.get(`weapon_ballistic_t${tier}`) as EquipmentItem
      const tech = items.get(`weapon_tech_t${tier}`) as EquipmentItem
      const armour = items.get(`armour_t${tier}`) as EquipmentItem
      const implant = items.get(`implant_t${tier}`) as EquipmentItem
      expect(melee.combatStats).toMatchObject({ minimumDamage: 3 + 3 * tier, maximumDamage: 6 + 5 * tier })
      expect(ballistic.combatStats).toMatchObject({ minimumDamage: 4 + 3 * tier, maximumDamage: 7 + 5 * tier, accuracy: 0.85 })
      expect(tech.combatStats).toMatchObject({ minimumDamage: 7 + 4 * tier, maximumDamage: 12 + 7 * tier, accuracy: 0.8 })
      expect(armour.combatStats.mitigation).toBe(2 + 2 * tier)
      expect(implant.combatStats.maximumHealth).toBe(15 + 15 * tier)
    }
  })

  it('actually consumes software after equipping a cyberdeck, without consuming the deck', () => {
    const state = createInitialState(0)
    state.inventory = { deck_t0: 1, software_t0: 1 }
    const hack = progressionActivities.find((a) => a.id === 'hack_network_t0')!
    expect(new ActivityRequirements().check(hack, state).reason).toBe('requirements-unmet')
    expect(new Equipment(state).equip('deck_t0').success).toBe(true)
    state.activeActivityId = hack.id
    const result = processElapsed(state, 7760, () => 1, 7760)
    expect(result.actionsCompleted).toBe(1)
    expect(result.itemsConsumed).toEqual({ software_t0: 1 })
    expect(state.equipment?.cyberdeck).toBe('deck_t0')
    expect(state.inventory.data_t0).toBe(3)
    expect(state.inventory.intel_t0).toBe(2)
  })
})
