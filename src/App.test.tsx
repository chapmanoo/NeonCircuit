// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { useGameStore } from './app/gameStore'
import { createInitialState } from './engine/progression'
import { skills } from './content/skills'
import { items } from './content/items'
import { saveGame } from './engine/persistence'
import { GearRental } from './domain/GearRental'

vi.mock('./engine/persistence', () => ({
  loadGame: vi.fn(async () => null),
  saveGame: vi.fn(async () => {}),
}))

beforeEach(() => {
  useGameStore.setState({ state: createInitialState(), activeTab: 'overview', hydrated: false, notice: null, offlineSummary: null })
})
afterEach(cleanup)

async function openApp() {
  render(<App />)
  await waitFor(() => expect(useGameStore.getState().hydrated).toBe(true))
}

describe('progression interface', () => {
  it('updates the running supply clock as time passes and hides it for resource-free jobs', async () => {
    await openApp()
    expect(screen.queryByText(/SUPPLY CLOCK/)).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: 'smelt_scrap', activityProgressMs: 2000, inventory: { scrap_metal: 12 } } })
    })
    expect(screen.getByText(/~16s until inputs run short \(3 actions\)/)).toBeDefined()
    act(() => { useGameStore.getState().tick(2000) })
    expect(screen.getByText(/~14s until inputs run short \(3 actions\)/)).toBeDefined()
    act(() => { useGameStore.getState().tick(4000) })
    expect(screen.getByText(/~10s until inputs run short \(2 actions\)/)).toBeDefined()
    act(() => { useGameStore.getState().tick(12000) })
    expect(screen.queryByText(/SUPPLY CLOCK/)).toBeNull()
    expect(useGameStore.getState().state.activeActivityId).toBe('relay_chain')
  })

  it('shows and charges the Procurement-discounted rental rate', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      state.skills.ballistics.level = 10
      state.skills.procurement.level = 81
      state.credits = 1_000_000
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    const state = useGameStore.getState().state
    const rental = new GearRental(state)
    const fee = rental.fee('weapon_ballistic_t1', 1)
    expect(screen.getByText(/Procurement contacts cut the rate by 40%/)).toBeDefined()
    const heading = screen.getByRole('heading', { name: items.weapon_ballistic_t1.name })
    const card = heading.closest('article')
    if (!card) throw new Error('Rental card missing')
    expect(screen.getByText(/add 20% lease time/)).toBeDefined()
    expect(within(card).getByText(`Lease: ${fee.toLocaleString()} PLS per base hour`)).toBeDefined()
    fireEvent.click(within(card).getByRole('button', { name: `LEASE 1H 12M (1H RATE) · ${fee.toLocaleString()} PLS` }))
    expect(useGameStore.getState().state.credits).toBe(1_000_000 - fee)
    expect(useGameStore.getState().state.gearLeases?.weapon?.itemId).toBe('weapon_ballistic_t1')
  })

  it('switches and saves the display typeface without changing game progress', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const typeface = screen.getByRole('combobox', { name: 'Typeface' })
    expect(typeface).toHaveProperty('value', 'circuit')
    const credits = useGameStore.getState().state.credits
    fireEvent.change(typeface, { target: { value: 'classic' } })
    expect(document.querySelector('.app-shell')?.classList.contains('font-classic')).toBe(true)
    expect(useGameStore.getState().state.credits).toBe(credits)
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ fontStyle: 'classic' }))
    fireEvent.change(typeface, { target: { value: 'circuit' } })
    expect(document.querySelector('.app-shell')?.classList.contains('font-circuit')).toBe(true)
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ fontStyle: 'circuit' }))
  })

  it('sells any amount of an item across its stacks from the sell panel', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: null, credits: 0, inventory: { scrap_metal: 100_004 } } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(screen.getByText('2 / 24 SLOTS')).toBeDefined()
    expect(screen.getByText('x99,999')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Select Scrap Metal (stack 2 of 2) to sell' }))
    const panel = screen.getByRole('complementary', { name: 'Sell Scrap Metal' })
    expect(within(panel).getByText('Owned: 100,004 across 2 stacks')).toBeDefined()
    const amount = within(panel).getByRole('spinbutton', { name: 'Sell amount' })
    const slider = within(panel).getByRole('slider', { name: 'Sell amount slider' })
    expect(slider.getAttribute('max')).toBe('100004')
    fireEvent.click(within(panel).getByRole('button', { name: '25%' }))
    expect(amount).toHaveProperty('value', '25001')
    fireEvent.click(within(panel).getByRole('button', { name: 'All but 1' }))
    expect(slider).toHaveProperty('value', '100003')
    fireEvent.change(slider, { target: { value: '400' } })
    expect(amount).toHaveProperty('value', '400')
    fireEvent.change(amount, { target: { value: '999999' } })
    const sell = within(panel).getByRole('button', { name: /^SELL 100,004/ })
    fireEvent.click(sell)
    expect(useGameStore.getState().state.inventory.scrap_metal).toBeUndefined()
    expect(useGameStore.getState().state.credits).toBe(100_004 * items.scrap_metal.baseValue)
    expect(screen.queryByRole('complementary', { name: 'Sell Scrap Metal' })).toBeNull()
  })
  it('shows all live skill levels in the overview and browses a skill without replacing the active process', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, skills: Object.fromEntries(
        Object.entries(state.skills).map(([id, progress], index) => [id, { ...progress, level: index === 0 ? 99 : index + 1 }]),
      ) } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'skills' }))
    const overview = screen.getByRole('region', { name: 'Skill overview' })
    expect(within(overview).getAllByRole('button')).toHaveLength(Object.keys(skills).length)
    for (const definition of Object.values(skills)) {
      expect(within(overview).getByRole('button', {
        name: `Browse ${definition.name}, level ${useGameStore.getState().state.skills[definition.id].level} of ${definition.maximumLevel}`,
      })).toBeDefined()
    }
    expect(screen.getByRole('heading', { name: 'Scavenging LVL 99' })).toBeDefined()
    const activeId = useGameStore.getState().state.activeActivityId
    fireEvent.click(within(overview).getByRole('button', { name: /^Browse Extraction,/ }))
    expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', 'extraction')
    expect(useGameStore.getState().state.activeActivityId).toBe(activeId)
  })

  it.each([
    ['Extract Ore - Undercity', 'Extraction', 'extraction', 'extract_ore_t0', false],
    ['Extract Ore - Citadel', 'Extraction', 'extraction', 'extract_ore_t7', true],
    ['Service Drone', 'Combat', 'ballistics', 'battle_enemy_tech_t0', false],
  ] as const)('opens wiki activity %s in its action screen without starting it', async (name, destination, skillId, activityId, locked) => {
    await openApp()
    if (destination === 'Combat') {
      act(() => {
        const state = useGameStore.getState().state
        useGameStore.setState({ state: { ...state, equipment: { weapon: 'weapon_ballistic_t0' }, inventory: { ammo_t0: 20 } } })
      })
    }
    const activeId = useGameStore.getState().state.activeActivityId
    fireEvent.click(screen.getByRole('button', { name: 'wiki' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Search wiki' }), { target: { value: name } })
    fireEvent.click(screen.getByRole('button', { name: new RegExp(name) }))
    fireEvent.click(within(screen.getByRole('article')).getByRole('button', { name: `Open in ${destination}` }))
    expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', skillId)
    expect(screen.getByRole('textbox', { name: 'Search activities' }).getAttribute('value')).toBe(name)
    expect(screen.getByRole('checkbox', { name: 'Show locked activities' })).toHaveProperty('checked', true)
    expect(useGameStore.getState().state.activeActivityId).toBe(activeId)
    const card = screen.getByRole('heading', { name }).closest('.activity-card')
    if (!(card instanceof HTMLElement)) throw new Error('Selected activity card must be visible')
    const deploy = within(card).getByRole('button', { name: locked ? 'LOCKED' : destination === 'Combat' ? 'ENGAGE' : 'JACK IN' })
    expect(deploy.hasAttribute('disabled')).toBe(locked)
    if (!locked) {
      fireEvent.click(deploy)
      expect(useGameStore.getState().state.activeActivityId).toBe(activityId)
    }
  })

  it('shows fixer payouts and opens quest leads without replacing the running activity', async () => {
    await openApp()
    const activeId = useGameStore.getState().state.activeActivityId
    fireEvent.click(screen.getByRole('button', { name: 'Check the dispatch board' }))
    expect(screen.getByRole('heading', { name: 'Fixer Contracts' })).toBeDefined()
    expect(screen.getByText('One-time payout: 5 PLS / 12 Scavenging XP')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
    expect(screen.getByRole('heading', { name: 'Scavenging Activities' })).toBeDefined()
    expect(screen.getByRole('textbox', { name: 'Search activities' }).getAttribute('value')).toBe('Abandoned Alleyways')
    expect(useGameStore.getState().state.activeActivityId).toBe(activeId)
    fireEvent.click(screen.getByRole('button', { name: 'quests' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Contract view' }), { target: { value: 'completed' } })
    expect(screen.getByText(/No contracts in this view/)).toBeDefined()
    fireEvent.change(screen.getByRole('combobox', { name: 'Contract view' }), { target: { value: 'available' } })
    act(() => { useGameStore.getState().tick(60000) })
    expect(screen.getByRole('heading', { name: 'Wire the Bench' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Dead Drop: Salvage Sweep' })).toBeNull()
    expect(useGameStore.getState().state.credits).toBe(55)
  })
  it('offers every skill and guides missing combat inputs back to their production activity', async () => {
    await openApp()
    const picker = screen.getByRole('combobox', { name: 'Choose a skill' })
    expect(within(picker).getAllByRole('option')).toHaveLength(Object.keys(skills).length)
    act(() => {
      useGameStore.getState().state.equipment!.weapon = 'weapon_ballistic_t0'
    })
    fireEvent.change(picker, { target: { value: 'ballistics' } })
    expect(screen.getByRole('heading', { name: 'Combat Encounters' })).toBeDefined()
    expect(screen.getByText(/Melee beats Ballistic. Ballistic beats Tech. Tech beats Melee./)).toBeDefined()
    fireEvent.click(screen.getByText('Weapon roles and damage rules'))
    expect(screen.getByText(/Precision blade: fast, accurate and supply-free/)).toBeDefined()
    expect(screen.getByText(/Flat armour:.*ballistic -1/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Make Ammunition/ }))
    expect(screen.getByRole('heading', { name: 'Fabrication Activities' })).toBeDefined()
    expect(screen.getByRole('textbox', { name: 'Search activities' }).getAttribute('value')).toContain('Make Ammunition')
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(screen.getByText(/Ranged pressure: accurate, steady fire/)).toBeDefined()
    expect(screen.getByText(/Base attack interval: 2.5s/)).toBeDefined()
  })

  it('opens item source and usage articles directly from an activity output', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: '2 Scrap Metal' }))
    expect(screen.getByRole('heading', { name: 'Scrap Metal' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Acquired from' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Used in' })).toBeDefined()
  })

  it('restores health only after the player stops their activity', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      if (!state.combat) throw new Error('Combat state must be initialized')
      useGameStore.setState({ state: { ...state, combat: { ...state.combat, health: 15 } } })
    })

    const rest = screen.getByRole('button', { name: 'REST WHILE IDLE' })
    expect(rest.hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('img', { name: /^Operator sifting through salvage/ })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'STOP' }))
    expect(screen.getByRole('img', { name: 'Operator waiting for a job' })).toBeDefined()
    fireEvent.click(rest)
    expect(screen.getByText('HEALTH 100/100')).toBeDefined()
    expect(useGameStore.getState().notice?.success).toBe(true)
  })
  it('offers encounter navigation and persists preparation settings without selecting an XP track', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'combat' }))
    expect(screen.getByRole('heading', { name: 'Combat Operations' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Combat Encounters' })).toBeDefined()
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Healing threshold percent' }), { target: { value: '80' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Automatic pharmaceutical' }), { target: { value: 'aegis_t0' } })
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(80)
    expect(useGameStore.getState().state.combat!.pharmaceuticalId).toBe('aegis_t0')
    expect(screen.getByText(/Selected pharmaceutical is out of stock/)).toBeDefined()
  })
})
