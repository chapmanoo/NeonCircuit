import { describe, expect, it } from 'vitest'
import { NpcDefinition } from './NpcDefinition'

const definition = {
  id: 'test_contact',
  name: 'Test Contact',
  description: 'A test NPC.',
  role: 'SUPPLIER',
  defaultPose: 'idle',
  portraits: { idle: { src: 'contact.png' } },
  dialogue: { progress: 'Objective: {objective}. Progress: {count}/{target}.' },
}

describe('NPC definitions', () => {
  it('formats named objective values, including zero progress, without interpreting supplied text', () => {
    const npc = new NpcDefinition(definition)
    expect(npc.line('progress', { objective: 'Acquire {parts}', count: 0, target: 3 }))
      .toBe('Objective: Acquire {parts}. Progress: 0/3.')
    expect(() => npc.line('progress', { objective: 'Acquire parts', count: 0 }))
      .toThrow('test_contact: missing dialogue value target for progress')
  })

  it('rejects missing dialogue and portraits rather than substituting another NPC', () => {
    const npc: NpcDefinition = new NpcDefinition(definition)
    expect(() => npc.line('unknown')).toThrow('test_contact: unknown dialogue unknown')
    expect(() => npc.portrait('pointing')).toThrow('test_contact: unknown portrait pose pointing')
    expect(() => npc.portrait('constructor')).toThrow('test_contact: unknown portrait pose constructor')
  })

  it('validates missing artwork, invalid animation splits and incomplete tip capabilities', () => {
    const npc = new NpcDefinition({
      ...definition,
      defaultPose: 'missing',
      portraits: { idle: { src: '', motion: 'hover', thrusterSplitPercent: 100 } },
      tips: { greeting: '', entries: [], pose: 'missing' },
    })
    expect(npc.validate()).toEqual([
      'test_contact: missing default portrait missing',
      'test_contact: missing artwork for pose idle',
      'test_contact: invalid thruster split for pose idle',
      'test_contact: tips require a greeting and non-empty entries',
      'test_contact: unknown tips pose missing',
    ])
  })
})
