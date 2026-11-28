import { describe, expect, it } from 'vitest'
import { ActivitySupplyRecovery } from './ActivitySupplyRecovery'
import { ActivityDefinition } from './Activity'
import { activities } from '../content/activities'
import { createInitialState } from '../engine/progression'

describe('activity supply recovery', () => {
  it('gathers enough inputs for the missing output batch, then resumes the original recipe', () => {
    const state = createInitialState(0)
    state.inventory = { circuit: 1 }
    const recovery = new ActivitySupplyRecovery()
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      kind: 'activity', activity: { id: 'abandoned_alleyways' },
      resource: { kind: 'item', itemId: 'scrap_metal', quantity: 8 },
    })
    state.inventory.scrap_metal = 6
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      activity: { id: 'abandoned_alleyways' }, resource: { quantity: 8 },
    })
    state.inventory.scrap_metal = 8
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      activity: { id: 'smelt_scrap' }, resource: { itemId: 'alloy_ingot', quantity: 2 },
    })
    state.inventory.alloy_ingot = 1
    state.inventory.scrap_metal = 4
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      activity: { id: 'smelt_scrap' }, resource: { quantity: 2 },
    })
    state.inventory.alloy_ingot = 2
    expect(recovery.next(activities.craft_salvage_tool, state)).toBeNull()
  })

  it('traces nested circuit inputs and selects guaranteed wire recovery rather than rare drops', () => {
    const state = createInitialState(0)
    state.inventory = { alloy_ingot: 2, scrap_metal: 3 }
    const recovery = new ActivitySupplyRecovery()
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      activity: { id: 'reclaim_wire' }, resource: { itemId: 'wire_bundle', quantity: 2 },
    })
    state.inventory.wire_bundle = 2
    expect(recovery.next(activities.craft_salvage_tool, state)).toMatchObject({
      activity: { id: 'assemble_circuit' }, resource: { itemId: 'circuit', quantity: 1 },
    })
  })

  it('skips locked sources and reports cyclic supply paths instead of looping', () => {
    const state = createInitialState(0)
    const consumer = activities.smelt_scrap
    const locked = new ActivityDefinition('locked', 'Locked source', '', 'scavenging', 99, 1000, 1, 1,
      [{ itemId: 'scrap_metal', quantity: 8 }])
    const available = activities.abandoned_alleyways
    expect(new ActivitySupplyRecovery([locked, available]).next(consumer, state)).toMatchObject({
      kind: 'activity', activity: { id: available.id },
    })
    const cyclic = new ActivityDefinition('cyclic', 'Cyclic source', '', 'refining', 1, 1000, 1, 1,
      [{ itemId: 'scrap_metal', quantity: 4 }], [], 0, [], { items: [{ itemId: 'alloy_ingot', quantity: 1 }] })
    expect(new ActivitySupplyRecovery([consumer, cyclic]).next(consumer, state)).toMatchObject({
      kind: 'blocked', message: expect.stringContaining('No usable guaranteed source'),
    })
  })

  it('uses a free income activity when a recipe has materials but insufficient currency', () => {
    const state = createInitialState(0)
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    state.credits = 4
    expect(new ActivitySupplyRecovery().next(activities.craft_salvage_tool, state)).toMatchObject({
      kind: 'activity', activity: { id: 'relay_chain' }, resource: { kind: 'currency', quantity: 5 },
    })
  })
})
