import { enemyRegistry } from '../../content/combat'
import { itemRegistry } from '../../content/items'
import { activityRegistry } from '../../content/activities'
import { skillRegistry } from '../../content/skills'
import { HealingItem } from '../../domain/HealingItem'
import { PharmaceuticalItem } from '../../domain/PharmaceuticalItem'
import type { PlayerState } from '../../engine/types'

export function PerformanceLog({ state, onReset }: { state: PlayerState; onReset: () => void }) {
  const combat = state.combat
  const performance = state.performance
  const total = (values: Record<string, number> | undefined) =>
    Object.values(values ?? {}).reduce((sum, value) => sum + value, 0)
  const format = (value: number) => value > 0 && value < 0.001 ? '<0.001' : value.toLocaleString(undefined, { maximumFractionDigits: 3 })
  const row = (label: string, value: number, suffix = '') => value > 0
    ? <div className="mastery-row"><span>{label}</span><strong>{format(value)}{suffix}</strong></div>
    : null
  const breakdown = (values: Record<string, number> | undefined, name: (id: string) => string) => {
    const entries = Object.entries(values ?? {}).filter(([, count]) => count > 0).sort(([a], [b]) => name(a).localeCompare(name(b)))
    return entries.map(([id, count]) => <div className="mastery-row" key={id}>
      <span>{name(id)}</span><strong>{format(count)}</strong>
    </div>)
  }
  const used = Object.entries(combat?.consumablesUsed ?? {}).filter(([, count]) => count > 0)
  const targets = enemyRegistry.all().filter((enemy) => (combat?.enemyDefeats?.[enemy.id] ?? 0) > 0)
  const combatVisible = (combat?.victories ?? 0) > 0 || (combat?.defeats ?? 0) > 0 ||
    Object.values(performance?.combat ?? {}).some((count) => count > 0)
  const xp = total(performance?.experienceBySkill)
  const earned = total(performance?.currencyEarned)
  const spent = total(performance?.currencySpent)
  const acquired = total(performance?.itemsAcquired)
  const consumed = total(performance?.itemsConsumed)
  const sold = total(performance?.itemsSold)
  const completed = total(performance?.activitiesCompleted)
  const milestones = total(performance?.milestones)
  const hasStats = combatVisible || xp > 0 || earned > 0 || spent > 0 || acquired > 0 || consumed > 0 ||
    sold > 0 || completed > 0 || milestones > 0 || targets.length > 0 || used.length > 0
  const groups = [
    { name: 'Medical supplies', entries: used.filter(([id]) => itemRegistry.get(id) instanceof HealingItem) },
    { name: 'Pharmaceuticals', entries: used.filter(([id]) => itemRegistry.get(id) instanceof PharmaceuticalItem) },
    { name: 'Weapon supplies', entries: used.filter(([id]) =>
      !(itemRegistry.get(id) instanceof HealingItem) && !(itemRegistry.get(id) instanceof PharmaceuticalItem)) },
  ]

  return <section aria-label="Performance Log">
    <div className="page-heading"><div><small>OPERATOR RECORD // PERFORMANCE LOG</small><h1>Performance Log</h1></div></div>
    <div className="contract-summary performance-summary">
      <div className="performance-summary-copy">
        <small>RECORD STATUS // ONLINE + OFFLINE</small>
        <p className="performance-tracked-from">Tracked from: <strong>{performance?.trackedFrom == null
          ? 'Unknown (existing save predates timestamp tracking)'
          : <time dateTime={new Date(performance.trackedFrom).toISOString()}>{new Date(performance.trackedFrom).toLocaleString()}</time>}</strong></p>
        <p>{performance?.recoveredHistory
          ? 'Past skill XP, item acquisitions and gig counts were recovered where possible and may be incomplete. Other new counters start from this update.'
          : 'Totals include online and offline progress since tracking began.'}
          {performance?.trackedFrom == null && ' The original tracking start was not recorded.'}</p>
      </div>
      <div className="performance-reset">
        <button className="stop-button" type="button" onClick={() => {
          if (window.confirm('Clear your performance log? Your gameplay progress will not be reset.') &&
            window.confirm('This permanently deletes all performance log statistics, including combat records. Clear the log and start tracking again?')) onReset()
        }}>CLEAR PERFORMANCE LOG</button>
        <span>Clears stats only; progress stays intact.</span>
      </div>
    </div>
    {!hasStats && <p className="empty">No performance statistics recorded yet.</p>}
    <div className="settings-grid performance-grid">
      {combatVisible && <article>
        <h2>Combat record</h2>
        {row('Victories', combat?.victories ?? 0)}
        {row('Flatlines', combat?.defeats ?? 0)}
        {([
          ['Damage dealt', 'damageDealt'], ['Damage taken', 'damageTaken'], ['Health restored', 'damageHealed'],
          ['Damage dodged', 'damageDodged'], ['Damage mitigated', 'damageMitigated'], ['Attacks made', 'attacks'],
          ['Hits landed', 'hits'], ['Critical hits', 'criticalHits'], ['Enemy attacks', 'enemyAttacks'],
          ['Attacks dodged', 'dodges'], ['Rests', 'rests'],
        ] as const).map(([label, key]) => {
          const value = performance?.combat[key] ?? 0
          return value > 0 ? <div className="mastery-row" key={key}><span>{label}</span><strong>{value.toLocaleString()}</strong></div> : null
        })}
        <p>Damage is actual health lost. Healing includes rests and medical supplies, excluding overhealing. Dodged damage is the enemy's raw damage on missed attacks; mitigation is damage prevented on hits.</p>
      </article>}
      {xp > 0 && <article>
        <h2>Experience earned</h2>
        {row('Total XP', xp)}
        {breakdown(performance?.experienceBySkill, (id) => skillRegistry.get(id)?.name ?? id)}
        <p>Includes XP awarded after a skill reaches its maximum level since tracking began.</p>
      </article>}
      {(earned > 0 || spent > 0) && <article>
        <h2>Pulsecoin</h2>
        {row('Total earned', earned, ' PLS')}
        {breakdown(performance?.currencyEarned, (id) => id)}
        {row('Total spent', spent, ' PLS')}
        {breakdown(performance?.currencySpent, (id) => id)}
      </article>}
      {acquired > 0 && <article>
        <h2>Items acquired</h2>
        {row('Total acquired', acquired)}
        {breakdown(performance?.itemsAcquired, (id) => itemRegistry.get(id)?.name ?? id)}
        <p>Equipment swaps and returned ammunition are transfers, not acquisitions.</p>
      </article>}
      {consumed > 0 && <article>
        <h2>Items consumed</h2>
        {row('Total consumed', consumed)}
        {breakdown(performance?.itemsConsumed, (id) => itemRegistry.get(id)?.name ?? id)}
      </article>}
      {sold > 0 && <article>
        <h2>Items sold</h2>
        {row('Total sold', sold)}
        {breakdown(performance?.itemsSold, (id) => itemRegistry.get(id)?.name ?? id)}
      </article>}
      {completed > 0 && <article>
        <h2>Gigs completed</h2>
        {row('Total completions', completed)}
        {breakdown(performance?.activitiesCompleted, (id) => activityRegistry.get(id)?.name ?? id)}
      </article>}
      {milestones > 0 && <article>
        <h2>Other records</h2>
        {breakdown(performance?.milestones, (id) => id)}
      </article>}
      {targets.length > 0 && <article>
        <h2>Targets neutralized</h2>
        {targets.map((enemy) => <div className="mastery-row" key={enemy.id}>
          <span>{enemy.name}</span><strong>{(combat?.enemyDefeats?.[enemy.id] ?? 0).toLocaleString()}</strong>
        </div>)}
      </article>}
      {used.length > 0 && <article>
        <h2>Combat supplies used</h2>
        {groups.filter((group) => group.entries.length > 0).map((group) => <section key={group.name}>
          <h3>{group.name}</h3>
          {group.entries.map(([id, count]) => {
            const tier = /_t(\d+)$/.exec(id)
            return <div className="mastery-row" key={id}>
              <span>{itemRegistry.get(id)?.name}{tier ? ` · Tier ${Number(tier[1]) + 1}` : ''}</span>
              <strong>{count.toLocaleString()}</strong>
            </div>
          })}
        </section>)}
      </article>}
    </div>
  </section>
}
