import type { NpcDefinition } from '../../domain/NpcDefinition'
import { NpcPortrait } from './NpcPortrait'

export function NpcDialogue({ npc, pose, title, instruction, instructionId }: {
  npc: NpcDefinition
  pose?: string
  title: string
  instruction: string
  instructionId?: string
}) {
  return <div className="npc-dialogue">
    <NpcPortrait npc={npc} pose={pose} />
    <div>
      <small>{npc.role} // {npc.name}</small>
      <h2>{title}</h2>
      <p id={instructionId} aria-live="polite">{instruction}</p>
    </div>
  </div>
}
