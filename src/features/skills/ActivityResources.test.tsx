// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { ActivityDefinition } from '../../domain/Activity'
import { ActivityResources } from './ActivityResources'

afterEach(cleanup)

describe('ActivityResources', () => {
  it('shows current input and output stock alongside per-action quantities', () => {
    const activity = new ActivityDefinition('test_activity', 'Test activity', '', 'scavenging', 1, 1000, 1, 1,
      [{ itemId: 'scrap_metal', quantity: 4 }], [], 0, [], { items: [{ itemId: 'scrap_metal', quantity: 2 }] })
    const { container } = render(<ActivityResources activity={activity} inventory={{ scrap_metal: 7 }} balance={0} />)

    expect(container.textContent).toContain('Inputs per action')
    expect(container.textContent).toContain('7/2')
    expect(container.textContent).toContain('Outputs per action')
    expect(container.textContent).toContain('+4 · stash: 7')
  })
})
