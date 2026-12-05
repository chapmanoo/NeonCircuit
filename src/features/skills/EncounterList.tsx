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
import { combatIntel } from './combatIntel'
import { SkillUnlocks } from '../../domain/SkillUnlocks'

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
  const unlocks = new SkillUnlocks(state)
  const entries = encounterActivities.filter((activity) => unlocks.isUnlocked(activity.unlockSkillId) &&
    (showLocked || activity.requiredLevel <= (state.skills[activity.unlockSkillId]?.level ?? 0)) &&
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
    <p className="skill-description">Targets appear when the skill that counters their style is unlocked; you can fight with any unlocked weapon skill.
      Estimates use your current loadout. Average damage includes misses and critical hits; time to defeat assumes uninterrupted attacks.</p>
    {ammunition && source && <p className="source-guide">Running low on {items[ammunition].name}? <button className="reference-link"
      onClick={() => onSource(source.skillId, source.name)}>{source.name} ({skills[source.skillId].name} {source.requiredLevel})</button></p>}
    <div className="activity-grid encounter-grid">
      {entries.map((activity) => {
        const enemy = enemyRegistry.get(activity.enemyId)
        if (!enemy) throw new Error('Encounter enemy is not registered')
        const prediction = combat.predict(activity, state)
        const check = new ActivityRequirements().check(activity, state)
        const lockedSkill = unlocks.lockedForActivity(activity)
        const blocked = lockedSkill ? `${skills[lockedSkill].name} is locked. ${unlocks.requirement(lockedSkill)}` : check.message
        const active = state.activeActivityId === activity.id
        const matchup = prediction.matchup === 'advantage' ? 'favored' :
          prediction.matchup === 'disadvantage' ? 'unfavored' : 'even'
        return <article className={active ? 'activity-card encounter-card selected' : 'activity-card encounter-card'} key={activity.id}>
          <div className="encounter-header">
            <div className="activity-index"><PixelIcon kind="activity" id={activity.id} size={48} /></div>
            <div className="encounter-title"><small>{skills[activity.unlockSkillId].name.toUpperCase()} LEVEL {activity.requiredLevel}</small><h3>{enemy.name}</h3></div>
            <button disabled={active || lockedSkill !== null || check.reason !== 'none'} onClick={() => onStart(activity.id)}>{active ? 'FIGHTING' : 'ENGAGE'}</button>
          </div>
          <div className="encounter-readout">
            <section aria-label="Operator performance">
              <h4>YOUR ATTACK</h4>
              <dl>
                <div><dt>Hit chance</dt><dd>{Math.round(prediction.accuracy * 100)}%</dd></div>
                <div><dt>Damage / hit (non-critical)</dt><dd>{prediction.minimumDamage}-{prediction.maximumDamage}</dd></div>
                <div><dt>Average damage / sec</dt><dd>{prediction.damagePerSecond.toFixed(1)}</dd></div>
                <div><dt>Estimated time to defeat</dt><dd>{prediction.estimatedSeconds === null ? 'No damage' : `~${Math.ceil(prediction.estimatedSeconds)}s`}</dd></div>
              </dl>
            </section>
            <section aria-label="Combat matchup">
              <h4>MATCHUP</h4>
              <p className="encounter-matchup">{prediction.style} vs {enemy.style} · {matchup}</p>
              <p>Target: {enemy.statistics.maximumHealth} HP · {enemy.profile.armourPiercingPercent ?? 0}% armour piercing</p>
              <p>Target armour after penetration: {prediction.effectiveArmour >= 0 ? '+' : ''}{prediction.effectiveArmour}</p>
              <p>Resistance: {Object.entries(enemy.profile.resistances ?? {})
                .map(([style, resistance]) => `${style} ${Math.round(resistance * 100)}%`).join(', ') || 'None'}</p>
            </section>
            <section aria-label="Enemy threat">
              <h4>ENEMY ATTACK</h4>
              <dl>
                <div><dt>Hit chance</dt><dd>{Math.round(prediction.enemyAccuracy * 100)}%</dd></div>
                <div><dt>Damage before defence</dt><dd>{enemy.statistics.minimumDamage}-{enemy.statistics.maximumDamage}</dd></div>
                <div><dt>Max damage taken</dt><dd>{prediction.enemyMaximumDamage}</dd></div>
              </dl>
            </section>
          </div>
          {blocked && <p className="requirement-message">{blocked}</p>}
          <p className="street-intel"><strong>Street Intel:</strong> {combatIntel(activity, state, prediction)}</p>
        </article>
      })}
      {entries.length === 0 && <p className="empty">No targets match that scan. Clear the filter, show higher-level targets, or unlock more combat skills.</p>}
    </div>
  </section>
}
