// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { createInitialState } from '../../engine/progression'
import { EncounterList } from './EncounterList'

afterEach(cleanup)

describe('EncounterList', () => {
  it('presents combat estimates in a structured readout without generic flavor text', () => {
    const state = createInitialState(0)
    state.skills.close_quarters.level = 99
    const { container } = render(<EncounterList state={state} showLocked search="" onStart={() => {}} onSource={() => {}} />)

    expect(container.textContent).toContain('OPERATOR')
    expect(container.textContent).toContain('MATCHUP')
    expect(container.textContent).toContain('THREAT')
    expect(container.textContent).not.toContain('Street intel, not a promise you walk away.')
  })
})
