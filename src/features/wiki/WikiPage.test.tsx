// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WikiPage } from './WikiPage'
import { createInitialState } from '../../engine/progression'
import { itemRegistry } from '../../content/items'
import { skillRegistry } from '../../content/skills'
import { PetCollection } from '../../domain/PetCollection'
import { petRegistry } from '../../content/pets'

afterEach(cleanup)

describe('Operator Field Guide', () => {
  it('hides the merged slime until unlocked, then excludes consumed slimes from the index', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    for (const id of petRegistry.get('prismatic_slime')!.mergeFrom) {
      collection.acquire(id, 0)
      state.pets!.progress[id] = { level: 99, experience: 0 }
    }
    state.pets!.progress.white_slime.level = 98
    const props = { playerSkills: state.skills, inventory: {}, activityMastery: {}, onOpenActivity: vi.fn() }
    const { rerender } = render(<WikiPage {...props} pets={state.pets} />)
    fireEvent.click(screen.getByRole('button', { name: /^Pets/ }))
    expect(screen.queryByRole('button', { name: /Prismatic Slime/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Pets\s*9/ })).toBeDefined()
    state.pets!.progress.white_slime.level = 99
    collection.merge('prismatic_slime')
    rerender(<WikiPage {...props} pets={state.pets} />)
    expect(screen.getByRole('button', { name: /^Pets\s*4/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Green Slime/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Prismatic Slime/ }))
    expect(within(screen.getByRole('article')).getByText(/No upkeep required/)).toBeDefined()
  })

  it('lists concept companions with their fixed feed, bonuses and Procurement requirements', () => {
    const state = createInitialState(0)
    render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Pets/ }))
    for (const id of ['nova_ferret', 'cockatiel', 'neko_01']) {
      const pet = petRegistry.get(id)!
      fireEvent.click(screen.getByRole('button', { name: new RegExp(pet.name) }))
      const article = screen.getByRole('article')
      expect(article.querySelector('header svg')?.getAttribute('data-icon-id')).toBe(`pet:${id}`)
      expect(article.textContent).toContain(pet.procurementOffer!.price.toLocaleString())
      expect(article.textContent).toContain(`level ${pet.procurementOffer!.requiredLevel}`)
      expect(article.textContent).toContain(id === 'neko_01' ? 'Copper Wire' : 'Algae Culture')
      expect(article.textContent).toContain('3%')
      expect(article.textContent).not.toMatch(/golden/i)
    }
  })
  it('shows decorative pixel art in every index and article without changing navigation labels', () => {
    const state = createInitialState(0)
    const onOpen = vi.fn()
    const { container } = render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={onOpen} />)
    const alley = screen.getByRole('button', { name: /Abandoned Alleyways/ })
    expect(alley.querySelector('svg')?.getAttribute('data-icon-id')).toBe('activity:abandoned_alleyways')
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('activity:abandoned_alleyways')
    fireEvent.click(screen.getByRole('button', { name: 'Open in Scavenging' }))
    expect(onOpen).toHaveBeenCalledWith('abandoned_alleyways')
    fireEvent.click(screen.getByRole('button', { name: /^Items/ }))
    expect(container.querySelectorAll('.wiki-list svg[data-icon-id^="item:"]').length).toBe(itemRegistry.all().length)
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('item:scrap_metal')
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    expect(container.querySelectorAll('.wiki-list svg[data-icon-id^="skill:"]').length).toBe(skillRegistry.all().length)
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('skill:scavenging')
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    for (const svg of container.querySelectorAll('.pixel-icon')) expect(svg.getAttribute('aria-hidden')).toBe('true')
  })

  it('uses the relevant skill level and displays currency and mastery data', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 99
    render(<WikiPage playerSkills={state.skills} inventory={state.inventory} activityMastery={{ relay_chain: 300 }} onOpenActivity={vi.fn()} />)
    const lattice = screen.getByRole('button', { name: /Lattice Chain/ })
    expect(within(lattice).getByText('LOCKED')).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Relay Chain/ }))
    const article = screen.getByRole('article')
    expect(within(article).getByText('1 PLS')).toBeDefined()
    expect(within(article).getByText('120 PLS')).toBeDefined()
    expect(within(article).getByText('300 muscle memory XP earned on this blockchain.')).toBeDefined()
    expect(within(article).getByText(/No input cost or inventory space required/)).toBeDefined()
  })

  it('cross-links recipe inputs to item sources, uses and equipment effects', () => {
    const state = createInitialState(0)
    state.inventory = { alloy_ingot: 2, circuit: 1 }
    render(<WikiPage playerSkills={state.skills} inventory={state.inventory} activityMastery={{}} balance={50} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /Fabricate Salvage Multitools/ }))
    let article = screen.getByRole('article')
    expect(within(article).getByText('5 PLS per action (wallet: 50)')).toBeDefined()
    fireEvent.click(within(article).getByRole('button', { name: 'Alloy Ingot' }))
    article = screen.getByRole('article')
    expect(within(article).getByRole('heading', { name: 'Used in' })).toBeDefined()
    expect(within(article).getByRole('button', { name: /Smelt Alloy Ingots/ })).toBeDefined()
    fireEvent.click(within(article).getByRole('button', { name: /Fabricate Salvage Multitools/ }))
    fireEvent.click(within(screen.getByRole('article')).getByRole('button', { name: /Salvage Multitool.*guaranteed/ }))
    article = screen.getByRole('article')
    expect(within(article).getByRole('heading', { name: 'Equipment effects' })).toBeDefined()
    expect(within(article).getByText('10% shorter Scavenging actions')).toBeDefined()
  })

  it('orders categories and groups alphabetized skills in the index', () => {
    const state = createInitialState(0)
    const { container } = render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    const navigation = [...container.querySelectorAll('.wiki-nav span')].map((label) => label.textContent)
    expect(navigation).toEqual(['Mechanics', 'Skills', 'Activities', 'Items', 'Pets', 'Patch Notes'])
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    const combatSkills = screen.getByRole('region', { name: 'combat skills' })
    const names = within(combatSkills).getAllByRole('button').map((button) => button.querySelector('strong')?.textContent)
    expect(names).toEqual([...names].sort((left, right) => (left ?? '').localeCompare(right ?? '')))
  })

  it('makes release history searchable and displays the same player-facing notes', () => {
    const state = createInitialState(0)
    render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Patch Notes/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.1\.0/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/Meet Green Slime/)).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/golden|palette/i)
    expect(screen.getByRole('article').textContent).not.toMatch(/\d+(?:\.\d+)?%|\d[\d,]* PLS|rounded down|fence value/i)
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'Green Slime' } })
    expect(screen.getByRole('button', { name: /Version 0\.1\.0/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Version 0\.0\.2/ })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'combat health' } })
    expect(screen.getByRole('button', { name: /Version 0\.0\.2/ })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.0\.2/ }))
    expect(within(screen.getByRole('article')).getByText(/guidance drone/)).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'not-a-release' } })
    expect(screen.queryByRole('button', { name: /Version 0\.0\.2/ })).toBeNull()
  })

  it('indexes pets with artwork, upkeep, effects, acquisition and shared XP without revealing secret cosmetics', () => {
    const state = createInitialState(0)
    render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Pets/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'scavenging' } })
    fireEvent.click(screen.getByRole('button', { name: /Green Slime/ }))
    const article = screen.getByRole('article')
    expect(article.querySelector('header svg')?.getAttribute('data-icon-id')).toBe('pet:green_slime')
    expect(article.textContent).toContain('2% shorter Scavenging actions when fed; 4% while active.')
    expect(article.textContent).toContain('1 item every 2h')
    expect(article.textContent).toContain('Choose any item in your stash')
    expect(article.textContent).toContain('Contract reward: Dead Drop: Salvage Sweep.')
    expect(article.textContent).toContain('50% of each individual activity or combat XP award')
    expect(article.textContent).toContain("10% of the consumed item's fence value per hour")
    expect(article.textContent).not.toMatch(/golden|palette/i)
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'not-a-pet' } })
    expect(screen.queryByRole('button', { name: /Green Slime/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Mechanics/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: 'Pets' })).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/golden|palette/i)
  })

  it('uses muscle memory consistently in the mechanics and activity descriptions', () => {
    const state = createInitialState(0)
    render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    expect(screen.getByRole('article').textContent).not.toMatch(/\bmastery\b/i)
    fireEvent.click(screen.getByRole('button', { name: /^Mechanics/ }))
    expect(screen.getByRole('button', { name: /Muscle Memory/ })).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/\bmastery\b/i)
  })
})
