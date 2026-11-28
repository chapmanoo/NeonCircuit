// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FactionPage, FactionTracker } from './FactionPage'
import { FactionNetwork } from '../../domain/FactionNetwork'
import { createInitialState } from '../../engine/progression'
import { addItem } from '../../engine/progression'
import { items } from '../../content/items'

afterEach(cleanup)

describe('FactionPage', () => {
  it('combines duplicate requirements in the tracker and contract card', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, 1000)
    network.track(offer.offerId)
    const contract = state.factionState!.acceptedContracts[0]
    const requirement = contract.requirements[0]
    contract.requirements = [{ ...requirement }, { ...requirement }]
    addItem(state, requirement.itemId, requirement.quantity)
    const page = () => <>
      <FactionTracker state={state} now={1000} onClose={vi.fn()} />
      <FactionPage state={state} now={1000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()}
        onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />
    </>
    const { rerender } = render(page())
    const tracker = screen.getByRole('complementary', { name: `Tracked faction contract: ${offer.name}` })
    const progress = within(tracker).getByRole('progressbar', { name: `${offer.name}: ${items[requirement.itemId].name}` })
    expect(progress.getAttribute('value')).toBe(String(requirement.quantity))
    expect(progress.getAttribute('max')).toBe(String(requirement.quantity * 2))
    expect(progress.closest('li')?.className).not.toContain('objective-done')
    const card = screen.getByRole('heading', { name: offer.name, level: 3 }).closest('article')!
    expect(within(card).getByText(`${(requirement.quantity * 2).toLocaleString()} ${items[requirement.itemId].name}`)).toBeDefined()
    addItem(state, requirement.itemId, requirement.quantity)
    rerender(page())
    expect(progress.getAttribute('value')).toBe(String(requirement.quantity * 2))
    expect(progress.closest('li')?.className).toContain('objective-done')
  })

  it('shows unlocked reputation and available timed offers', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    new FactionNetwork(state).refresh(1000)

    render(<FactionPage state={state} now={1000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />)

    expect(screen.getByRole('heading', { name: 'Reputation' })).toBeDefined()
    expect(screen.getByText('Scrap Syndicate')).toBeDefined()
    expect(screen.getByText(/OFFERS OPEN/i)).toBeDefined()
  })

  it('only offers direct completion with all required goods and available faction capacity', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    const onComplete = vi.fn()
    const page = () => <FactionPage state={state} now={1000} onAccept={vi.fn()} onAcceptAndComplete={onComplete}
      onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />
    const { rerender } = render(page())
    const card = screen.getByRole('heading', { name: offer.name }).closest('article')!
    expect(within(card).queryByRole('button', { name: 'TRACK CONTRACT' })).toBeNull()
    expect(within(card).queryByRole('button', { name: 'ACCEPT AND COMPLETE' })).toBeNull()
    offer.requirements.forEach((requirement) => addItem(state, requirement.itemId, requirement.quantity))
    rerender(page())
    const complete = within(card).getByRole('button', { name: 'ACCEPT AND COMPLETE' }) as HTMLButtonElement
    expect(complete.disabled).toBe(false)
    fireEvent.click(complete)
    expect(onComplete).toHaveBeenCalledWith(offer.offerId)
    state.factionState!.completionTimestamps = { [offer.factionId]: Array(8).fill(1000) }
    rerender(page())
    expect(complete.disabled).toBe(true)
    expect(within(card).getByText(/Turn-ins reset in/)).toBeDefined()
    expect((within(card).getByRole('button', { name: 'ACCEPT CONTRACT' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('renders accepted contracts without a completion deadline and disables insufficient turn-ins', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, 2000)

    render(<FactionPage state={state} now={2000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />)

    expect(screen.getByText('NO COMPLETION DEADLINE')).toBeDefined()
    expect((screen.getByRole('button', { name: 'MISSING GOODS' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('enables an accepted turn-in only when the exact goods are available', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, 2000)
    const contract = state.factionState!.acceptedContracts[0]
    contract.requirements.forEach((requirement) => addItem(state, requirement.itemId, requirement.quantity))

    render(<FactionPage state={state} now={2000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />)

    expect((screen.getByRole('button', { name: 'TURN IN CONTRACT' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows the faction-specific reset and enables a held contract when the cycle ends', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const offer = state.factionState!.availableOffers[0]
    network.accept(offer.offerId, 2000)
    offer.requirements.forEach((requirement) => addItem(state, requirement.itemId, requirement.quantity))
    state.factionState!.completionTimestamps = { scrap_syndicate: Array(8).fill(2000) }
    const { rerender } = render(<FactionPage state={state} now={2000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />)
    expect(screen.getByText(/0 of 8 turn-ins remaining/)).toBeDefined()
    expect((screen.getByRole('button', { name: 'FACTION LIMIT REACHED' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText(/Turn-ins reset in/).textContent).toContain('UTC')
    expect(screen.getAllByRole('button', { name: 'ACCEPT CONTRACT' }).length).toBeGreaterThan(0)

    rerender(<FactionPage state={state} now={12 * 60 * 60 * 1000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />)
    expect(screen.getByText(/8 of 8 turn-ins remaining/)).toBeDefined()
    expect((screen.getByRole('button', { name: 'TURN IN CONTRACT' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('offers mulligans and confirms cancellation with its actual reputation cost', () => {
    const state = createInitialState(1000)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(1000)
    const accepted = state.factionState!.availableOffers[0]
    network.accept(accepted.offerId, 1000)
    state.factionState!.reputation.scrap_syndicate = 1
    const mulligan = vi.fn()
    const cancel = vi.fn()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    try {
      render(<FactionPage state={state} now={1000} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()} onSubmit={vi.fn()} onMulligan={mulligan} onCancel={cancel} onTrack={vi.fn()} />)
      expect(screen.getByText('2 / 2 MULLIGANS READY')).toBeDefined()
      fireEvent.click(screen.getAllByRole('button', { name: 'MULLIGAN OFFER' })[0])
      expect(mulligan).toHaveBeenCalledWith(state.factionState!.availableOffers[0].offerId)
      const cancelButton = screen.getByRole('button', { name: 'CANCEL (-1 REP)' })
      fireEvent.click(cancelButton)
      expect(cancel).not.toHaveBeenCalled()
      fireEvent.click(cancelButton)
      expect(cancel).toHaveBeenCalledWith(accepted.offerId)
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('lose 1 reputation'))
    } finally {
      confirm.mockRestore()
    }
  })

  it('updates the mulligan status as charges are spent, recharge, and Streetwise improves', () => {
    const now = 1000
    const hour = 60 * 60 * 1000
    const state = createInitialState(now)
    state.skills.scavenging.level = 10
    const network = new FactionNetwork(state)
    network.refresh(now)
    const page = (time: number) => <FactionPage state={state} now={time} onAccept={vi.fn()} onAcceptAndComplete={vi.fn()}
      onSubmit={vi.fn()} onMulligan={vi.fn()} onCancel={vi.fn()} onTrack={vi.fn()} />
    const { rerender } = render(page(now))
    expect(screen.getByText('Contacts standing by. All mulligans ready.')).toBeDefined()
    expect(screen.getByText(/6h per charge/)).toBeDefined()

    expect(network.mulligan(state.factionState!.availableOffers[0].offerId, now).success).toBe(true)
    rerender(page(now))
    expect(screen.getByText('1 / 2 MULLIGANS READY')).toBeDefined()
    expect(screen.getByText('Next mulligan in 6h 0m.')).toBeDefined()

    expect(network.mulligan(state.factionState!.availableOffers[0].offerId, now).success).toBe(true)
    rerender(page(now))
    expect(screen.getByText('0 / 2 MULLIGANS READY')).toBeDefined()
    expect(screen.getAllByRole('button', { name: 'MULLIGAN OFFER' }).every((button) => (button as HTMLButtonElement).disabled)).toBe(true)

    rerender(page(now + 6 * hour))
    expect(screen.getByText('1 / 2 MULLIGANS READY')).toBeDefined()
    state.skills.streetwise.level = 20
    rerender(page(now + 6 * hour))
    expect(screen.getByText('2 / 3 MULLIGANS READY')).toBeDefined()
    expect(screen.getByText(/5h per charge/)).toBeDefined()
  })
})
