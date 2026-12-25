// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createInitialState } from '../../engine/progression'
import { CombatPanel } from './CombatPanel'

describe('CombatPanel', () => {
  it('submits the current threshold so a prior validation error can clear', () => {
    const state = createInitialState(0)
    state.combat!.healingThresholdPercent = 80
    const onThreshold = vi.fn()
    render(<CombatPanel state={state} now={0} onRest={() => {}} onMedicine={() => {}} onThreshold={onThreshold}
      onPharmaceutical={() => {}} />)

    const input = screen.getByRole('spinbutton', { name: 'Healing threshold percent' })
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '80' } })
    fireEvent.blur(input)

    expect(onThreshold).toHaveBeenCalledWith(80)
  })
})
