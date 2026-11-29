import { describe, expect, it } from 'vitest'
import { installationRegistry } from '../content/installations'
import { itemRegistry } from '../content/items'
import { createInitialState, upgradePlayerState } from '../engine/progression'
import type { PlayerState } from '../engine/types'
import type { ResourceBundle } from './Installation'
import { InstallationBays } from './InstallationBays'
import { Inventory } from './Inventory'

const vat = installationRegistry.get('grow_vat_t0')!
const hour = 3_600_000

function stock(state: PlayerState, bundle: ResourceBundle, times = 1) {
  for (const drop of bundle.items) state.inventory[drop.itemId] = (state.inventory[drop.itemId] ?? 0) + drop.quantity * times
  state.credits += bundle.currency * times
}

function setup(level = 1) {
  const state = createInitialState(0)
  state.skills.automation.level = level
  state.credits = 0
  return { state, bays: new InstallationBays(state, installationRegistry, itemRegistry) }
}

describe('InstallationBays', () => {
  it('builds, runs in real time, collects with XP and restarts when upkeep is affordable', () => {
    const { state, bays } = setup()
    stock(state, vat.setup)
    stock(state, vat.upkeep, 2)
    expect(bays.build(0, vat.id, 0).success).toBe(true)
    const afterSetup = { ...state.skills.automation }
    expect(afterSetup.level > 1 || afterSetup.experience > 0).toBe(true)
    expect(bays.status(0, vat.cycleMs - 1).phase).toBe('running')
    expect(bays.collect(0, vat.cycleMs - 1).success).toBe(false)
    expect(bays.status(0, vat.cycleMs + 10 * hour).phase).toBe('ready')

    expect(bays.collect(0, vat.cycleMs).success).toBe(true)
    for (const drop of vat.outputs) expect(new Inventory(state).get(drop.itemId)).toBeGreaterThanOrEqual(drop.quantity)
    for (const drop of vat.yieldFor(afterSetup.level)) expect(state.performance!.itemsAcquired[drop.itemId]).toBe(drop.quantity)
    expect(state.performance!.experienceBySkill.automation).toBe(vat.setupExperience + vat.experience)
    expect(state.performance!.currencySpent.Installations).toBe(vat.setup.currency + 2 * vat.upkeep.currency)
    expect(state.performance!.milestones['Installation hauls collected']).toBe(1)
    const automation = state.skills.automation
    expect(automation.level > afterSetup.level || automation.experience === afterSetup.experience + vat.experience).toBe(true)
    expect(bays.status(0, vat.cycleMs).phase).toBe('running')
  })

  it('leaves the bay idle until upkeep is paid and charges nothing on failure', () => {
    const { state, bays } = setup()
    stock(state, vat.setup)
    bays.build(0, vat.id, 0)
    expect(bays.status(0, 0).phase).toBe('idle')
    expect(bays.start(0, 0).success).toBe(false)
    stock(state, vat.upkeep)
    expect(bays.start(0, 5).success).toBe(true)
    expect(state.credits).toBe(0)
  })

  it('rejects locked bays, under-levelled installations and unaffordable setups', () => {
    const { state, bays } = setup()
    expect(bays.unlockedBays).toBe(2)
    expect(bays.build(2, vat.id, 0).message).toContain('level 20')
    const advanced = installationRegistry.all().find((entry) => entry.requiredLevel > 1)!
    stock(state, advanced.setup)
    expect(bays.build(0, advanced.id, 0).success).toBe(false)
    expect(bays.build(1, vat.id, 0).success).toBe(false)
    expect(bays.status(1, 0).phase).toBe('empty')
  })

  it('keeps output in the bay when the inventory has no free slots', () => {
    const { state, bays } = setup()
    stock(state, vat.setup)
    stock(state, vat.upkeep)
    bays.build(0, vat.id, 0)
    for (const drop of vat.outputs) delete state.inventory[drop.itemId]
    state.inventoryCapacity = new Inventory(state).usedSlots()
    expect(bays.collect(0, vat.cycleMs).success).toBe(false)
    expect(bays.status(0, vat.cycleMs).phase).toBe('ready')
  })

  it('pays commissioning XP once per installation so decommission/rebuild loops earn nothing', () => {
    const { state, bays } = setup()
    stock(state, vat.setup, 3)
    stock(state, vat.upkeep, 3)
    bays.build(0, vat.id, 0)
    const afterFirst = { ...state.skills.automation }
    for (let i = 0; i < 2; i++) {
      bays.decommission(0)
      expect(bays.build(0, vat.id, 0).success).toBe(true)
    }
    expect(state.skills.automation).toEqual(afterFirst)
    expect(bays.isCommissioned(vat.id)).toBe(true)
  })

  it('treats installed rigs in older saves as already commissioned', () => {
    expect(InstallationBays.restoreCommissioned(undefined, [null, { installationId: vat.id, startedAt: 0 }], installationRegistry)).toEqual([vat.id])
    expect(() => InstallationBays.restoreCommissioned(['nope'], [], installationRegistry)).toThrow()
  })

  it('decommissions without refunds and scales yield with surplus level', () => {
    const { state, bays } = setup()
    stock(state, vat.setup)
    bays.build(0, vat.id, 0)
    expect(bays.decommission(0).success).toBe(true)
    expect(bays.status(0, 0).phase).toBe('empty')
    expect(state.credits).toBe(0)
    expect(vat.yieldFor(51)[0].quantity).toBe(Math.floor(vat.outputs[0].quantity * 2))
  })

  it.each(['grow_vat', 'server_rack', 'leach_rig'])('%s pays back within the target window at starter and final tiers', (family) => {
    for (const tier of [0, 7]) {
      const installation = installationRegistry.get(`${family}_t${tier}`)!
      const value = (itemId: string) => itemRegistry.get(itemId)!.baseValue
      const setupValue = installation.setup.currency +
        installation.setup.items.reduce((sum, drop) => sum + value(drop.itemId) * drop.quantity, 0)
      const upkeepValue = installation.upkeep.currency +
        installation.upkeep.items.reduce((sum, drop) => sum + value(drop.itemId) * drop.quantity, 0)
      const outputValue = installation.yieldFor(installation.requiredLevel)
        .reduce((sum, drop) => sum + value(drop.itemId) * drop.quantity, 0)
      const netValuePerHour = (outputValue - upkeepValue) / (installation.cycleMs / hour)
      expect(netValuePerHour).toBeGreaterThan(0)
      expect(setupValue / netValuePerHour).toBeLessThan(15)
    }
  })

  it('round-trips running bays through a save and rejects corrupt entries', () => {
    const { state, bays } = setup()
    stock(state, vat.setup)
    stock(state, vat.upkeep)
    bays.build(1, vat.id, 1234)
    const restored = upgradePlayerState(JSON.parse(JSON.stringify(state)))
    expect(restored.installations).toEqual([null, { installationId: vat.id, startedAt: 1234 }])
    expect(() => InstallationBays.restore([{ installationId: 'nope', startedAt: 0 }], installationRegistry)).toThrow()
    expect(() => InstallationBays.restore([{ installationId: vat.id, startedAt: -1 }], installationRegistry)).toThrow()
  })

  it('lets a max-level operator build and collect every endgame installation', () => {
    const endgame = installationRegistry.all().filter((entry) => entry.requiredLevel === 99)
    expect(endgame.length).toBeGreaterThan(0)
    for (const installation of endgame) {
      const { state, bays } = setup(99)
      state.inventoryCapacity = 5000
      stock(state, installation.setup)
      stock(state, installation.upkeep)
      expect(bays.build(6, installation.id, 0).success, installation.name).toBe(true)
      expect(bays.collect(6, installation.cycleMs).success, installation.name).toBe(true)
    }
  })
})
