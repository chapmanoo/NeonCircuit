import { describe, expect, it } from 'vitest'
import { activities } from '../content/activities'
import { createInitialState, processElapsed } from '../engine/progression'
import { ActivityDefinition } from './Activity'
import { ActivitySupplyEstimate } from './ActivitySupplyEstimate'
import { QuestJournal } from './QuestJournal'

const estimate = new ActivitySupplyEstimate()

describe('ActivitySupplyEstimate', () => {
  it('uses the limiting material and currency, current speed, and partial progress', () => {
    const state = createInitialState(0)
    state.inventory = { alloy_ingot: 10, circuit: 6 }
    state.credits = 12
    state.activityProgressMs = 2500
    expect(estimate.estimate(activities.craft_salvage_tool, state)).toEqual({ actions: 2, remainingMs: 17500 })
    state.equipment = { utility: 'soldering_rig' }
    expect(estimate.estimate(activities.craft_salvage_tool, state)).toEqual({ actions: 2, remainingMs: 15500 })
    state.activityProgressMs = 10000
    expect(estimate.estimate(activities.craft_salvage_tool, state)).toEqual({ actions: 2, remainingMs: 9000 })
    state.credits = 4
    expect(estimate.estimate(activities.craft_salvage_tool, state)).toEqual({ actions: 0, remainingMs: 0 })
  })

  it('counts guaranteed input and currency returns, including duplicate inputs', () => {
    const state = createInitialState(0)
    state.inventory = { scrap_metal: 10 }
    state.credits = 9
    const activity = new ActivityDefinition('test', 'Test', '', 'refining', 1, 1000, 0, 0,
      [{ itemId: 'scrap_metal', quantity: 1 }], [], 2, [],
      { items: [{ itemId: 'scrap_metal', quantity: 2 }, { itemId: 'scrap_metal', quantity: 1 }], currency: 3 })
    expect(estimate.estimate(activity, state)).toEqual({ actions: 4, remainingMs: 4000 })
  })

  it('distinguishes sustainable inputs from activities with no predictable costs', () => {
    const state = createInitialState(0)
    state.inventory = { scrap_metal: 1 }
    const sustainable = new ActivityDefinition('test', 'Test', '', 'refining', 1, 1000, 0, 0,
      [{ itemId: 'scrap_metal', quantity: 1 }], [], 0, [], { items: [{ itemId: 'scrap_metal', quantity: 1 }] })
    expect(estimate.estimate(sustainable, state)).toEqual({ actions: Infinity, remainingMs: Infinity })
    state.inventory = {}
    expect(estimate.estimate(sustainable, state)).toEqual({ actions: 0, remainingMs: 0 })
    expect(estimate.estimate(activities.abandoned_alleyways, state)).toBeNull()
    expect(estimate.estimate(activities.battle_enemy_tech_t0, state)).toBeNull()
  })

  it('matches resource exhaustion in the simulation when conditions stay fixed', () => {
    const state = createInitialState(0)
    state.questProgress!.acquiredItems.scrap_metal = 24
    new QuestJournal(state).update()
    state.credits = 50
    state.activeActivityId = 'smelt_scrap'
    state.inventory = { scrap_metal: 12 }
    state.activityProgressMs = 2000
    const result = estimate.estimate(activities.smelt_scrap, state)
    expect(result).toEqual({ actions: 3, remainingMs: 16000 })
    const summary = processElapsed(state, result!.remainingMs, () => 1, result!.remainingMs)
    expect(summary.actionsCompleted).toBe(3)
    expect(summary.interruption).toBe('resources-depleted')
    expect(state.activeActivityId).toBe('relay_chain')
  })

  it('accounts for the remaining boost window when predicting supply exhaustion', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'smelt_scrap'
    state.inventory = { scrap_metal: 12 }
    state.activityProgressMs = 2000
    state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 0, activeUntil: 3000 }
    const result = estimate.estimate(activities.smelt_scrap, state, 0)
    expect(result).toEqual({ actions: 3, remainingMs: 13000 })
    const summary = processElapsed(state, result!.remainingMs, () => 1, 13000)
    expect(summary.actionsCompleted).toBe(3)
    expect(summary.interruption).toBe('resources-depleted')
  })
})
