import { describe, expect, it, vi } from 'vitest'
import { ContentRegistry } from './ContentRegistry'
import { PetCollection } from './PetCollection'
import { PetDefinition } from './Pet'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import { GameSimulation } from '../engine/GameSimulation'
import { ActivityModifiers } from './ActivityModifiers'
import { activities } from '../content/activities'
import { itemRegistry } from '../content/items'
import { PetProgression } from './PetProgression'
import { GearRental } from './GearRental'
import { petRegistry } from '../content/pets'
import type { SimulationSummary } from '../engine/types'

const fixturePet = new PetDefinition('fixture_pet', 'Fixture Companion', 'Test-only definition.',
  { kind: 'fixed', itemId: 'scrap_metal' }, 1, 1000, [{ skillId: 'scavenging', durationReductionPercent: 10 }],
  { requiredLevel: 2, price: 20 })
const catalogue = new ContentRegistry([fixturePet])

function summary(): SimulationSummary {
  return {
    elapsedMs: 0, simulatedMs: 0, actionsCompleted: 0, experienceGained: 0,
    currencyGained: 0, currencySpent: 0, itemsAcquired: {}, itemsConsumed: {},
    interruption: 'none', interruptionMessage: null,
  }
}

describe('market companions', () => {
  const roster = [
    { id: 'gutter_rat', food: 'culture_t0', hours: 2, skills: ['scavenging', 'procurement'], source: { kind: 'district-offer', districtId: 'undercity' } },
    { id: 'rivet_beetle', food: 'ore_t1', hours: 3, skills: ['extraction', 'refining'], source: { kind: 'district-offer', districtId: 'rust_district' } },
    { id: 'glimmer_gecko', food: 'culture_t2', hours: 2, skills: ['data_mining', 'streetwise'], source: { kind: 'district-offer', districtId: 'neon_quarter' } },
    { id: 'courier_raccoon', food: 'culture_t3', hours: 3, skills: ['fabrication', 'operations'], source: { kind: 'district-offer', districtId: 'sprawl' } },
    { id: 'proxy_owl', food: 'energy_t4', hours: 4, skills: ['programming', 'hacking'], source: { kind: 'district-offer', districtId: 'corporate_sector' } },
    { id: 'bloom_axolotl', food: 'culture_t5', hours: 2, skills: ['biocultivation', 'pharmacology'], source: { kind: 'district-offer', districtId: 'biotech_district' } },
    { id: 'static_moth', food: 'energy_t6', hours: 4, skills: ['electronics', 'cybernetics'], source: { kind: 'district-offer', districtId: 'dead_grid' } },
    { id: 'crown_fox', food: 'culture_t7', hours: 4, skills: ['robotics', 'infiltration'], source: { kind: 'district-offer', districtId: 'citadel' } },
    { id: 'pocket_pangolin', food: 'culture_t0', hours: 2, skills: ['procurement', 'data_mining'], source: { kind: 'passive' } },
  ]

  it('adds exactly nine market-only companions with distinct boost pairs', () => {
    const market = petRegistry.all().filter((pet) => pet.marketSource)
    expect(market.map((pet) => pet.id)).toEqual(roster.map((entry) => entry.id))
    expect(new Set(market.map((pet) => pet.modifiers.map((modifier) => modifier.skillId).sort().join())).size).toBe(9)
    for (const pet of market) {
      expect(pet.procurementOffer, pet.id).toBeUndefined()
      expect(pet.activityDropChance, pet.id).toBeUndefined()
      expect(pet.mergeFrom, pet.id).toEqual([])
      expect(petRegistry.get('prismatic_slime')!.mergeFrom).not.toContain(pet.id)
    }
  })

  it.each(roster)('feeds, boosts and gilds $id like the existing companions', ({ id, food, hours, skills, source }) => {
    const pet = petRegistry.get(id)!
    expect(pet.marketSource).toEqual(source)
    expect(pet.feedPolicy).toEqual({ kind: 'fixed', itemId: food })
    expect(pet.feedIntervalMs).toBe(hours * 3_600_000)
    expect(pet.modifiers.map((modifier) => [modifier.skillId, modifier.durationReductionPercent])).toEqual(skills.map((skill) => [skill, 3]))
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    expect(collection.purchase(id, 0).success).toBe(false)
    expect(collection.acquire(id, 0)).toBe(true)
    expect(collection.acquire(id, 0)).toBe(false)
    expect(collection.modifiers(skills[0], 1)[0].durationReductionPercent).toBe(3)
    collection.activate(id, 1)
    expect(collection.modifiers(skills[0], 1)[0].durationReductionPercent).toBe(6)
    collection.activate(null, 2)
    state.pets!.progress[id].level = PetProgression.maximumLevel
    expect(collection.setPalette(id, 'golden').success).toBe(true)
    expect(state.secretDiscoveries).toContain(`golden_palette:${id}`)
    const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)) as typeof state)
    expect(restored.pets!.palettes[id]).toBe('golden')
    expect(restored.secretDiscoveries).toContain(`golden_palette:${id}`)
  })

  it('never awards market companions from ordinary activity drops', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    const result = summary()
    collection.rollActivityDrops([], () => 0, 0, result)
    expect(state.pets!.ownedIds.filter((id) => petRegistry.get(id)?.marketSource)).toEqual([])
  })
})

describe('PetCollection', () => {
  it.each([
    { id: 'nova_ferret', level: 10, price: 5_000, food: 'culture_t0', hours: 1, skills: ['scavenging', 'infiltration'] },
    { id: 'cockatiel', level: 25, price: 15_000, food: 'culture_t0', hours: 2, skills: ['procurement', 'streetwise'] },
    { id: 'neko_01', level: 40, price: 35_000, food: 'wire_bundle', hours: 4, skills: ['electronics', 'robotics'] },
  ])('procures $id once and shares XP, feeding, bonuses and cosmetic rules', ({ id, level, price, food, hours, skills }) => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    const interval = hours * 3_600_000
    state.credits = price
    state.skills.procurement.level = level - 1
    expect(collection.purchase(id, 0).success).toBe(false)
    expect(state.pets!.ownedIds).toEqual([])
    state.skills.procurement.level = level
    state.credits = price - 1
    expect(collection.purchase(id, 0).success).toBe(false)
    state.credits = price
    expect(collection.purchase(id, 0).success).toBe(true)
    expect(state.credits).toBe(0)
    state.credits = price
    expect(collection.purchase(id, 0).success).toBe(false)
    expect(state.credits).toBe(price)
    expect(collection.setFeedItem(id, 'scrap_metal', 0).success).toBe(false)
    expect(collection.setPalette(id, 'golden').success).toBe(false)
    expect(collection.feedItemId(id)).toBe(food)
    state.inventory[food] = 1
    state.inventory.scrap_metal = 2
    const paid = summary()
    collection.processDue(interval - 1, paid)
    expect(paid.itemsConsumed).toEqual({})
    collection.processDue(interval, paid)
    expect(paid.itemsConsumed).toEqual({ [food]: 1 })
    const upkeepXp = itemRegistry.get(food)!.baseValue * .1 * hours
    expect(collection.progress(id)?.experience).toBeCloseTo(upkeepXp)
    for (const skill of skills) expect(collection.modifiers(skill, interval)[0].durationReductionPercent).toBe(3)
    collection.processDue(2 * interval, paid)
    expect(collection.isFed(id, 2 * interval)).toBe(false)
    expect(collection.progress(id)?.experience).toBeCloseTo(upkeepXp)
    expect(state.inventory.scrap_metal).toBe(2)
    expect(collection.activate(id, 2 * interval).success).toBe(true)
    const active = summary()
    state.inventory[food] = 2
    collection.processIdle(2 * interval, 4 * interval, active)
    expect(active.itemsConsumed).toEqual({})
    for (const skill of skills) expect(collection.modifiers(skill, 4 * interval)[0].durationReductionPercent).toBe(6)
    collection.awardPlayerExperience(9, active)
    expect(active.petExperienceGained).toEqual({ [id]: 2 })
    state.pets!.progress[id] = { level: 99, experience: 0 }
    for (const skill of skills) {
      expect(collection.modifiers(skill, 4 * interval)[0].durationReductionPercent).toBe(8)
    }
    const before = skills.map((skill) => collection.modifiers(skill, 4 * interval))
    expect(collection.setPalette(id, 'golden').success).toBe(true)
    expect(skills.map((skill) => collection.modifiers(skill, 4 * interval))).toEqual(before)
    expect(upgradePlayerState(state).pets!.palettes[id]).toBe('golden')
    expect(upgradePlayerState(state).secretDiscoveries).toContain(`golden_palette:${id}`)
    expect(collection.setPalette(id, 'base').success).toBe(true)
    expect(upgradePlayerState(state).secretDiscoveries).toContain(`golden_palette:${id}`)
    expect(collection.canMerge('prismatic_slime')).toBe(false)
  })

  it('feeds every colored slime from any selected stash item with the same appetite and XP rules', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    const slimes = petRegistry.get('prismatic_slime')!.mergeFrom.map((id) => petRegistry.get(id)!)
    state.inventory.wire_bundle = slimes.length
    for (const pet of slimes) {
      collection.acquire(pet.id, 0)
      expect(collection.setFeedItem(pet.id, 'wire_bundle', 0).success).toBe(true)
    }
    const paid = summary()
    collection.processIdle(0, 2 * 60 * 60 * 1000, paid)
    expect(paid.itemsConsumed).toEqual({ wire_bundle: slimes.length })
    for (const pet of slimes) {
      expect(collection.progress(pet.id)?.experience).toBeCloseTo(itemRegistry.get('wire_bundle')!.baseValue * .2)
      for (const effect of pet.modifiers) {
        expect(collection.modifiers(effect.skillId, 2 * 60 * 60 * 1000).find((source) => source.petId === pet.id)?.durationReductionPercent)
          .toBe(effect.durationReductionPercent)
      }
    }
  })

  it('levels fed inactive pets from player XP, retaining fractional XP and stopping when hungry', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    collection.acquire('green_slime', 0)
    state.inventory.scrap_metal = 1
    expect(collection.setFeedItem('green_slime', 'scrap_metal', 0).success).toBe(true)

    const activeTraining = summary()
    collection.awardPlayerExperience(8, activeTraining, 1000)
    expect(state.pets!.progress.green_slime.experience).toBeCloseTo(0.8)
    expect(activeTraining.petExperienceGained).toEqual({ green_slime: 0.8 })

    const hungry = summary()
    collection.awardPlayerExperience(8, hungry, 2 * 60 * 60 * 1000)
    expect(state.pets!.progress.green_slime.experience).toBeCloseTo(0.8)
    expect(hungry.petExperienceGained).toBeUndefined()
  })

  it('rolls the Black Slime at the exact global chance and stops rolls after acquisition', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    const missed = summary()
    collection.rollActivityDrops([], () => .0001, 0, missed)
    expect(collection.isOwned('black_slime')).toBe(false)
    const found = summary()
    collection.rollActivityDrops([], () => .000099, 0, found)
    expect(found.petsAcquired).toEqual(['black_slime'])
    const rng = vi.fn(() => 0)
    collection.rollActivityDrops([], rng, 0, summary())
    expect(rng).not.toHaveBeenCalled()
    const activityState = createInitialState(0)
    activityState.activeActivityId = 'abandoned_alleyways'
    const action = new GameSimulation(() => 0).processElapsed(activityState, 5000, 5000)
    expect(action.petsAcquired).toContain('black_slime')
    const idle = createInitialState(0)
    idle.activeActivityId = null
    new GameSimulation(() => 0).processElapsed(idle, 60_000, 60_000)
    expect(idle.pets!.ownedIds).not.toContain('black_slime')
  })

  it('requires level 50 Procurement and 50,000 PLS for the White Slime', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    state.credits = 50_000
    state.skills.procurement.level = 49
    expect(collection.purchase('white_slime', 0).success).toBe(false)
    state.skills.procurement.level = 50
    state.credits = 49_999
    expect(collection.purchase('white_slime', 0).success).toBe(false)
    state.credits = 50_000
    expect(collection.purchase('white_slime', 0).success).toBe(true)
    expect(state.credits).toBe(0)
    expect(collection.purchase('white_slime', 0).success).toBe(false)
  })

  it('reveals a merge only at six max-level slimes, preserves bonuses and prevents consumed pets returning', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    const prismatic = petRegistry.get('prismatic_slime')!
    expect(collection.isVisible(prismatic.id)).toBe(false)
    expect(collection.acquire(prismatic.id, 0)).toBe(false)
    for (const id of prismatic.mergeFrom) {
      collection.acquire(id, 0)
      state.pets!.progress[id] = { level: 99, experience: 0 }
    }
    state.pets!.progress.white_slime.level = 98
    const before = structuredClone(state)
    expect(collection.merge(prismatic.id).success).toBe(false)
    expect(state).toEqual(before)
    expect(collection.isVisible(prismatic.id)).toBe(false)
    state.pets!.progress.white_slime.level = 99
    collection.activate('green_slime', 0)
    const bonuses = Object.fromEntries(prismatic.modifiers.map((effect) =>
      [effect.skillId, collection.modifiers(effect.skillId, 0).reduce((sum, source) => sum + source.durationReductionPercent, 0)]))
    expect(collection.isVisible(prismatic.id)).toBe(true)
    expect(collection.merge(prismatic.id).success).toBe(true)
    expect(collection.ownedIds).toEqual([prismatic.id])
    expect(state.secretDiscoveries).toContain('prismatic_slime')
    const legacy = structuredClone(state)
    delete legacy.secretDiscoveries
    expect(upgradePlayerState(legacy).secretDiscoveries).toContain('prismatic_slime')
    expect(collection.activeId).toBe(prismatic.id)
    expect(collection.progress(prismatic.id)).toEqual({ level: 1, experience: 0 })
    for (const effect of prismatic.modifiers) {
      expect(collection.modifiers(effect.skillId, 0)[0].durationReductionPercent).toBe(effect.durationReductionPercent * 2)
    }
    expect(bonuses[prismatic.modifiers[0].skillId]).toBeGreaterThan(
      collection.modifiers(prismatic.modifiers[0].skillId, 0)[0].durationReductionPercent,
    )
    collection.activate(null, 0)
    const upkeep = summary()
    collection.processDue(100_000_000, upkeep)
    collection.processIdle(0, 100_000_000, upkeep)
    expect(collection.nextFeedAt(0)).toBe(Infinity)
    expect(upkeep.itemsConsumed).toEqual({})
    expect(state.pets!.fedUntil).toEqual({})
    for (const effect of prismatic.modifiers) {
      expect(collection.modifiers(effect.skillId, 100_000_000)[0].durationReductionPercent).toBe(effect.durationReductionPercent)
    }
    for (const palette of prismatic.palettes.filter((choice) => choice.id !== 'golden')) {
      expect(collection.setPalette(prismatic.id, palette.id).success).toBe(true)
      expect(upgradePlayerState(state).pets!.palettes[prismatic.id]).toBe(palette.id)
    }
    expect(collection.setPalette(prismatic.id, 'golden').success).toBe(false)
    state.pets!.progress[prismatic.id] = { level: 99, experience: 0 }
    expect(collection.setPalette(prismatic.id, 'golden').success).toBe(true)
    expect(collection.modifiers(prismatic.modifiers[0].skillId, 0)[0].durationReductionPercent)
      .toBe(prismatic.modifiers[0].durationReductionPercent + PetProgression.maximumLevelBonusPercent)
    expect(state.secretDiscoveries).toEqual(['prismatic_slime'])
    const previouslyRecorded = structuredClone(state)
    previouslyRecorded.secretDiscoveries = ['prismatic_slime', 'golden_palette:prismatic_slime', 'golden_palette:green_slime']
    const migrated = upgradePlayerState(previouslyRecorded)
    expect(migrated.secretDiscoveries).toEqual(['prismatic_slime', 'golden_palette:green_slime'])
    expect(migrated.pets!.palettes.prismatic_slime).toBe('golden')
    expect(upgradePlayerState(migrated).secretDiscoveries).toEqual(migrated.secretDiscoveries)
    for (const id of prismatic.mergeFrom) {
      expect(collection.acquire(id, 0)).toBe(false)
      expect(collection.isVisible(id)).toBe(false)
    }
    state.skills.procurement.level = 50
    state.credits = 50_000
    expect(collection.purchase('white_slime', 0).success).toBe(false)
    expect(state.credits).toBe(50_000)
    const rng = vi.fn(() => 0)
    collection.rollActivityDrops([], rng, 0, summary())
    expect(rng).not.toHaveBeenCalled()
    expect(collection.merge(prismatic.id).success).toBe(false)
    state.questProgress = {
      acquiredItems: { scrap_metal: 24 }, objectives: { salvage_sweep: { scrap: 24 } }, completedIds: ['salvage_sweep'],
    }
    const loaded = upgradePlayerState(state)
    expect(loaded.pets).toEqual(state.pets)
    expect(() => PetCollection.restore({ ...loaded.pets, ownedIds: [prismatic.id, 'green_slime'] }))
      .toThrow(/merged companions/)
    expect(() => PetCollection.restore({ ...loaded.pets, palettes: { prismatic_slime: 'invalid' } }))
      .toThrow('Invalid saved pets')
    expect(collection.setPalette(prismatic.id, 'base').success).toBe(true)
  })

  it('restores absent collection data and rejects invalid ownership or timers', () => {
    expect(PetCollection.restore(undefined, catalogue)).toEqual({
      ownedIds: [], activeId: null, fedUntil: {}, feedItemIds: {}, progress: {}, palettes: {},
    })
    expect(() => PetCollection.restore({ ownedIds: ['missing'], activeId: null, fedUntil: {} }, catalogue)).toThrow('Invalid saved pets')
    expect(() => PetCollection.restore({ ownedIds: ['fixture_pet', 'fixture_pet'], activeId: null, fedUntil: {} }, catalogue)).toThrow('Invalid saved pets')
    expect(() => PetCollection.restore({ ownedIds: ['fixture_pet'], activeId: 'missing', fedUntil: {} }, catalogue)).toThrow('Invalid saved pets')
    expect(() => PetCollection.restore({ ownedIds: ['fixture_pet'], activeId: null, fedUntil: { fixture_pet: -1 } }, catalogue)).toThrow('Invalid saved pets')
    expect(PetCollection.restore({ ownedIds: ['fixture_pet'], activeId: null, fedUntil: {} }, catalogue).progress.fixture_pet)
      .toEqual({ level: 1, experience: 0 })
    expect(() => PetCollection.restore({
      ownedIds: ['fixture_pet'], activeId: null, fedUntil: {}, progress: { fixture_pet: { level: 100, experience: 0 } },
    }, catalogue)).toThrow('Invalid saved pets')
    expect(() => PetCollection.restore({
      ownedIds: ['fixture_pet'], activeId: null, fedUntil: {}, palettes: { fixture_pet: 'golden' },
    }, catalogue)).toThrow('Invalid saved pets')
  })

  it('charges feed on deadlines, pauses hungry effects, and retries when food becomes available', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state, catalogue)
    collection.acquire(fixturePet.id, 0)
    expect(collection.isFed(fixturePet.id, 999)).toBe(true)
    expect(collection.isFed(fixturePet.id, 1000)).toBe(false)

    collection.processDue(1000, summary())
    expect(state.pets!.fedUntil[fixturePet.id]).toBeUndefined()
    expect(collection.progress(fixturePet.id)?.experience).toBe(0)
    expect(collection.modifiers('scavenging', 1000)).toEqual([])

    state.inventory.scrap_metal = 1
    const upkeep = summary()
    collection.processDue(2000, upkeep)
    expect(state.inventory.scrap_metal).toBeUndefined()
    expect(upkeep.itemsConsumed).toEqual({ scrap_metal: 1 })
    expect(state.pets!.fedUntil[fixturePet.id]).toBe(3000)
    expect(collection.modifiers('scavenging', 2000)[0].durationReductionPercent).toBe(10)
    expect(collection.progress(fixturePet.id)?.experience).toBeCloseTo(
      itemRegistry.get('scrap_metal')!.baseValue * PetProgression.upkeepExperiencePercentPerHour / 100 * 1000 / 3_600_000,
    )
  })

  it('uses each pet’s own feed item and appetite, while active pets skip upkeep', () => {
    const bulkFeedPet = new PetDefinition('fixture_bulk_feed', 'Fixture Bulk-Feed Companion', 'Test-only definition.',
      { kind: 'fixed', itemId: 'wire_bundle' }, 2, 3000, [])
    const variedCatalogue = new ContentRegistry([fixturePet, bulkFeedPet])
    const state = createInitialState(0)
    state.inventory.scrap_metal = 1
    state.inventory.wire_bundle = 2
    const collection = new PetCollection(state, variedCatalogue)
    collection.acquire(fixturePet.id, 0)
    collection.acquire(bulkFeedPet.id, 0)
    collection.activate(bulkFeedPet.id, 1000)

    const whileActive = summary()
    collection.processDue(3000, whileActive)
    expect(whileActive.itemsConsumed).toEqual({ scrap_metal: 1 })
    expect(state.inventory.wire_bundle).toBe(2)

    collection.activate(null, 3000)
    const afterDismissal = summary()
    collection.processDue(6000, afterDismissal)
    expect(afterDismissal.itemsConsumed).toEqual({ wire_bundle: 2 })
    expect(state.inventory.wire_bundle).toBeUndefined()
  })

  it('shares each player XP award with the active pet and caps progression at level 99', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state, catalogue)
    collection.acquire(fixturePet.id, 0)
    collection.activate(fixturePet.id, 0)
    expect(collection.setPalette(fixturePet.id, 'golden').success).toBe(false)
    const activeXp = summary()
    collection.awardPlayerExperience(1, activeXp)
    collection.awardPlayerExperience(1, activeXp)
    expect(collection.progress(fixturePet.id)).toEqual({ level: 1, experience: 0 })
    collection.awardPlayerExperience(120, activeXp)
    collection.awardPlayerExperience(1, activeXp)
    expect(collection.progress(fixturePet.id)).toEqual({ level: 2, experience: 9 })
    expect(activeXp.petExperienceGained).toEqual({ fixture_pet: 30 })
    expect(activeXp.petLevelsGained).toEqual({ fixture_pet: 2 })

    state.pets!.progress[fixturePet.id] = { level: 99, experience: 0 }
    expect(collection.setPalette(fixturePet.id, 'golden').success).toBe(true)
    collection.awardPlayerExperience(10_000, activeXp)
    expect(collection.progress(fixturePet.id)).toEqual({ level: 99, experience: 0 })
    expect(collection.palette(fixturePet.id)).toBe('golden')
    expect(new PetCollection(state, catalogue).progress(fixturePet.id)).toEqual({ level: 99, experience: 0 })
  })

  it('reports levels gained from successfully paid upkeep', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state, catalogue)
    collection.acquire(fixturePet.id, 0)
    state.inventory.scrap_metal = 1
    const expectedExperience = itemRegistry.get('scrap_metal')!.baseValue *
      PetProgression.upkeepExperiencePercentPerHour / 100 * fixturePet.feedIntervalMs / 3_600_000
    state.pets!.progress[fixturePet.id].experience = 21 - expectedExperience / 2
    const upkeep = summary()
    collection.processDue(1000, upkeep)
    expect(collection.progress(fixturePet.id)?.level).toBe(2)
    expect(upkeep.petLevelsGained).toEqual({ fixture_pet: 2 })
  })

  it('lets the slime keep a selected stash item and grants value-based XP only when upkeep is paid', () => {
    const state = createInitialState(0)
    state.activeActivityId = null
    state.inventory.scrap_metal = 1
    const collection = new PetCollection(state)
    collection.acquire('green_slime', 0)
    expect(collection.feedItemId('green_slime')).toBeNull()
    expect(collection.setFeedItem('green_slime', 'scrap_metal', 0).success).toBe(true)
    expect(state.pets!.feedItemIds.green_slime).toBe('scrap_metal')

    const result = new GameSimulation().processElapsed(state, 2 * 60 * 60 * 1000, 2 * 60 * 60 * 1000)
    expect(result.itemsConsumed).toEqual({ scrap_metal: 1 })
    expect(result.petExperienceGained?.green_slime).toBeCloseTo(itemRegistry.get('scrap_metal')!.baseValue * 0.2)
    expect(state.inventory.scrap_metal).toBeUndefined()
    expect(new PetCollection(state).feedItemId('green_slime')).toBe('scrap_metal')
  })

  it('keeps an active companion feed-free, doubles only its modifier, and restarts upkeep when dismissed', () => {
    const state = createInitialState(0)
    state.inventory.scrap_metal = 5
    const collection = new PetCollection(state, catalogue)
    collection.acquire(fixturePet.id, 0)
    expect(collection.activate(fixturePet.id, 500).success).toBe(true)
    expect(collection.modifiers('scavenging', 500)[0].durationReductionPercent).toBe(20)

    const upkeep = summary()
    collection.processDue(5000, upkeep)
    expect(state.inventory.scrap_metal).toBe(5)
    expect(upkeep.itemsConsumed).toEqual({})
    expect(collection.activate(null, 5000).success).toBe(true)
    expect(state.pets!.fedUntil[fixturePet.id]).toBe(6000)
    expect(collection.modifiers('scavenging', 5000)[0].durationReductionPercent).toBe(10)
  })

  it('enforces Procurement level, wallet balance, and one-time purchases', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state, catalogue)
    expect(collection.purchase(fixturePet.id, 0).success).toBe(false)
    state.skills.procurement.level = 2
    state.credits = 0
    expect(collection.purchase(fixturePet.id, 0).success).toBe(false)
    state.credits = 20
    expect(collection.purchase(fixturePet.id, 0)).toMatchObject({ success: true })
    expect(state.credits).toBe(0)
    expect(collection.purchase(fixturePet.id, 1).success).toBe(false)
  })

  it('processes idle feed deadlines through the same bounded elapsed simulation', () => {
    const state = createInitialState(0)
    state.activeActivityId = null
    state.inventory.scrap_metal = 10
    new PetCollection(state, catalogue).acquire(fixturePet.id, 1000)
    const result = new GameSimulation(() => 1, catalogue).processElapsed(state, 5000, 5000)
    expect(result.itemsConsumed).toEqual({ scrap_metal: 4 })
    expect(state.inventory.scrap_metal).toBe(6)
    expect(state.pets!.fedUntil[fixturePet.id]).toBe(6000)
  })

  it.each([
    ['active', 'relay_chain'],
    ['idle', null],
    ['invalid activity', 'missing_activity'],
    ['missing skill', 'relay_chain'],
    ['interrupted activity', 'hack_network_t1'],
  ])('bounds overdue feeding to the simulated window when %s', (label, activityId) => {
    const hour = 3_600_000
    const pet = new PetDefinition('hourly_pet', 'Hourly Companion', 'Test-only definition.',
      { kind: 'fixed', itemId: 'culture_t0' }, 1, hour, [])
    const hourlyCatalogue = new ContentRegistry([pet])
    const start = 10 * hour
    const now = start + 72 * hour
    const state = createInitialState(start)
    state.activeActivityId = activityId
    if (label === 'missing skill') delete state.skills.crypto_mining
    state.inventory.culture_t0 = 100
    new PetCollection(state, hourlyCatalogue).acquire(pet.id, 0)

    const result = new GameSimulation(() => 1, hourlyCatalogue).processElapsed(state, 72 * hour, now)

    expect(result.itemsConsumed.culture_t0).toBe(25)
    expect(result.petExperienceGained?.[pet.id]).toBeGreaterThanOrEqual(
      25 * itemRegistry.get('culture_t0')!.baseValue * 0.1,
    )
    expect(state.inventory.culture_t0).toBe(75)
    expect(state.pets!.fedUntil[pet.id]).toBe(start + 25 * hour)
    expect(state.lastUpdatedAt).toBe(now)
    expect(new PetCollection(state, hourlyCatalogue).isFed(pet.id, now)).toBe(false)
  })

  it('feeds at the capped endpoint without replaying the excluded hours', () => {
    const hour = 3_600_000
    const state = createInitialState(0)
    state.activeActivityId = 'relay_chain'
    state.inventory.culture_t0 = 100
    new PetCollection(state).acquire('nova_ferret', 0)

    const result = new GameSimulation(() => 1).processElapsed(state, 72 * hour, 72 * hour)

    expect(result.itemsConsumed.culture_t0).toBe(24)
    expect(state.pets!.fedUntil.nova_ferret).toBe(25 * hour)
  })

  it('limits idle feeding after an activity stops part-way through the capped window', () => {
    const hour = 3_600_000
    const state = createInitialState(0)
    state.credits = 1_000_000
    state.skills.hacking.level = 10
    state.inventory.software_t1 = 5000
    state.inventory.culture_t0 = 100
    new PetCollection(state).acquire('nova_ferret', 0)
    expect(new GearRental(state).rent('deck_t1', 1, 0).success).toBe(true)
    state.activeActivityId = 'hack_network_t1'

    const result = new GameSimulation(() => 1).processElapsed(state, 72 * hour, 72 * hour)

    expect(result.simulatedMs).toBe(hour)
    expect(result.interruption).toBe('requirements-unmet')
    expect(result.itemsConsumed.culture_t0).toBe(24)
    expect(state.pets!.fedUntil.nova_ferret).toBe(25 * hour)
  })

  it('uses the shared duration resolver for fed and active pet modifiers', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'abandoned_alleyways'
    state.inventory.scrap_metal = 10
    const collection = new PetCollection(state, catalogue)
    collection.acquire(fixturePet.id, 0)
    const fed = new GameSimulation(() => 1, catalogue).processElapsed(state, 4500, 4500)
    expect(fed.actionsCompleted).toBe(1)

    const active = createInitialState(0)
    active.activeActivityId = 'abandoned_alleyways'
    const activeCollection = new PetCollection(active, catalogue)
    activeCollection.acquire(fixturePet.id, 0)
    activeCollection.activate(fixturePet.id, 0)
    const boosted = new GameSimulation(() => 1, catalogue).processElapsed(active, 4000, 4000)
    expect(boosted.actionsCompleted).toBe(1)
    expect(boosted.petExperienceGained).toEqual({
      fixture_pet: Math.floor(activities.abandoned_alleyways.experience * PetProgression.activeExperiencePercent / 100),
    })
  })

  it('applies the existing activity modifier cap after doubling an active pet effect', () => {
    const strongPet = new PetDefinition('fixture_strong_pet', 'Fixture Strong Companion', 'Test-only definition.',
      { kind: 'fixed', itemId: 'scrap_metal' }, 1, 1000, [{ skillId: 'scavenging', durationReductionPercent: 30 }])
    const strongCatalogue = new ContentRegistry([strongPet])
    const state = createInitialState(0)
    const collection = new PetCollection(state, strongCatalogue)
    collection.acquire(strongPet.id, 0)
    collection.activate(strongPet.id, 0)
    const resolved = new ActivityModifiers(strongCatalogue).resolveDuration(activities.abandoned_alleyways, state, 0)
    expect(resolved.reductionPercent).toBe(50)
    expect(resolved.sources.find((source) => source.petId === strongPet.id)?.percent).toBe(60)
    expect(resolved.durationMs).toBe(2500)
  })
})
