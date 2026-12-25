// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumenFieldGuide } from './LumenFieldGuide'
import { createInitialState } from '../../engine/progression'
import { itemRegistry } from '../../content/items'
import { skillRegistry } from '../../content/skills'
import { PetCollection } from '../../domain/PetCollection'
import { petRegistry } from '../../content/pets'

afterEach(cleanup)

function openIndexGroup(name: string) {
  const group = document.querySelector<HTMLDetailsElement>(`details[data-index-group="${name}"]`)
  if (!group) throw new Error(`Missing index group: ${name}`)
  if (!group.open) fireEvent.click(group.querySelector('summary')!)
}

describe('LUMEN-8 knowledge', () => {
  it('hides targets for locked skills in the activity and skill indexes', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('industrial_backbone')
    const props = { playerState: state, playerSkills: state.skills, inventory: state.inventory,
      activityMastery: {}, onOpenActivity: vi.fn() }
    render(<LumenFieldGuide {...props} />)
    openIndexGroup('Combat Encounters')
    expect(screen.getByRole('button', { name: /Scavenger Lookout/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Scrap Brawler/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Service Drone/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    openIndexGroup('combat')
    fireEvent.click(screen.getByRole('button', { name: /Close Quarters/ }))
    expect(within(screen.getByRole('article')).getByRole('button', { name: /Scavenger Lookout/ })).toBeDefined()
    expect(within(screen.getByRole('article')).queryByRole('button', { name: /Scrap Brawler/ })).toBeNull()
    expect(within(screen.getByRole('article')).queryByRole('button', { name: /Service Drone/ })).toBeNull()
  })

  it('hides targets for locked skills in item sources until the skill unlocks', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('industrial_backbone')
    const props = { playerState: state, playerSkills: state.skills, inventory: state.inventory,
      activityMastery: {}, onOpenActivity: vi.fn() }
    const { rerender } = render(<LumenFieldGuide {...props} />)
    fireEvent.click(screen.getByRole('button', { name: /^Items/ }))
    fireEvent.change(screen.getByRole('textbox', { name: /Search LUMEN-8/ }), { target: { value: 'Scrap Metal' } })
    openIndexGroup('material')
    fireEvent.click(screen.getByRole('button', { name: /Scrap Metal.*OWNED/ }))
    expect(within(screen.getByRole('article')).queryByRole('button', { name: /Scrap Brawler/ })).toBeNull()

    state.questProgress!.completedIds.push('armour_up')
    rerender(<LumenFieldGuide {...props} />)
    expect(within(screen.getByRole('article')).getByRole('button', { name: /Scrap Brawler/ })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /^Activities/ }))
    openIndexGroup('Combat Encounters')
    expect(screen.getByRole('button', { name: /Scrap Brawler/ })).toBeDefined()
    expect(screen.getByRole('button', { name: /Service Drone/ })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Scrap Brawler/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: 'Scrap Brawler' })).toBeDefined()
    state.questProgress!.completedIds = ['industrial_backbone']
    rerender(<LumenFieldGuide {...props} />)
    expect(within(screen.getByRole('article')).queryByText(/Scrap Brawler/)).toBeNull()
    expect(within(screen.getByRole('article')).getByText(/Select an available activity/)).toBeDefined()
  })

  it('shows target counter-skill level requirements independently of the equipped weapon', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('armour_up')
    state.skills.close_quarters.level = 99
    state.skills.ballistics.level = 9
    state.equipment = { weapon: 'weapon_melee_t0' }
    const props = { playerState: state, playerSkills: state.skills, equipment: state.equipment,
      inventory: state.inventory, activityMastery: {}, onOpenActivity: vi.fn() }
    const { rerender } = render(<LumenFieldGuide {...props} />)
    fireEvent.click(screen.getByRole('button', { name: /^Activities/ }))
    fireEvent.change(screen.getByRole('textbox', { name: /Search LUMEN-8/ }), { target: { value: 'Sentry Turret' } })
    openIndexGroup('Combat Encounters')
    fireEvent.click(screen.getByRole('button', { name: /Sentry Turret.*LOCKED/ }))
    const article = screen.getByRole('article')
    expect(within(article).getByText('Ballistics 10')).toBeDefined()
    expect(within(article).getByText('LOCKED')).toBeDefined()
    state.skills.ballistics.level = 10
    rerender(<LumenFieldGuide {...props} />)
    expect(within(article).getByText('UNLOCKED')).toBeDefined()
  })

  it('shows locked skills and their contract requirements without opening their gigs', () => {
    const state = createInitialState(0)
    const onOpenActivity = vi.fn()
    render(<LumenFieldGuide playerState={state} playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={onOpenActivity} />)
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    openIndexGroup('production')
    const electronics = screen.getByRole('button', { name: /Electronics.*LOCKED/ })
    fireEvent.click(electronics)
    expect(screen.getByRole('article').textContent).toContain('Recover Copper Wire')
    fireEvent.click(screen.getByRole('button', { name: /^Activities/ }))
    fireEvent.change(screen.getByRole('textbox', { name: /Search LUMEN-8/ }), { target: { value: 'Assemble Circuit Boards' } })
    openIndexGroup('Electronics')
    fireEvent.click(screen.getByRole('button', { name: /Assemble Circuit Boards/ }))
    const open = screen.getByRole('button', { name: 'Open in Electronics' })
    expect(open.hasAttribute('disabled')).toBe(true)
    fireEvent.click(open)
    expect(onOpenActivity).not.toHaveBeenCalled()
  })

  it('presents knowledge and tips through LUMEN-8 without changing the knowledge selection', () => {
    const state = createInitialState(0)
    const onOpenActivity = vi.fn()
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={onOpenActivity} />)
    expect(screen.getByRole('heading', { name: 'LUMEN-8' })).toBeDefined()
    expect(screen.getByText(/Knowledge uplink established/)).toBeDefined()
    expect(screen.queryByText(/Field Guide/)).toBeNull()
    const panel = screen.getByRole('region', { name: 'LUMEN-8 tips' })
    const chat = within(panel)
    const contact = chat.getByRole('button', { name: 'Ask for a tip' })
    const article = screen.getByRole('article')
    const initialArticle = article.textContent
    expect(contact.getAttribute('aria-expanded')).toBe('false')
    expect(chat.queryByRole('button', { name: 'Another tip' })).toBeNull()
    fireEvent.click(contact)
    const sidebar = panel.closest('.lumen-field-guide-sidebar')
    expect(sidebar?.lastElementChild).toBe(panel)
    expect(panel.previousElementSibling?.lastElementChild?.textContent).toMatch(/^Patch Notes/)
    expect(contact.getAttribute('aria-expanded')).toBe('true')
    const firstTip = within(panel).getByText(/Production advisory: recipes repeat automatically/)
    expect(firstTip.getAttribute('aria-live')).toBe('polite')
    fireEvent.click(within(panel).getByRole('button', { name: 'Another tip' }))
    expect(within(panel).getByText(/Equipment advisory: stored tools provide no bonuses/)).toBeDefined()
    for (let i = 0; i < 4; i++) fireEvent.click(within(panel).getByRole('button', { name: 'Another tip' }))
    expect(within(panel).getByText(/Production advisory: recipes repeat automatically/)).toBeDefined()
    expect(article.textContent).toBe(initialArticle)
    expect(onOpenActivity).not.toHaveBeenCalled()
    fireEvent.click(within(panel).getByRole('button', { name: 'Close tips' }))
    expect(contact.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(contact)
    expect(chat.queryByRole('button', { name: 'Another tip' })).toBeNull()
    fireEvent.click(contact)
    expect(within(panel).getByText(/Production advisory: recipes repeat automatically/)).toBeDefined()
  })

  it('hides the merged slime until unlocked, then excludes consumed slimes from the index', () => {
    const state = createInitialState(0)
    const collection = new PetCollection(state)
    for (const id of petRegistry.get('prismatic_slime')!.mergeFrom) {
      collection.acquire(id, 0)
      state.pets!.progress[id] = { level: 99, experience: 0 }
    }
    state.pets!.progress.white_slime.level = 98
    const props = { playerSkills: state.skills, inventory: {}, activityMastery: {}, onOpenActivity: vi.fn() }
    const { rerender } = render(<LumenFieldGuide {...props} pets={state.pets} />)
    fireEvent.click(screen.getByRole('button', { name: /^Pets/ }))
    expect(screen.queryByRole('button', { name: /Prismatic Slime/ })).toBeNull()
    expect(screen.getByRole('button', { name: /^Pets\s*18/ })).toBeDefined()
    state.pets!.progress.white_slime.level = 99
    collection.merge('prismatic_slime')
    rerender(<LumenFieldGuide {...props} pets={state.pets} />)
    expect(screen.getByRole('button', { name: /^Pets\s*13/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Green Slime/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Prismatic Slime/ }))
    expect(within(screen.getByRole('article')).getByText(/No upkeep required/)).toBeDefined()
  })

  it('lists concept companions with their fixed feed, bonuses and Procurement requirements', () => {
    const state = createInitialState(0)
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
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
    const { container } = render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={onOpen} />)
    openIndexGroup('Scavenging')
    const alley = screen.getByRole('button', { name: /Abandoned Alleyways/ })
    expect(alley.querySelector('svg')?.getAttribute('data-icon-id')).toBe('activity:abandoned_alleyways')
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('activity:abandoned_alleyways')
    fireEvent.click(screen.getByRole('button', { name: 'Open in Scavenging' }))
    expect(onOpen).toHaveBeenCalledWith('abandoned_alleyways')
    fireEvent.click(screen.getByRole('button', { name: /^Items/ }))
    expect(container.querySelectorAll('.lumen-field-guide-list svg[data-icon-id^="item:"]').length).toBe(itemRegistry.all().length)
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('item:scrap_metal')
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    expect(container.querySelectorAll('.lumen-field-guide-list svg[data-icon-id^="skill:"]').length).toBe(skillRegistry.all().length)
    expect(screen.getByRole('article').querySelector('header svg')?.getAttribute('data-icon-id')).toBe('skill:scavenging')
    expect(screen.queryAllByRole('img')).toHaveLength(0)
    for (const svg of container.querySelectorAll('.pixel-icon')) expect(svg.getAttribute('aria-hidden')).toBe('true')
  })

  it('uses the relevant skill level and displays currency and mastery data', () => {
    const state = createInitialState(0)
    state.skills.scavenging.level = 99
    render(<LumenFieldGuide playerSkills={state.skills} inventory={state.inventory} activityMastery={{ relay_chain: 300 }} onOpenActivity={vi.fn()} />)
    openIndexGroup('Crypto-mining')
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
    render(<LumenFieldGuide playerSkills={state.skills} inventory={state.inventory} activityMastery={{}} balance={50} onOpenActivity={vi.fn()} />)
    openIndexGroup('Fabrication')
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
    const { container } = render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    const navigation = [...container.querySelectorAll('.lumen-field-guide-nav span')].map((label) => label.textContent)
    expect(navigation).toEqual(['Mechanics', 'Skills', 'Activities', 'Items', 'Pets', 'Patch Notes'])
    fireEvent.click(screen.getByRole('button', { name: /^Skills/ }))
    const gatheringSkills = container.querySelector<HTMLDetailsElement>('details[data-index-group="gathering"]')
    const combatSkills = container.querySelector<HTMLDetailsElement>('details[data-index-group="combat"]')
    expect(gatheringSkills?.open).toBe(false)
    expect(combatSkills?.open).toBe(false)
    fireEvent.click(combatSkills!.querySelector('summary')!)
    expect(combatSkills?.open).toBe(true)
    const names = within(combatSkills!).getAllByRole('button').map((button) => button.querySelector('strong')?.textContent)
    expect(names).toEqual([...names].sort((left, right) => (left ?? '').localeCompare(right ?? '')))
    fireEvent.click(combatSkills!.querySelector('summary')!)
    expect(combatSkills?.open).toBe(false)
  })

  it('shows only the selected mechanics section in the article', () => {
    const state = createInitialState(0)
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Mechanics/ }))
    const article = screen.getByRole('article')
    expect(within(article).getByRole('heading', { name: 'Idle Progression', level: 2 })).toBeDefined()

    fireEvent.click(screen.getByRole('button', { name: /MInventoryCore game mechanics/ }))
    expect(within(article).getByRole('heading', { name: 'Inventory', level: 2 })).toBeDefined()
    expect(article.textContent).toContain('Inventory is measured in slots.')
    expect(article.textContent).not.toContain('The player may run one primary activity at a time.')

    fireEvent.click(screen.getByRole('button', { name: /MExperience & LevelsCore game mechanics/ }))
    expect(within(article).getByRole('heading', { name: 'Experience & Levels', level: 2 })).toBeDefined()
    expect(article.textContent).toContain('5% per level above 40')
    expect(article.textContent).toContain('156,682 XP/hour')
    expect(article.textContent).not.toContain('Inventory is measured in slots.')
  })

  it('starts each index collapsed and remembers its most recently expanded group across searches and index switches', () => {
    const state = createInitialState(0)
    const { container } = render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    const navigation = within(container.querySelector<HTMLElement>('.lumen-field-guide-categories')!)
    const search = screen.getByRole('textbox', { name: 'Search LUMEN-8' })

    expect([...container.querySelectorAll<HTMLDetailsElement>('details.lumen-field-guide-subcategory')].every((group) => !group.open)).toBe(true)
    openIndexGroup('Scavenging')
    openIndexGroup('Fabrication')
    expect(container.querySelector<HTMLDetailsElement>('details[data-index-group="Scavenging"]')?.open).toBe(false)
    fireEvent.change(search, { target: { value: 'no matches here' } })
    fireEvent.change(search, { target: { value: '' } })
    expect(container.querySelector<HTMLDetailsElement>('details[data-index-group="Fabrication"]')?.open).toBe(true)

    fireEvent.click(navigation.getByRole('button', { name: /^Items/ }))
    expect([...container.querySelectorAll<HTMLDetailsElement>('details.lumen-field-guide-subcategory')].every((group) => !group.open)).toBe(true)
    const itemGroup = container.querySelector<HTMLDetailsElement>('details[data-index-group="material"]')
    openIndexGroup('material')
    expect(itemGroup?.querySelectorAll('button').length).toBeGreaterThan(0)
    fireEvent.click(navigation.getByRole('button', { name: /^Skills/ }))
    expect([...container.querySelectorAll<HTMLDetailsElement>('details.lumen-field-guide-subcategory')].every((group) => !group.open)).toBe(true)
    openIndexGroup('combat')

    fireEvent.click(navigation.getByRole('button', { name: /^Activities/ }))
    expect(container.querySelector<HTMLDetailsElement>('details[data-index-group="Fabrication"]')?.open).toBe(true)
    fireEvent.click(navigation.getByRole('button', { name: /^Items/ }))
    const restored = container.querySelector<HTMLDetailsElement>('details[data-index-group="material"]')!
    expect(restored.open).toBe(true)
    fireEvent.click(restored.querySelector('summary')!)
    fireEvent.click(navigation.getByRole('button', { name: /^Skills/ }))
    expect(container.querySelector<HTMLDetailsElement>('details[data-index-group="combat"]')?.open).toBe(true)
    fireEvent.click(navigation.getByRole('button', { name: /^Items/ }))
    expect(container.querySelector<HTMLDetailsElement>('details[data-index-group="material"]')?.open).toBe(false)
  })

  it('makes release history searchable and displays the same player-facing notes', () => {
    const state = createInitialState(0)
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Patch Notes/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.2\.0/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/Procurement is now a city market/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.8/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.1\.8/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/maintenance under the hood/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.7/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.1\.7/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/individual mechanics topics/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.6/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.1\.6/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/LUMEN-8 may have more to share with observant operators/)).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/Tutorial progress is saved/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.5/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: /Version 0\.1\.5/ })).toBeDefined()
    expect(within(screen.getByRole('article')).getByText(/Existing progressed operators with no active gig resume/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.4/ }))
    expect(within(screen.getByRole('article')).getByText(/Use Guide Me to spotlight LUMEN-8's current tutorial action/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.3/ }))
    expect(within(screen.getByRole('article')).getByText(/Set an optional Make X count/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.2/ }))
    expect(within(screen.getByRole('article')).getByText(/Combat training is more evenly shared/)).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/golden|palette/i)
    expect(screen.getByRole('article').textContent).not.toMatch(/\d+(?:\.\d+)?%|\d[\d,]* PLS|rounded down|fence value/i)
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'Green Slime' } })
    expect(screen.getByRole('button', { name: /Version 0\.1\.0/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Version 0\.0\.2/ })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'combat health' } })
    expect(screen.getByRole('button', { name: /Version 0\.0\.2/ })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.0\.2/ }))
    expect(within(screen.getByRole('article')).getByText(/guidance drone/)).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'not-a-release' } })
    expect(screen.queryByRole('button', { name: /Version 0\.0\.2/ })).toBeNull()
  })

  it('indexes pets with artwork, upkeep, effects, acquisition and shared XP without revealing secret cosmetics', () => {
    const state = createInitialState(0)
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /^Pets/ }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'scavenging' } })
    fireEvent.click(screen.getByRole('button', { name: /Green Slime/ }))
    const article = screen.getByRole('article')
    expect(article.querySelector('header svg')?.getAttribute('data-icon-id')).toBe('pet:green_slime')
    expect(article.textContent).toContain('2% shorter Scavenging actions when fed; 4% while active.')
    expect(article.textContent).toContain('1 item every 2h')
    expect(article.textContent).toContain('Choose any item in your stash')
    expect(article.textContent).toContain('Contract reward: Dead Drop: Salvage Sweep.')
    expect(article.textContent).toContain('25% of each individual activity or combat XP award')
    expect(article.textContent).toContain("10% of the consumed item's fence value per hour")
    expect(article.textContent).not.toMatch(/golden|palette/i)
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'not-a-pet' } })
    expect(screen.queryByRole('button', { name: /Green Slime/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Mechanics/ }))
    fireEvent.click(screen.getByRole('button', { name: /MPetsCore game mechanics/ }))
    expect(within(screen.getByRole('article')).getByRole('heading', { name: 'Pets', level: 2 })).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/golden|palette/i)
  })

  it('reveals Discoveries after the first secret and masks undiscovered entries until found', () => {
    const state = createInitialState(0)
    const props = { playerState: state, playerSkills: state.skills, inventory: {}, activityMastery: {}, onOpenActivity: vi.fn() }
    const view = render(<LumenFieldGuide {...props} />)
    expect(screen.queryByRole('button', { name: /^Discoveries/ })).toBeNull()

    state.secretDiscoveries = ['golden_palette:green_slime']
    view.rerender(<LumenFieldGuide {...props} />)
    fireEvent.click(screen.getByRole('button', { name: /^Discoveries/ }))
    const total = 19
    expect(screen.getByRole('button', { name: /Green Slime — Golden Palette/ })).toBeDefined()
    expect(screen.getByText(`1 / ${total} FOUND`)).toBeDefined()
    const unknown = screen.getAllByRole('button', { name: '??? Undiscovered' })
    expect(unknown).toHaveLength(total - 1)
    expect(screen.queryByRole('button', { name: /Prismatic Slime/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Purple Slime — Golden Palette/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Green Slime — Golden Palette/ }).querySelector('svg')?.getAttribute('data-icon-id'))
      .toBe('pet:green_slime:golden')
    fireEvent.click(unknown[0])
    expect(within(screen.getByRole('article')).getByRole('heading', { name: '???' })).toBeDefined()
    expect(screen.getByRole('article').textContent).toContain('You have not discovered this yet.')
    expect(screen.getByRole('article').querySelector('svg')).toBeNull()

    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: 'Prismatic' } })
    expect(screen.queryByRole('button', { name: '??? Undiscovered' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Prismatic Slime/ })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: '' } })

    state.secretDiscoveries = ['golden_palette:green_slime', 'prismatic_slime']
    view.rerender(<LumenFieldGuide {...props} />)
    expect(screen.getAllByRole('button', { name: '??? Undiscovered' })).toHaveLength(total - 2)
    expect(screen.getByText(`2 / ${total} FOUND`)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Prismatic Slime/ }))
    expect(screen.getByRole('article').textContent).toContain('A secret companion formed by merging six max-level colored slimes.')

    state.secretDiscoveries = [
      'prismatic_slime',
      ...petRegistry.all().filter((pet) => pet.id !== 'prismatic_slime' && pet.palettes.some((palette) => palette.id === 'golden'))
        .map((pet) => `golden_palette:${pet.id}` as const),
      'golden_palette:prismatic_slime',
    ]
    view.rerender(<LumenFieldGuide {...props} />)
    expect(screen.queryByRole('button', { name: '??? Undiscovered' })).toBeNull()
    expect(screen.queryByRole('button', { name: /Prismatic Slime — Golden Palette/ })).toBeNull()
    expect(screen.getByText(`${total} / ${total} FOUND`)).toBeDefined()
  })

  it('uses muscle memory consistently in the mechanics and activity descriptions', () => {
    const state = createInitialState(0)
    render(<LumenFieldGuide playerSkills={state.skills} inventory={{}} activityMastery={{}} onOpenActivity={vi.fn()} />)
    expect(screen.getByRole('article').textContent).not.toMatch(/\bmastery\b/i)
    fireEvent.click(screen.getByRole('button', { name: /^Mechanics/ }))
    expect(screen.getByRole('button', { name: /Muscle Memory/ })).toBeDefined()
    expect(screen.getByRole('article').textContent).not.toMatch(/\bmastery\b/i)
  })
})
