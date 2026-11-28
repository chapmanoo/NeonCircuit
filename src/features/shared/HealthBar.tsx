import { CombatSimulation } from '../../domain/CombatSimulation'
import type { PlayerState } from '../../engine/types'

const combatSimulation = new CombatSimulation()

export function HealthBar({ state, warn }: { state: PlayerState; warn: boolean }) {
  const maximum = combatSimulation.maximumHealth(state)
  const health = Math.max(0, Math.min(state.combat?.health ?? 100, maximum))
  const percent = health / maximum * 100
  return <div className={`health-track${warn ? ' health-track-warning' : ''}`} role="progressbar"
    aria-label="Operator health" aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={health}
    aria-valuetext={`${health} of ${maximum} HP${warn ? '; no healing supplies readied' : ''}`}>
    <div className="health-fill" style={{ width: `${percent}%`, backgroundColor: `hsl(${Math.round(percent * 1.4)}, 65%, 60%)` }} />
  </div>
}
