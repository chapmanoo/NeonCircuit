// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { useGameStore } from './app/gameStore'
import { createInitialState, processElapsed, upgradePlayerState } from './engine/progression'
import { skills } from './content/skills'
import { activities } from './content/activities'
import { items } from './content/items'
import { loadGame, saveGame } from './engine/persistence'
import { GearRental } from './domain/GearRental'
import { PetCollection } from './domain/PetCollection'
import { petRegistry } from './content/pets'
import { QuestJournal } from './domain/QuestJournal'
import { FactionNetwork } from './domain/FactionNetwork'
import type { PlayerState } from './engine/types'
import { currentVersion } from './content/patchNotes'
import { questRegistry } from './content/quests'

vi.mock('./engine/persistence', () => ({
  loadGame: vi.fn(async () => null),
  saveGame: vi.fn(async () => {}),
}))

beforeEach(() => {
  const state = createInitialState()
  state.tutorial = { stage: 5, fieldGuideUnlocked: true }
  state.activeActivityId = 'abandoned_alleyways'
  useGameStore.setState({ state, activeTab: 'overview', hydrated: false, notice: null, offlineSummary: null })
  vi.mocked(loadGame).mockReset()
  vi.mocked(loadGame).mockResolvedValue(state)
})
afterEach(cleanup)

async function openApp(newPlayer = false) {
  if (newPlayer) vi.mocked(loadGame).mockResolvedValueOnce(null)
  render(<App />)
  await waitFor(() => expect(useGameStore.getState().hydrated).toBe(true))
  if (!newPlayer) {
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, tutorial: { stage: 5, fieldGuideUnlocked: true } } })
    })
  }
}

function unlockAllSkillsForInterface() {
  act(() => {
    const state = useGameStore.getState().state
    const complete = (id: string) => {
      const quest = questRegistry.get(id)!
      quest.prerequisites.forEach(complete)
      if (state.questProgress!.completedIds.includes(id)) return
      state.questProgress!.objectives[id] = Object.fromEntries(quest.objectives.map((objective) => [objective.id, objective.target]))
      state.questProgress!.completedIds.push(id)
    }
    complete('first_breach')
    useGameStore.setState({ state: { ...state } })
  })
}

function stateAtMissingSalvageTool(inventory: PlayerState['inventory'] = {}, tutorialStage = 1) {
  const state = createInitialState()
  state.tutorial = { stage: tutorialStage, fieldGuideUnlocked: true }
  state.inventory = inventory
  state.activeActivityId = null
  state.questProgress!.acquiredItems = {
    scrap_metal: 24, alloy_ingot: 3, wire_bundle: 2, circuit: 1, salvage_tool: 1,
  }
  new QuestJournal(state).update()
  return state
}

describe('progression interface', () => {
  it('offers optional action limits only on consuming gigs and shows the remaining count', async () => {
    await openApp()
    expect(screen.queryByLabelText(/Make X actions/)).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      new QuestJournal(state).acquire('scrap_metal', 24)
      new QuestJournal(state).update()
      state.inventory.scrap_metal = 12
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose a skill' }), { target: { value: 'refining' } })
    const input = screen.getByLabelText('Make X actions for Smelt Alloy Ingots')
    fireEvent.change(input, { target: { value: '100' } })
    expect(input).toHaveProperty('value', '3')
    expect(screen.getByText(/Max 3 actions with current supplies/)).toBeDefined()
    act(() => {
      const state = useGameStore.getState().state
      state.inventory.scrap_metal = 8
      useGameStore.setState({ state: { ...state } })
    })
    expect(input).toHaveProperty('value', '2')
    fireEvent.change(input, { target: { value: '2' } })
    const card = input.closest('article')!
    const start = within(card).getByRole('button', { name: 'JACK IN' })
    expect(input.closest('.activity-actions')).toBe(start.parentElement)
    fireEvent.click(start)
    expect(useGameStore.getState().state.activityActionsRemaining).toBe(2)
    expect(screen.getByText('MAKE X // 2 actions remaining')).toBeDefined()
  })

  it('reveals navigation and skills as the opening contracts advance', async () => {
    await openApp(true)
    fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
    const navigation = within(screen.getByRole('navigation'))
    expect(navigation.queryByRole('button', { name: 'skills' })).toBeNull()
    expect(navigation.queryByRole('button', { name: 'combat' })).toBeNull()
    expect(navigation.queryByRole('button', { name: 'equipment' })).toBeNull()
    fireEvent.click(navigation.getByRole('button', { name: 'dispatch board' }))
    fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
    fireEvent.click(navigation.getByRole('button', { name: 'skills' }))
    expect(navigation.getByRole('button', { name: 'Scavenging' })).toBeDefined()
    expect(navigation.queryByRole('button', { name: 'Refining' })).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      new QuestJournal(state).acquire('scrap_metal', 24)
      new QuestJournal(state).update()
      useGameStore.setState({ state: { ...state } })
    })
    expect(navigation.getByRole('button', { name: 'Refining' })).toBeDefined()
    expect(navigation.queryByRole('button', { name: 'Electronics' })).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      new QuestJournal(state).acquire('wire_bundle', 2)
      new QuestJournal(state).update()
      useGameStore.setState({ state: { ...state } })
    })
    expect(navigation.getByRole('button', { name: 'Electronics' })).toBeDefined()
  })

  it('does not keep a locked skill selected after the operator is reset', async () => {
    await openApp()
    unlockAllSkillsForInterface()
    const picker = screen.getByRole('combobox', { name: 'Choose a skill' })
    fireEvent.change(picker, { target: { value: 'hacking' } })
    expect(picker).toHaveProperty('value', 'hacking')
    act(() => useGameStore.getState().reset())
    expect(picker).toHaveProperty('value', 'scavenging')
  })

  it('lets LUMEN-8 introduce and guide the first faction visit without accepting a contract', async () => {
    const state = createInitialState()
    state.tutorial = { stage: 5, fieldGuideUnlocked: true }
    state.skills.scavenging.level = 10
    new FactionNetwork(state).refresh(Date.now())
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp()

    const intro = screen.getByRole('dialog', { name: 'Faction attention detected' })
    expect(within(intro).getByText(/Scrap Syndicate faction has noticed/)).toBeDefined()
    expect(intro.querySelector('[data-npc-id="lumen_8"]')).not.toBeNull()
    expect(useGameStore.getState().state.factionState?.firstUnlockOnboardingComplete).toBe(false)

    fireEvent.click(within(intro).getByRole('button', { name: 'Show me' }))
    const nav = screen.getByRole('button', { name: 'factions' })
    expect(document.activeElement).toBe(nav)
    expect(nav.className).toContain('tutorial-highlight')
    expect(screen.getByRole('region', { name: 'Faction guidance' }).textContent).toContain('select the highlighted factions tab')
    expect(useGameStore.getState().activeTab).toBe('overview')

    fireEvent.click(nav)
    const guidance = screen.getByRole('region', { name: 'Faction guidance' })
    expect(guidance.querySelector('[data-npc-id="lumen_8"]')).not.toBeNull()
    expect(guidance.textContent).toContain('accepted contracts have no completion deadline')
    expect(screen.getByRole('heading', { name: 'Reputation' })).toBeDefined()
    expect(useGameStore.getState().state.factionState?.acceptedContracts).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    expect(screen.getByRole('region', { name: 'Faction guidance' }).textContent).toContain('select the highlighted factions tab')
    expect(useGameStore.getState().state.factionState?.pendingFirstFactionId).toBe('scrap_syndicate')
    fireEvent.click(screen.getByRole('button', { name: 'factions' }))
    fireEvent.click(within(screen.getByRole('region', { name: 'Faction guidance' })).getByRole('button', { name: 'Finish guidance' }))
    expect(screen.queryByRole('region', { name: 'Faction guidance' })).toBeNull()
    expect(useGameStore.getState().state.factionState).toMatchObject({
      firstUnlockOnboardingComplete: true, pendingFirstFactionId: undefined,
    })
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      factionState: expect.objectContaining({ firstUnlockOnboardingComplete: true }),
    }))
  })

  it('queues faction guidance behind the existing tutorial and supports skipping it', async () => {
    const state = createInitialState()
    state.skills.scavenging.level = 10
    new FactionNetwork(state).refresh(Date.now())
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp(true)
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(screen.getByRole('dialog', { name: 'Meet LUMEN-8' })).toBeDefined()
    expect(screen.queryByRole('dialog', { name: 'Faction attention detected' })).toBeNull()

    act(() => useGameStore.getState().setTutorialStage(5))
    const intro = screen.getByRole('dialog', { name: 'Faction attention detected' })
    fireEvent.click(within(intro).getByRole('button', { name: 'Skip faction guidance' }))
    expect(screen.queryByRole('dialog', { name: 'Faction attention detected' })).toBeNull()
    expect(useGameStore.getState().state.factionState?.firstUnlockOnboardingComplete).toBe(true)
    expect(useGameStore.getState().state.factionState?.acceptedContracts).toHaveLength(0)
  })

  it.each([undefined, { stage: 0, fieldGuideUnlocked: false }])('opens existing saves without onboarding: %j', async (tutorial) => {
    const state = createInitialState()
    state.tutorial = tutorial
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp(true)
    expect(screen.queryByRole('dialog', { name: 'Meet LUMEN-8' })).toBeNull()
    expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
    expect(screen.getByRole('button', { name: 'LUMEN-8' })).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      tutorial: { stage: 5, fieldGuideUnlocked: true },
    }))
  })

  it('guides a sold multitool through crafting and supply recovery before equipping', async () => {
    await openApp()
    act(() => useGameStore.setState({ state: stateAtMissingSalvageTool({}, 2) }))

    const source = document.querySelector<HTMLButtonElement>('.play-main [data-tutorial-target="activity:abandoned_alleyways"]')
    expect(source).not.toBeNull()
    expect(source?.textContent).toBe('JACK IN')
    expect(screen.getByText(/Input check: more Scrap Metal required/)).toBeDefined()
    expect(screen.getByText(/direct you back to Fabricate Salvage Multitools/)).toBeDefined()
  })

  it('keeps contract leads collapsed until opened or guided', async () => {
    await openApp()
    act(() => useGameStore.setState({ state: stateAtMissingSalvageTool({ alloy_ingot: 2, circuit: 1 }) }))

    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    const lead = document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:craft_salvage_tool"]')!
    const contract = lead.closest<HTMLDetailsElement>('.contract-card')!
    expect(contract.open).toBe(false)
    expect(document.activeElement).not.toBe(lead)
    const contractName = contract.querySelector('summary h2')?.textContent ?? ''
    expect(screen.getByText(/On the Dispatch Board, open the .* lead\./).textContent).toContain(contractName)
    expect(screen.queryByText(/open the contract lead for/i)).toBeNull()
    expect(screen.getByText(/select TRACK to keep its progress visible while you work/i)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
    await waitFor(() => expect(contract.open).toBe(true))
    expect(document.activeElement).toBe(lead)
  })

  it('replays every completed introductory milestone without resetting the save or repeating contract rewards', async () => {
    const state = createInitialState()
    state.tutorial = { stage: 5, fieldGuideUnlocked: true }
    state.activeActivityId = null
    state.inventory = { scrap_metal: 64, alloy_ingot: 8, wire_bundle: 8, circuit: 4, salvage_tool: 2 }
    state.equipment = { utility: 'salvage_tool' }
    state.questProgress!.acquiredItems = { scrap_metal: 100, alloy_ingot: 10, wire_bundle: 10, circuit: 5, salvage_tool: 3 }
    new QuestJournal(state).update()
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    vi.useFakeTimers()
    try {
      render(<App />)
      await act(async () => { await useGameStore.getState().hydrate() })
      const original = structuredClone(useGameStore.getState().state)
      fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
      fireEvent.click(screen.getByRole('button', { name: 'Replay tutorial' }))
      expect(screen.getByRole('heading', { name: 'Guidance replay online.' })).toBeDefined()
      expect(useGameStore.getState().state.inventory).toEqual(original.inventory)
      expect(useGameStore.getState().state.equipment).toEqual(original.equipment)
      expect(useGameStore.getState().state.questProgress).toEqual(original.questProgress)
      expect(useGameStore.getState().state.credits).toBe(original.credits)
      expect(useGameStore.getState().state.tutorial?.fieldGuideUnlocked).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: 'Begin replay' }))
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      expect(document.querySelector<HTMLSelectElement>('select[aria-label="Contract view"]')?.value).toBe('all')

      const practice = (id: string, elapsedMs: number, index: number) => {
        let control = document.querySelector<HTMLButtonElement>(`[data-tutorial-target="activity:${id}"]`)
        if (control?.closest('.quest-board')) {
          const contract = control.closest<HTMLDetailsElement>('.contract-card')
          if (contract && !contract.open) fireEvent.click(contract.querySelector('summary')!)
          fireEvent.click(control)
          control = document.querySelector<HTMLButtonElement>(`[data-tutorial-target="activity:${id}"]`)
        } else if (!control) {
          fireEvent.click(screen.getByRole('button', { name: 'skills' }))
          fireEvent.click(document.querySelector<HTMLButtonElement>(`[data-tutorial-target="skill:${activities[id].skillId}"]`)!)
          control = document.querySelector<HTMLButtonElement>(`[data-tutorial-target="activity:${id}"]`)
        }
        expect(control?.disabled).toBe(false)
        fireEvent.click(control!)
        act(() => useGameStore.getState().tick(elapsedMs))
        expect(useGameStore.getState().state.tutorial?.replay?.objectiveIndex).toBe(index)
      }
      practice('abandoned_alleyways', 60000, 1)
      practice('smelt_scrap', 18000, 2)
      const restored = upgradePlayerState(structuredClone(useGameStore.getState().state))
      cleanup()
      useGameStore.setState({ hydrated: false })
      vi.mocked(loadGame).mockResolvedValueOnce(restored)
      render(<App />)
      await act(async () => { await useGameStore.getState().hydrate() })
      expect(useGameStore.getState().state.tutorial?.replay?.objectiveIndex).toBe(2)
      practice('reclaim_wire', 5000, 3)
      practice('assemble_circuit', 7000, 4)
      practice('craft_salvage_tool', 10000, 5)
      fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
      const unslot = document.querySelector<HTMLButtonElement>('[data-tutorial-target="unequip:utility"]')!
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.activeElement).toBe(unslot)
      fireEvent.click(unslot)
      fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="equip:salvage_tool"]')!)
      expect(screen.getByRole('heading', { name: 'Guidance replay complete.' })).toBeDefined()
      fireEvent.click(screen.getByRole('button', { name: 'Keep LUMEN-8 on call' }))
      expect(useGameStore.getState().state.tutorial?.replay).toBeUndefined()
      expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
      expect(useGameStore.getState().state.questProgress?.completedIds).toEqual(original.questProgress?.completedIds)
      expect(useGameStore.getState().state.credits).toBe(original.credits - 5)
      expect(useGameStore.getState().state.equipment).toEqual(original.equipment)
    } finally {
      cleanup()
      vi.useRealTimers()
    }
  })

  it('introduces new operators through LUMEN-8 and grants knowledge access persistently', async () => {
    const state = createInitialState()
    state.tutorial = { stage: 0, fieldGuideUnlocked: false }
    useGameStore.setState({ state, activeTab: 'overview', hydrated: false, notice: null, offlineSummary: null })
    await openApp(true)

    const introduction = screen.getByRole('dialog', { name: 'Meet LUMEN-8' })
    const portrait = introduction.querySelector<HTMLImageElement>('.npc-portrait img')
    expect(portrait?.getAttribute('src')).toContain('lumen_8.png')
    expect(portrait?.getAttribute('alt')).toBe('')
    expect(introduction.getAttribute('aria-modal')).toBe('true')
    expect(document.querySelector('.sidebar')?.hasAttribute('inert')).toBe(true)
    expect(document.querySelector('.app-shell > main')?.hasAttribute('inert')).toBe(true)
    expect(screen.getByRole('heading', { name: 'Operator detected. Guidance online.' })).toBeDefined()
    const begin = within(introduction).getByRole('button', { name: 'Begin first shift' })
    expect(document.activeElement).toBe(begin)
    fireEvent.keyDown(begin, { key: 'Tab' })
    expect(document.activeElement).toBe(begin)
    const skip = within(introduction).getByRole('button', { name: 'Skip Tutorial' })
    fireEvent.keyDown(begin, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(skip)
    fireEvent.keyDown(skip, { key: 'Tab' })
    expect(document.activeElement).toBe(begin)
    expect(screen.queryByRole('button', { name: 'LUMEN-8' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
    expect(document.querySelector('.npc-portrait img')?.getAttribute('src')).toContain('lumen_8_pointing.png')
    expect(useGameStore.getState().state.tutorial).toEqual({ stage: 1, fieldGuideUnlocked: false, autoOnboarding: true })
    expect(useGameStore.getState().activeTab).toBe('overview')
    expect(screen.getByText(/Next action: open the Dispatch Board from the navigation/)).toBeDefined()
    expect(screen.queryByRole('button', { name: /Show me:/ })).toBeNull()
    expect(document.querySelector('.tutorial-shade, .tutorial-spotlight')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
    expect(useGameStore.getState().activeTab).toBe('overview')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'dispatch board' }))
    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    expect(useGameStore.getState().activeTab).toBe('quests')
    expect(document.querySelector('.tutorial-spotlight')).toBeNull()
    expect(screen.queryByRole('dialog', { name: 'Meet LUMEN-8' })).toBeNull()
    expect(document.querySelector('.sidebar')?.hasAttribute('inert')).toBe(false)

    act(() => useGameStore.getState().setTutorialStage(5))
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
    expect(screen.getByRole('button', { name: 'LUMEN-8' })).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      tutorial: { stage: 5, fieldGuideUnlocked: true, autoOnboarding: true },
    }))
  })

  it('lets Guide Me spotlight one action without navigating or activating it', async () => {
    await openApp(true)
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 100, left: 200, width: 120, height: 40, bottom: 140, right: 320, x: 200, y: 100, toJSON: () => ({}),
    })
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(useGameStore.getState().activeTab).toBe('overview')
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      expect(useGameStore.getState().activeTab).toBe('quests')
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(useGameStore.getState().activeTab).toBe('quests')
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
      expect(useGameStore.getState().activeTab).toBe('overview')
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(useGameStore.getState().activeTab).toBe('overview')
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:abandoned_alleyways"]')!)
      expect(useGameStore.getState().state.activeActivityId).toBe('abandoned_alleyways')
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
    } finally {
      bounds.mockRestore()
    }
  })

  it('lets players use normal view while waiting and regains attention for the next milestone', async () => {
    await openApp(true)
    fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:abandoned_alleyways"]')!)
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Guidance' }))
    expect(document.querySelector('.tutorial-shade, .tutorial-spotlight')).toBeNull()
    expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
    const resume = screen.getByRole('button', { name: /Resume guide/ })
    fireEvent.click(resume)
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Guidance' }))
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    act(() => useGameStore.getState().tick(5000))
    expect(document.querySelector('.tutorial-shade, .tutorial-spotlight')).toBeNull()
    expect(useGameStore.getState().activeTab).toBe('inventory')
    act(() => useGameStore.getState().tick(55000))
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    expect(document.querySelector('.tutorial-shade, .tutorial-spotlight')).toBeNull()
    expect(screen.queryByRole('button', { name: /Resume guide/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    fireEvent.click(screen.getByRole('button', { name: 'Scope out Smelt Alloy Ingots' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:smelt_scrap"]')!)
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Guidance' }))
    act(() => useGameStore.getState().tick(18000))
    expect(useGameStore.getState().state.questProgress?.objectives.wire_the_bench.alloy).toBe(3)
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    expect(screen.queryByRole('button', { name: /Resume guide/ })).toBeNull()
  })

  it('skips to save-restored LUMEN-8 access without completing or rewarding contracts', async () => {
    await openApp(true)
    const before = structuredClone(useGameStore.getState().state)
    fireEvent.click(screen.getByRole('button', { name: 'Skip Tutorial' }))
    expect(screen.getByRole('heading', { name: 'Guidance link available.' })).toBeDefined()
    expect(screen.getByText(/I have the information you need to proceed/)).toBeDefined()
    expect(document.querySelector('.npc-portrait img')?.getAttribute('src')).toContain('lumen_8_handoff.png')
    expect(screen.queryByRole('button', { name: 'LUMEN-8' })).toBeNull()
    const skipped = useGameStore.getState().state
    expect(skipped.credits).toBe(before.credits)
    expect(skipped.skills).toEqual(before.skills)
    expect(skipped.questProgress).toEqual(before.questProgress)
    expect(skipped.tutorial).toEqual({ stage: 4, fieldGuideUnlocked: false, autoOnboarding: true })
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ tutorial: skipped.tutorial }))
    const restored = upgradePlayerState(structuredClone(skipped))
    restored.lastUpdatedAt = Date.now()
    cleanup()
    useGameStore.setState({ hydrated: false })
    vi.mocked(loadGame).mockResolvedValueOnce(restored)
    await openApp(true)
    expect(screen.getByRole('heading', { name: 'Guidance link available.' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Keep LUMEN-8 on call' }))
    expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    expect(screen.getByRole('heading', { name: 'LUMEN-8' })).toBeDefined()
    expect(useGameStore.getState().state.questProgress?.completedIds).toEqual(before.questProgress?.completedIds)
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      tutorial: { stage: 5, fieldGuideUnlocked: true, autoOnboarding: true },
    }))
  })

  it.each([8, 0])('recovers missing multitool inputs through Skills with %i scrap available', async (scrap) => {
    const state = createInitialState()
    state.tutorial = { stage: 2, fieldGuideUnlocked: false, autoOnboarding: true }
    state.activeActivityId = null
    state.questProgress!.acquiredItems = { scrap_metal: 24, alloy_ingot: 3, wire_bundle: 2, circuit: 1 }
    state.inventory = { scrap_metal: scrap, circuit: 1 }
    new QuestJournal(state).update()
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp(true)
    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Scope out Fabricate Salvage Multitools' })[0])
    const originalProgress = structuredClone(useGameStore.getState().state.questProgress)
    expect(screen.getByRole('heading', { name: scrap ? 'Restock Alloy Ingot' : 'Restock Scrap Metal' })).toBeDefined()

    const chooseSkill = (id: string) => {
      const menu = screen.getByRole('button', { name: 'skills' })
      fireEvent.click(menu)
      const shortcut = document.querySelector<HTMLButtonElement>(`[data-tutorial-target="skill:${id}"]`)!
      fireEvent.click(shortcut)
    }
    const start = (id: string) => {
      const control = document.querySelector<HTMLButtonElement>(`[data-tutorial-target="activity:${id}"]`)!
      expect(control.disabled).toBe(false)
      fireEvent.click(control)
    }

    if (!scrap) {
      chooseSkill('scavenging')
      start('abandoned_alleyways')
      fireEvent.click(screen.getByRole('button', { name: 'Minimize Guidance' }))
      act(() => useGameStore.getState().tick(15000))
      expect(useGameStore.getState().state.inventory.scrap_metal).toBe(6)
      expect(screen.getByRole('button', { name: /Resume guide/ })).toBeDefined()
      act(() => useGameStore.getState().tick(5000))
      expect(screen.queryByRole('button', { name: /Resume guide/ })).toBeNull()
      expect(screen.getByRole('heading', { name: 'Restock Alloy Ingot' })).toBeDefined()
    }
    chooseSkill('refining')
    start('smelt_scrap')
    fireEvent.click(screen.getByRole('button', { name: 'Minimize Guidance' }))
    act(() => useGameStore.getState().tick(6000))
    expect(useGameStore.getState().state.inventory.alloy_ingot).toBe(1)
    expect(screen.getByRole('button', { name: /Resume guide/ })).toBeDefined()
    act(() => useGameStore.getState().tick(6000))
    expect(useGameStore.getState().state.inventory.alloy_ingot).toBe(2)
    expect(screen.queryByRole('button', { name: /Resume guide/ })).toBeNull()
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    expect(useGameStore.getState().state.questProgress?.completedIds).toEqual(originalProgress?.completedIds)
    const activeBeforeBrowsing = useGameStore.getState().state.activeActivityId
    chooseSkill('fabrication')
    expect(useGameStore.getState().state.activeActivityId).toBe(activeBeforeBrowsing)
    start('craft_salvage_tool')
    act(() => useGameStore.getState().tick(10000))
    expect(useGameStore.getState().state.inventory.salvage_tool).toBe(1)
    expect(useGameStore.getState().state.questProgress?.objectives.field_upgrade.tool).toBe(1)
  })

  it.each(['contracts navigation', 'running gig'])('removes the %s spotlight immediately when skipping to LUMEN-8 access', async (step) => {
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 100, left: 200, width: 120, height: 40, bottom: 140, right: 320, x: 200, y: 100, toJSON: () => ({}),
    })
    try {
      await openApp(true)
      fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
      if (step === 'running gig') {
        fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
        fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
      }
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      const before = structuredClone(useGameStore.getState().state.questProgress)
      fireEvent.click(screen.getByRole('button', { name: 'Skip Tutorial' }))
      expect(screen.getByRole('heading', { name: 'Guidance link available.' })).toBeDefined()
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
      expect(document.querySelector('.tutorial-shade')).toBeNull()
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Keep LUMEN-8 on call' }))
      expect(useGameStore.getState().state.questProgress).toEqual(before)
      act(() => useGameStore.getState().tick(250))
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
    } finally {
      bounds.mockRestore()
    }
  })

  it('spotlights successive production and equipment controls and removes dimming after the handoff', async () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99)
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      top: 100, left: 200, width: 120, height: 40, bottom: 140, right: 320, x: 200, y: 100, toJSON: () => ({}),
    })
    try {
      await openApp(true)
      fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(useGameStore.getState().state.activeActivityId).toBeNull()
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:abandoned_alleyways"]')!)
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
      expect(document.querySelector('.npc-portrait img')?.getAttribute('src')).toContain('lumen_8_scanning.png')
      act(() => useGameStore.getState().tick(60000))
      expect(document.querySelector('.npc-portrait img')?.getAttribute('src')).toContain('lumen_8_pointing.png')
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'Scope out Smelt Alloy Ingots' }))
      const smelt = document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:smelt_scrap"]')!
      expect(smelt.textContent).toBe('JACK IN')
      expect(document.querySelector('.tutorial-spotlight')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.querySelector<HTMLElement>('.tutorial-spotlight')?.style.top).toBe('92px')
      expect(screen.getByText(/Start Smelt Alloy Ingots from its activity card/)).toBeDefined()
      expect(document.activeElement).toBe(smelt)
      expect(screen.queryByRole('button', { name: /Show me:/ })).toBeNull()
      bounds.mockReturnValue({
        top: 180, left: 200, width: 120, height: 40, bottom: 220, right: 320, x: 200, y: 180, toJSON: () => ({}),
      })
      fireEvent.scroll(window)
      await waitFor(() => expect(document.querySelector<HTMLElement>('.tutorial-spotlight')?.style.top).toBe('172px'))
      const panel = screen.getByRole('region', { name: 'Tutorial drone' })
      expect(panel.style.top).toBe('')
      const midpoint = window.innerHeight / 2
      for (const top of [midpoint - 21, midpoint - 19, midpoint - 21]) {
        bounds.mockReturnValue({
          top, left: 200, width: 120, height: 40, bottom: top + 40, right: 320, x: 200, y: top, toJSON: () => ({}),
        })
        fireEvent.scroll(window)
        await waitFor(() => expect(document.querySelector<HTMLElement>('.tutorial-spotlight')?.style.top).toBe(`${top - 8}px`))
        expect(panel.style.top).toBe('')
      }
      const active = useGameStore.getState().state.activeActivityId
      expect(active).toBe('abandoned_alleyways')
      fireEvent.click(smelt)
      expect(useGameStore.getState().state.activeActivityId).toBe('smelt_scrap')

      const acquire = (itemId: string, quantity: number) => act(() => {
        const state = useGameStore.getState().state
        state.inventory[itemId] = quantity
        new QuestJournal(state).update()
        useGameStore.setState({ state: { ...state } })
      })
      acquire('alloy_ingot', 3)
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'Scope out Reclaim Copper Wire' }))
      expect(document.querySelector('[data-tutorial-target="activity:reclaim_wire"]')).not.toBeNull()
      acquire('wire_bundle', 2)
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'Scope out Assemble Circuit Boards' }))
      expect(document.querySelector('[data-tutorial-target="activity:assemble_circuit"]')).not.toBeNull()
      acquire('circuit', 1)
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getAllByRole('button', { name: 'Scope out Fabricate Salvage Multitools' })[0])
      expect(document.querySelector('[data-tutorial-target="activity:craft_salvage_tool"]')).not.toBeNull()
      acquire('salvage_tool', 1)
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'Go to equipment' }))
      const equip = document.querySelector<HTMLButtonElement>('[data-tutorial-target="equip:salvage_tool"]')!
      expect(screen.getByText('Equipment check: multitool not equipped. Select it to equip it; Guide Me can highlight that control.')).toBeDefined()
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.querySelector('.tutorial-spotlight')).not.toBeNull()
      fireEvent.click(equip)
      expect(document.querySelector('.npc-portrait img')?.getAttribute('src')).toContain('lumen_8_handoff.png')
      fireEvent.click(screen.getByRole('button', { name: 'Keep LUMEN-8 on call' }))
      expect(document.querySelector('.tutorial-shade, .tutorial-spotlight')).toBeNull()
      expect(screen.queryByRole('region', { name: 'Tutorial drone' })).toBeNull()
      expect(screen.getByRole('button', { name: 'LUMEN-8' })).toBeDefined()
      expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
        tutorial: { stage: 5, fieldGuideUnlocked: true, autoOnboarding: true },
      }))
    } finally {
      bounds.mockRestore()
      random.mockRestore()
    }
  })

  it('shows real action progress while boosted and awards XP when the action finishes', async () => {
    await openApp()
    const now = Date.now()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: {
        ...state, activityProgressMs: 2000,
        boost: { readyAt: now + 60000, expiresAt: now + 80000, activeFrom: now - 1000, activeUntil: now + 14000 },
      } })
    })
    const progress = screen.getByRole('progressbar', { name: 'Action progress' })
    expect(progress.getAttribute('aria-valuenow')).toBe('40')
    expect(screen.getByText('2.50 SEC / ACTION')).toBeDefined()
    act(() => { useGameStore.getState().tick(250) })
    expect(progress.getAttribute('aria-valuenow')).toBe('50')
    expect(useGameStore.getState().state.skills.scavenging.experience).toBe(0)
    act(() => {
      for (let i = 0; i < 5; i++) useGameStore.getState().tick(250)
    })
    expect(progress.getAttribute('aria-valuenow')).toBe('0')
    expect(useGameStore.getState().state.skills.scavenging.experience).toBe(8)
  })

  it('explains the non-combat BOOST without interrupting tutorial progress', async () => {
    await openApp()
    const now = Date.now()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: {
        ...state, tutorial: { stage: 1, fieldGuideUnlocked: true },
        boost: { readyAt: now - 1000, expiresAt: now + 20000, activeUntil: 0 },
      } })
    })
    fireEvent.click(screen.getByRole('button', { name: /BOOST.*2X ACTIONS/ }))
    const prompt = screen.getByRole('status', { name: 'LUMEN-8 BOOST explanation' })
    expect(prompt.textContent).toContain('doubles non-combat action speed for 15 seconds')
    expect(screen.queryByRole('dialog', { name: 'LUMEN-8 BOOST explanation' })).toBeNull()
    expect(screen.getByRole('region', { name: 'Tutorial drone' })).toBeDefined()
    expect(useGameStore.getState().state.tutorial?.stage).toBe(1)
  })

  it('offers an accessible combat XP boost without advertising faster attacks', async () => {
    await openApp()
    const now = Date.now()
    const state = useGameStore.getState().state
    act(() => {
      useGameStore.setState({ state: {
        ...state, activeActivityId: 'combat_close_quarters_t0',
        boost: { readyAt: now - 1000, expiresAt: now + 20000, activeUntil: 0 },
      } })
    })
    const button = screen.getByRole('button', { name: /BOOST.*DEFENCE \+ VITALITY XP/ })
    expect(screen.getByRole('img', { name: /Operator/ })).toBeDefined()
    expect(button.textContent).not.toContain('2X ACTIONS')
    fireEvent.click(button)
    expect(screen.queryByRole('button', { name: /BOOST.*DEFENCE/ })).toBeNull()
    expect(screen.getByRole('status', { name: 'LUMEN-8 BOOST explanation' }).textContent)
      .toContain('Combat BOOST grants Defence and Vitality XP')
    expect(screen.queryByRole('dialog', { name: 'LUMEN-8 BOOST explanation' })).toBeNull()
    expect(useGameStore.getState().state.skills.defence.experience).toBe(1)
    expect(useGameStore.getState().state.skills.vitality.experience).toBe(1)
    expect(screen.getByText(/Combat boost: \+1 Defence XP, \+1 Vitality XP/)).toBeDefined()
    expect(screen.queryByText('OVERCLOCK ACTIVE')).toBeNull()
  })

  it('shows an empty Menagerie before the first contract awards a pet', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    expect(screen.getByRole('heading', { name: 'Menagerie' })).toBeDefined()
    expect(screen.getByRole('status').textContent).toBe('No companions in your menagerie yet.')
    expect(screen.getByRole('heading', { name: 'Procurement Offers' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'White Slime' })).toBeDefined()
    expect(within(screen.getByRole('region', { name: /Procurement Offers/ })).getAllByRole('button', { name: /^Inspect / })).toHaveLength(4)
    fireEvent.click(screen.getByRole('button', { name: 'Inspect White Slime' }))
    expect(within(screen.getByRole('complementary', { name: 'White Slime details' })).getByRole('button', { name: 'LEVEL LOCKED' })).toHaveProperty('disabled', true)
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
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Nova Ferret' }))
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
    const card = screen.getByRole('button', { name: 'Inspect Cockatiel' }).closest('article')!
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
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Prismatic Slime' }))
    fireEvent.click(screen.getByRole('button', { name: 'MERGE SLIMES' }))
    expect(screen.getByRole('complementary', { name: 'Prismatic Slime details' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Green Slime' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Procurement Offers' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'White Slime' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Nova Ferret' })).toBeDefined()
    expect(screen.getByText('No upkeep required. Bonus effects remain available while inactive.')).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ ownedIds: ['prismatic_slime'] }),
    }))
    expect(within(screen.getByRole('complementary', { name: 'Prismatic Slime details' }))
      .getByText(/Level 1\/99/)).toBeDefined()
    expect(screen.queryByRole('option', { name: 'Golden' })).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      state.pets!.progress.prismatic_slime = { level: 99, experience: 0 }
      useGameStore.setState({ state: { ...state } })
    })
    for (const palette of ['purple', 'golden']) {
      fireEvent.change(screen.getByRole('combobox', { name: 'Palette for Prismatic Slime' }), { target: { value: palette } })
      expect(document.querySelector('.pet-card-art svg')?.getAttribute('data-icon-id'))
        .toBe(`pet:prismatic_slime:${palette}`)
    }
  })

  it('opens slot-specific locker alternatives and swaps gear with requirement checks', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      state.activeActivityId = null
      state.equipment = { utility: 'salvage_tool' }
      state.inventory = { soldering_rig: 1, precision_tool: 1, weapon_melee_t0: 1 }
      state.skills.fabrication.level = 5
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter equipment slot' }), { target: { value: 'weapon' } })
    const utility = screen.getByRole('button', { name: 'Swap utility slot' })
    expect(utility.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(utility)
    expect(utility.getAttribute('aria-expanded')).toBe('true')
    const alternatives = screen.getByRole('region', { name: 'utility slot alternatives' })
    expect(within(alternatives).queryByText(items.weapon_melee_t0.name)).toBeNull()
    expect(within(alternatives).queryByText(items.salvage_tool.name)).toBeNull()
    expect(within(alternatives).getByRole('button', { name: 'SLOT IN Precision Salvage Array' })).toHaveProperty('disabled', true)
    expect(within(alternatives).getByText(/requires Fabrication level 10/)).toBeDefined()
    fireEvent.click(within(alternatives).getByRole('button', { name: 'SLOT IN Portable Soldering Rig' }))
    expect(useGameStore.getState().state.equipment?.utility).toBe('soldering_rig')
    expect(useGameStore.getState().state.inventory.salvage_tool).toBe(1)
    expect(within(alternatives).getByRole('button', { name: 'SLOT IN Salvage Multitool' })).toBeDefined()
    fireEvent.click(utility)
    expect(utility.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('region', { name: 'utility slot alternatives' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Swap body slot' }))
    expect(screen.getByRole('region', { name: 'body slot alternatives' }).textContent).toContain('No alternative gear')
    fireEvent.click(utility)
    expect(screen.queryByRole('region', { name: 'body slot alternatives' })).toBeNull()
  })

  it('can replace leased gear with an owned copy from the slot menu', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      state.activeActivityId = null
      state.equipment = { utility: 'salvage_tool' }
      state.gearLeases = { utility: { itemId: 'salvage_tool', expiresAt: state.lastUpdatedAt + GearRental.hourMs } }
      state.inventory = { salvage_tool: 1 }
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    fireEvent.click(screen.getByRole('button', { name: 'Swap utility slot' }))
    const alternatives = screen.getByRole('region', { name: 'utility slot alternatives' })
    fireEvent.click(within(alternatives).getByRole('button', { name: 'SLOT IN Salvage Multitool' }))
    expect(useGameStore.getState().state.equipment?.utility).toBe('salvage_tool')
    expect(useGameStore.getState().state.gearLeases?.utility).toBeUndefined()
    expect(useGameStore.getState().state.inventory.salvage_tool ?? 0).toBe(0)
    expect(within(alternatives).getByText(/No alternative gear/)).toBeDefined()
  })

  it('keeps the Equipment Pet Module and Menagerie active companion synchronized and persisted', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    const emptyModule = screen.getByRole('article', { name: 'Pet Module' })
    expect(within(emptyModule).queryByRole('combobox')).toBeNull()
    expect(within(emptyModule).getAllByRole('button')).toHaveLength(1)
    const initialPetState = structuredClone(useGameStore.getState().state.pets)
    fireEvent.click(within(emptyModule).getByRole('button', { name: 'Manage Pet' }))
    expect(screen.getByRole('heading', { name: 'Menagerie' })).toBeDefined()
    expect(useGameStore.getState().state.pets).toEqual(initialPetState)
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    act(() => {
      const state = useGameStore.getState().state
      new PetCollection(state).acquire('green_slime', Date.now())
      useGameStore.setState({ state: { ...state } })
    })
    const progress = structuredClone(useGameStore.getState().state.pets!.progress)
    fireEvent.click(screen.getByRole('button', { name: 'Manage Pet' }))
    expect(useGameStore.getState().state.pets!.activeId).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Green Slime' }))
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    expect(useGameStore.getState().state.pets!.activeId).toBe('green_slime')
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ activeId: 'green_slime' }),
    }))
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Green Slime' }))
    expect(screen.getByRole('button', { name: 'DISMISS' })).toHaveProperty('ariaPressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'DISMISS' }))
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(within(screen.getByRole('article', { name: 'Pet Module' })).getByRole('heading', { name: 'Empty socket' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Manage Pet' }))
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Green Slime' }))
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(within(screen.getByRole('article', { name: 'Pet Module' })).getByRole('heading', { name: 'Green Slime' })).toBeDefined()
    expect(screen.getByRole('article', { name: 'Pet Module' }).querySelector('svg')?.getAttribute('data-icon-id')).toBe('pet:green_slime')
    fireEvent.click(screen.getByRole('button', { name: 'Manage Pet' }))
    expect(useGameStore.getState().state.pets!.activeId).toBe('green_slime')
    fireEvent.click(screen.getByRole('button', { name: 'Inspect Green Slime' }))
    fireEvent.click(screen.getByRole('button', { name: 'DISMISS' }))
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({
      pets: expect.objectContaining({ activeId: null }),
    }))
    expect(useGameStore.getState().state.pets!.progress).toEqual(progress)
    expect(useGameStore.getState().state.pets!.ownedIds).toEqual(['green_slime'])
    expect(screen.getByRole('button', { name: 'MAKE ACTIVE' })).toBeDefined()
  })

  it('switches companion details while preserving feed and active selection', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      state.activeActivityId = null
      state.inventory = { scrap_metal: 3 }
      const collection = new PetCollection(state)
      collection.acquire('green_slime', Date.now())
      collection.acquire('blue_slime', Date.now())
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'pets' }))
    const owned = screen.getByRole('region', { name: 'Owned companions' })
    const green = within(owned).getByRole('button', { name: 'Inspect Green Slime' })
    const blue = within(owned).getByRole('button', { name: 'Inspect Blue Slime' })
    expect(within(green).getByText('LV 1')).toBeDefined()
    fireEvent.click(green)
    fireEvent.change(screen.getByRole('combobox', { name: 'Feed item for Green Slime' }), { target: { value: 'scrap_metal' } })
    fireEvent.click(screen.getByRole('button', { name: 'MAKE ACTIVE' }))
    expect(within(green).getByText('ACTIVE')).toBeDefined()
    fireEvent.click(blue)
    expect(green.getAttribute('aria-pressed')).toBe('false')
    expect(blue.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('complementary', { name: 'Blue Slime details' })).toBeDefined()
    fireEvent.click(green)
    expect(screen.getByRole('combobox', { name: 'Feed item for Green Slime' })).toHaveProperty('value', 'scrap_metal')
    fireEvent.click(screen.getByRole('button', { name: 'Close companion details' }))
    expect(screen.queryByRole('complementary', { name: 'Green Slime details' })).toBeNull()
  })

  it('shows release notes after the offline summary and persists dismissal', async () => {
    const legacy = createInitialState(Date.now() - 2000)
    legacy.activeActivityId = 'abandoned_alleyways'
    delete legacy.lastSeenVersion
    vi.mocked(loadGame).mockResolvedValueOnce(legacy)
    await openApp()
    expect(screen.getByRole('heading', { name: 'While You Were Offline' })).toBeDefined()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'COPY THAT' }))
    const dialog = screen.getByRole('dialog', { name: `What's New in ${currentVersion}` })
    expect(within(dialog).getByText(/Changes since version 0\.0\.1/)).toBeDefined()
    expect(within(dialog).getByText(/guidance drone/)).toBeDefined()
    expect(within(dialog).getByText(/Meet Green Slime/)).toBeDefined()
    expect(dialog.textContent).not.toMatch(/golden|palette swap|prismatic slime/i)
    expect(document.activeElement).toBe(dialog)
    fireEvent.click(within(dialog).getByRole('button', { name: 'GOT IT' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: currentVersion }))
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    fireEvent.click(screen.getByRole('button', { name: /^Patch Notes/ }))
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.4/ }))
    expect(within(screen.getByRole('article')).getByText(/Use Guide Me to spotlight LUMEN-8's current tutorial action/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.3/ }))
    expect(within(screen.getByRole('article')).getByText(/Set an optional Make X count/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.2/ }))
    expect(within(screen.getByRole('article')).getByText(/Combat training is more evenly shared/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.1/ }))
    expect(within(screen.getByRole('article')).getByText(/Periodic BOOST prompts/)).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: /Version 0\.1\.0/ }))
    expect(within(screen.getByRole('article')).getByText(/Meet Green Slime/)).toBeDefined()
  })

  it('does not show upgrade notes for a new player', async () => {
    await openApp()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(useGameStore.getState().state.lastSeenVersion).toBe(currentVersion)
  })

  it('shows the update after importing a legacy save', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const legacy = createInitialState()
    delete legacy.lastSeenVersion
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(legacy) })
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    expect(await screen.findByRole('dialog', { name: `What's New in ${currentVersion}` })).toBeDefined()
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: '0.0.1' }))
  })

  it('stops and reports a locked active gig when importing a save', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const saved = createInitialState()
    saved.skills.hacking.level = 10
    saved.activeActivityId = 'hack_network_t0'
    saved.activityProgressMs = 1000
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(saved) })
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    await waitFor(() => expect(useGameStore.getState().state.activeActivityId).toBeNull())
    expect(useGameStore.getState().state.skills.hacking.level).toBe(10)
    expect(useGameStore.getState().notice?.message).toContain('Open Channel')
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ activeActivityId: null, activityProgressMs: 0 }))
  })

  it('rejects an imported save with malformed inventory without replacing the current save', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined)
    const before = useGameStore.getState().state
    const saved = createInitialState()
    saved.inventory = { not_an_item: 5 }
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(saved) })
    vi.mocked(saveGame).mockClear()
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    await waitFor(() => expect(alert).toHaveBeenCalledWith(expect.stringContaining('could not be decoded')))
    expect(saveGame).not.toHaveBeenCalled()
    expect(useGameStore.getState().state).toBe(before)
    alert.mockRestore()
  })

  it('blocks gameplay when a save belongs to a newer game version', async () => {
    vi.mocked(loadGame).mockResolvedValueOnce({ ...createInitialState(), lastSeenVersion: '0.3.0' })
    render(<App />)
    expect((await screen.findByRole('alert')).textContent).toContain('Unsupported saved game version')
    expect(screen.queryByRole('navigation')).toBeNull()
    const backup = new File(['backup'], 'backup.json', { type: 'application/json' })
    Object.defineProperty(backup, 'text', { value: async () => JSON.stringify(createInitialState()) })
    fireEvent.change(screen.getByLabelText('Import save'), { target: { files: [backup] } })
    await waitFor(() => expect(screen.getByRole('navigation')).toBeDefined())
    expect(saveGame).toHaveBeenLastCalledWith(expect.objectContaining({ lastSeenVersion: currentVersion }))
  })

  it('updates the running supply clock as time passes and hides it for resource-free jobs', async () => {
    await openApp()
    expect(screen.queryByText(/SUPPLY CLOCK/)).toBeNull()
    act(() => {
      const state = useGameStore.getState().state
      state.questProgress!.completedIds.push('salvage_sweep')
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

  it('opens and closes the creator’s AI disclosure in settings', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'settings' }))
    const about = screen.getByRole('button', { name: 'About' })
    expect(about.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(about)
    expect(about.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText(/GitHub Copilot to review and generate code/)).toBeDefined()
    expect(screen.getByText(/help with the tone of the dialogue/)).toBeDefined()
    expect(screen.getByText(/work full-time in an AI-heavy industry/)).toBeDefined()
    fireEvent.click(about)
    expect(about.getAttribute('aria-expanded')).toBe('false')
    expect(document.getElementById('about-note')?.hidden).toBe(true)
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

  it('restores display preferences in a new session', async () => {
    let saved: PlayerState | null = null
    vi.mocked(saveGame).mockImplementation(async (state) => { saved = structuredClone(state) })
    vi.mocked(loadGame).mockImplementation(async () => saved)
    try {
      await openApp()
      fireEvent.click(screen.getByRole('button', { name: 'settings' }))
      fireEvent.change(screen.getByRole('combobox', { name: 'Colour scheme' }), { target: { value: 'ember' } })
      fireEvent.change(screen.getByRole('combobox', { name: 'Text size' }), { target: { value: 'large' } })
      fireEvent.change(screen.getByRole('combobox', { name: 'Panel size' }), { target: { value: 'small' } })
      fireEvent.change(screen.getByRole('combobox', { name: 'Typeface' }), { target: { value: 'classic' } })
      cleanup()
      useGameStore.setState({ state: createInitialState(), activeTab: 'overview', hydrated: false, notice: null, offlineSummary: null })
      await openApp()
      const shell = document.querySelector('.app-shell')
      expect(shell?.classList.contains('theme-ember')).toBe(true)
      expect(shell?.classList.contains('text-large')).toBe(true)
      expect(shell?.classList.contains('panels-small')).toBe(true)
      expect(shell?.classList.contains('font-classic')).toBe(true)
      fireEvent.click(screen.getByRole('button', { name: 'settings' }))
      expect(screen.getByRole('combobox', { name: 'Colour scheme' })).toHaveProperty('value', 'ember')
      expect(screen.getByRole('combobox', { name: 'Text size' })).toHaveProperty('value', 'large')
    } finally {
      vi.mocked(saveGame).mockImplementation(async () => {})
      vi.mocked(loadGame).mockImplementation(async () => null)
    }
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

  it('groups stacks by category and keeps empty slots accurate while filtering and selling', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: null, inventoryCapacity: 5,
        inventory: { scrap_metal: 100_004, wire_bundle: 3, salvage_tool: 1 } } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    const materials = screen.getByRole('region', { name: 'material items' })
    expect(within(materials).getByText('x99,999')).toBeDefined()
    expect(within(materials).getByText('x5')).toBeDefined()
    expect(within(screen.getByRole('region', { name: 'component items' })).getByText('x3')).toBeDefined()
    expect(within(screen.getByRole('region', { name: 'equipment items' })).getByRole('button', { name: 'SLOT IN Salvage Multitool' })).toBeDefined()
    const empty = screen.getByRole('region', { name: 'Empty slots' })
    expect(within(empty).getByText('1 available')).toBeDefined()
    expect(empty.querySelectorAll('.inventory-empty-slot')).toHaveLength(1)

    fireEvent.change(screen.getByRole('combobox', { name: 'Inventory category' }), { target: { value: 'material' } })
    expect(screen.queryByRole('region', { name: 'component items' })).toBeNull()
    expect(within(empty).getByText('1 available')).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search inventory' }), { target: { value: 'nothing' } })
    expect(screen.getByText(/Nothing in the stash matches/)).toBeDefined()
    expect(within(empty).getByText('1 available')).toBeDefined()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search inventory' }), { target: { value: '' } })

    fireEvent.click(screen.getByRole('button', { name: 'Select Scrap Metal (stack 2 of 2) to sell' }))
    const panel = screen.getByRole('complementary', { name: 'Sell Scrap Metal' })
    fireEvent.click(within(panel).getByRole('button', { name: 'All' }))
    fireEvent.click(within(panel).getByRole('button', { name: /^SELL 100,004/ }))
    expect(within(empty).getByText('3 available')).toBeDefined()
    expect(empty.querySelectorAll('.inventory-empty-slot')).toHaveLength(3)

    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, inventoryCapacity: 2 } })
    })
    expect(within(empty).getByText('0 available')).toBeDefined()
    expect(empty.querySelectorAll('.inventory-empty-slot')).toHaveLength(0)
  })

  it('opens the selected item sources and uses from the sell panel', async () => {
    await openApp()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: null, inventory: { scrap_metal: 1, wire_bundle: 2 } } })
    })
    fireEvent.click(screen.getByRole('button', { name: 'inventory' }))
    expect(screen.queryByRole('button', { name: 'Sources & uses' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Select Scrap Metal to sell' }))
    expect(within(screen.getByRole('complementary', { name: 'Sell Scrap Metal' })).getByRole('button', { name: 'Sources & uses' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Select Copper Wire to sell' }))
    const panel = screen.getByRole('complementary', { name: 'Sell Copper Wire' })
    fireEvent.click(within(panel).getByRole('button', { name: 'Sources & uses' }))
    expect(useGameStore.getState().activeTab).toBe('lumen-field-guide')
    expect(screen.getByText('Items / component / Copper Wire')).toBeDefined()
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
    unlockAllSkillsForInterface()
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
    unlockAllSkillsForInterface()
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
    unlockAllSkillsForInterface()
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    try {
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 500 })
      fireEvent(window, new Event('resize'))
      const menu = screen.getByRole('button', { name: 'Navigation menu' })
      fireEvent.click(menu)
      const navigation = within(screen.getByRole('navigation'))
      const toggle = navigation.getByRole('button', { name: /^skills$/ })
      fireEvent.click(toggle)
      fireEvent.click(within(navigation.getByLabelText('Skill shortcuts')).getByRole('button', { name: 'Ballistics' }))
      expect(screen.getByRole('combobox', { name: 'Choose a skill' })).toHaveProperty('value', 'ballistics')
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      expect(menu.getAttribute('aria-expanded')).toBe('false')
      expect(document.activeElement).toBe(menu)
      fireEvent.click(menu)
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Choose a skill' }), { key: 'Escape' })
      expect(menu.getAttribute('aria-expanded')).toBe('false')
      expect(document.activeElement).toBe(menu)
    } finally {
      if (width) Object.defineProperty(window, 'innerWidth', width)
      fireEvent(window, new Event('resize'))
    }
  })

  it('guides mobile tutorial navigation through the menu without navigating automatically', async () => {
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    try {
      await openApp(true)
      fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
      const menu = screen.getByRole('button', { name: 'Navigation menu' })
      expect(menu.getAttribute('aria-expanded')).toBe('false')
      expect(screen.getByText(/Open the navigation menu to continue/)).toBeDefined()
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.activeElement).toBe(menu)
      expect(useGameStore.getState().activeTab).toBe('overview')
      fireEvent.click(menu)
      expect(menu.getAttribute('aria-expanded')).toBe('true')
      fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'dispatch board' }))
      fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
      expect(useGameStore.getState().activeTab).toBe('quests')
      expect(menu.getAttribute('aria-expanded')).toBe('false')
    } finally {
      cleanup()
      if (width) Object.defineProperty(window, 'innerWidth', width)
    }
  })

  it('guides the first faction visit through the mobile navigation menu', async () => {
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 })
    try {
      const state = createInitialState()
      state.tutorial = { stage: 5, fieldGuideUnlocked: true }
      state.skills.scavenging.level = 10
      new FactionNetwork(state).refresh(Date.now())
      vi.mocked(loadGame).mockResolvedValueOnce(state)
      await openApp()
      fireEvent.click(within(screen.getByRole('dialog', { name: 'Faction attention detected' })).getByRole('button', { name: 'Show me' }))
      const menu = screen.getByRole('button', { name: 'Navigation menu' })
      expect(document.activeElement).toBe(menu)
      expect(screen.getByRole('region', { name: 'Faction guidance' }).textContent).toContain('Open the navigation menu')
      fireEvent.click(menu)
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'factions' }))
      fireEvent.click(screen.getByRole('button', { name: 'factions' }))
      expect(screen.getByRole('heading', { name: 'Reputation' })).toBeDefined()
      expect(menu.getAttribute('aria-expanded')).toBe('false')
    } finally {
      cleanup()
      if (width) Object.defineProperty(window, 'innerWidth', width)
    }
  })

  it.each([
    ['Extract Ore - Undercity', 'Extraction', 'extraction', 'extract_ore_t0', false],
    ['Extract Ore - Citadel', 'Extraction', 'extraction', 'extract_ore_t7', true],
    ['Service Drone', 'Combat', 'ballistics', 'battle_enemy_tech_t0', false],
  ] as const)('opens LUMEN-8 activity %s in its action screen without starting it', async (name, destination, skillId, activityId, locked) => {
    await openApp()
    unlockAllSkillsForInterface()
    if (destination === 'Combat') {
      act(() => {
        const state = useGameStore.getState().state
        useGameStore.setState({ state: { ...state, equipment: { weapon: 'weapon_ballistic_t0' }, inventory: { ammo_t0: 20 } } })
      })
    }
    const activeId = useGameStore.getState().state.activeActivityId
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'Search LUMEN-8' }), { target: { value: name } })
    const group = destination === 'Combat' ? 'Combat Encounters' : destination
    fireEvent.click(document.querySelector<HTMLElement>(`details[data-index-group="${group}"] > summary`)!)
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

  it('remembers the field guide index group while navigating away without changing player save data', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    const before = structuredClone(useGameStore.getState().state)
    fireEvent.click(document.querySelector<HTMLElement>('details[data-index-group="Extraction"] > summary')!)
    expect(useGameStore.getState().state).toEqual(before)
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    expect(document.querySelector<HTMLDetailsElement>('details[data-index-group="Extraction"]')?.open).toBe(true)
    fireEvent.click(document.querySelector<HTMLElement>('details[data-index-group="Extraction"] > summary')!)
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    fireEvent.click(screen.getByRole('button', { name: 'LUMEN-8' }))
    expect(document.querySelector<HTMLDetailsElement>('details[data-index-group="Extraction"]')?.open).toBe(false)
  })

  it('tracks a contract on-screen and updates its objective progress live', async () => {
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'Check the dispatch board' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Contract view' }), { target: { value: 'all' } })
    const contracts = [...document.querySelectorAll<HTMLDetailsElement>('.contract-card')]
    expect(contracts.length).toBeGreaterThan(0)
    expect(contracts.every((contract) => !contract.open)).toBe(true)
    const availableContract = document.querySelector<HTMLDetailsElement>('.contract-card.available')
    if (!availableContract) throw new Error('Available contract missing')
    fireEvent.click(availableContract.querySelector('summary')!)
    fireEvent.click(within(availableContract).getByRole('button', { name: 'TRACK' }))

    expect(useGameStore.getState().state.trackedContractId).toBe('salvage_sweep')
    expect(screen.getByRole('complementary', { name: 'Tracked contract: Dead Drop: Salvage Sweep' })).toBeDefined()
    expect(within(screen.getByRole('complementary', { name: 'Tracked contract: Dead Drop: Salvage Sweep' })).getByText('0/1 milestones')).toBeDefined()

    act(() => { useGameStore.getState().tick(60000) })
    expect(screen.getByRole('progressbar', { name: 'Dead Drop: Salvage Sweep: Collect Scrap Metal' }).getAttribute('value'))
      .toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Stop tracking Dead Drop: Salvage Sweep' }))
    expect(useGameStore.getState().state.trackedContractId).toBeUndefined()
    expect(screen.queryByRole('complementary', { name: 'Tracked contract: Dead Drop: Salvage Sweep' })).toBeNull()
  })

  it('tracks an accepted faction contract alongside a quest with live stock', async () => {
    const state = createInitialState()
    state.skills.scavenging.level = 10
    state.activeActivityId = null
    new FactionNetwork(state).refresh(Date.now())
    state.factionState!.firstUnlockOnboardingComplete = true
    delete state.factionState!.pendingFirstFactionId
    const offer = state.factionState!.availableOffers[0]
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp()
    act(() => useGameStore.getState().setTrackedContract('salvage_sweep'))
    fireEvent.click(screen.getByRole('button', { name: 'factions' }))
    const card = screen.getByRole('heading', { name: offer.name }).closest('article')
    if (!(card instanceof HTMLElement)) throw new Error('Faction offer card missing')
    expect(within(card).queryByRole('button', { name: 'TRACK CONTRACT' })).toBeNull()
    fireEvent.click(within(card).getByRole('button', { name: 'ACCEPT CONTRACT' }))
    const acceptedCard = screen.getByRole('heading', { name: offer.name }).closest('article')
    if (!(acceptedCard instanceof HTMLElement)) throw new Error('Accepted faction contract missing')
    fireEvent.click(within(acceptedCard).getByRole('button', { name: 'TRACK CONTRACT' }))
    expect(screen.getByRole('complementary', { name: 'Tracked contract: Dead Drop: Salvage Sweep' })).toBeDefined()
    const tracker = screen.getByRole('complementary', { name: `Tracked faction contract: ${offer.name}` })
    expect(tracker.textContent).toContain('ACCEPTED // NO DEADLINE')
    const requirement = offer.requirements[0]
    const item = items[requirement.itemId]
    const progress = within(tracker).getByRole('progressbar', { name: `${offer.name}: ${item.name}` })
    expect(progress.getAttribute('value')).toBe('0')
    act(() => {
      const current = useGameStore.getState().state
      useGameStore.setState({ state: { ...current, inventory: { ...current.inventory, [requirement.itemId]: requirement.quantity + 1 } } })
    })
    expect(progress.getAttribute('value')).toBe(String(requirement.quantity))
    expect(useGameStore.getState().state.factionState!.trackedOfferId).toBe(offer.offerId)
    fireEvent.click(screen.getByRole('button', { name: 'overview' }))
    expect(screen.getByRole('complementary', { name: `Tracked faction contract: ${offer.name}` })).toBeDefined()
    fireEvent.click(within(tracker).getByRole('button', { name: `Stop tracking faction contract ${offer.name}` }))
    expect(screen.queryByRole('complementary', { name: `Tracked faction contract: ${offer.name}` })).toBeNull()
    expect(screen.getByRole('complementary', { name: 'Tracked contract: Dead Drop: Salvage Sweep' })).toBeDefined()
  })

  it('keeps the tracked contract visible during tutorial guidance without showing the faction tracker', async () => {
    const state = createInitialState()
    state.activeActivityId = null
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(Date.now())
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, Date.now())
    network.track(offer.offerId)
    network.dismissOnboarding()
    state.trackedContractId = 'salvage_sweep'
    state.tutorial = { stage: 5, fieldGuideUnlocked: true }
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp()
    const trackers = () => document.querySelectorAll('.contract-tracker')
    expect(trackers()).toHaveLength(2)
    const current = useGameStore.getState().state
    const offlineSummary = processElapsed(structuredClone(current), 0, () => 1, Date.now())
    act(() => useGameStore.setState({ offlineSummary }))
    expect(trackers()).toHaveLength(0)
    act(() => useGameStore.setState({ offlineSummary: null, state: { ...current, lastSeenVersion: '0.1.1' } }))
    expect(trackers()).toHaveLength(0)
    act(() => useGameStore.setState({ state: { ...current, tutorial: { stage: 1, fieldGuideUnlocked: true } } }))
    expect(trackers()).toHaveLength(1)
    expect(document.querySelector('.contract-tracker-stack')?.classList.contains('tutorial-tracker-stack')).toBe(true)
    expect(document.querySelector('[aria-label^="Tracked faction contract:"]')).toBeNull()
    act(() => useGameStore.setState({ state: { ...current, tutorial: { stage: 0, fieldGuideUnlocked: true } } }))
    expect(trackers()).toHaveLength(0)
    act(() => useGameStore.setState({ state: {
      ...current, factionState: { ...current.factionState!, pendingFirstFactionId: 'scrap_syndicate' },
    } }))
    expect(trackers()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Show me' }))
    expect(trackers()).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'factions' }))
    fireEvent.click(screen.getByRole('button', { name: 'Finish guidance' }))
    expect(trackers()).toHaveLength(2)
  })

  it('marks a top-positioned tutorial coach so the tracker can move to the opposite corner', async () => {
    const width = Object.getOwnPropertyDescriptor(window, 'innerWidth')
    const height = Object.getOwnPropertyDescriptor(window, 'innerHeight')
    let targetAtBottom = true
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 800 })
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 700 })
    const bounds = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('tutorial-coach')) return new DOMRect(404, 484, 380, 200)
      if (this.dataset.tutorialTarget === 'navigation:quests') {
        return targetAtBottom ? new DOMRect(650, 520, 120, 40) : new DOMRect(10, 100, 120, 40)
      }
      return new DOMRect()
    })
    try {
      const state = createInitialState()
      state.tutorial = { stage: 1, fieldGuideUnlocked: false }
      state.trackedContractId = 'salvage_sweep'
      vi.mocked(loadGame).mockResolvedValueOnce(state)
      render(<App />)
      await waitFor(() => expect(useGameStore.getState().hydrated).toBe(true))
      const coach = screen.getByRole('region', { name: 'Tutorial drone' })
      expect(coach.classList.contains('tutorial-coach-on-top')).toBe(true)
      expect(document.querySelector('.tutorial-tracker-stack:has(~ .tutorial-coach-on-top)')).not.toBeNull()

      targetAtBottom = false
      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 801 })
      act(() => window.dispatchEvent(new Event('resize')))
      await waitFor(() => expect(coach.classList.contains('tutorial-coach-on-top')).toBe(false))
      expect(document.querySelector('.tutorial-tracker-stack:has(~ .tutorial-coach-on-top)')).toBeNull()
    } finally {
      bounds.mockRestore()
      if (width) Object.defineProperty(window, 'innerWidth', width)
      if (height) Object.defineProperty(window, 'innerHeight', height)
    }
  })

  it('accepts and completes an offer directly when its goods are in the stash', async () => {
    const state = createInitialState()
    state.skills.scavenging.level = 10
    state.activeActivityId = null
    new FactionNetwork(state).refresh(Date.now())
    state.factionState!.firstUnlockOnboardingComplete = true
    delete state.factionState!.pendingFirstFactionId
    const offer = state.factionState!.availableOffers[0]
    for (const requirement of offer.requirements) state.inventory[requirement.itemId] = requirement.quantity
    const credits = state.credits
    vi.mocked(loadGame).mockResolvedValueOnce(state)
    await openApp()
    fireEvent.click(screen.getByRole('button', { name: 'factions' }))
    const card = screen.getByRole('heading', { name: offer.name }).closest('article')
    if (!(card instanceof HTMLElement)) throw new Error('Faction offer card missing')
    fireEvent.click(within(card).getByRole('button', { name: 'ACCEPT AND COMPLETE' }))
    const current = useGameStore.getState().state
    expect(current.credits).toBe(credits + offer.currencyReward)
    expect(current.factionState!.acceptedContracts).toHaveLength(0)
    expect(current.factionState!.completedOfferIds).toContain(offer.offerId)
    for (const requirement of offer.requirements) expect(current.inventory[requirement.itemId] ?? 0).toBe(0)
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
    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Contract view' }), { target: { value: 'completed' } })
    expect(screen.getByText(/No contracts in this view/)).toBeDefined()
    fireEvent.change(screen.getByRole('combobox', { name: 'Contract view' }), { target: { value: 'available' } })
    act(() => { useGameStore.getState().tick(60000) })
    expect(screen.getByRole('heading', { name: 'Wire the Bench' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Dead Drop: Salvage Sweep' })).toBeNull()
    expect(useGameStore.getState().state.credits).toBe(55)
  })

  it('does not poll tutorial geometry with a permanent animation-frame loop', async () => {
    const frames = vi.spyOn(window, 'requestAnimationFrame')
    try {
      await openApp(true)
      fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 100)) })
      frames.mockClear()
      await act(async () => { await new Promise((resolve) => setTimeout(resolve, 700)) })
      expect(frames.mock.calls.length).toBeLessThan(3)
    } finally {
      frames.mockRestore()
    }
  })

  it('guides a new operator to the first quest and first gig', async () => {
    await openApp(true)
    expect(screen.getByRole('dialog', { name: 'Meet LUMEN-8' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Begin first shift' }))
    fireEvent.click(screen.getByRole('button', { name: 'dispatch board' }))
    expect(screen.getByRole('heading', { name: 'Fixer Contracts' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Scope out Abandoned Alleyways' }))
    expect(screen.getByRole('heading', { name: 'Scavenging Activities' })).toBeDefined()
    expect(screen.getByRole('textbox', { name: 'Search activities' })).toHaveProperty('value', 'Abandoned Alleyways')
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Guide Me' }))
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    fireEvent.click(document.querySelector<HTMLButtonElement>('[data-tutorial-target="activity:abandoned_alleyways"]')!)
    expect(screen.getByText(/Activity status: running. Current objective:/)).toBeDefined()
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
      state.questProgress!.completedIds.push('industrial_backbone', 'armour_up')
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
    unlockAllSkillsForInterface()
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
    unlockAllSkillsForInterface()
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
    expect(screen.getAllByText('MATCHUP').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Target armour after penetration:/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /Make Ammunition/ }))
    expect(screen.getByRole('heading', { name: 'Fabrication Activities' })).toBeDefined()
    expect(screen.getByRole('textbox', { name: 'Search activities' }).getAttribute('value')).toContain('Make Ammunition')
    fireEvent.click(screen.getByRole('button', { name: 'equipment' }))
    expect(screen.getByText(/Ranged pressure: accurate, steady fire/)).toBeDefined()
    expect(screen.getByText(/Base attack interval: 2.5s/)).toBeDefined()
  })

  it('opens item source and usage articles directly from an activity output', async () => {
    await openApp()
    fireEvent.click(screen.getAllByRole('button', { name: /Scrap Metal/ })[0])
    expect(screen.getByRole('heading', { name: 'Scrap Metal' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Acquired from' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Used in' })).toBeDefined()
  })

  it('restores health only after the player stops their activity', async () => {
    await openApp()
    unlockAllSkillsForInterface()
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
    unlockAllSkillsForInterface()
    fireEvent.click(screen.getByRole('button', { name: 'combat' }))
    expect(screen.getByRole('heading', { name: 'Combat Operations' })).toBeDefined()
    expect(screen.getByRole('heading', { name: 'Combat Encounters' })).toBeDefined()
    const threshold = screen.getByRole('spinbutton', { name: 'Healing threshold percent' })
    fireEvent.change(threshold, { target: { value: '80' } })
    fireEvent.blur(threshold)
    fireEvent.change(screen.getByRole('combobox', { name: 'Automatic pharmaceutical' }), { target: { value: 'aegis_t0' } })
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(80)
    expect(useGameStore.getState().state.combat!.pharmaceuticalId).toBe('aegis_t0')
    expect(screen.getByText(/Selected pharmaceutical is out of stock/)).toBeDefined()
    act(() => {
      const state = useGameStore.getState().state
      useGameStore.setState({ state: { ...state, activeActivityId: 'battle_enemy_ballistic_t0',
        combat: { ...state.combat!, health: 4 } } })
    })
    expect(within(screen.getByRole('region', { name: 'Combat preparation' })).getByText(/One solid hit could flatline you/)).toBeDefined()
  })

  it('allows editing the healing threshold before committing and restores invalid entries', async () => {
    await openApp()
    unlockAllSkillsForInterface()
    const threshold = screen.getByRole('spinbutton', { name: 'Healing threshold percent' }) as HTMLInputElement
    fireEvent.focus(threshold)
    fireEvent.change(threshold, { target: { value: '' } })
    expect(threshold.value).toBe('')
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(50)
    expect(useGameStore.getState().notice).toBeNull()
    fireEvent.change(threshold, { target: { value: '5' } })
    fireEvent.change(threshold, { target: { value: '80' } })
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(50)
    fireEvent.blur(threshold)
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(80)

    for (const invalid of ['', '0', '96', '12.5']) {
      fireEvent.focus(threshold)
      fireEvent.change(threshold, { target: { value: invalid } })
      fireEvent.blur(threshold)
      expect(threshold.value).toBe('80')
      expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(80)
      expect(useGameStore.getState().notice?.message).toContain('whole percentage from 1 to 95')
    }

    act(() => threshold.focus())
    fireEvent.change(threshold, { target: { value: '95' } })
    fireEvent.keyDown(threshold, { key: 'Enter' })
    expect(useGameStore.getState().state.combat!.healingThresholdPercent).toBe(95)
    expect(useGameStore.getState().notice).toBeNull()
  })
})

describe('Procurement market interface', () => {
  async function openMarket(configure: (state: PlayerState) => void = () => {}) {
    await openApp()
    unlockAllSkillsForInterface()
    act(() => {
      const state = useGameStore.getState().state
      const quest = questRegistry.get('specialist_procurement')!
      state.questProgress!.objectives[quest.id] = Object.fromEntries(quest.objectives.map((objective) => [objective.id, objective.target]))
      state.questProgress!.completedIds.push(quest.id)
      state.skills.procurement.level = 25
      state.credits = 100_000
      state.activeActivityId = null
      configure(state)
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose a skill' }), { target: { value: 'procurement' } })
    return screen.getByRole('region', { name: 'Procurement market' })
  }

  it('shows district costs, locked districts and the plain-language visit explanation', async () => {
    const market = await openMarket()
    expect(within(market).getByRole('button', { name: /^Undercity/ }).getAttribute('aria-pressed')).toBe('true')
    expect((within(market).getByRole('button', { name: /^Citadel/ }) as HTMLButtonElement).disabled).toBe(true)
    expect((within(market).getByRole('button', { name: /^Neon Quarter/ }) as HTMLButtonElement).disabled).toBe(false)
    expect(within(market).getByText(/No particular item is guaranteed/)).toBeDefined()
    expect(within(market).getByText('Fee per check')).toBeDefined()
    expect(within(market).getByText(/Market board offers only arrive while this screen is open/)).toBeDefined()
  })

  it('starts and stops a visit and travels explicitly between districts', async () => {
    const market = await openMarket()
    fireEvent.click(within(market).getByRole('button', { name: 'START VISIT' }))
    expect(useGameStore.getState().state.activeActivityId).toBe('visit_market_t0')
    fireEvent.click(within(market).getByRole('button', { name: /^Rust District/ }))
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
    expect(useGameStore.getState().state.procurement?.districtId).toBe('rust_district')
    fireEvent.click(within(market).getByRole('button', { name: 'START VISIT' }))
    expect(useGameStore.getState().state.activeActivityId).toBe('visit_market_t1')
    fireEvent.click(within(market).getByRole('button', { name: 'STOP VISIT' }))
    expect(useGameStore.getState().state.activeActivityId).toBeNull()
  })

  it('labels persistent companion cards and requires travelling to buy off-district offers', async () => {
    const market = await openMarket((state) => {
      state.procurement = {
        districtId: 'rust_district', districts: {}, contacts: [], offerSequence: 2, arrivalProgressMs: 0, nextArrivalMs: 240_000, recentFinds: [],
        offers: [
          { id: 'offer_1', districtId: 'undercity', contactId: 'undercity:supplier', kind: 'pet', reward: { type: 'pet', petId: 'gutter_rat' },
            price: 12_000, experience: 0, createdAt: 0 },
          { id: 'offer_2', districtId: 'rust_district', contactId: 'rust_district:supplier', kind: 'flash',
            reward: { type: 'item', itemId: 'ore_t1', quantity: 4 }, price: 90, experience: 70, createdAt: 0, expiresAt: Date.now() + 600_000 },
        ],
      }
    })
    const board = within(within(market).getByRole('region', { name: 'Market board' }))
    expect(board.getByText(/Stays until bought or dismissed/)).toBeDefined()
    expect(board.getByText(/Expires in/)).toBeDefined()
    expect((board.getByRole('button', { name: 'Buy Gutter Rat' }) as HTMLButtonElement).disabled).toBe(true)
    expect(board.getByText('Travel to Undercity to buy this.')).toBeDefined()
    fireEvent.click(board.getByRole('button', { name: 'Buy Titanium Ore (Rust District)' }))
    expect(useGameStore.getState().state.inventory.ore_t1).toBe(4)
    expect(useGameStore.getState().state.credits).toBe(100_000 - 90)
    fireEvent.click(board.getByRole('button', { name: 'Dismiss Gutter Rat offer' }))
    expect(useGameStore.getState().state.procurement!.offers).toEqual([])
  })

  it('lists the local pool with frequency bands and keeps rendering under Strict Mode', async () => {
    await openApp()
    cleanup()
    const { StrictMode } = await import('react')
    render(<StrictMode><App /></StrictMode>)
    await waitFor(() => expect(useGameStore.getState().hydrated).toBe(true))
    unlockAllSkillsForInterface()
    act(() => {
      const state = useGameStore.getState().state
      const quest = questRegistry.get('specialist_procurement')!
      state.questProgress!.objectives[quest.id] = Object.fromEntries(quest.objectives.map((objective) => [objective.id, objective.target]))
      state.questProgress!.completedIds.push(quest.id)
      useGameStore.setState({ state: { ...state } })
    })
    fireEvent.change(screen.getByRole('combobox', { name: 'Choose a skill' }), { target: { value: 'procurement' } })
    const market = screen.getByRole('region', { name: 'Procurement market' })
    const pool = within(market).getByText(/What can Undercity turn up\?/).closest('details')!
    expect(within(pool).getAllByRole('row').length).toBeGreaterThan(20)
    expect(within(pool).getAllByText('Common').length).toBeGreaterThan(0)
    expect(within(pool).getAllByText('Very rare').length).toBeGreaterThan(0)
  })
})
