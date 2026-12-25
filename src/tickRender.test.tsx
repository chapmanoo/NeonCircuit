// @vitest-environment jsdom
import { Profiler, act } from 'react'
import { cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { useGameStore } from './app/gameStore'
import { createInitialState } from './engine/progression'
import { loadGame } from './engine/persistence'

vi.mock('./engine/persistence', () => ({
  loadGame: vi.fn(async () => null),
  saveGame: vi.fn(async () => {}),
}))

afterEach(cleanup)

async function commitsOverTicks(activity: string | null) {
  const state = createInitialState()
  state.tutorial = { stage: 5, fieldGuideUnlocked: true }
  state.activeActivityId = activity
  vi.mocked(loadGame).mockResolvedValue(state)
  useGameStore.setState({ state, activeTab: 'overview', hydrated: false, notice: null, offlineSummary: null })
  let commits = 0
  render(<Profiler id="app" onRender={() => { commits += 1 }}><App /></Profiler>)
  await waitFor(() => expect(useGameStore.getState().hydrated).toBe(true))
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 300)) })
  commits = 0
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 1100)) })
  return commits
}

describe('simulation tick rendering', () => {
  it('does not re-render the interface for idle ticks that change nothing', async () => {
    expect(await commitsOverTicks(null)).toBe(0)
  })

  it('still updates the interface while a gig is running', async () => {
    expect(await commitsOverTicks('abandoned_alleyways')).toBeGreaterThan(0)
  })
})
