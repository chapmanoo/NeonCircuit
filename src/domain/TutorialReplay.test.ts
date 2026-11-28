import { describe, expect, it } from 'vitest'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import { TutorialReplay } from './TutorialReplay'

describe('tutorial replay', () => {
  it('starts practice counting after the introduction rather than counting work done while reading it', () => {
    const state = createInitialState(0)
    const replay = new TutorialReplay(state)
    replay.start()
    state.questProgress!.acquiredItems.scrap_metal = 24
    replay.begin()
    expect(replay.progress()).toBe(0)
    state.questProgress!.acquiredItems.scrap_metal += 24
    expect(replay.advance()).toBe(true)
  })

  it('requires new receipts for every step and restores the current practice baseline', () => {
    const state = createInitialState(0)
    state.questProgress!.acquiredItems = { scrap_metal: 100, alloy_ingot: 10, wire_bundle: 10 }
    const replay = new TutorialReplay(state)
    replay.start()
    expect(replay.progress()).toBe(0)
    state.questProgress!.acquiredItems.scrap_metal += 23
    expect(replay.advance()).toBe(false)
    state.questProgress!.acquiredItems.scrap_metal++
    expect(replay.advance()).toBe(true)
    expect(replay.current()?.objective.id).toBe('alloy')
    expect(replay.progress()).toBe(0)
    state.questProgress!.acquiredItems.alloy_ingot += 3
    expect(replay.advance()).toBe(true)
    expect(replay.current()?.objective.id).toBe('wire')
    expect(replay.progress()).toBe(0)
    const restored = upgradePlayerState(structuredClone(state))
    expect(restored.tutorial?.replay).toEqual(state.tutorial?.replay)
    expect(restored.tutorial?.fieldGuideUnlocked).toBe(true)
    expect(restored.tutorial?.replay?.acquiredItems).not.toBe(state.tutorial?.replay?.acquiredItems)
  })

  it('does not count gear already equipped until the equipment action is confirmed', () => {
    const state = createInitialState(0)
    state.equipment = { utility: 'salvage_tool' }
    const replay = new TutorialReplay(state)
    replay.start()
    state.tutorial!.replay!.objectiveIndex = 5
    expect(replay.progress()).toBe(0)
    replay.confirmEquipment('soldering_rig')
    expect(replay.progress()).toBe(0)
    replay.confirmEquipment('salvage_tool')
    expect(replay.progress()).toBe(1)
    expect(replay.advance()).toBe(true)
    expect(replay.current()).toBeUndefined()
  })

  it('rejects corrupt replay indices and counts', () => {
    const valid = { objectiveIndex: 0, acquiredItems: { scrap_metal: 1 }, equipmentConfirmed: false }
    expect(() => TutorialReplay.restore({ ...valid, objectiveIndex: 7 })).toThrow('Invalid saved tutorial replay')
    expect(() => TutorialReplay.restore({ ...valid, acquiredItems: { scrap_metal: -1 } })).toThrow('Invalid saved tutorial replay')
    const state = createInitialState(0)
    state.tutorial!.replay = { ...valid, acquiredItems: { scrap_metal: 5 } }
    state.tutorial!.fieldGuideUnlocked = true
    expect(() => upgradePlayerState(state)).toThrow('Invalid saved tutorial replay history')
  })
})
