// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { NpcDefinition } from '../../domain/NpcDefinition'
import { lumen8 } from '../../content/npcs'
import { NpcDialogue } from './NpcDialogue'
import { NpcTips } from './NpcTips'

const supplier = new NpcDefinition({
  id: 'test_supplier',
  name: 'Test Supplier',
  description: 'A human contact with a static portrait.',
  role: 'SUPPLIER',
  defaultPose: 'idle',
  portraits: { idle: { src: 'supplier.png' } },
  dialogue: { greeting: 'I can help you locate supplies.' },
  tips: { greeting: 'Supply advice follows.', entries: ['Check your stock.', 'Compare recipe inputs.'] },
})

afterEach(cleanup)

describe('shared NPC presentation', () => {
  it('renders another NPC without drone animation and keeps simultaneous tip conversations independent', () => {
    const { container } = render(<>
      <NpcDialogue npc={supplier} title="Supply contact" instruction={supplier.line('greeting')} instructionId="supplier-dialogue" />
      <NpcTips npc={lumen8} />
      <NpcTips npc={supplier} />
    </>)
    const dialogue = container.querySelector('.npc-dialogue')!
    expect(dialogue.textContent).toContain('SUPPLIER // Test Supplier')
    expect(dialogue.querySelectorAll('img')).toHaveLength(1)
    expect(dialogue.querySelector('.npc-hover, .npc-jet')).toBeNull()
    expect(screen.getByText(supplier.line('greeting')).getAttribute('id')).toBe('supplier-dialogue')
    const dronePanel = screen.getByRole('region', { name: 'LUMEN-8 tips' })
    const supplierPanel = screen.getByRole('region', { name: 'Test Supplier tips' })
    const droneContact = within(dronePanel).getByRole('button', { name: 'Ask for a tip' })
    const supplierContact = within(supplierPanel).getByRole('button', { name: 'Ask for a tip' })
    expect(droneContact.getAttribute('aria-controls')).not.toBe(supplierContact.getAttribute('aria-controls'))
    fireEvent.click(droneContact)
    fireEvent.click(supplierContact)
    expect(within(dronePanel).getByText(/Production advisory/)).toBeDefined()
    expect(within(supplierPanel).getByText('Check your stock.')).toBeDefined()
    fireEvent.click(within(supplierPanel).getByRole('button', { name: 'Another tip' }))
    expect(within(supplierPanel).getByText('Compare recipe inputs.')).toBeDefined()
    expect(within(dronePanel).getByText(/Production advisory/)).toBeDefined()
    fireEvent.click(within(supplierPanel).getByRole('button', { name: 'Close tips' }))
    expect(document.activeElement).toBe(supplierContact)
    expect(droneContact.getAttribute('aria-expanded')).toBe('true')
  })

  it('starts a fresh conversation when a keyed NPC changes after cycling tips', () => {
    const { rerender } = render(<NpcTips key={lumen8.id} npc={lumen8} />)
    fireEvent.click(screen.getByRole('button', { name: 'Ask for a tip' }))
    for (let i = 0; i < 4; i++) fireEvent.click(screen.getByRole('button', { name: 'Another tip' }))
    rerender(<NpcTips key={supplier.id} npc={supplier} />)
    const contact = screen.getByRole('button', { name: 'Ask for a tip' })
    expect(contact.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(contact)
    expect(screen.getByText('Check your stock.')).toBeDefined()
    expect(screen.queryByText(/Contract record:/)).toBeNull()
  })
})
