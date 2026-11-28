import { useId, useRef, useState } from 'react'
import type { NpcDefinition } from '../../domain/NpcDefinition'
import { NpcPortrait } from './NpcPortrait'

export function NpcTips({ npc }: { npc: NpcDefinition }) {
  const [open, setOpen] = useState(false)
  const [tip, setTip] = useState(0)
  const contactButton = useRef<HTMLButtonElement>(null)
  const tipsId = useId()
  const tips = npc.tips
  if (!tips || !tips.entries.length) throw new Error(`${npc.id}: no NPC tips registered`)

  return <section className="npc-tips" aria-label={`${npc.name} tips`}>
    <NpcPortrait npc={npc} pose={open ? tips.pose : undefined} />
    <div className="npc-tips-copy">
      <small>{npc.name} // QUICK TIPS</small>
      <button ref={contactButton} className="train-button" aria-expanded={open} aria-controls={tipsId}
        onClick={() => { setOpen(!open); setTip(0) }}>Ask for a tip</button>
      <div id={tipsId} hidden={!open}>
        <p className="npc-greeting">{tips.greeting}</p>
        <p aria-live="polite" aria-atomic="true">{tips.entries[tip]}</p>
        <small>TIP {tip + 1}/{tips.entries.length}</small>
        <div className="npc-actions">
          <button className="train-button" onClick={() => setTip((current) => (current + 1) % tips.entries.length)}>Another tip</button>
          <button className="reference-link" onClick={() => {
            setOpen(false)
            contactButton.current?.focus()
          }}>Close tips</button>
        </div>
      </div>
    </div>
  </section>
}
