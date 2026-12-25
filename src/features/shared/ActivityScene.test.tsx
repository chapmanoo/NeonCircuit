// @vitest-environment jsdom
import { StrictMode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { activities } from '../../content/activities'
import { createInitialState } from '../../engine/progression'
import { ActivityScene } from './ActivityScene'

afterEach(cleanup)

describe('ActivityScene beats', () => {
  it('shows one reward float per completed action, including under Strict Mode', () => {
    const activity = Object.values(activities).find((candidate) =>
      'currencyReward' in candidate && (candidate.guaranteedDrops.length > 0 || candidate.currencyReward > 0) &&
      candidate.id !== 'battle_enemy_tech_t0')!
    const state = createInitialState(0)
    state.activityProgressMs = 900
    const { container, rerender } = render(<StrictMode><ActivityScene activity={activity} state={state} now={0} /></StrictMode>)
    expect(container.querySelector('.scene-float.reward')).toBeNull()

    rerender(<StrictMode><ActivityScene activity={activity} state={{ ...state, activityProgressMs: 100 }} now={0} /></StrictMode>)
    expect(container.querySelectorAll('.scene-float.reward')).toHaveLength(1)
  })
})
