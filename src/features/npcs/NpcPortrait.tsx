import type { NpcDefinition } from '../../domain/NpcDefinition'

export function NpcPortrait({ npc, pose }: { npc: NpcDefinition; pose?: string }) {
  const portrait = npc.portrait(pose)
  const split = portrait.thrusterSplitPercent
  return <div className="npc-portrait" data-npc-id={npc.id} aria-hidden="true">
    <div className={portrait.motion === 'hover' ? 'npc-hover' : undefined}>
      <img src={portrait.src} alt="" width={72} height={72}
        style={split !== undefined ? { clipPath: `inset(0 0 ${100 - split}% 0)` } : undefined} />
      {split !== undefined && <img className="npc-jet" src={portrait.src} alt="" width={72} height={72}
        style={{ clipPath: `inset(${split}% 0 0 0)`, transformOrigin: `50% ${split}%` }} />}
    </div>
  </div>
}
