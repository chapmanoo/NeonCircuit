// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WikiPage } from './WikiPage'
import { createInitialState } from '../../engine/progression'
import { itemRegistry } from '../../content/items'
import { skillRegistry } from '../../content/skills'

afterEach(cleanup)

describe('Operator Field Guide', () => {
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
    expect(navigation).toEqual(['Mechanics', 'Skills', 'Activities', 'Items', 'Patch Notes'])
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    const combatSkills = screen.getByRole('region', { name: 'combat skills' })
    const names = within(combatSkills).getAllByRole('button').map((button) => button.querySelector('strong')?.textContent)
    expect(names).toEqual([...names].sort((left, right) => (left ?? '').localeCompare(right ?? '')))
  })

  it('makes release history searchable and displays the same player-facing notes', () => {
    const state = createInitialState(0)
    render(<WikiPage playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Patch Notes/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.0\.2/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/guidance drone/)).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'combat health' } })
    expect(screen.getByRole('button', { name: /Version 0\.0\.2/ })).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search Field Guide' }), { target: { value: 'not-a-release' } })
    expect(screen.queryByRole('button', { name: /Version 0\.0\.2/ })).toBeNull()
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
