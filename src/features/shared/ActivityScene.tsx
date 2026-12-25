import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { ActivityDefinition } from '../../domain/Activity'
import { sceneSettings } from '../../domain/ActionScene'
import type { SceneSetting } from '../../domain/ActionScene'
import { CombatActivityDefinition } from '../../domain/CombatActivity'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { PixelSkyline } from '../../domain/PixelSkyline'
import { enemyRegistry } from '../../content/combat'
import { currency } from '../../content/currency'
import { sceneDirector } from '../../content/scenes'
import type { PlayerState } from '../../engine/types'
import { PixelAnimationView } from './PixelAnimationView'
import { PixelIcon } from './PixelIcon'
import { PixelSkylineView } from './PixelSkylineView'
import { HealthBar } from './HealthBar'
import { petRegistry } from '../../content/pets'
import { iconRegistry } from '../../content/icons'
import { PetCollection } from '../../domain/PetCollection'
import { boostWindow } from '../../engine/boost'

const combatSimulation = new CombatSimulation()
const stageSkylines = Object.fromEntries(sceneSettings.map((setting, index) => [setting,
  new PixelSkyline(320, 40, 31 + index * 17, { minimumHeight: 8, maximumHeight: 32, minimumWidth: 6, maximumWidth: 20, windowChance: .3 })])) as Record<SceneSetting, PixelSkyline>
const particles = [0, 1, 2, 3, 4, 5]

interface ActivitySceneProps {
  activity: ActivityDefinition | null
  state: PlayerState
  now: number
  onBoost?: () => void
}

interface SceneBeat {
  readonly key: string | null
  readonly progressMs: number
  readonly health: number
  readonly enemyHealth: number
  readonly actions: number
  readonly hits: number
  readonly hurts: number
  readonly lastDamage: number
  readonly lastTaken: number
}

function freshBeat(key: string | null, progressMs: number, health: number, enemyHealth: number): SceneBeat {
  return { key, progressMs, health, enemyHealth, actions: 0, hits: 0, hurts: 0, lastDamage: 0, lastTaken: 0 }
}

function Meter({ label, value, maximum, tone }: { label: string; value: number; maximum: number; tone: 'operator' | 'enemy' }) {
  const percent = maximum > 0 ? Math.max(0, Math.min(100, value / maximum * 100)) : 0
  return <div className={`scene-meter ${tone}`}>
    <span>{label}</span>
    <div><i style={{ width: `${percent}%` }} /></div>
    <small>{Math.ceil(value)}/{maximum}</small>
  </div>
}

/** Pixel-art stage showing what the operator is doing, driven by live game state. */
export function ActivityScene({ activity, state, now, onBoost }: ActivitySceneProps) {
  const scene = sceneDirector.resolve(activity, state)
  const pets = new PetCollection(state)
  const activePetId = pets.activeId
  const activePet = activePetId ? petRegistry.get(activePetId) : undefined
  const petIcon = activePet ? iconRegistry.get(`pet:${activePet.id}`) : undefined
  if (activePet && !petIcon) throw new Error(`Missing content icon: pet:${activePet.id}`)
  const petSize = petIcon ? petIcon.canvasSize * 2 : 48
  const encounter = activity instanceof CombatActivityDefinition ? activity : null
  const enemy = encounter ? enemyRegistry.get(encounter.enemyId) : undefined
  const noHealing = !combatSimulation.hasReadiedHealing(state)
  const health = state.combat?.health ?? 0
  const enemyHealth = state.combat?.enemyHealth ?? 0
  const key = activity?.id ?? null
  const [beat, setBeat] = useState(() => freshBeat(key, state.activityProgressMs, health, enemyHealth))
  const committedBeat = useRef(beat)

  const progressMs = state.activityProgressMs

  // Derive one-shot effect triggers from committed state transitions, tracked in a ref so effect replays are idempotent.
  useEffect(() => {
    const previous = committedBeat.current
    let next = previous
    if (previous.key !== key) {
      next = freshBeat(key, progressMs, health, enemyHealth)
    } else if (previous.progressMs !== progressMs || previous.health !== health || previous.enemyHealth !== enemyHealth) {
      const damage = previous.enemyHealth - enemyHealth
      const taken = previous.health - health
      next = { ...previous, progressMs, health, enemyHealth,
        actions: previous.actions + (progressMs < previous.progressMs ? 1 : 0),
        hits: previous.hits + (damage > 0 ? 1 : 0), lastDamage: damage > 0 ? damage : previous.lastDamage,
        hurts: previous.hurts + (taken > 0 ? 1 : 0), lastTaken: taken > 0 ? taken : previous.lastTaken }
    }
    if (next === previous) return
    committedBeat.current = next
    setBeat(next)
  }, [key, progressMs, health, enemyHealth])

  const drop = activity && !encounter ? activity.guaranteedDrops[0] : undefined
  const label = scene.describe(activity?.name)
  const boost = state.boost
  const boostAvailable = !!activity && !!boost && now >= boost.readyAt && now <= boost.expiresAt && boost.activeUntil <= now
  const window = boostWindow(boost)
  const boostActive = !!activity && !encounter && window.start <= now && window.end > now
  return <div className={`activity-scene scene-${scene.setting} effect-${scene.effect}${activity ? '' : ' is-idle'}`}
    style={{ '--pet-size': `${petSize}px`, '--pet-space': `${petSize - 48}px` } as CSSProperties}
    data-scene-id={scene.id}>
    <div className="scene-visual" role="img" aria-label={label}>
    <div className="scene-sky" />
    <PixelSkylineView skyline={stageSkylines[scene.setting]} className="scene-skyline" />
    <div className="scene-ground" />
    {encounter && enemy && <div className="scene-meters">
      <div className="scene-meter operator">
        <span>YOU</span>
        <HealthBar state={state} warn={noHealing} />
        <small>{Math.ceil(health)}/{combatSimulation.maximumHealth(state)}</small>
        {noHealing && <small className="scene-health-warning">NO PATCHES READY</small>}
      </div>
      <Meter label={enemy.name.toUpperCase()} value={enemyHealth} maximum={enemy.statistics.maximumHealth} tone="enemy" />
    </div>}
    {activePet && <div className="scene-pet" aria-hidden="true">
      <PixelIcon kind="pet" id={activePet.id} pixelScale={2} palette={pets.palette(activePet.id)} animate />
    </div>}
    <div className="scene-actor">
      <div className={beat.hurts ? 'scene-actor-body hurt' : 'scene-actor-body'} key={`hurt-${beat.hurts}`}>
        <PixelAnimationView animation={scene.animation} />
      </div>
      {beat.hurts > 0 && <span className="scene-float damage-taken" key={`taken-${beat.hurts}`}>-{beat.lastTaken}</span>}
      {scene.effect !== 'none' && <div className="scene-effects">
        {particles.map((index) => <i key={index} style={{ '--i': index } as CSSProperties} />)}
      </div>}
    </div>
    {encounter && beat.actions > 0 && <span className="scene-projectile" key={`shot-${beat.actions}`} />}
    {encounter && enemy && <div className="scene-target enemy">
      <div className={beat.hits ? 'scene-target-body hit' : 'scene-target-body'} key={`hit-${beat.hits}`}>
        <PixelIcon kind="enemy" id={enemy.id} size={96} />
      </div>
      {beat.hits > 0 && <span className="scene-float damage-dealt" key={`dealt-${beat.hits}`}>-{beat.lastDamage}</span>}
    </div>}
    {activity && !encounter && <div className="scene-target loot">
      <div className="scene-target-body">
        {drop ? <PixelIcon kind="item" id={drop.itemId} size={72} /> : <PixelIcon kind="skill" id={activity.skillId} size={72} />}
      </div>
      {beat.actions > 0 && (drop || activity.currencyReward > 0) && <span className="scene-float reward" key={`reward-${beat.actions}`}>
        {drop ? <>+{drop.quantity} <PixelIcon kind="item" id={drop.itemId} /></> : `+${activity.currencyReward} ${currency.symbol}`}
      </span>}
    </div>}
    <span className="scene-caption">{scene.verb}</span>
    </div>
    {boostAvailable && onBoost && <button className={`scene-boost${encounter ? ' combat-boost' : ''}`} type="button" onClick={onBoost}>
      BOOST<br /><small>{encounter ? 'DEFENCE + VITALITY XP' : '2X ACTIONS · 15 SEC'}</small>
    </button>}
    {boostActive && <span className="scene-boost-active">OVERCLOCK ACTIVE</span>}
  </div>
}
