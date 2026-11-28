import { encounterActivities, enemyRegistry } from '../../content/combat'
import { skills } from '../../content/skills'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { ActivityRequirements } from '../../domain/ActivityRequirements'
import { WeaponLoadout } from '../../domain/WeaponLoadout'
import { items } from '../../content/items'
import { activities } from '../../content/activities'
import type { PlayerState } from '../../engine/types'
import { CombatRules } from '../../domain/CombatRules'
import { EquipmentItem } from '../../domain/EquipmentItem'
import { PixelIcon } from '../shared/PixelIcon'

interface EncounterListProps {
  state: PlayerState
  showLocked: boolean
  search: string
  onStart: (id: string) => void
  onSource: (skillId: string, name: string) => void
}

export function EncounterList({ state, showLocked, search, onStart, onSource }: EncounterListProps) {
  const combat = new CombatSimulation()
  const weapon = new WeaponLoadout(state).item
  const ammunition = weapon?.weapon?.ammunitionItemId
  const source = ammunition ? Object.values(activities).find((activity) => activity.guaranteedDrops.some((drop) => drop.itemId === ammunition)) : undefined
  const skillId = combat.skillId(state)
  const entries = encounterActivities.filter((activity) => (showLocked || activity.requiredLevel <= state.skills[skillId].level) &&
    `${activity.name} ${activity.description}`.toLowerCase().includes(search.toLowerCase()))
  return <section>
    <div className="section-heading"><h2>Combat Encounters</h2><span>{combat.style(state).toUpperCase()} LOADOUT</span></div>
    <p><strong>{CombatRules.legend}</strong> Hitting a weak spot sharpens your power and aim, but always read the target's defence and plating first.</p>
    <details className="source-guide"><summary>Weapon roles and damage rules</summary>
      <p>High defence against a damage type makes it harder to land that type. Positive flat armour soaks damage off every hit that lands;
        negative armour means exposed weak points that take extra damage. Heavy hitters punch through plating, while fast weapons shred soft targets.</p>
      <ul>{[...new Set(Object.values(items).flatMap((item) => item instanceof EquipmentItem && item.weapon?.role ? [item.weapon.role] : []))]
        .map((role) => <li key={role}>{role}</li>)}</ul>
    </details>
    <p className="skill-description">Pick a target, not a training regime. The damage your weapon actually lands trains {skills[skillId].name};
      dodged or soaked attacks train Defence, and the punishment you survive trains Vitality. XP is capped to damage actually dealt, so overkill earns nothing extra.</p>
    {ammunition && source && <p className="source-guide">Running low on {items[ammunition].name}? <button className="reference-link"
      onClick={() => onSource(source.skillId, source.name)}>{source.name} ({skills[source.skillId].name} {source.requiredLevel})</button></p>}
    <div className="activity-grid">
      {entries.map((activity) => {
        const enemy = enemyRegistry.get(activity.enemyId)
        if (!enemy) throw new Error('Encounter enemy is not registered')
        const prediction = combat.predict(activity, state)
        const check = new ActivityRequirements().check(activity, state)
        const active = state.activeActivityId === activity.id
        return <article className={active ? 'activity-card selected' : 'activity-card'} key={activity.id}>
          <div className="activity-index"><PixelIcon kind="activity" id={activity.id} size={48} /></div>
          <div><small>LEVEL {activity.requiredLevel}</small><h3>{enemy.name}</h3><p>{enemy.description}</p>
            <p>{enemy.statistics.maximumHealth} HP · {enemy.style} attacks · {enemy.statistics.minimumDamage}-{enemy.statistics.maximumDamage} raw damage.</p>
            <p>Resistances: {Object.entries(enemy.profile.resistances ?? {}).map(([style, resistance]) => `${style} ${Math.round(resistance * 100)}%`).join(', ') || 'None'}.
              {' '}Armour piercing: {enemy.profile.armourPiercingPercent ?? 0}%.</p>
            <p>Type defence: {Object.entries(enemy.profile.defenceRatings ?? {}).map(([type, rating]) => `${type} ${rating.toFixed(1)}`).join(', ') || 'None'}.
              {' '}Flat armour: {Object.entries(enemy.profile.armour ?? {}).map(([type, armour]) => `${type} ${armour >= 0 ? '+' : ''}${armour}`).join(', ') || 'None'}.</p>
            <p>Current matchup: {prediction.matchup}. Your hit chance: {Math.round(prediction.accuracy * 100)}%.
              {' '}Effective {prediction.style} armour: {prediction.effectiveArmour >= 0 ? '+' : ''}{prediction.effectiveArmour}.
              {' '}Expected DPS: {prediction.damagePerSecond.toFixed(1)}.</p>
            <p>Current loadout: {prediction.minimumDamage}-{prediction.maximumDamage} damage,
              {' '}{prediction.estimatedSeconds === null ? 'you cannot scratch this target' : `roughly ${Math.ceil(prediction.estimatedSeconds)}s per takedown`}.
              {' '}Enemy hit chance: {Math.round(prediction.enemyAccuracy * 100)}%. Street intel, not a promise you walk away.</p>
            <p className="combat-danger">{prediction.risks.join(' ')}</p>
            {check.message && <p className="requirement-message">{check.message}</p>}
          </div>
          <button disabled={active || check.reason !== 'none'} onClick={() => onStart(activity.id)}>{active ? 'FIGHTING' : 'ENGAGE'}</button>
        </article>
      })}
      {entries.length === 0 && <p className="empty">No targets match that scan. Clear the filter or reveal locked targets.</p>}
    </div>
  </section>
}
