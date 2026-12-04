import { useState } from 'react'
import { combatIntel } from './combatIntel'
import { items } from '../../content/items'
import { enemyRegistry } from '../../content/combat'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { HealingItem } from '../../domain/HealingItem'
import type { CombatActivityDefinition } from '../../domain/CombatActivity'
import type { PlayerState } from '../../engine/types'
import { PharmaceuticalItem } from '../../domain/PharmaceuticalItem'
import { WeaponLoadout } from '../../domain/WeaponLoadout'
import { skills } from '../../content/skills'
import { PixelIcon } from '../shared/PixelIcon'
import { experienceRequired } from '../../engine/progression'

interface CombatPanelProps {
  state: PlayerState
  activity?: CombatActivityDefinition
  onRest: () => void
  onMedicine: (id: string | null) => void
  onThreshold: (percent: number) => void
  onPharmaceutical: (id: string | null) => void
}

export function CombatSkillProgress({ state, id, hidden }: { state: PlayerState; id?: string; hidden?: boolean }) {
  return <section id={id} hidden={hidden} className="combat-skill-progress" aria-label="Defence and Vitality progress">
    <h3>Defence &amp; Vitality</h3>
    {(['defence', 'vitality'] as const).map((skillId) => {
      const progress = state.skills[skillId]
      const atMaximum = progress.level >= skills[skillId].maximumLevel
      const required = experienceRequired(progress.level)
      const percent = atMaximum ? 100 : Math.min(100, progress.experience / required * 100)
      return <div className="running-skill-progress" key={skillId}>
        <div className="section-heading"><strong>{skills[skillId].name} · Level {progress.level}/{skills[skillId].maximumLevel}</strong></div>
        <div className="progress-track" role="progressbar" aria-label={`${skills[skillId].name} level progress`}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
          <div style={{ width: `${percent}%` }} />
        </div>
        <p>{atMaximum ? 'MAX LEVEL' : `${progress.experience.toLocaleString()} / ${required.toLocaleString()} XP`}
          {' · '}{(state.combat?.experienceBySkill?.[skillId] ?? 0).toLocaleString()} combat XP earned</p>
      </div>
    })}
  </section>
}

export function CombatPanel({ state, activity, onRest, onMedicine, onThreshold, onPharmaceutical }: CombatPanelProps) {
  const [thresholdDraft, setThresholdDraft] = useState<string | null>(null)
  const threshold = state.combat?.healingThresholdPercent ?? 50
  const simulation = new CombatSimulation()
  const maximum = simulation.maximumHealth(state)
  const health = Math.min(state.combat?.health ?? 100, maximum)
  const restCooldown = simulation.restCooldownRemaining(state, state.lastUpdatedAt)
  const enemy = state.combat?.enemyId ? enemyRegistry.get(state.combat.enemyId) : undefined
  const prediction = activity ? simulation.predict(activity, state) : null
  const loadout = new WeaponLoadout(state)
  const weapon = loadout.item
  const activeBuff = state.combat?.activePharmaceutical
  const buffItem = activeBuff ? items[activeBuff.itemId] : undefined
  const selectedBuff = items[state.combat?.pharmaceuticalId ?? '']
  return (
    <section className="combat-panel" aria-label="Combat preparation">
      <div className="section-heading"><h2>Combat readiness</h2><strong className="combat-health">HEALTH {health}/{maximum}</strong></div>
      {enemy && <p>{enemy.name}: {Math.max(0, state.combat?.enemyHealth ?? 0)}/{enemy.statistics.maximumHealth} HP</p>}
      <CombatSkillProgress state={state} />
      <div className="progression-controls">
        <label>Auto-patch supply
          <select aria-label="Automatic healing supply" value={state.combat?.healingItemId ?? ''}
            onChange={(event) => onMedicine(event.target.value || null)}>
            <option value="">None - bleed it out</option>
            {Object.values(items).filter((item): item is HealingItem => item instanceof HealingItem)
              .filter((item) => (state.inventory[item.id] ?? 0) > 0 || state.combat?.healingItemId === item.id)
              .map((item) => <option key={item.id} value={item.id}>{item.name} · patches {item.healing} HP · x{state.inventory[item.id] ?? 0}</option>)}
          </select>
        </label>
        <label>Patch up at health %
          <input className="healing-threshold" aria-label="Healing threshold percent" aria-describedby="healing-threshold-help" type="number" min="1" max="95" step="1"
            value={thresholdDraft ?? String(threshold)}
            onFocus={() => setThresholdDraft(String(threshold))}
            onChange={(event) => setThresholdDraft(event.target.value)}
            onBlur={(event) => {
              const value = event.currentTarget.value
              const percent = value.trim() === '' ? NaN : Number(value)
              setThresholdDraft(null)
              if (percent !== threshold) onThreshold(percent)
            }}
            onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur() }} />
          <small id="healing-threshold-help">Enter a whole number from 1 to 95; apply with Enter or by leaving the field.</small>
        </label>
        <label>Combat stim
          <select aria-label="Automatic pharmaceutical" value={state.combat?.pharmaceuticalId ?? ''}
            onChange={(event) => onPharmaceutical(event.target.value || null)}>
            <option value="">None</option>
            {Object.values(items).filter((item): item is PharmaceuticalItem => item instanceof PharmaceuticalItem)
              .map((item) => <option key={item.id} value={item.id}>{item.name} · x{state.inventory[item.id] ?? 0} · {item.effectDescriptions.join(', ')} · {item.durationMs / 1000}s</option>)}
          </select>
        </label>
        <button className="train-button" disabled={Boolean(state.activeActivityId) || restCooldown > 0 || health >= maximum} onClick={onRest}>
          {restCooldown > 0 ? `RECOVERING ${Math.floor(restCooldown / 60000)}:${String(Math.floor(restCooldown / 1000) % 60).padStart(2, '0')}` : 'REST WHILE IDLE'}
        </button>
      </div>
      <p>Stand down to rest up for free, once every {CombatSimulation.restCooldownMs / 60000} minutes; between rests, only medkits get you back on your feet. Your auto-injector patches you at the threshold you set. Stims re-dose themselves the moment they wear off while you fight;
        running dry kills the boost, not the fight. Run out of patches or weapon supplies with no identical spares and your rig falls back to Crypto-mining.</p>
      {weapon && <p><PixelIcon kind="item" id={weapon.id} />Wielding: {weapon.name}. {weapon.weapon?.ammunitionItemId &&
        `Loaded ${loadout.status?.ammunition ?? 0}/${weapon.weapon.magazineCapacity}; matching spare rounds in stash ${state.inventory[weapon.weapon.ammunitionItemId] ?? 0}. Auto-reloads.`}
        {weapon.weapon?.chargeCapacity && `Charge ${loadout.status?.charges ?? 0}/${weapon.weapon.chargeCapacity}; identical spare blades in stash ${state.inventory[weapon.id] ?? 0}.`}</p>}
      {weapon?.weapon?.role && <p>{weapon.weapon.role}</p>}
      <p>{state.equipment?.body && <PixelIcon kind="item" id={state.equipment.body} />}Armour: {items[state.equipment?.body ?? '']?.name ?? 'Bare skin'}.
        {' '}{state.equipment?.implant && <PixelIcon kind="item" id={state.equipment.implant} />}Implant: {items[state.equipment?.implant ?? '']?.name ?? 'Unaugmented'}.</p>
      {selectedBuff instanceof PharmaceuticalItem && <p><PixelIcon kind="item" id={selectedBuff.id} />Queued stim: {selectedBuff.name} · {selectedBuff.effectDescriptions.join(', ')}.
        {' '}Hits your bloodstream when the current dose wears off, or the next time you fight clean.</p>}
      {buffItem instanceof PharmaceuticalItem && activeBuff && <p><PixelIcon kind="item" id={buffItem.id} />In your veins: {buffItem.name} · {Math.max(0, Math.ceil((activeBuff.expiresAt - state.lastUpdatedAt) / 1000))}s left.
        {' '}{buffItem.effectDescriptions.join(', ')}</p>}
      {state.combat?.pharmaceuticalId && !activeBuff && !(state.inventory[state.combat.pharmaceuticalId] ?? 0) &&
        <p className="combat-danger">Selected pharmaceutical is out of stock. You'll keep fighting, just without the edge.</p>}
      {prediction && activity && <>
        <p>Power: {prediction.rawMinimumDamage}-{prediction.rawMaximumDamage}.
          {' '}Attack damage: {prediction.minimumDamage}-{prediction.maximumDamage}; critical damage: {prediction.criticalMinimumDamage}-{prediction.criticalMaximumDamage}.
          {' '}Accuracy: {Math.round(prediction.accuracy * 100)}%.
          {' '}Enemy maximum damage after armour: {prediction.enemyMaximumDamage}.
          {' '}Enemy hit chance: {Math.round(prediction.enemyAccuracy * 100)}%.</p>
        <p>Matchup: {prediction.matchup}. Attack rating {prediction.attackRating} vs {prediction.style} defence {prediction.targetDefence.toFixed(1)}.
          {' '}Effective flat armour: {prediction.effectiveArmour >= 0 ? '+' : ''}{prediction.effectiveArmour}.
          {' '}Attack every {(prediction.attackIntervalMs / 1000).toFixed(2)}s; expected DPS {prediction.damagePerSecond.toFixed(1)}.
          {' '}Critical hits double power before armour, not final damage.</p>
        <p className="street-intel"><strong>Street Intel:</strong> {combatIntel(activity, state, prediction)}</p>
      </>}
      <p>Battle XP: {Object.entries(state.combat?.experienceBySkill ?? {}).map(([id, amount]) => `${skills[id].name} ${amount}`).join(' · ') || 'No blood on your record yet.'}</p>
      <ul className="combat-log" aria-label="Recent combat events">{state.combat?.events?.map((event, index) => <li key={index}>{event}</li>)}</ul>
    </section>
  )
}
