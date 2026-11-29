// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createInitialState } from '../../engine/progression'
import { PerformanceLog } from './PerformanceLog'

afterEach(cleanup)

it('shows existing totals and detailed counts by target, supply category and tier', () => {
  const state = createInitialState(0)
  state.combat!.victories = 9
  state.combat!.defeats = 2
  state.combat!.enemyDefeats = { enemy_tech_t0: 3 }
  state.combat!.consumablesUsed = { medicine_t0: 2, aegis_t1: 4, ammo_t0: 7 }
  state.performance!.experienceBySkill = { scavenging: 123 }
  state.performance!.itemsAcquired = { scrap_metal: 42 }
  state.performance!.currencyEarned = { Activities: 55 }
  state.performance!.combat.damageDodged = 8
  state.performance!.milestones = { 'Companion XP earned': 106.39999999999992 }
  render(<PerformanceLog state={state} onReset={() => {}} />)

  const record = screen.getByRole('heading', { name: 'Combat record' }).closest('article')!
  expect(within(record).getByText('9')).toBeDefined()
  expect(within(record).getByText('2')).toBeDefined()
  expect(screen.getByText('Service Drone').nextElementSibling?.textContent).toBe('3')
  expect(screen.getByText('Medkit 1 · Tier 1').nextElementSibling?.textContent).toBe('2')
  expect(screen.getByText('Aegis 2 · Tier 2').nextElementSibling?.textContent).toBe('4')
  expect(screen.getByText('Ballistic Ammunition (Undercity) · Tier 1').nextElementSibling?.textContent).toBe('7')
  expect(screen.getByText('Total XP').nextElementSibling?.textContent).toBe('123')
  expect(screen.getByText('Total acquired').nextElementSibling?.textContent).toBe('42')
  expect(screen.getByText('Total earned').nextElementSibling?.textContent).toBe('55 PLS')
  expect(screen.getByText('Damage dodged').nextElementSibling?.textContent).toBe('8')
  expect(screen.getByText('Companion XP earned').nextElementSibling?.textContent).toBe('106.4')
})

it('hides zero-valued statistics and panels while keeping recorded values visible', () => {
  const state = createInitialState(0)
  state.performance!.experienceBySkill = { scavenging: 10, refining: 0 }
  state.performance!.currencyEarned = { Activities: 5 }
  state.performance!.currencySpent = { Installations: 0 }
  state.performance!.combat.damageTaken = 3
  state.combat!.enemyDefeats = { enemy_tech_t0: 1, enemy_melee_t0: 0 }
  state.combat!.consumablesUsed = { ammo_t0: 2, medicine_t0: 0 }
  const { rerender } = render(<PerformanceLog state={state} onReset={() => {}} />)

  expect(screen.getByText('Damage taken')).toBeDefined()
  expect(screen.queryByText('Damage dealt')).toBeNull()
  expect(screen.queryByText('Flatlines')).toBeNull()
  expect(screen.queryByText('Refining')).toBeNull()
  expect(screen.queryByText('Total spent')).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Items acquired' })).toBeNull()
  expect(screen.queryByRole('heading', { name: 'Medical supplies' })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Weapon supplies' })).toBeDefined()
  expect(screen.getByText('Service Drone')).toBeDefined()
  expect(screen.getAllByRole('article')).toHaveLength(5)

  rerender(<PerformanceLog state={createInitialState(0)} onReset={() => {}} />)
  expect(screen.queryAllByRole('article')).toHaveLength(0)
  expect(screen.getByText('No performance statistics recorded yet.')).toBeDefined()
})

it('shows the tracking date and requires both confirmations before clearing', () => {
  const state = createInitialState(123456)
  const reset = vi.fn()
  const confirm = vi.spyOn(window, 'confirm')
    .mockReturnValueOnce(false)
    .mockReturnValueOnce(true).mockReturnValueOnce(false)
    .mockReturnValueOnce(true).mockReturnValueOnce(true)
  try {
    const { rerender } = render(<PerformanceLog state={state} onReset={reset} />)
    expect(screen.getByText('Tracked from:').querySelector('time')?.dateTime).toBe(new Date(123456).toISOString())
    const button = screen.getByRole('button', { name: 'CLEAR PERFORMANCE LOG' })
    fireEvent.click(button)
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(reset).not.toHaveBeenCalled()
    fireEvent.click(button)
    expect(confirm).toHaveBeenCalledTimes(3)
    expect(reset).not.toHaveBeenCalled()
    fireEvent.click(button)
    expect(confirm).toHaveBeenCalledTimes(5)
    expect(reset).toHaveBeenCalledOnce()
    state.performance!.trackedFrom = null
    rerender(<PerformanceLog state={state} onReset={reset} />)
    expect(screen.getByText(/Unknown \(existing save predates timestamp tracking\)/)).toBeDefined()
  } finally {
    confirm.mockRestore()
  }
})
