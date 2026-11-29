import { describe, expect, it } from 'vitest'
import { createInitialState, processElapsed, upgradePlayerState } from '../engine/progression'
import { activities } from '../content/activities'
import { ActivityModifiers } from './ActivityModifiers'
import { Equipment } from './Equipment'
import { CombatSimulation } from './CombatSimulation'
import { QuestJournal } from './QuestJournal'
import { SkillProgression } from './SkillProgression'
import { questRegistry, validateQuests } from '../content/quests'
import { SkillUnlocks } from './SkillUnlocks'
import type { PlayerState } from '../engine/types'

function run(state: PlayerState, id: string, count: number) {
  state.activeActivityId = id
  state.activityProgressMs = 0
  const duration = new ActivityModifiers().resolveDuration(activities[id], state).durationMs * count
  const summary = processElapsed(state, duration, () => 0.99, state.lastUpdatedAt + duration)
  expect(summary.actionsCompleted).toBe(count)
}

function prepare() {
  const state = createInitialState(0)
  run(state, 'abandoned_alleyways', 12)
  run(state, 'smelt_scrap', 3)
  run(state, 'reclaim_wire', 1)
  run(state, 'assemble_circuit', 1)
  run(state, 'craft_salvage_tool', 1)
  expect(new Equipment(state).equip('salvage_tool').success).toBe(true)
  run(state, 'salvage_run_t0', 3)
  run(state, 'extract_ore_t0', 2)
  run(state, 'harvest_data_t0', 2)
  run(state, 'grow_culture_t0', 2)
  run(state, 'refine_alloy_t0', 4)
  run(state, 'assemble_tier_circuit_t0', 2)
  run(state, 'fabricate_melee_t0', 1)
  run(state, 'fabricate_armour_t0', 1)
  expect(new Equipment(state).equip('weapon_melee_t0').success).toBe(true)
  expect(new Equipment(state).equip('armour_t0').success).toBe(true)
  run(state, 'make_medicine_t0', 3)
  run(state, 'make_overclock_t0', 1)
  state.activeActivityId = null
  state.combat!.healingItemId = 'medicine_t0'
  state.combat!.pharmaceuticalId = 'overclock_t0'
  state.combat!.healingThresholdPercent = 70
  new QuestJournal(state).update()
  return state
}

describe('fixer contracts', () => {
  it('keeps the complete opening production route reachable through skill unlocks', () => {
    const state = createInitialState(0)
    const unlocks = new SkillUnlocks(state)
    const runUnlocked = (id: string, count: number) => {
      expect(unlocks.isUnlocked(activities[id].skillId), id).toBe(true)
      run(state, id, count)
    }
    runUnlocked('abandoned_alleyways', 12)
    expect(unlocks.isUnlocked('electronics')).toBe(false)
    runUnlocked('smelt_scrap', 3)
    runUnlocked('reclaim_wire', 1)
    runUnlocked('assemble_circuit', 1)
    runUnlocked('craft_salvage_tool', 1)
    expect(new Equipment(state).equip('salvage_tool').success).toBe(true)
    new QuestJournal(state).update()
    for (const id of ['extraction', 'data_mining', 'biocultivation']) expect(unlocks.isUnlocked(id)).toBe(true)
  })

  it('guides an achievable gathering-to-combat route and retains spent ingredient milestones', () => {
    const state = prepare()
    expect(validateQuests()).toEqual([])
    expect(state.questProgress!.completedIds).toContain('combat_ready')
    expect(state.inventory.alloy_ingot ?? 0).toBe(0)
    expect(new QuestJournal(state).progress('wire_the_bench', 'alloy')).toBe(3)
    expect(new QuestJournal(state).progress('district_supplies', 'culture')).toBe(8)
    expect(new QuestJournal(state).status(questRegistry.get('first_breach')!)).toBe('available')
    expect(state.questProgress!.completedIds).not.toContain('first_breach')
    expect(new SkillUnlocks(state).isUnlocked('programming')).toBe(false)
    expect(new QuestJournal(state).status(questRegistry.get('specialist_programming')!)).toBe('locked')
    state.activeActivityId = 'battle_enemy_ballistic_t0'
    const victory = processElapsed(state, 10000, () => 0, 200000)
    expect(victory.actionsCompleted).toBeGreaterThan(0)
    expect(state.questProgress!.completedIds).toContain('first_breach')
    const unlocks = new SkillUnlocks(state)
    for (const id of ['procurement', 'programming', 'cybernetics', 'robotics', 'hacking', 'infiltration', 'streetwise', 'operations', 'automation']) {
      expect(unlocks.isUnlocked(id)).toBe(true)
      expect(new QuestJournal(state).status(questRegistry.get(`specialist_${id}`)!)).toBe('available')
    }
    state.inventory.data_t0 = 2
    state.inventory.circuit_t0 = 1
    run(state, 'write_software_t0', 1)
    expect(state.questProgress!.completedIds).toContain('specialist_programming')
    state.inventory = {}
    state.equipment = {}
    new QuestJournal(state).update()
    expect(state.questProgress!.completedIds).toContain('combat_ready')
  })

  it('requires simultaneous stocked preparation, not separate past equipment and settings', () => {
    const state = prepare()
    state.questProgress!.completedIds = state.questProgress!.completedIds.filter((id) => id !== 'combat_ready')
    state.questProgress!.objectives.combat_ready = {}
    state.inventory.medicine_t0 = 0
    new QuestJournal(state).update()
    expect(new QuestJournal(state).progress('combat_ready', 'ready')).toBe(0)
    state.inventory.medicine_t0 = 6
    state.combat!.health = 30
    new QuestJournal(state).update()
    expect(new QuestJournal(state).progress('combat_ready', 'ready')).toBe(0)
    state.combat!.health = 100
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 0, charges: 0 }
    new QuestJournal(state).update()
    expect(new QuestJournal(state).progress('combat_ready', 'ready')).toBe(0)
    state.inventory.ammo_t0 = 8
    new QuestJournal(state).update()
    expect(new QuestJournal(state).progress('combat_ready', 'ready')).toBe(1)
  })

  it('offers optional ballistic and tech fabrication contracts after the melee loadout', () => {
    const state = prepare()
    const journal = new QuestJournal(state)
    expect(journal.status(questRegistry.get('ballistic_blueprint')!)).toBe('available')
    expect(journal.status(questRegistry.get('tech_blueprint')!)).toBe('available')

    state.inventory.alloy_t0 = 3
    state.inventory.circuit_t0 = 5
    run(state, 'fabricate_ballistic_t0', 1)
    run(state, 'fabricate_tech_t0', 1)

    expect(state.questProgress!.completedIds).toContain('ballistic_blueprint')
    expect(state.questProgress!.completedIds).toContain('tech_blueprint')
  })

  it('credits legacy action history and preserves isolated save round trips and reset defaults', () => {
    const state = prepare()
    const saved = JSON.parse(JSON.stringify(state)) as PlayerState
    const restored = upgradePlayerState(saved)
    expect(restored.questProgress).toEqual(state.questProgress)
    restored.questProgress!.completedIds.push('relay_lifeline')
    expect(saved.questProgress!.completedIds).not.toContain('relay_lifeline')
    delete saved.questProgress
    const legacy = upgradePlayerState(saved)
    expect(legacy.questProgress!.completedIds).toContain('wire_the_bench')
    expect(legacy.questProgress!.completedIds).toContain('combat_ready')
    expect(createInitialState(0).questProgress!.completedIds).toEqual([])
    const malformed = JSON.parse(JSON.stringify(state)) as PlayerState
    malformed.questProgress!.objectives.combat_ready.ready = -1
    expect(() => upgradePlayerState(malformed)).toThrow(/contract progress/i)
  })

  it('gives identical offline/online progress and never counts mining as a combat victory', () => {
    const offline = createInitialState(0)
    offline.activeActivityId = 'abandoned_alleyways'
    const online = createInitialState(0)
    online.activeActivityId = 'abandoned_alleyways'
    processElapsed(offline, 60000, () => 0.99, 60000)
    for (let i = 0; i < 60; i++) processElapsed(online, 1000, () => 0.99, (i + 1) * 1000)
    expect(online.questProgress).toEqual(offline.questProgress)
    expect(offline.questProgress!.completedIds).toContain('salvage_sweep')
    const chain = Object.values(activities).find((activity) => activity.skillId === 'crypto_mining' && activity.requiredLevel === 1)!
    run(offline, chain.id, 1)
    expect(offline.questProgress!.completedIds).toContain('relay_lifeline')
    expect(new QuestJournal(offline).progress('first_breach', 'victory')).toBe(0)
    offline.activeActivityId = 'battle_enemy_ballistic_t0'
    processElapsed(offline, 2000, () => 0.99, 100000)
    expect(new QuestJournal(offline).progress('first_breach', 'victory')).toBe(0)
  })

  it('pays currency and related XP once, including across save reloads', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'abandoned_alleyways'
    const summary = processElapsed(state, 60000, () => 0.99, 60000)
    expect(summary.questsCompleted).toEqual(['salvage_sweep'])
    expect(summary.petsAcquired).toEqual(['green_slime'])
    expect(summary.currencyGained).toBe(5)
    expect(summary.experienceGained).toBe(12 * 8 + 12)
    expect(summary.skillExperienceGained?.scavenging).toBe(108)
    expect(state.credits).toBe(55)
    const loaded = upgradePlayerState(JSON.parse(JSON.stringify(state)))
    loaded.activeActivityId = null
    const repeat = processElapsed(loaded, 60000, () => 0.99, 120000)
    expect(loaded.credits).toBe(55)
    expect(repeat.currencyGained).toBe(0)
    expect(repeat.experienceGained).toBe(0)
    expect(repeat.questsCompleted).toBeUndefined()
    expect(repeat.petsAcquired).toBeUndefined()
  })

  it.each([98, 99])('includes mastery-converted contract XP in summaries at level %i', (level) => {
    const state = createInitialState(0)
    state.activeActivityId = null
    state.questProgress!.acquiredItems.scrap_metal = 24
    state.skills.scavenging = {
      level,
      experience: level === 98 ? SkillProgression.experienceRequired(98) - 1 : 0,
      mastery: 50,
    }
    const summary = processElapsed(state, 0, () => 0.99, 0)
    expect(summary.questsCompleted).toContain('salvage_sweep')
    expect(summary.experienceGained).toBe(12)
    expect(summary.skillExperienceGained?.scavenging).toBe(12)
    expect(state.skills.scavenging.mastery).toBe(level === 98 ? 61 : 62)
  })

  it('backfills pets from archived contracts without replaying payouts or changing existing pet state', () => {
    const saved = createInitialState(0)
    saved.questProgress = {
      acquiredItems: { scrap_metal: 24 },
      objectives: { salvage_sweep: { scrap: 24 } },
      completedIds: ['salvage_sweep'],
    }
    saved.activeActivityId = null
    delete saved.pets
    const before = structuredClone(saved)
    const loaded = upgradePlayerState(saved)
    expect(loaded.pets!.ownedIds).toEqual(['green_slime'])
    expect(loaded.pets!.progress.green_slime).toEqual({ level: 1, experience: 0 })
    expect(loaded.pets!.fedUntil.green_slime).toBeGreaterThan(Date.now())
    expect(loaded.credits).toBe(before.credits)
    expect(loaded.skills).toEqual(before.skills)
    expect(loaded.questProgress).toEqual(before.questProgress)
    expect(saved).toEqual(before)

    loaded.pets!.activeId = 'green_slime'
    loaded.pets!.feedItemIds.green_slime = 'scrap_metal'
    loaded.pets!.progress.green_slime = { level: 99, experience: 0 }
    loaded.pets!.palettes.green_slime = 'golden'
    const upgraded = upgradePlayerState(loaded)
    expect(upgraded.secretDiscoveries).toContain('golden_palette:green_slime')
    expect(upgradePlayerState(upgraded)).toEqual(upgraded)
    const repeat = processElapsed(upgraded, 0, () => 0.99, upgraded.lastUpdatedAt)
    expect(repeat.currencyGained).toBe(0)
    expect(repeat.experienceGained).toBe(0)
    expect(repeat.petsAcquired).toBeUndefined()
  })

  it('pays first-breach weapon XP to the actual loadout and preserves reward-boundary combat parity', () => {
    const offline = prepare()
    offline.equipment!.weapon = 'weapon_ballistic_t0'
    offline.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 0, charges: 0 }
    offline.inventory.ammo_t0 = 20
    offline.activeActivityId = 'battle_enemy_tech_t0'
    const online = upgradePlayerState(JSON.parse(JSON.stringify(offline)))
    const start = offline.lastUpdatedAt
    const summary = processElapsed(offline, 5000, () => 0, start + 5000)
    for (let i = 0; i < 20; i++) processElapsed(online, 250, () => 0, start + (i + 1) * 250)
    expect(online).toEqual(offline)
    expect(summary.questsCompleted).toContain('first_breach')
    expect(summary.currencyGained).toBe(15)
    expect(summary.skillExperienceGained!.ballistics! - offline.combat!.experienceBySkill!.ballistics!).toBe(35)
    expect(summary.skillExperienceGained?.close_quarters).toBeUndefined()
  })

  it('clears every district with real tier supplies and a Citadel victory while respecting skill caps', () => {
    const state = prepare()
    for (const skill of Object.values(state.skills)) { skill.level = 99; skill.experience = 0 }
    state.inventory = {}
    state.inventoryCapacity = 500
    run(state, 'salvage_run_t7', 3)
    run(state, 'extract_ore_t7', 2)
    run(state, 'refine_alloy_t7', 4)
    run(state, 'assemble_tier_circuit_t7', 2)
    run(state, 'fabricate_melee_t7', 1)
    run(state, 'fabricate_armour_t7', 1)
    expect(new Equipment(state).equip('weapon_melee_t7').success).toBe(true)
    expect(new Equipment(state).equip('armour_t7').success).toBe(true)
    for (let tier = 1; tier <= 7; tier++) {
      run(state, `grow_culture_t${tier}`, 3)
      run(state, `harvest_data_t${tier}`, 2)
      run(state, `make_medicine_t${tier}`, 5)
      run(state, `make_overclock_t${tier}`, 1)
    }
    state.activeActivityId = null
    state.combat!.healingItemId = 'medicine_t7'
    state.combat!.pharmaceuticalId = 'overclock_t7'
    expect(new CombatSimulation().rest(state).success).toBe(true)
    state.activeActivityId = 'battle_enemy_ballistic_t7'
    const summary = processElapsed(state, 20000, () => 0, state.lastUpdatedAt + 20000)
    expect(summary.actionsCompleted).toBeGreaterThan(0)
    expect(summary.questsCompleted).toContain('specialist_automation')
    expect(summary.currencyGained).toBe(300)
    for (let tier = 1; tier <= 7; tier++) expect(state.questProgress!.completedIds).toContain(`district_clearance_t${tier}`)
    expect(Object.values(state.skills).every((skill) => skill.experience === 0)).toBe(true)
    const wallet = state.credits
    new QuestJournal(state).update()
    expect(state.credits).toBe(wallet)
  })
})
