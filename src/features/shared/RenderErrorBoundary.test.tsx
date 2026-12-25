// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useGameStore } from '../../app/gameStore'
import { createInitialState } from '../../engine/progression'
import { RenderErrorBoundary } from './RenderErrorBoundary'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  useGameStore.setState({ hydrated: false })
})

function Broken(): never {
  throw new Error('render failure')
}

describe('RenderErrorBoundary', () => {
  it('renders children normally', () => {
    render(<RenderErrorBoundary><p>fine</p></RenderErrorBoundary>)
    expect(screen.getByText('fine')).toBeDefined()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('shows a recovery panel with export instead of a blank page', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const download = vi.fn()
    Object.assign(URL, { createObjectURL: () => 'blob:save', revokeObjectURL: vi.fn() })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(download)
    useGameStore.setState({ hydrated: true, state: createInitialState(0) })
    render(<RenderErrorBoundary><Broken /></RenderErrorBoundary>)
    expect(screen.getByRole('alert').textContent).toContain('Your save has not been changed')
    expect(screen.getByRole('button', { name: 'Reload game' })).toBeDefined()
    fireEvent.click(screen.getByRole('button', { name: 'Export save' }))
    return vi.waitFor(() => expect(download).toHaveBeenCalledTimes(1))
  })
})
