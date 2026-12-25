import { describe, expect, it, vi } from 'vitest'
import { addExperience, createInitialState, inventorySlotsUsed, processElapsed, upgradePlayerState } from './progression'
import { Inventory } from '../domain/Inventory'
import { InventoryExpansion } from '../domain/InventoryExpansion'
import { ItemSale } from '../domain/ItemSale'
import { validateContent } from '../content/validateContent'
import { Item } from '../domain/Item'
import { ActivityDefinition } from '../domain/Activity'
import { activities } from '../content/activities'
import { ActivityModifiers } from '../domain/ActivityModifiers'
import { ActivityRequirements } from '../domain/ActivityRequirements'
import { skillRegistry } from '../content/skills'
import { SkillDefinition } from '../domain/Skill'
import { itemRegistry } from '../content/items'
import { EquipmentItem } from '../domain/EquipmentItem'
import { compareVersions, currentVersion, notesSince } from '../content/patchNotes'
import { SkillProgression } from '../domain/SkillProgression'
import type { PlayerState } from './types'

describe('progression engine', () => {
  it('creates a playable initial state', () => {
    const state = createInitialState(1000)
    expect(state.credits).toBe(50)
    expect(state.skills.scavenging.level).toBe(1)
    expect(state.activeActivityId).toBeNull()
    expect(state.pets).toEqual({ ownedIds: [], activeId: null, fedUntil: {}, feedItemIds: {}, progress: {}, palettes: {} })
  })

  it('completes actions and awards XP at twice the rate across short ticks', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'abandoned_alleyways'
    state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 0, activeUntil: 15000 }
    for (let now = 250; now < 2500; now += 250) {
      expect(processElapsed(state, 250, () => 1, now).actionsCompleted).toBe(0)
    }
    expect(state.activityProgressMs).toBe(4500)
    const completed = processElapsed(state, 250, () => 1, 2500)
    expect(completed.actionsCompleted).toBe(1)
    expect(completed.skillExperienceGained?.scavenging).toBe(8)
    expect(state.activityProgressMs).toBe(0)
    for (let now = 2750; now < 5000; now += 250) processElapsed(state, 250, () => 1, now)
    expect(processElapsed(state, 250, () => 1, 5000).skillExperienceGained?.scavenging).toBe(8)
  })

  it('preserves partial work across the exact boost start and expiry', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'abandoned_alleyways'
    state.activityProgressMs = 3000
    state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 1000, activeUntil: 16000 }
    expect(processElapsed(state, 1499, () => 1, 1499).actionsCompleted).toBe(0)
    expect(state.activityProgressMs).toBe(4998)
    expect(processElapsed(state, 1, () => 1, 1500).actionsCompleted).toBe(1)
    state.activityProgressMs = 4000
    state.boost = { readyAt: 60000, expiresAt: 80000, activeFrom: 1500, activeUntil: 1750 }
    expect(processElapsed(state, 749, () => 1, 2249).actionsCompleted).toBe(0)
    expect(state.activityProgressMs).toBe(4999)
    expect(processElapsed(state, 1, () => 1, 2250).actionsCompleted).toBe(1)
  })

  it('produces the same boosted results in short ticks and offline, including older saved boost windows', () => {
    const online = createInitialState(0)
    online.activeActivityId = 'abandoned_alleyways'
    online.activityProgressMs = 1000
    online.boost = { readyAt: 60000, expiresAt: 80000, activeUntil: 18000 }
    const offline = upgradePlayerState(structuredClone(online))
    let actions = 0
    let experience = 0
    for (let now = 250; now <= 25000; now += 250) {
      const summary = processElapsed(online, 250, () => 1, now)
      actions += summary.actionsCompleted
      experience += summary.experienceGained
    }
    const summary = processElapsed(offline, 25000, () => 1, 25000)
    expect(actions).toBe(8)
    expect(summary.actionsCompleted).toBe(actions)
    expect(summary.experienceGained).toBe(experience)
    expect(offline).toEqual(online)
  })

  it('upgrades legacy saves without pet data and rejects malformed pet collections', () => {
    const legacy = createInitialState(1000)
    delete legacy.pets
    expect(upgradePlayerState(legacy).pets).toEqual({ ownedIds: [], activeId: null, fedUntil: {}, feedItemIds: {}, progress: {}, palettes: {} })
    const discoveredLegacy = createInitialState(1000)
    discoveredLegacy.pets!.ownedIds = ['green_slime']
    discoveredLegacy.pets!.progress.green_slime = { level: 99, experience: 0 }
    discoveredLegacy.pets!.palettes.green_slime = 'golden'
    delete discoveredLegacy.secretDiscoveries
    expect(upgradePlayerState(discoveredLegacy).secretDiscoveries).toContain('golden_palette:green_slime')
    expect(() => upgradePlayerState({ ...legacy, pets: {
      ownedIds: ['missing'], activeId: null, fedUntil: {}, feedItemIds: {}, progress: {}, palettes: {},
    } })).toThrow('Invalid saved pets')
  })

  it('preserves release acknowledgement and recognizes legacy saves', () => {
    const state = createInitialState(0)
    expect(state.lastSeenVersion).toBe(currentVersion)
    delete state.lastSeenVersion
    const restored = upgradePlayerState(state)
    expect(restored.lastSeenVersion).toBe('0.0.1')
    expect(state.lastSeenVersion).toBeUndefined()
    expect(upgradePlayerState(restored).lastSeenVersion).toBe('0.0.1')
    expect(notesSince(restored.lastSeenVersion!).map((note) => note.version)).toEqual(['0.1.8', '0.1.7', '0.1.6', '0.1.5', '0.1.4', '0.1.3', '0.1.2', '0.1.1', '0.1.0', '0.0.2'])
    expect(notesSince('0.0.2').map((note) => note.version)).toEqual(['0.1.8', '0.1.7', '0.1.6', '0.1.5', '0.1.4', '0.1.3', '0.1.2', '0.1.1', '0.1.0'])
    expect(notesSince('0.1.2').map((note) => note.version)).toEqual(['0.1.8', '0.1.7', '0.1.6', '0.1.5', '0.1.4', '0.1.3'])
    expect(notesSince('0.1.6').map((note) => note.version)).toEqual(['0.1.8', '0.1.7'])
    expect(notesSince('0.1.7').map((note) => note.version)).toEqual(['0.1.8'])
    expect(upgradePlayerState({ ...state, lastSeenVersion: '0.0.2' }).lastSeenVersion).toBe('0.0.2')
    expect(notesSince(currentVersion)).toEqual([])
    expect(compareVersions('0.0.10', '0.0.2')).toBeGreaterThan(0)
    expect(() => upgradePlayerState({ ...state, lastSeenVersion: '0.2.0' })).toThrow('Unsupported saved game version')
    expect(() => upgradePlayerState({ ...state, lastSeenVersion: 'bad' })).toThrow('Invalid saved game version')
  })

  it('restores display preferences and upgrades saves without them', () => {
    const state = createInitialState(0)
    state.fontStyle = 'classic'
    state.colorScheme = 'ember'
    state.textSize = 'large'
    state.panelSize = 'small'
    expect(upgradePlayerState(state)).toMatchObject({ fontStyle: 'classic', colorScheme: 'ember', textSize: 'large', panelSize: 'small' })
    delete state.fontStyle
    delete state.colorScheme
    delete state.textSize
    delete state.panelSize
    expect(upgradePlayerState(state)).toMatchObject({ fontStyle: 'circuit', colorScheme: 'neon', textSize: 'medium', panelSize: 'medium' })
    const invalidSave = JSON.parse(JSON.stringify({ ...state, fontStyle: 'invalid' })) as typeof state
    expect(() => upgradePlayerState(invalidSave)).toThrow('Invalid saved font style')
    for (const [key, message] of [['colorScheme', 'colour scheme'], ['textSize', 'text size'], ['panelSize', 'panel size']]) {
      const invalid = JSON.parse(JSON.stringify({ ...state, [key]: 'invalid' })) as typeof state
      expect(() => upgradePlayerState(invalid)).toThrow(`Invalid saved ${message}`)
    }
  })

  it('rejects malformed inventory saves and keeps valid slot and legacy inventories', () => {
    const base = createInitialState(0)
    const withInventory = (changes: Partial<PlayerState>) => ({ ...structuredClone(base), ...changes })
    expect(upgradePlayerState(withInventory({ inventory: { scrap_metal: 3 } })).inventory).toEqual({ scrap_metal: 3 })
    const legacy = upgradePlayerState(withInventory({ inventory: { scrap_metal: 3 }, inventoryCapacity: 200, inventoryModel: undefined }))
    expect(legacy).toMatchObject({ inventoryModel: 'slots', inventory: { scrap_metal: 3 } })

    for (const inventory of [{ not_an_item: 1 }, { scrap_metal: -1 }, { scrap_metal: 1.5 }, { scrap_metal: Number.MAX_SAFE_INTEGER + 1 },
      { scrap_metal: '4' }, [], null] as unknown as PlayerState['inventory'][]) {
      expect(() => upgradePlayerState(withInventory({ inventory }))).toThrow('Invalid saved inventory')
    }
    for (const inventoryCapacity of [-1, 12.5, Number.NaN]) {
      expect(() => upgradePlayerState(withInventory({ inventoryCapacity }))).toThrow('Invalid saved inventory capacity')
    }
    expect(() => upgradePlayerState(withInventory({ inventory: { scrap_metal: 99_999 * 25 } }))).toThrow('Invalid saved inventory capacity')
    expect(() => upgradePlayerState(withInventory({ inventory: { scrap_metal: -1 }, inventoryModel: undefined }))).toThrow('Invalid saved inventory')
    for (const inventoryModel of ['invalid', null, 0]) {
      const imported = JSON.parse(JSON.stringify({ ...base, inventoryModel, inventory: { scrap_metal: 99_999 * 25 } })) as PlayerState
      expect(() => upgradePlayerState(imported)).toThrow('Invalid saved inventory model')
    }
  })

  describe('Crypto-mining and cross-skill mastery', () => {
    it('recovers currency from zero with no items, and works with full inventory', () => {
      const state = createInitialState(0)
      state.credits = 0
      state.activeActivityId = 'relay_chain'
      const first = processElapsed(state, 30000, () => 1, 30000)
      expect(first.currencyGained).toBe(1)
      expect(first.experienceGained).toBe(8)
      expect(state.credits).toBe(1)
      expect(state.inventory).toEqual({})
      expect(state.activityMastery?.relay_chain).toBe(3)

      state.inventoryCapacity = 1
      state.inventory.scrap_metal = Inventory.stackLimit
      const second = processElapsed(state, 30000, () => 1, 60000)
      expect(second.currencyGained).toBe(11)
      expect(second.interruption).toBe('none')
      expect(state.credits).toBe(12)
      expect(second.questsCompleted).toEqual(['salvage_sweep', 'relay_lifeline'])
      expect(state.inventory.scrap_metal).toBe(Inventory.stackLimit)
    })

    it.each([
      ['relay_chain', 1, 120, 960],
      ['lattice_chain', 10, 133, 3990],
      ['prism_chain', 25, 150, 13500],
    ])('keeps %s income modest while improving training at higher tiers', (id, level, income, experience) => {
      const state = createInitialState(0)
      state.credits = 0
      state.skills.crypto_mining.level = level
      state.activeActivityId = id
      const summary = processElapsed(state, 3600000, () => 1, 3600000)
      expect(summary.currencyGained).toBe(income)
      expect(summary.experienceGained).toBe(experience)
      expect(state.credits).toBe(income)
      expect(state.inventory).toEqual({})
      expect(summary.interruption).toBe('none')
    })

    it('requires Crypto-mining levels rather than levels in another skill', () => {
      const state = createInitialState(0)
      state.skills.scavenging.level = 99
      state.activeActivityId = 'lattice_chain'
      const summary = processElapsed(state, 27000, () => 1, 27000)
      expect(summary.interruption).toBe('activity-invalid')
      expect(summary.currencyGained).toBe(0)
      expect(state.credits).toBe(50)
    })

    it('awards a permanent other-skill boost only at the mastery milestone', () => {
      const state = createInitialState(0)
      state.activeActivityId = 'relay_chain'
      const modifiers = new ActivityModifiers()
      processElapsed(state, 99 * 30000, () => 1, 99 * 30000)
      expect(modifiers.resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(5000)
      processElapsed(state, 30000, () => 1, 100 * 30000)
      expect(state.activityMastery?.relay_chain).toBe(300)
      expect(modifiers.resolveDuration(activities.abandoned_alleyways, state)).toEqual({
        durationMs: 4950,
        reductionPercent: 1,
        sources: [{ activityId: 'relay_chain', name: 'Relay Chain', percent: 1 }],
      })
      state.activeActivityId = 'abandoned_alleyways'
      expect(processElapsed(state, 4949, () => 1, 3004949).actionsCompleted).toBe(0)
      expect(processElapsed(state, 1, () => 1, 3004950).actionsCompleted).toBe(1)
    })

    it('stacks distinct blockchain bonuses without speeding up mining itself', () => {
      const state = createInitialState(0)
      state.activityMastery = { relay_chain: 300, lattice_chain: 300, prism_chain: 300 }
      const modifiers = new ActivityModifiers()
      expect(modifiers.resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4850)
      expect(modifiers.resolveDuration(activities.relay_chain, state).durationMs).toBe(30000)
    })

    it('produces identical mining outcomes online and offline across a mastery threshold', () => {
      const online = createInitialState(0)
      online.activeActivityId = 'relay_chain'
      const offline = structuredClone(online)
      let onlineCurrency = 0
      for (let now = 10000; now <= 3600000; now += 10000) {
        onlineCurrency += processElapsed(online, 10000, () => 1, now).currencyGained
      }
      const summary = processElapsed(offline, 3600000, () => 1, 3600000)
      expect(offline).toEqual(online)
      expect(summary.currencyGained).toBe(onlineCurrency)
      expect(summary.currencyGained).toBe(120)
    })

    it('caps mining offline income at 24 hours', () => {
      const state = createInitialState(0)
      state.activeActivityId = 'relay_chain'
      expect(processElapsed(state, 48 * 3600000, () => 1, 48 * 3600000).currencyGained).toBe(2880)
    })

    it('upgrades older saves without resetting balances, progression or timestamps', () => {
      const original = createInitialState(1000)
      delete original.skills.crypto_mining
      delete original.activityMastery
      original.skills.scavenging = { level: 12, experience: 42, mastery: 90 }
      original.credits = 0
      original.inventory.scrap_metal = 7
      original.activityProgressMs = 1200
      const upgraded = upgradePlayerState(original)
      expect(upgraded.credits).toBe(0)
      expect(upgraded.skills.scavenging).toEqual(original.skills.scavenging)
      expect(upgraded.inventory).toEqual(original.inventory)
      expect(upgraded.lastUpdatedAt).toBe(1000)
      expect(upgraded.activityProgressMs).toBe(1200)
      expect(upgraded.skills.crypto_mining).toEqual({ level: 1, experience: 0, mastery: 0 })
      expect(upgraded.activityMastery).toEqual({})
      expect(upgradePlayerState(upgraded)).toEqual(upgraded)
      expect(original.skills.crypto_mining).toBeUndefined()
      expect(upgradePlayerState(JSON.parse(JSON.stringify(upgraded)))).toEqual(upgraded)
    })

    it('rejects invalid currency and mastery content', () => {
      const activity = new ActivityDefinition('invalid', 'Invalid', '', 'crypto_mining', 1, 30000, 8, 3, [], [], -1,
        [{ requiredExperience: 0, durationReductionPercent: 100, targetCategories: ['gathering'] }])
      expect(activity.validate()).toEqual([
        'invalid: currencyReward must be a non-negative safe integer',
        'invalid: mastery threshold must be positive',
        'invalid: mastery duration reduction must be between 0 and 100',
      ])
    })
  })

  it('completes scavenging actions and awards experience', () => {
    const state = createInitialState(1000)
    state.activeActivityId = 'abandoned_alleyways'
    const summary = processElapsed(state, 15000, () => 1, 16000)
    expect(summary.actionsCompleted).toBe(3)
    expect(summary.experienceGained).toBe(24)
    expect(state.inventory.scrap_metal).toBe(6)
  })

  it('levels a skill once thresholds are reached', () => {
    const state = createInitialState(1000)
    const levels = addExperience(state, 'scavenging', 100)
    expect(levels).toBeGreaterThanOrEqual(1)
  })

  it('raises XP requirements progressively above level 40 without changing early thresholds', () => {
    expect(SkillProgression.experienceRequired(40)).toBe(Math.floor(20 * 40 * (1 + 40 * 0.08)))
    expect(SkillProgression.experienceRequired(99)).toBeGreaterThan(SkillProgression.experienceRequired(40) * 10)
  })

  it('converts experience beyond the registered maximum level into skill mastery', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 2
    const definition = new SkillDefinition('scavenging', 'Scavenging', '', 'gathering', 3)
    const lookup = vi.spyOn(skillRegistry, 'get').mockReturnValue(definition)
    addExperience(state, 'scavenging', 100000)
    expect(state.skills.scavenging.level).toBe(3)
    expect(state.skills.scavenging.experience).toBe(0)
    const masteryAtCap = state.skills.scavenging.mastery
    expect(masteryAtCap).toBeGreaterThan(0)
    addExperience(state, 'scavenging', 100000)
    expect(state.skills.scavenging.experience).toBe(0)
    expect(state.skills.scavenging.mastery).toBe(masteryAtCap + 100000)
    lookup.mockRestore()
  })

  it('rewards revisiting mastered activities without allowing instant actions', () => {
    const state = createInitialState(0)
    const modifiers = new ActivityModifiers()
    state.activityMastery = { abandoned_alleyways: 300 }
    expect(modifiers.resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4900)
    state.activityMastery.abandoned_alleyways = 1500
    expect(modifiers.resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4500)
    state.activityMastery.abandoned_alleyways = 100000
    expect(modifiers.resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(4500)
  })

  it('caps stacked equipment and mastery reductions at half the base duration', () => {
    const state = createInitialState(0)
    state.equipment = { utility: 'future_tool' }
    state.activityMastery = { abandoned_alleyways: 1500 }
    const lookup = vi.spyOn(itemRegistry, 'get').mockReturnValue(new EquipmentItem('future_tool', 'Future Tool', '', 'legendary', 1, 'utility', [],
      [{ skillId: 'scavenging', durationReductionPercent: 90 }]))
    expect(new ActivityModifiers().resolveDuration(activities.abandoned_alleyways, state).durationMs).toBe(2500)
    lookup.mockRestore()
  })

  it('checks supporting skills and equipped slots before consuming materials', () => {
    const state = createInitialState(0)
    const activity = new ActivityDefinition('supported', 'Supported', '', 'scavenging', 1, 1000, 5, 3, [], [], 0, [],
      { skills: [{ skillId: 'refining', level: 5 }], slots: ['utility'] })
    const requirements = new ActivityRequirements()
    expect(requirements.check(activity, state).message).toContain('Refining level 5')
    state.skills.refining.level = 5
    expect(requirements.check(activity, state).message).toContain('utility')
    state.equipment = { utility: 'salvage_tool' }
    expect(requirements.check(activity, state).reason).toBe('none')
    expect(state.inventory).toEqual({})
  })

  it('caps offline elapsed time at 24 hours', () => {
    const state = createInitialState(1000)
    const summary = processElapsed(state, 48 * 60 * 60 * 1000, () => 1, 5000)
    expect(summary.elapsedMs).toBe(48 * 60 * 60 * 1000)
    expect(summary.simulatedMs).toBeLessThanOrEqual(24 * 60 * 60 * 1000)
  })

  it('does not allow inventory beyond capacity', () => {
    const state = createInitialState(1000)
    state.activeActivityId = 'abandoned_alleyways'
    state.inventoryCapacity = 1
    state.inventory = { scrap_metal: Inventory.stackLimit - 3 }
    const summary = processElapsed(state, 50000, () => 1, 51000)
    expect(inventorySlotsUsed(state)).toBe(1)
    expect(state.inventory.scrap_metal).toBeLessThanOrEqual(Inventory.stackLimit)
    expect(summary.interruption).toBe('inventory-full')
  })

  it('stacks items up to the stack limit and starts a new slot beyond it', () => {
    const state = createInitialState(0)
    state.inventoryCapacity = 2
    const inventory = new Inventory(state)
    expect(inventory.add('scrap_metal', Inventory.stackLimit)).toBe(true)
    expect(inventory.usedSlots()).toBe(1)
    expect(inventory.add('scrap_metal', 2)).toBe(true)
    expect(inventory.usedSlots()).toBe(2)
    expect(inventory.stacks().map((stack) => stack.quantity)).toEqual([Inventory.stackLimit, 2])
    expect(inventory.add('wire_bundle', 1)).toBe(false)
    expect(inventory.add('scrap_metal', Inventory.stackLimit - 2)).toBe(true)
    expect(inventory.add('scrap_metal', 1)).toBe(false)
    expect(inventory.remove('scrap_metal', Inventory.stackLimit)).toBe(Inventory.stackLimit)
    expect(inventory.freeSlots()).toBe(1)
  })

  it('bounds item sales to the total owned across stacks', () => {
    const state = createInitialState(0)
    state.credits = 0
    state.inventory = { scrap_metal: 1 }
    const sale = new ItemSale(state, itemRegistry.get('scrap_metal')!)
    expect(sale.presets().map((preset) => preset.quantity)).toEqual([1, 1, 1, 0, 1])
    state.inventory.scrap_metal = Inventory.stackLimit + 7
    expect(sale.clamp(-5)).toBe(1)
    expect(sale.clamp(12.9)).toBe(12)
    expect(sale.sell(Number.MAX_SAFE_INTEGER)).toBe(Inventory.stackLimit + 7)
    expect(state.inventory.scrap_metal).toBeUndefined()
    expect(state.credits).toBe((Inventory.stackLimit + 7) * sale.item.baseValue)
    expect(sale.clamp(10)).toBe(0)
  })

  it('migrates legacy unit-based storage to slots without stranding held stacks', () => {
    const legacy = createInitialState(0) as unknown as Record<string, unknown>
    delete legacy.inventoryModel
    legacy.inventoryCapacity = 300
    const upgraded = upgradePlayerState(legacy as never)
    expect(upgraded.inventoryModel).toBe('slots')
    expect(upgraded.inventoryCapacity).toBe(InventoryExpansion.startingSlots + 2 * InventoryExpansion.slotsPerPurchase)
    const crowded = createInitialState(0) as unknown as Record<string, unknown>
    delete crowded.inventoryModel
    crowded.inventory = Object.fromEntries(itemRegistry.all().slice(0, 40).map((item) => [item.id, 1]))
    expect(upgradePlayerState(crowded as never).inventoryCapacity).toBe(40)
    expect(upgradePlayerState(upgraded).inventoryCapacity).toBe(upgraded.inventoryCapacity)
  })

  it('validates shared content entities', () => {
    expect(validateContent()).toEqual([])
    expect(new Item('bad', 'Bad', '', 'material', 'common', -1).validate()).toContain('bad: baseValue cannot be negative')
  })

  it.each([undefined, { stage: 0, fieldGuideUnlocked: false }])(
    'exempts existing saves without automatic-onboarding eligibility: %j', (tutorial) => {
      const state = createInitialState(0)
      state.tutorial = tutorial
      state.inventory.scrap_metal = 12
      const originalProgress = structuredClone(state.questProgress)
      const restored = upgradePlayerState(state)
      expect(restored.tutorial).toEqual({ stage: 5, fieldGuideUnlocked: true })
      expect(restored.inventory).toEqual(state.inventory)
      expect(restored.questProgress).toEqual(originalProgress)
    },
  )

  it.each([1, 2, 3, 4])('resumes an unfinished tutorial at saved stage %i after an update', (stage) => {
    const state = createInitialState(0)
    state.lastSeenVersion = '0.1.4'
    state.tutorial = { stage, fieldGuideUnlocked: false }
    expect(upgradePlayerState(state).tutorial).toEqual({ stage, fieldGuideUnlocked: false })
  })

  it('preserves automatic onboarding for newly created saves and unfinished first playthroughs', () => {
    const state = createInitialState(0)
    expect(upgradePlayerState(state).tutorial).toEqual({ stage: 0, fieldGuideUnlocked: false, autoOnboarding: true })
    state.tutorial!.stage = 2
    expect(upgradePlayerState(state).tutorial).toEqual({ stage: 2, fieldGuideUnlocked: false, autoOnboarding: true })
  })

  it('allows new activity types to reuse the ActivityDefinition class', () => {
    const activity = new ActivityDefinition(
      'test_activity',
      'Test Activity',
      'Reusable test content',
      'scavenging',
      1,
      1000,
      5,
      2,
      [{ itemId: 'scrap_metal', quantity: 1 }],
    )
    expect(activity.validate()).toEqual([])
  })
})
