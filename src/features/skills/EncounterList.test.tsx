// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialState } from '../../engine/progression'
import { encounterActivities } from '../../content/combat'
import { questRegistry } from '../../content/quests'
import { items } from '../../content/items'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { EquipmentItem } from '../../domain/EquipmentItem'
import { EncounterList } from './EncounterList'
import { combatIntel } from './combatIntel'

afterEach(cleanup)

function combatState() {
  const state = createInitialState(0)
  state.questProgress!.completedIds.push('armour_up')
  return state
}

describe('EncounterList', () => {
  it('hides targets for locked skills even when showing higher-level encounters', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('industrial_backbone')
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { state, showLocked: true, search: '', onStart: () => {}, onSource: () => {} }
    const { rerender } = render(<EncounterList {...props} />)
    expect(screen.getByRole('heading', { name: 'Factory Gunner' })).toBeDefined()
    const higherLevel = screen.getByRole('heading', { name: 'Factory Gunner' }).closest('article')!
    expect(within(higherLevel).getByRole('button', { name: 'ENGAGE' }).hasAttribute('disabled')).toBe(true)
    expect(screen.queryByRole('heading', { name: 'Scrap Brawler' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Service Drone' })).toBeNull()

    state.questProgress!.completedIds.push('armour_up')
    rerender(<EncounterList {...props} />)
    expect(screen.getByRole('heading', { name: 'Scrap Brawler' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Service Drone' })).toBeDefined()
  })

  it('filters and labels encounters using each target counter skill, not the equipped weapon', () => {
    const state = combatState()
    state.skills.close_quarters.level = 10
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { state, showLocked: false, search: '', onStart: () => {}, onSource: () => {} }
    const { rerender } = render(<EncounterList {...props} />)
    expect(screen.getByRole('heading', { name: 'Factory Gunner' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Ballistic Bulwark (Rust District)' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Foundry Enforcer' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Sentry Turret' })).toBeNull()

    rerender(<EncounterList {...props} showLocked search="Sentry Turret" />)
    expect(screen.getByText('BALLISTICS LEVEL 10')).toBeDefined()
    expect(screen.getByText(/requires Ballistics level 10/)).toBeDefined()
    expect(screen.getByText(/requires Ballistics level 10/).className).toBe('requirement-message')
    expect(screen.getByText('Street Intel:').parentElement?.textContent).not.toMatch(/requires Ballistics level/)
    expect(screen.getByRole('button', { name: 'ENGAGE' }).hasAttribute('disabled')).toBe(true)
    state.skills.ballistics.level = 10
    rerender(<EncounterList {...props} search="Sentry Turret" />)
    expect(screen.getByRole('button', { name: 'ENGAGE' }).hasAttribute('disabled')).toBe(false)
  })

  it('presents combat estimates in a structured readout without generic flavor text', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    const { container } = render(<EncounterList state={state} showLocked search="" onStart={() => {}} onSource={() => {}} />)

    const operator = within(container.querySelector<HTMLElement>('[aria-label="Operator performance"]')!)
    const threat = within(container.querySelector<HTMLElement>('[aria-label="Enemy threat"]')!)
    expect(operator.getByText('Estimated time to defeat')).toBeDefined()
    expect(operator.getByText('Damage / hit (non-critical)')).toBeDefined()
    expect(threat.getByText('Damage before defence')).toBeDefined()
    expect(threat.getByText('Max damage taken')).toBeDefined()
    expect(threat.queryByText('Estimated time to defeat')).toBeNull()
    expect(container.textContent).toContain('YOUR ATTACK')
    expect(container.textContent).toContain('MATCHUP')
    expect(container.textContent).toContain('ENEMY ATTACK')
    expect(container.textContent).not.toContain('Street intel, not a promise you walk away.')
  })

  it('assesses a strong loadout and suggests a weapon when fighting barehanded', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { state, showLocked: false, search: 'Scavenger Lookout', onStart: () => {}, onSource: () => {} }
    const { rerender } = render(<EncounterList {...props} />)
    expect(screen.getByText(/Your kit looks ready for this target|weapon would give you an edge here/)).toBeDefined()

    state.equipment = {}
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/going in barehanded/)).toBeDefined()
  })

  it('warns about lethal hits and unsafe or empty patch reserves', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { state, showLocked: false, search: 'Scavenger Lookout', onStart: () => {}, onSource: () => {} }
    const { rerender } = render(<EncounterList {...props} />)
    state.combat!.health = 4
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/One solid hit could flatline you/)).toBeDefined()

    state.combat!.healingItemId = 'medicine_t0'
    state.inventory.medicine_t0 = 5
    rerender(<EncounterList {...props} />)
    expect(screen.queryByText(/One solid hit could flatline you/)).toBeNull()
    expect(state.combat!.health).toBe(4)
    expect(state.inventory.medicine_t0).toBe(5)

    state.combat!.healingItemId = null
    state.inventory.medicine_t0 = 0
    state.combat!.health = 5
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/could wear you down.*patches/)).toBeDefined()

    state.combat!.health = 100
    state.combat!.healingItemId = 'medicine_t0'
    state.inventory.medicine_t0 = 0
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/patch supply is dry/)).toBeDefined()

    state.inventory.medicine_t0 = 1
    state.combat!.healingThresholdPercent = 1
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/injector may kick in too late/)).toBeDefined()
  })

  it('caches weapon predictions while recalculating live readiness warnings', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.combat!.activePharmaceutical = { itemId: 'overclock_t0', expiresAt: 100000 }
    const activity = encounterActivities.find((entry) => entry.enemyId === 'enemy_ballistic_t0')!
    const combat = new CombatSimulation()
    const predict = vi.spyOn(CombatSimulation.prototype, 'predict')
    try {
      const firstIntel = combatIntel(activity, state, combat.predict(activity, state))
      const callsAfterFirst = predict.mock.calls.length
      expect(callsAfterFirst).toBeGreaterThan(1)
      expect(firstIntel).not.toContain('flatline')

      state.combat!.health = 4
      const secondIntel = combatIntel(activity, state, combat.predict(activity, state))
      expect(predict).toHaveBeenCalledTimes(callsAfterFirst + 1)
      expect(secondIntel).toContain('flatline')
    } finally {
      predict.mockRestore()
    }
  })

  it('reuses candidate predictions as ammunition changes but updates equipment ranking', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds = questRegistry.all().map((quest) => quest.id)
    state.skills.close_quarters.level = 10
    state.equipment = { weapon: 'weapon_ballistic_t0' }
    state.weaponState = { itemId: 'weapon_ballistic_t0', ammunition: 2, charges: 0 }
    state.inventory = { weapon_energy_sword_t1: 1, weapon_tech_t0: 2 }
    state.inventoryCapacity = 2
    const activity = encounterActivities.find((entry) => entry.enemyId === 'enemy_melee_t0')!
    const combat = new CombatSimulation()
    const predict = vi.spyOn(CombatSimulation.prototype, 'predict')
    try {
      const prediction = combat.predict(activity, state)
      const initialIntel = combatIntel(activity, state, prediction)
      const callsAfterFirst = predict.mock.calls.length
      expect(callsAfterFirst).toBeGreaterThan(1)
      expect(initialIntel).toContain('armour disruptor')

      state.weaponState.ammunition = 1
      expect(combatIntel(activity, state, prediction)).toBe(initialIntel)
      expect(predict).toHaveBeenCalledTimes(callsAfterFirst)

      state.weaponState.ammunition = 0
      expect(combatIntel(activity, state, prediction)).toContain('heavy breaker')
      expect(predict).toHaveBeenCalledTimes(callsAfterFirst)

      state.skills.tech_warfare.level = 10
      combatIntel(activity, state, combat.predict(activity, state))
      expect(predict.mock.calls.length).toBeGreaterThan(callsAfterFirst + 1)
    } finally {
      predict.mockRestore()
    }
  })

  it('calls out resistant targets and preserves blocking requirements', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    state.skills.tech_warfare.level = 99
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { state, showLocked: false, search: 'Sprawl Raider', onStart: () => {}, onSource: () => {} }
    const { rerender } = render(<EncounterList {...props} />)
    expect(screen.getByText(/tough against your weapon/)).toBeDefined()

    state.equipment = { weapon: 'weapon_ballistic_t0' }
    state.skills.ballistics.level = 99
    rerender(<EncounterList {...props} />)
    expect(screen.getByText(/Weapon running on empty/)).toBeDefined()
    expect(screen.getByText(/Weapon running on empty/).className).toBe('requirement-message')
    expect(screen.getByText('Street Intel:').parentElement?.textContent).not.toMatch(/Weapon running on empty/)
    expect(screen.getByRole('button', { name: 'ENGAGE' }).hasAttribute('disabled')).toBe(true)
  })

  it('suggests a weapon upgrade when skills meet a higher-tier target', () => {
    const state = combatState()
    state.skills.close_quarters.level = 99
    state.equipment = { weapon: 'weapon_melee_t0' }
    render(<EncounterList state={state} showLocked={false} search="Factory Gunner" onStart={() => {}} onSource={() => {}} />)
    expect(screen.getByText(/weapon may be outclassed/)).toBeDefined()
  })

  it('explains when a loadout cannot damage a target normally', () => {
    const state = combatState()
    render(<EncounterList state={state} showLocked={false} search="Ballistic Bulwark (Undercity)" onStart={() => {}} onSource={() => {}} />)
    expect(screen.getByText(/Only a lucky strike will get through this armour|Your weapon cannot get through this armour/)).toBeDefined()
  })

  it('suggests a stronger weapon type for the bulwark using the actual prediction', () => {
    const state = createInitialState(0)
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.inventory.weapon_energy_sword_t0 = 1
    state.questProgress!.completedIds = questRegistry.all().map((quest) => quest.id)
    const activity = encounterActivities.find((entry) => entry.enemyId === 'enemy_bulwark_t0')!
    const combat = new CombatSimulation()
    const current = combat.predict(activity, state).damagePerSecond
    const alternative = combat.predict(activity, { ...state, equipment: { weapon: 'weapon_energy_sword_t0' } }).damagePerSecond
    expect(alternative).toBeGreaterThan(current * 1.2)

    render(<EncounterList state={state} showLocked={false} search="Ballistic Bulwark (Undercity)" onStart={() => {}} onSource={() => {}} />)
    const intel = screen.getByText(/A heavy breaker weapon would give you an edge here\./)
    expect(intel.textContent).not.toMatch(/damage\/sec|DPS/i)
    expect(screen.queryByText(/Energy Sword/)).toBeNull()
    expect(intel.textContent).not.toMatch(/stash|charged copies/i)
    expect(state.equipment.weapon).toBe('weapon_melee_t0')
    expect(state.inventory.weapon_energy_sword_t0).toBe(1)
  })

  it('suggests an unowned alternative without supply details', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('industrial_backbone', 'tech_blueprint')
    state.equipment = { weapon: 'weapon_melee_t0' }
    render(<EncounterList state={state} showLocked search="Scrap Brawler" onStart={() => {}} onSource={() => {}} />)
    const intel = screen.getByText(/An armour disruptor weapon would give you an edge here\./)
    expect(intel.textContent).not.toMatch(/ammunition/i)
  })

  it('suggests a different weapon type for a different target', () => {
    const state = createInitialState(0)
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.questProgress!.completedIds = questRegistry.all().map((quest) => quest.id)
    render(<EncounterList state={state} showLocked={false} search="Service Drone" onStart={() => {}} onSource={() => {}} />)
    expect(screen.getByText(/A ranged pressure weapon would give you an edge here\./)).toBeDefined()
  })

  it('suggests a higher-tier weapon when the player has the skill for it', () => {
    const state = createInitialState(0)
    state.skills.close_quarters.level = 10
    state.equipment = { weapon: 'weapon_melee_t0' }
    state.questProgress!.completedIds = questRegistry.all().map((quest) => quest.id)
    render(<EncounterList state={state} showLocked={false} search="Scavenger Lookout" onStart={() => {}} onSource={() => {}} />)
    expect(screen.getByText(/weapon would give you an edge here/)).toBeDefined()
    expect(screen.queryByText(/Rust District/)).toBeNull()
  })

  it('does not suggest a weapon type that is not an improvement', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds = questRegistry.all().map((quest) => quest.id)
    const activity = encounterActivities.find((entry) => entry.enemyId === 'enemy_bulwark_t0')!
    const combat = new CombatSimulation()
    const candidates = Object.values(items).filter((item): item is EquipmentItem =>
      item instanceof EquipmentItem && item.slot === 'weapon' && !!item.weapon &&
      item.requirements.every((requirement) => (state.skills[requirement.skillId]?.level ?? 0) >= requirement.level))
    const best = candidates.reduce((a, b) => combat.predict(activity, { ...state, equipment: { weapon: a.id } }).damagePerSecond >=
      combat.predict(activity, { ...state, equipment: { weapon: b.id } }).damagePerSecond ? a : b)
    state.equipment = { weapon: best.id }
    if (best.weapon?.ammunitionItemId) state.inventory[best.weapon.ammunitionItemId] = 100
    render(<EncounterList state={state} showLocked={false} search="Ballistic Bulwark (Undercity)" onStart={() => {}} onSource={() => {}} />)
    expect(screen.queryByText(/weapon would give you an edge here/)).toBeNull()
  })
})
