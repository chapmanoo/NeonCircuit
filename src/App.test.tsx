// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { useGameStore } from './app/gameStore'
import { createInitialState } from './engine/progression'
import { skills } from './content/skills'
import { items } from './content/items'
import { loadGame, saveGame } from './engine/persistence'
import { GearRental } from './domain/GearRental'
import { PetCollection } from './domain/PetCollection'
import { petRegistry } from './content/pets'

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
  it('shows an empty Menagerie before the first contract awards a pet', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    expect(screen.getByRole('heading', { name: 'Menagerie' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toBe('No companions in your menagerie yet.')
    expect(screen.getByRole('heading', { name: 'Procurement Offers' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'White Slime' })).toBeDefined()
    expect(screen.getAllByRole('button', { name: 'LEVEL LOCKED' })).toHaveLength(4)
    for (const button of screen.getAllByRole('button', { name: 'LEVEL LOCKED' })) {
      expect(button).toHaveProperty('disabled', true)
    }
  })

  it('procures a concept companion and reveals its golden palette only at max level', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      state.skills.procurement.level = 10
      state.credits = 5_000
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    fireEvent.click(screen.getByRole('button', { name: 'PROCURE · 5,000 PLS' }))
    expect(screen.getByText(/^Level 1\/99/)).toBeDefined()
    expect(screen.getByText('Feed: Algae Culture (Undercity)')).toBeDefined()
    expect(screen.queryByRole('button', { name: 'GOLDEN PALETTE UNLOCKED' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'PROCURE · 5,000 PLS' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    act(() => {
      const state = useGameStore.getState().state
      state.pets!.progress.nova_ferret = { level: 99, experience: 0 }
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'GOLDEN PALETTE UNLOCKED' }))
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ ownedIds: ['nova_ferret'], activeId: 'nova_ferret', palettes: { nova_ferret: 'golden' } }),
    }))
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    const sprite = document.querySelector('.scene-pet svg')
    expect(sprite?.getAttribute('data-icon-id')).toBe('pet:nova_ferret:golden')
    expect(sprite?.getAttribute('data-icon-family')).toBe('ferret')
    expect(sprite?.getAttribute('viewBox')).toBe('0 0 40 40')
    expect(sprite?.getAttribute('width')).toBe('80')
    expect(document.querySelector('.activity-scene')?.getAttribute('style')).toContain('--pet-space: 32px')
  })

  it('animates Cockatiel wings in the scene while keeping collection artwork static', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      const pets = new PetCollection(state)
      pets.acquire('cockatiel', Date.now())
      pets.activate('cockatiel', Date.now())
      state.pets!.progress.cockatiel = { level: 99, experience: 0 }
      pets.setPalette('cockatiel', 'golden')
      useGameStore.setState({ state: { ...state } })
    })
    const scene = document.querySelector('.scene-pet [data-icon-id="pet:cockatiel:golden"]')
    expect(scene?.querySelector('.pixel-image-wing')?.getAttribute('href')).toContain('cockatiel_golden_wing')
    expect(scene?.querySelector('image:not(.pixel-image-wing)')?.getAttribute('href')).toContain('cockatiel_golden_front')
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    const card = screen.getByRole('heading', { name: 'Cockatiel' }).closest('article')!
    expect(card.querySelector('[data-icon-id="pet:cockatiel:golden"]')).not.toBeNull()
    expect(card.querySelector('.pixel-image-wing')).toBeNull()
  })

  it('keeps the prismatic discovery secret until eligible and merges into one persistent palette-selectable companion', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      const collection = new PetCollection(state)
      for (const id of petRegistry.get('prismatic_slime')!.mergeFrom) {
        collection.acquire(id, Date.now())
        state.pets!.progress[id] = { level: 99, experience: 0 }
      }
      state.pets!.progress.white_slime.level = 98
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    expect(screen.queryByRole('button', { name: 'MERGE SLIMES' })).toBeNull()
    expect(screen.queryByText(/Prismatic/)).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      state.pets!.progress.white_slime.level = 99
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    fireEvent.click(screen.getByRole('button', { name: 'MERGE SLIMES' }))
    expect(screen.getByRole('heading', { name: 'Prismatic Slime' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Green Slime' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Procurement Offers' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'White Slime' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Nova Ferret' })).toBeDefined()
    expect(screen.getByText('No upkeep required. Bonus effects remain available while inactive.')).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ ownedIds: ['prismatic_slime'] }),
    }))
    for (const palette of ['purple', 'golden']) {
      fireEvent.change(screen.getByRole('combobox', { name: 'Palette for Prismatic Slime' }), { target: { value: palette } })
      expect(document.querySelector('.pet-card-art svg')?.getAttribute('data-icon-id'))
        .toBe(`pet:prismatic_slime:${palette}`)
    }
  })

  it('keeps the Equipment Pet Module and Menagerie active companion synchronized and persisted', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    const emptyModule = screen.getByRole('article', { name: 'Pet Module' })
    expect(within(emptyModule).queryByRole('combobox')).toBeNull()
    expect(within(emptyModule).getByRole('button', { name: 'Remove Pet' })).toHaveProperty('disabled', true)
    const initialPetState = structuredClone(useGameStore.getState().state.pets)
    fireEvent.click(within(emptyModule).getByRole('button', { name: 'Select Pet' }))
    expect(screen.getByRole('heading', { name: 'Menagerie' })).toBeDefined()
    expect(useGameStore.getState().state.pets).toEqual(initialPetState)
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    act(() => {
      const state = useGameStore.getState().state
      new PetCollection(state).acquire('green_slime', Date.now())
      useGameStore.setState({ state: { ...state } })
    })
    const progress = structuredClone(useGameStore.getState().state.pets!.progress)
    fireEvent.click(screen.getByRole('button', { name: 'Select Pet' }))
    expect(useGameStore.getState().state.pets!.activeId).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    expect(useGameStore.getState().state.pets!.activeId).toBe('green_slime')
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ activeId: 'green_slime' }),
    }))
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    expect(screen.getByRole('button', { name: 'DISMISS' })).toHaveProperty('ariaPressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'DISMISS' }))
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(within(screen.getByRole('article', { name: 'Pet Module' })).getByRole('heading', { name: 'Empty socket' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Select Pet' }))
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(within(screen.getByRole('article', { name: 'Pet Module' })).getByRole('heading', { name: 'Green Slime' })).toBeDefined()
    expect(screen.getByRole('article', { name: 'Pet Module' }).querySelector('svg')?.getAttribute('data-icon-id')).toBe('pet:green_slime')
    fireEvent.click(screen.getByRole('button', { name: 'Select Pet' }))
    expect(useGameStore.getState().state.pets!.activeId).toBe('green_slime')
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Pet' }))
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ activeId: null }),
    }))
    expect(useGameStore.getState().state.pets!.progress).toEqual(progress)
    expect(useGameStore.getState().state.pets!.ownedIds).toEqual(['green_slime'])
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    expect(screen.getByRole('button', { name: 'MAKE ACTIVE' })).toBeDefined()
  })

  it('shows release notes after the offline summary and persists dismissal', async () => {
    const legacy = createInitialState(Date.now() - 2000)
    delete legacy.lastSeenVersion
    vi.mocked(loadGame).mockResolvedValueOnce(legacy)
    await openApp()
    expect(screen.getByRole('heading', { name: 'While You Were Offline' })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'COPY THAT' }))
    const dialog = screen.getByRole('dialog', { name: "What's New in 0.1.0" })
    expect(within(dialog).getByText(/Changes since version 0\.0\.1/)).toBeDefined()
    expect(within(dialog).getByText(/guidance drone/)).toBeDefined()
    expect(within(dialog).getByText(/Meet Green Slime/)).toBeDefined()
    expect(dialog.textContent).not.toMatch(/golden|palette swap/i)
    expect(document.activeElement).toBe(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'GOT IT' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: '0.1.0' }))
    fireEvent.click(screen.getByRole('button', { name: 'Field Guide' }))
    fireEvent.click(screen.getByRole('button', { name: /^Patch Notes/ }))
    expect(within(screen.getByRole('article')).getByText(/Meet Green Slime/)).toBeDefined()
  })

  it('does not show upgrade notes for a new player', async () => {
    await openApp()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(useGameStore.getState().state.lastSeenVersion).toBe('0.1.0')
  })

  it('shows the update after importing a legacy save', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const legacy = createInitialState()
    delete legacy.lastSeenVersion
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(legacy) })
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    expect(await screen.findByRole('dialog', { name: "What's New in 0.1.0" })).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: '0.0.1' }))
  })

  it('blocks gameplay when a save belongs to a newer game version', async () => {
    vi.mocked(loadGame).mockResolvedValueOnce({ ...createInitialState(), lastSeenVersion: '0.2.0' })
    render(<App />)
    expect((await screen.findByRole('alert')).textContent).toContain('Unsupported saved game version')
    expect(screen.queryByRole('navigation')).toBeNull()
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(createInitialState()) })
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    await waitFor(() => expect(screen.getByRole('navigation')).toBeDefined())
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: '0.1.0' }))
  })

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

  it('applies and persists independent display preferences without changing progress', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const credits = useGameStore.getState().state.credits
    fireEvent.change(screen.getByRole('combobox', { name: 'Colour scheme' }), { target: { value: 'contrast' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Text size' }), { target: { value: 'large' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Panel size' }), { target: { value: 'small' } })
    expect(document.querySelector('.app-shell')?.classList.contains('theme-contrast')).toBe(true)
    expect(document.querySelector('.app-shell')?.classList.contains('text-large')).toBe(true)
    expect(document.querySelector('.app-shell')?.classList.contains('panels-small')).toBe(true)
    expect(useGameStore.getState().state.credits).toBe(credits)
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ colorScheme: 'contrast', textSize: 'large', panelSize: 'small' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Colour scheme' }), { target: { value: 'ember' } })
    expect(document.querySelector('.app-shell')?.classList.contains('theme-ember')).toBe(true)
  })

  it('updates the sell panel offset when the topbar changes height', async () => {
    let notifyResize: (() => void) | undefined
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { notifyResize = callback }
      observe() {}
      disconnect() { disconnect() }
    })
    try {
      await openApp()
      const header = document.querySelector<HTMLElement>('.topbar')!
      const main = header.parentElement!
      const bounds = vi.spyOn(header, 'getBoundingClientRect')
      bounds.mockReturnValue(new DOMRect(0, 0, 320, 126))
      expect(notifyResize).toBeDefined()
      notifyResize?.()
      expect(main.style.getPropertyValue('--sell-panel-top')).toBe('126px')
      bounds.mockReturnValue(new DOMRect(0, 0, 320, 142.5))
      notifyResize?.()
      expect(main.style.getPropertyValue('--sell-panel-top')).toBe('142.5px')
      cleanup()
      expect(disconnect).toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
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

  it('expands grouped, alphabetized skill shortcuts and navigates without replacing the active gig', async () => {
    await openApp()
    const navigation = within(screen.getByRole('navigation'))
    const toggle = navigation.getByRole('button', { name: /^skills$/ })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('region', { name: 'Skill overview' })).toBeDefined()
    const shortcuts = within(navigation.getByLabelText('Skill shortcuts'))
    const categories = ['gathering', 'production', 'utility', 'passive', 'combat']
    const names: string[] = []
    for (const category of categories) {
      const group = within(shortcuts.getByRole('region', { name: `${category} skills` }))
      const groupNames = group.getAllByRole('button').map((button) => button.textContent ?? '')
      expect(groupNames).toEqual([...groupNames].sort((a, b) => a.localeCompare(b)))
      expect(groupNames).toEqual(Object.values(skills).filter((skill) => skill.category === category).map((skill) => skill.name).sort((a, b) => a.localeCompare(b)))
      names.push(...groupNames)
    }
    expect(names).toHaveLength(Object.keys(skills).length)
    const activeId = useGameStore.getState().state.activeActivityId
    fireEvent.click(shortcuts.getByRole('button', { name: 'Extraction' }))
    expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', 'extraction')
    expect(useGameStore.getState().state.activeActivityId).toBe(activeId)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(shortcuts.getByRole('button', { name: 'Automation' }))
    expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', 'automation')
    expect(useGameStore.getState().state.activeActivityId).toBe(activeId)
    fireEvent.keyDown(shortcuts.getByRole('button', { name: 'Automation' }), { key: 'Escape' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(toggle)
    fireEvent.click(toggle)
    fireEvent.click(navigation.getByRole('button', { name: 'inventory' }))
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('closes skill shortcuts after choosing a skill on mobile', async () => {
    await openApp()
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 500 })
      const navigation = within(screen.getByRole('navigation'))
      const toggle = navigation.getByRole('button', { name: /^skills$/ })
      fireEvent.click(toggle)
      fireEvent.click(within(navigation.getByLabelText('Skill shortcuts')).getByRole('button', { name: 'Ballistics' }))
      expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', 'ballistics')
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
    } finally {
      if (width) Object.defineProperty(window, 'innerWidth', width)
    }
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
    fireEvent.click(screen.getByRole('button', { name: 'Field Guide' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: name } })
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

  it('guides a new operator to the first quest and first gig', async () => {
    await openApp()
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'View first quest' }))
    expect(screen.getByRole('heading', { name: 'Fixer Contracts' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    fireEvent.click(screen.getByRole('button', { name: 'View first gig' }))
    expect(screen.getByRole('heading', { name: 'Scavenging Activities' })).toBeDefined()
    expect(screen.getByRole('textbox', { name: 'Search activities' })).toHaveProperty('value', 'Abandoned Alleyways')
  })

  it('keeps the active gig visible and exposes health while fighting on other pages', async () => {
    await openApp()
    expect(screen.getByText('CURRENT GIG')).toBeDefined()
    expect(within(screen.getByRole('banner')).getByText('Abandoned Alleyways')).toBeDefined()
    expect(within(screen.getByRole('banner')).getByRole('progressbar', { name: 'Scavenging level progress' })).toBeDefined()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0' } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(screen.getByText('OPERATOR HEALTH')).toBeDefined()
    expect(screen.getByText('100/100 HP')).toBeDefined()
    expect(screen.getByText('Service Drone')).toBeDefined()
  })

  it('updates both health bars and warns when the readied auto-patch runs out', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      if (!state.combat) throw new Error('Combat state must be initialized')
      useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0', activityProgressMs: 0,
        equipment: { weapon: 'weapon_melee_t0' }, inventory: { medicine_t0: 1, medicine_t1: 5 },
        combat: { ...state.combat, health: 40, healingItemId: 'medicine_t0', healingThresholdPercent: 50 } } })
    })
    const header = within(screen.getByRole('banner'))
    let bar = header.getByRole('progressbar', { name: 'Operator health' })
    expect(bar.getAttribute('aria-valuenow')).toBe('40')
    expect(bar.querySelector('.health-fill')?.getAttribute('style')).toContain('width: 40%')
    const damagedColor = bar.querySelector<HTMLElement>('.health-fill')?.style.backgroundColor
    expect(damagedColor).toBe('rgb(219, 211, 87)')
    expect(bar.classList.contains('health-track-warning')).toBe(false)

    act(() => { useGameStore.getState().tick(250) })
    bar = header.getByRole('progressbar', { name: 'Operator health' })
    expect(bar.getAttribute('aria-valuenow')).toBe('60')
    expect(bar.querySelector('.health-fill')?.getAttribute('style')).toContain('width: 60%')
    expect(bar.querySelector<HTMLElement>('.health-fill')?.style.backgroundColor).toBe('rgb(166, 219, 87)')
    expect(bar.classList.contains('health-track-warning')).toBe(true)
    expect(header.getByText('+20').classList.contains('health-gain')).toBe(true)
    expect(bar.getAttribute('aria-valuetext')).toContain('no healing supplies readied')
    expect(header.getByText('NO PATCHES READY')).toBeDefined()
    const sceneBar = document.querySelector('.scene-meter.operator .health-track')
    expect(sceneBar?.getAttribute('aria-valuenow')).toBe('60')
    expect(sceneBar?.classList.contains('health-track-warning')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(header.getByText('NO PATCHES READY')).toBeDefined()
    act(() => { useGameStore.getState().selectMedicine('medicine_t1') })
    expect(header.queryByText('NO PATCHES READY')).toBeNull()
    expect(header.getByRole('progressbar', { name: 'Operator health' }).classList.contains('health-track-warning')).toBe(false)
    act(() => { useGameStore.getState().selectMedicine(null) })
    expect(header.getByText('NO PATCHES READY')).toBeDefined()
    act(() => { useGameStore.getState().stopActivity() })
    expect(header.queryByRole('progressbar', { name: 'Operator health' })).toBeNull()
  })

  it('tracks Defence and Vitality levels, progress and recorded combat XP', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'combat' }))
    const progress = within(screen.getByRole('region', { name: 'Defence and Vitality progress' }))
    expect(progress.getByText('Defence · Level 1/99')).toBeDefined()
    expect(progress.getByText('Vitality · Level 1/99')).toBeDefined()
    act(() => {
      const state = useGameStore.getState().state
      if (!state.combat) throw new Error('Combat state must be initialized')
      useGameStore.setState({ state: { ...state,
        skills: { ...state.skills, defence: { ...state.skills.defence, level: 2, experience: 10 },
          vitality: { ...state.skills.vitality, level: 99, experience: 0 } },
        combat: { ...state.combat, experienceBySkill: { defence: 31, vitality: 120 } } } })
    })
    expect(progress.getByText('Defence · Level 2/99')).toBeDefined()
    expect(progress.getByRole('progressbar', { name: 'Defence level progress' }).getAttribute('aria-valuenow')).toBe('22')
    expect(progress.getByText('10 / 46 XP · 31 combat XP earned')).toBeDefined()
    expect(progress.getByRole('progressbar', { name: 'Vitality level progress' }).getAttribute('aria-valuenow')).toBe('100')
    expect(progress.getByText('MAX LEVEL · 120 combat XP earned')).toBeDefined()
  })

  it('expands the desktop combat tracker on hover and keyboard focus, and tracks live progress', async () => {
    await openApp()
    const header = within(screen.getByRole('banner'))
    expect(header.queryByRole('button', { name: 'Toggle Defence and Vitality experience' })).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0' } })
    })
    const toggle = header.getByRole('button', { name: 'Toggle Defence and Vitality experience' })
    const tracker = toggle.parentElement
    if (!tracker) throw new Error('Combat tracker missing')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(header.queryByRole('region', { name: 'Defence and Vitality progress' })).toBeNull()
    fireEvent.mouseEnter(tracker)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const progress = within(header.getByRole('region', { name: 'Defence and Vitality progress' }))
    expect(progress.getByText('Defence · Level 1/99')).toBeDefined()
    expect(progress.getByText('Vitality · Level 1/99')).toBeDefined()
    act(() => {
      const state = useGameStore.getState().state
      if (!state.combat) throw new Error('Combat state must be initialized')
      useGameStore.setState({ state: { ...state,
        skills: { ...state.skills, defence: { ...state.skills.defence, level: 2, experience: 10 },
          vitality: { ...state.skills.vitality, level: 99, experience: 0 } },
        combat: { ...state.combat, experienceBySkill: { defence: 31, vitality: 120 } } } })
    })
    expect(progress.getByRole('progressbar', { name: 'Defence level progress' }).getAttribute('aria-valuenow')).toBe('22')
    expect(progress.getByText('10 / 46 XP · 31 combat XP earned')).toBeDefined()
    expect(progress.getByText('MAX LEVEL · 120 combat XP earned')).toBeDefined()
    fireEvent.mouseLeave(tracker)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.focus(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.keyDown(toggle, { key: 'Escape' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(header.getByText('Defence · Level 2/99')).toBeDefined()
    act(() => { useGameStore.getState().stopActivity() })
    expect(header.queryByRole('button', { name: 'Toggle Defence and Vitality experience' })).toBeNull()
    expect(header.queryByRole('region', { name: 'Defence and Vitality progress' })).toBeNull()
  })

  it('shows and renews transient header health changes without carrying them into a new fight', async () => {
    await openApp()
    vi.useFakeTimers()
    try {
      const setHealth = (health: number) => {
        const state = useGameStore.getState().state
        if (!state.combat) throw new Error('Combat state must be initialized')
        useGameStore.setState({ state: { ...state, combat: { ...state.combat, health } } })
      }
      act(() => {
        const state = useGameStore.getState().state
        useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0' } })
      })
      const header = within(screen.getByRole('banner'))
      expect(document.querySelector('.header-health-change')).toBeNull()
      act(() => { setHealth(95) })
      const firstLoss = header.getByText('-5')
      expect(firstLoss.classList.contains('health-loss')).toBe(true)
      expect(firstLoss.getAttribute('aria-hidden')).toBe('true')

      act(() => { vi.advanceTimersByTime(1200) })
      act(() => { setHealth(90) })
      expect(header.getByText('-5')).not.toBe(firstLoss)
      act(() => { vi.advanceTimersByTime(2399) })
      expect(header.getByText('-5')).toBeDefined()
      act(() => { vi.advanceTimersByTime(1) })
      expect(document.querySelector('.header-health-change')).toBeNull()

      act(() => { setHealth(97) })
      expect(header.getByText('+7').classList.contains('health-gain')).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
      expect(header.getByText('+7')).toBeDefined()
      act(() => { useGameStore.getState().stopActivity() })
      expect(document.querySelector('.header-health-change')).toBeNull()
      act(() => {
        const state = useGameStore.getState().state
        useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0' } })
      })
      expect(document.querySelector('.header-health-change')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('keeps the header tracker synchronized with the active skill across pages, level changes and idle', async () => {
    await openApp()
    const header = within(screen.getByRole('banner'))
    let tracker = header.getByRole('progressbar', { name: 'Scavenging level progress' })
    expect(tracker.getAttribute('aria-valuenow')).toBe('0')
    act(() => { useGameStore.getState().tick(5000) })
    expect(tracker.getAttribute('aria-valuenow')).toBe('38')
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(header.getByText('8 / 21 XP')).toBeDefined()

    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_tech_t0', equipment: { weapon: 'weapon_ballistic_t0' },
        skills: { ...state.skills, ballistics: { ...state.skills.ballistics, level: 99, experience: 0 } } } })
    })
    tracker = header.getByRole('progressbar', { name: 'Ballistics level progress' })
    expect(tracker.getAttribute('aria-valuenow')).toBe('100')
    expect(header.getByText('MAX LEVEL')).toBeDefined()
    expect(header.getByText('Peak calibration reached.')).toBeDefined()
    act(() => { useGameStore.getState().stopActivity() })
    expect(header.getByText('NO ACTIVE SKILL')).toBeDefined()
    expect(header.queryByRole('progressbar')).toBeNull()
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
