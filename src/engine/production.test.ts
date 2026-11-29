import { describe, expect, it } from 'vitest'
import { createInitialState, processElapsed, upgradePlayerState } from './progression'
import { Equipment } from '../domain/Equipment'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { activities } from '../content/activities'
import { Inventory } from '../domain/Inventory'
import { ActivityDefinition } from '../domain/Activity'
import { ItemSale } from '../domain/ItemSale'
import { items } from '../content/items'
import { InventoryExpansion } from '../domain/InventoryExpansion'
import { QuestJournal } from '../domain/QuestJournal'

function unlockCryptoMining(state: ReturnType<typeof createInitialState>) {
  state.questProgress!.acquiredItems.scrap_metal = 24
  state.activityMastery!.relay_chain = 3
  new QuestJournal(state).update()
  state.credits = 50
}

describe('production actions', () => {
  it('completes exactly the requested actions online and offline, even when the last input is used', () => {
    const online = createInitialState(0)
    online.inventory = { scrap_metal: 8 }
    online.activeActivityId = 'smelt_scrap'
    online.activityActionsRemaining = 2
    const offline = upgradePlayerState(JSON.parse(JSON.stringify(online)))
    processElapsed(online, 6000, () => 1, 6000)
    expect(online.activityActionsRemaining).toBe(1)
    const onlineSummary = processElapsed(online, 6000, () => 1, 12000)
    const offlineSummary = processElapsed(offline, 60000, () => 1, 60000)
    expect(offlineSummary.actionsCompleted).toBe(2)
    expect(offlineSummary.itemsConsumed).toEqual({ scrap_metal: 8 })
    expect(offlineSummary.itemsAcquired).toEqual({ alloy_ingot: 2 })
    expect(offlineSummary.interruption).toBe('none')
    expect(offlineSummary.completionMessage).toContain('requested actions complete')
    expect(onlineSummary.completionMessage).toBe(offlineSummary.completionMessage)
    expect(offline.activeActivityId).toBeNull()
    expect(offline.activityActionsRemaining).toBeUndefined()
    expect(online.inventory).toEqual(offline.inventory)
  })

  it('abandons the action limit on resource failure and retains the mining fail-safe', () => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.inventory = { scrap_metal: 4 }
    state.activeActivityId = 'smelt_scrap'
    state.activityActionsRemaining = 2
    const summary = processElapsed(state, 6000, () => 1, 6000)
    expect(summary.interruption).toBe('resources-depleted')
    expect(summary.completionMessage).toBeUndefined()
    expect(state.activeActivityId).toBe('relay_chain')
    expect(state.activityActionsRemaining).toBeUndefined()
  })

  it('rejects invalid saved action limits and preserves legacy unlimited saves', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'smelt_scrap'
    expect(upgradePlayerState(state).activityActionsRemaining).toBeUndefined()
    state.activityActionsRemaining = 0
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved activity quantity')
    state.activityActionsRemaining = 2
    state.activeActivityId = 'abandoned_alleyways'
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved activity quantity')
  })

  it('consumes inputs and currency only when a complete recipe succeeds', () => {
    const state = createInitialState(0)
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    state.activeActivityId = 'craft_salvage_tool'
    const partial = processElapsed(state, 9999, () => 1, 9999)
    expect(partial.actionsCompleted).toBe(0)
    expect(state.inventory).toEqual({ alloy_ingot: 2, circuit: 1 })
    expect(state.credits).toBe(50)
    const finished = processElapsed(state, 1, () => 1, 10000)
    expect(finished.itemsConsumed).toEqual({ alloy_ingot: 2, circuit: 1 })
    expect(finished.itemsAcquired).toEqual({ salvage_tool: 1 })
    expect(finished.currencySpent).toBe(5)
    expect(state.inventory).toEqual({ salvage_tool: 1 })
    expect(state.credits).toBe(45)
    expect(state.activityMastery?.craft_salvage_tool).toBe(3)
    expect(state.performance!.itemsAcquired).toEqual({ salvage_tool: 1 })
    expect(state.performance!.itemsConsumed).toEqual({ alloy_ingot: 2, circuit: 1 })
    expect(state.performance!.currencySpent.Activities).toBe(5)
    expect(state.performance!.activitiesCompleted.craft_salvage_tool).toBe(1)
    expect(state.performance!.experienceBySkill.fabrication).toBe(finished.skillExperienceGained!.fabrication)
  })

  it('records sales and purchases without counting equipment transfers or failed transactions', () => {
    const state = createInitialState(0)
    state.inventory = { salvage_tool: 1, scrap_metal: 3 }
    state.credits = 200
    const gear = new Equipment(state)
    expect(gear.equip('salvage_tool').success).toBe(true)
    expect(gear.unequip('utility').success).toBe(true)
    expect(state.performance!.itemsAcquired).toEqual({})
    expect(state.performance!.itemsConsumed).toEqual({})
    expect(new ItemSale(state, items.scrap_metal).sell(2)).toBe(2)
    expect(state.performance!.itemsSold.scrap_metal).toBe(2)
    expect(state.performance!.currencyEarned['Item sales']).toBe(8)
    expect(new InventoryExpansion(state).purchase().success).toBe(true)
    expect(state.performance!.currencySpent['Locker expansion']).toBe(100)
    state.credits = 0
    expect(new InventoryExpansion(state).purchase().success).toBe(false)
    expect(state.performance!.currencySpent['Locker expansion']).toBe(100)
  })

  it('recovers provable legacy history and validates and clones persisted performance data', () => {
    const legacy = createInitialState(0)
    delete legacy.performance
    legacy.skills.scavenging.level = 3
    legacy.skills.scavenging.experience = 4
    legacy.questProgress!.acquiredItems.scrap_metal = 12
    legacy.activityMastery!.abandoned_alleyways = activities.abandoned_alleyways.masteryExperience * 3
    const restored = upgradePlayerState(legacy)
    expect(restored.performance!.recoveredHistory).toBe(true)
    expect(restored.performance!.trackedFrom).toBeNull()
    expect(restored.performance!.experienceBySkill.scavenging).toBe(4 + 21 + 46)
    expect(restored.performance!.itemsAcquired.scrap_metal).toBe(12)
    expect(restored.performance!.activitiesCompleted.abandoned_alleyways).toBe(3)
    const roundTrip = upgradePlayerState(JSON.parse(JSON.stringify(restored)))
    expect(roundTrip.performance).toEqual(restored.performance)
    roundTrip.performance!.itemsAcquired.scrap_metal = -1
    expect(restored.performance!.itemsAcquired.scrap_metal).toBe(12)
    expect(() => upgradePlayerState(roundTrip)).toThrow('Invalid saved performance statistics')
    const older = JSON.parse(JSON.stringify(restored))
    delete older.performance.trackedFrom
    expect(upgradePlayerState(older).performance!.trackedFrom).toBeNull()
    older.performance.trackedFrom = -1
    expect(() => upgradePlayerState(older)).toThrow('Invalid saved performance statistics')
  })

  it.each([
    [{ alloy_ingot: 1, circuit: 1 }, 50],
    [{ alloy_ingot: 2, circuit: 1 }, 4],
  ])('switches to mining on insufficient inputs or currency without partial spending', (inventory, balance) => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.inventory = { ...inventory }
    state.credits = balance
    state.activeActivityId = 'craft_salvage_tool'
    const summary = processElapsed(state, 60000, () => 1, 60000)
    expect(summary.interruption).toBe('resources-depleted')
    expect(summary.actionsCompleted).toBe(2)
    expect(summary.currencySpent).toBe(0)
    expect(summary.currencyGained).toBe(2)
    expect(summary.itemsConsumed).toEqual({})
    expect(summary.itemsAcquired).toEqual({})
    expect(state.inventory).toEqual(inventory)
    expect(state.credits).toBe(balance + 2)
    expect(state.skills.fabrication.experience).toBe(0)
    expect(state.activeActivityId).toBe('relay_chain')
  })

  it('can refine a full inventory using the space freed by inputs', () => {
    const state = createInitialState(0)
    state.inventoryCapacity = 1
    state.inventory = { scrap_metal: 4 }
    state.activeActivityId = 'smelt_scrap'
    const summary = processElapsed(state, 6000, () => 1, 6000)
    expect(summary.actionsCompleted).toBe(1)
    expect(state.inventory).toEqual({ alloy_ingot: 1 })
    expect(state.credits).toBe(50)
    expect(summary.interruption).toBe('resources-depleted')
  })

  it('rejects an expanding transaction when outputs would exceed storage', () => {
    const state = createInitialState(0)
    state.inventoryCapacity = 2
    state.inventory = { scrap_metal: 2, wire_bundle: 1 }
    expect(new Inventory(state).exchange(
      [{ itemId: 'scrap_metal', quantity: 1 }],
      [{ itemId: 'circuit', quantity: 2 }],
    )).toBe(false)
    expect(state.inventory).toEqual({ scrap_metal: 2, wire_bundle: 1 })
  })

  it('aggregates duplicate input requirements rather than spending a partial recipe', () => {
    const state = createInitialState(0)
    state.inventory = { scrap_metal: 3 }
    const inventory = new Inventory(state)
    const inputs = [{ itemId: 'scrap_metal', quantity: 2 }, { itemId: 'scrap_metal', quantity: 2 }]
    expect(inventory.hasInputs(inputs)).toBe(false)
    expect(inventory.exchange(inputs, [{ itemId: 'alloy_ingot', quantity: 1 }])).toBe(false)
    expect(state.inventory).toEqual({ scrap_metal: 3 })
  })

  it('gathers, refines, assembles electronics and fabricates a useful tool', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'abandoned_alleyways'
    processElapsed(state, 40000, () => 1, 40000)
    expect(state.inventory.scrap_metal).toBe(16)
    state.activeActivityId = 'smelt_scrap'
    processElapsed(state, 18000, () => 1, 58000)
    state.activeActivityId = 'reclaim_wire'
    processElapsed(state, 5000, () => 1, 63000)
    state.activeActivityId = 'assemble_circuit'
    processElapsed(state, 7000, () => 1, 70000)
    state.activeActivityId = 'craft_salvage_tool'
    processElapsed(state, 10000, () => 1, 80000)
    expect(state.inventory).toEqual({ scrap_metal: 1, salvage_tool: 1 })
    expect(new Equipment(state).equip('salvage_tool').success).toBe(true)
    expect(new ActivityModifiers().resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4500)
  })

  it('requires equipped tools for advanced recipes, not just ownership', () => {
    const state = createInitialState(0)
    state.skills.fabrication.level = 10
    state.inventory = { tempered_alloy: 2, control_module: 1, scrap_metal: 1, soldering_rig: 1 }
    state.activeActivityId = 'craft_precision_tool'
    const before = structuredClone(state.inventory)
    const summary = processElapsed(state, 16000, () => 1, 16000)
    expect(summary.interruption).toBe('requirements-unmet')
    expect(state.inventory).toEqual(before)
    expect(state.credits).toBe(50)
  })

  it('crafts the advanced array with its required equipped production tool', () => {
    const state = createInitialState(0)
    state.skills.fabrication.level = 10
    state.inventory = { tempered_alloy: 2, control_module: 1, scrap_metal: 1, soldering_rig: 1 }
    new Equipment(state).equip('soldering_rig')
    state.activeActivityId = 'craft_precision_tool'
    const summary = processElapsed(state, 14400, () => 1, 14400)
    expect(summary.actionsCompleted).toBe(1)
    expect(summary.currencySpent).toBe(15)
    expect(state.inventory.precision_tool).toBe(1)
    expect(state.equipment?.utility).toBe('soldering_rig')
    expect(state.skills.fabrication.level).toBe(10)
  })

  it('stops a partial advanced action if its required tool is unequipped', () => {
    const state = createInitialState(0)
    state.skills.fabrication.level = 10
    state.inventory = { tempered_alloy: 2, control_module: 1, scrap_metal: 1, soldering_rig: 1 }
    const equipment = new Equipment(state)
    equipment.equip('soldering_rig')
    state.activeActivityId = 'craft_precision_tool'
    processElapsed(state, 1000, () => 1, 1000)
    equipment.unequip('utility')
    const summary = processElapsed(state, 20000, () => 1, 21000)
    expect(summary.interruption).toBe('requirements-unmet')
    expect(state.inventory.precision_tool).toBeUndefined()
    expect(state.inventory.tempered_alloy).toBe(2)
    expect(state.credits).toBe(50)
  })

  it('rejects invalid recipe inputs and currency costs', () => {
    const activity = new ActivityDefinition('invalid_recipe', 'Invalid', '', 'refining', 1, 5000, 5, 3, [], [], 0, [],
      { items: [{ itemId: 'scrap_metal', quantity: -1 }], currency: -1 })
    expect(activity.validate()).toContain('invalid_recipe: input quantity must be a positive safe integer')
    expect(activity.validate()).toContain('invalid_recipe: currencyCost must be a non-negative safe integer')
  })

  it('produces identical online and offline consumption, mastery and stop outcomes', () => {
    const online = createInitialState(0)
    unlockCryptoMining(online)
    online.inventory = { alloy_ingot: 6, circuit: 3 }
    online.activeActivityId = 'craft_salvage_tool'
    online.activityMastery = { relay_chain: 300 }
    const offline = structuredClone(online)
    let actions = 0
    for (let now = 1000; now <= 60000; now += 1000) {
      actions += processElapsed(online, 1000, () => 1, now).actionsCompleted
    }
    const summary = processElapsed(offline, 60000, () => 1, 60000)
    expect(actions).toBe(4)
    expect(summary.actionsCompleted).toBe(4)
    expect(summary.itemsConsumed).toEqual({ alloy_ingot: 6, circuit: 3 })
    expect(summary.currencySpent).toBe(15)
    expect(summary.currencyGained).toBe(1)
    expect(summary.interruption).toBe('resources-depleted')
    expect(online).toEqual(offline)
  })
})

describe('automatic recovery activity', () => {
  it.each([
    [1, 'relay_chain'],
    [9, 'relay_chain'],
    [10, 'lattice_chain'],
    [24, 'lattice_chain'],
    [25, 'prism_chain'],
    [99, 'validate_chain_t7'],
  ])('selects the highest available blockchain at Crypto-mining level %i', (level, expected) => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.skills.crypto_mining.level = level
    state.skills.scavenging.level = 99
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    state.activeActivityId = 'craft_salvage_tool'
    processElapsed(state, 10000, () => 1, 10000)
    expect(state.activeActivityId).toBe(expected)
    expect(state.activityProgressMs).toBe(0)
    expect(state.inventory).toEqual({ salvage_tool: 1 })
    expect(state.credits).toBe(45)
  })

  it('uses only remaining time for mining after the final crafting action', () => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.skills.crypto_mining.level = 25
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    state.activeActivityId = 'craft_salvage_tool'
    const summary = processElapsed(state, 34000, () => 1, 34000)
    expect(summary.actionsCompleted).toBe(2)
    expect(summary.currencyGained).toBe(1)
    expect(summary.experienceGained).toBe(106)
    expect(summary.simulatedMs).toBe(34000)
    expect(state.activityMastery?.craft_salvage_tool).toBe(3)
    expect(state.activityMastery?.prism_chain).toBe(3)
    expect(state.activeActivityId).toBe('prism_chain')
    expect(state.activityProgressMs).toBe(0)
    expect(summary.interruptionMessage).toContain('Automatically switched to Prism Chain')
  })

  it('discards unfinished crafting progress rather than transferring it to mining', () => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.activeActivityId = 'craft_salvage_tool'
    state.activityProgressMs = 9999
    processElapsed(state, 29999, () => 1, 29999)
    expect(state.activeActivityId).toBe('relay_chain')
    expect(state.activityProgressMs).toBe(29999)
    expect(state.credits).toBe(50)
    expect(state.skills.fabrication.experience).toBe(0)
    expect(processElapsed(state, 1, () => 1, 30000).currencyGained).toBe(1)
  })

  it('does not restart idle players or divert inventory-full interruptions', () => {
    const idle = createInitialState(0)
    idle.activeActivityId = null
    processElapsed(idle, 60000, () => 1, 60000)
    expect(idle.activeActivityId).toBeNull()
    expect(idle.credits).toBe(50)
    const full = createInitialState(0)
    full.activeActivityId = 'abandoned_alleyways'
    full.inventoryCapacity = 1
    full.inventory = { scrap_metal: Inventory.stackLimit }
    const summary = processElapsed(full, 60000, () => 1, 60000)
    expect(summary.interruption).toBe('inventory-full')
    expect(full.activeActivityId).toBeNull()
    expect(summary.currencyGained).toBe(5)
    expect(summary.questsCompleted).toEqual(['salvage_sweep'])
  })

  it('preserves mining selection and partial progress across save upgrades', () => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.skills.crypto_mining.level = 10
    state.activeActivityId = 'craft_salvage_tool'
    processElapsed(state, 5000, () => 1, 5000)
    const saved = upgradePlayerState(JSON.parse(JSON.stringify(state)))
    expect(saved.activeActivityId).toBe('lattice_chain')
    expect(saved.activityProgressMs).toBe(5000)
    expect(processElapsed(saved, 22000, () => 1, 27000).currencyGained).toBe(1)
  })

  it('can recover with an empty wallet and full storage', () => {
    const state = createInitialState(0)
    state.credits = 0
    state.skills.crypto_mining.level = 25
    state.inventoryCapacity = 1
    state.inventory = { scrap_metal: Inventory.stackLimit }
    state.activeActivityId = 'craft_salvage_tool'
    const summary = processElapsed(state, 24000, () => 1, 24000)
    expect(state.activeActivityId).toBe('prism_chain')
    expect(state.credits).toBe(11)
    expect(state.inventory.scrap_metal).toBe(Inventory.stackLimit)
    expect(summary.currencyGained).toBe(11)
    expect(summary.questsCompleted).toEqual(['salvage_sweep', 'relay_lifeline'])
  })

  it('keeps the offline cap shared between the original activity and mining', () => {
    const state = createInitialState(0)
    unlockCryptoMining(state)
    state.skills.crypto_mining.level = 25
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    state.activeActivityId = 'craft_salvage_tool'
    const summary = processElapsed(state, 48 * 3600000, () => 1, 48 * 3600000)
    expect(summary.simulatedMs).toBe(24 * 3600000)
    expect(summary.currencyGained).toBe(3599)
    expect(summary.itemsAcquired).toEqual({ salvage_tool: 1 })
    expect(state.activityProgressMs).toBe(14000)
  })

  it('reports when no currently completable recovery activity exists', () => {
    const state = createInitialState(0)
    delete state.skills.crypto_mining
    state.activeActivityId = 'craft_salvage_tool'
    const summary = processElapsed(state, 60000, () => 1, 60000)
    expect(state.activeActivityId).toBeNull()
    expect(summary.currencyGained).toBe(0)
    expect(summary.interruptionMessage).toContain('No Crypto-mining activity is currently available')
  })
})

describe('equipment', () => {
  it('moves tools between inventory and a slot without duplication and stacks mastery', () => {
    const state = createInitialState(0)
    state.skills.fabrication.level = 5
    state.inventory = { salvage_tool: 1, soldering_rig: 1 }
    state.activityMastery = { relay_chain: 300 }
    const equipment = new Equipment(state)
    expect(equipment.equip('salvage_tool').success).toBe(true)
    expect(state.inventory.salvage_tool).toBeUndefined()
    expect(new ActivityModifiers().resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4450)
    expect(equipment.equip('soldering_rig').success).toBe(true)
    expect(state.inventory.salvage_tool).toBe(1)
    expect(state.inventory.soldering_rig).toBeUndefined()
    expect(state.equipment?.utility).toBe('soldering_rig')
    expect(new ActivityModifiers().resolveDuration(activities.assemble_circuit, state).durationMs).toBe(5880)
    expect(equipment.unequip('utility').success).toBe(true)
    expect(state.inventory.soldering_rig).toBe(1)
    expect(state.equipment?.utility).toBeUndefined()
  })

  it('rejects tools that are unowned, non-equipment or level-locked', () => {
    const state = createInitialState(0)
    const equipment = new Equipment(state)
    expect(equipment.equip('salvage_tool').success).toBe(false)
    state.inventory = { scrap_metal: 1, soldering_rig: 1 }
    expect(equipment.equip('scrap_metal').success).toBe(false)
    expect(equipment.equip('soldering_rig').success).toBe(false)
    expect(state.inventory).toEqual({ scrap_metal: 1, soldering_rig: 1 })
  })

  it('retains equipped gear when unequipping would overflow inventory', () => {
    const state = createInitialState(0)
    state.inventory = { salvage_tool: 1 }
    const equipment = new Equipment(state)
    equipment.equip('salvage_tool')
    state.inventoryCapacity = 1
    state.inventory.scrap_metal = Inventory.stackLimit
    expect(equipment.unequip('utility').success).toBe(false)
    expect(state.equipment?.utility).toBe('salvage_tool')
    expect(state.inventory.salvage_tool).toBeUndefined()
  })

  it('upgrades old saves and round-trips production skills, equipment and mastery', () => {
    const legacy = createInitialState(0)
    delete legacy.skills.refining
    delete legacy.skills.electronics
    delete legacy.skills.fabrication
    delete legacy.equipment
    const upgraded = upgradePlayerState(legacy)
    expect(upgraded.skills.refining.level).toBe(1)
    expect(upgraded.skills.electronics.level).toBe(1)
    expect(upgraded.skills.fabrication.level).toBe(1)
    expect(upgraded.equipment).toEqual({})
    upgraded.inventory = { salvage_tool: 1 }
    new Equipment(upgraded).equip('salvage_tool')
    const loaded = upgradePlayerState(JSON.parse(JSON.stringify(upgraded)))
    expect(loaded).toEqual(upgraded)
    expect(new ActivityModifiers().resolveDuration(activities.abandoned_alleyways, loaded).durationMs).toBe(4500)
  })

  it('rejects invalid saved equipment rather than silently granting or removing tools', () => {
    const state = createInitialState(0)
    state.equipment = { utility: 'scrap_metal' }
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved equipment')
    state.equipment = { utility: 'precision_tool' }
    expect(() => upgradePlayerState(state)).toThrow('Saved equipment requirements are not met')
  })
})
