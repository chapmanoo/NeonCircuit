import { installationRegistry } from '../../content/installations'
import { itemRegistry } from '../../content/items'
import type { PlayerState } from '../../engine/types'
import { InstallationBays, formatDuration } from '../../domain/InstallationBays'

interface AutomationSummaryProps {
  state: PlayerState
  now: number
  onOpen: () => void
}

/** Compact at-a-glance status of passive installations for the operator rail. */
export function AutomationSummary({ state, now, onOpen }: AutomationSummaryProps) {
  const bays = new InstallationBays(state, installationRegistry, itemRegistry).all(now)
  const ready = bays.filter((bay) => bay.phase === 'ready').length
  const running = bays.filter((bay) => bay.phase === 'running')
  const idle = bays.filter((bay) => bay.phase === 'idle').length
  const soonest = running.reduce((least, bay) => Math.min(least, bay.remainingMs), Infinity)
  const status = ready ? `${ready} haul${ready === 1 ? '' : 's'} waiting` : running.length ? `Next haul in ${formatDuration(soonest)}` :
    idle ? `${idle} rig${idle === 1 ? '' : 's'} stalled: upkeep due` : 'No rigs on the grid'
  return (
    <section className={ready ? 'automation-summary ready' : 'automation-summary'} aria-label="Automation status">
      <div><small>AUTOMATION // RIG GRID</small><strong>{status}</strong>
        <span>{running.length} grinding · {bays.filter((bay) => bay.phase !== 'locked').length} bays open</span></div>
      <button onClick={onOpen}>{ready ? 'COLLECT' : 'CHECK RIGS'}</button>
    </section>
  )
}
