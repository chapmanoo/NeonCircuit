import { describe, expect, it } from 'vitest'
import { items } from '../content/items'
import { PharmaceuticalItem } from './PharmaceuticalItem'

describe('PharmaceuticalItem', () => {
  it('describes accuracy effects as base accuracy changes', () => {
    const stim = items.overclock_t0
    if (!(stim instanceof PharmaceuticalItem)) throw new Error('Overclock item is not a pharmaceutical')
    expect(stim.effectDescriptions).toContain('base accuracy +4 percentage points')
  })
})
