import { useState } from 'react'
import { installationRegistry } from '../../content/installations'
import { items, itemRegistry } from '../../content/items'
import { currency } from '../../content/currency'
import { skills } from '../../content/skills'
import { experienceRequired } from '../../engine/progression'
import type { PlayerState } from '../../engine/types'
import type { InstallationDefinition, ResourceBundle } from '../../domain/Installation'
import { InstallationBays, formatDuration } from '../../domain/InstallationBays'
import type { BayStatus } from '../../domain/InstallationBays'
import { PixelIcon } from '../shared/PixelIcon'

interface AutomationPanelProps {
  state: PlayerState
  now: number
  onBuild: (bay: number, installationId: string) => void
  onStart: (bay: number) => void
  onCollect: (bay: number) => void
  onCollectAll: () => void
  onDecommission: (bay: number) => void
  onItemClick: (id: string) => void
}

export function AutomationPanel(props: AutomationPanelProps) {
  const { state, now } = props
  const bays = new InstallationBays(state, installationRegistry, itemRegistry)
  const statuses = bays.all(now)
  const ready = statuses.filter((bay) => bay.phase === 'ready').length
  const definition = skills[InstallationBays.skillId]
  const skill = state.skills[InstallationBays.skillId]
  const atMaximum = skill.level >= definition.maximumLevel
  const nextBay = InstallationBays.bayUnlockLevels.find((level) => level > skill.level)
  const catalogue = installationRegistry.all().sort((left, right) => left.requiredLevel - right.requiredLevel)
  return (
    <section className="automation" aria-label="Automation installations">
      <section className="progression-panel">
        <div className="section-heading">
          <h2>{definition.name} · Level {skill.level}/{definition.maximumLevel}</h2>
          <span>{bays.unlockedBays}/{InstallationBays.bayUnlockLevels.length} BAYS</span>
        </div>
        <div className="progress-track"><div style={{ width: `${atMaximum ? 100 : Math.min(100, skill.experience / experienceRequired(skill.level) * 100)}%` }} /></div>
        <p>{atMaximum ? 'Peak calibration reached.' : `${skill.experience.toLocaleString()} / ${experienceRequired(skill.level).toLocaleString()} XP to level ${skill.level + 1}`}
          {nextBay && ` · Next bay lease at level ${nextBay}`}</p>
        <p className="skill-description">{definition.description} Your rigs keep grinding while you work other gigs or jack out entirely.
          Each level above a rig's requirement squeezes out 2% more yield. Scrapping a rig never refunds what you sank into building it.</p>
      </section>

      <div className="section-heading"><h2>Installation bays</h2>
        <button disabled={ready === 0} onClick={props.onCollectAll}>COLLECT ALL ({ready})</button>
      </div>
      <div className="bay-grid">
        {statuses.map((bay) => <BayCard key={bay.index} bay={bay} catalogue={catalogue} {...props} />)}
      </div>
    </section>
  )
}

function BayCard({ bay, catalogue, state, onBuild, onStart, onCollect, onDecommission, onItemClick }: AutomationPanelProps & { bay: BayStatus; catalogue: InstallationDefinition[] }) {
  const level = state.skills[InstallationBays.skillId].level
  const available = catalogue.filter((entry) => entry.requiredLevel <= level)
  const [choice, setChoice] = useState('')
  const title = `Bay ${bay.index + 1}`
  if (bay.phase === 'locked') {
    return <article className="bay-card locked" aria-label={title}><small>{title.toUpperCase()} · LOCKED</small><p>Lease opens at Automation level {bay.unlockLevel}.</p></article>
  }
  if (bay.phase === 'empty' || !bay.installation) {
    const selected = available.find((entry) => entry.id === choice) ?? available[0]
    return (
      <article className="bay-card empty" aria-label={title}>
        <small>{title.toUpperCase()} · BAY DARK</small>
        <label>Rig blueprint
          <select aria-label={`Choose installation for ${title}`} value={selected?.id ?? ''} onChange={(event) => setChoice(event.target.value)}>
            {available.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · lvl {entry.requiredLevel}</option>)}
          </select>
        </label>
        {selected && <>
          <h3 className="icon-heading"><PixelIcon kind="installation" id={selected.id} size={48} />{selected.name}</h3>
          <InstallationDetails installation={selected} state={state} onItemClick={onItemClick} showSetup />
        </>}
        <button disabled={!selected} onClick={() => selected && onBuild(bay.index, selected.id)}>BUILD &amp; SPIN UP</button>
      </article>
    )
  }
  const installation = bay.installation
  return (
    <article className={`bay-card ${bay.phase}`} aria-label={title}>
      <small>{title.toUpperCase()} · {bay.phase === 'ready' ? 'READY TO COLLECT' : bay.phase === 'running' ? 'GRINDING' : 'STALLED: UPKEEP DUE'}</small>
      <h3 className="icon-heading"><PixelIcon kind="installation" id={installation.id} size={48} />{installation.name}</h3>
      {bay.phase !== 'idle' && <>
        <div className="progress-track" role="progressbar" aria-label={`${title} cycle`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bay.percent)}>
          <div style={{ width: `${bay.percent}%` }} /></div>
        <p className="reward-line">{bay.phase === 'ready' ? 'Cycle complete. Haul is waiting.' : `${formatDuration(bay.remainingMs)} until the haul is ready`}</p>
      </>}
      <InstallationDetails installation={installation} state={state} onItemClick={onItemClick} />
      <div className="bay-actions">
        {bay.phase === 'ready' && <button onClick={() => onCollect(bay.index)}>COLLECT</button>}
        {bay.phase === 'idle' && <button onClick={() => onStart(bay.index)}>PAY UPKEEP &amp; SPIN UP</button>}
        <button className="stop-button" onClick={() => { if (window.confirm(`Scrap ${installation.name}? Nothing you sank into building it comes back.`)) onDecommission(bay.index) }}>DECOMMISSION</button>
      </div>
    </article>
  )
}

interface DetailsProps { installation: InstallationDefinition; state: PlayerState; onItemClick: (id: string) => void; showSetup?: boolean }

function InstallationDetails({ installation, state, onItemClick, showSetup = false }: DetailsProps) {
  const level = state.skills[InstallationBays.skillId].level
  return (
    <div className="installation-details">
      <p>{installation.description}</p>
      <p className="reward-line">{formatDuration(installation.cycleMs)} cycle · +{installation.experience.toLocaleString()} XP per collection</p>
      {showSetup && <Bundle label={state.commissionedInstallations?.includes(installation.id)
        ? 'Build cost (once; commissioning XP already banked)'
        : `Build cost (once; +${installation.setupExperience.toLocaleString()} XP for first commissioning)`} bundle={installation.setup} state={state} onItemClick={onItemClick} />}
      <Bundle label="Upkeep per cycle" bundle={installation.upkeep} state={state} onItemClick={onItemClick} />
      <p>Haul: {installation.yieldFor(level).map((drop) => (
        <button className="reference-link" key={drop.itemId} onClick={() => onItemClick(drop.itemId)}><PixelIcon kind="item" id={drop.itemId} />{drop.quantity} {items[drop.itemId].name}{' '}</button>
      ))}</p>
    </div>
  )
}

function Bundle({ label, bundle, state, onItemClick }: { label: string; bundle: ResourceBundle; state: PlayerState; onItemClick: (id: string) => void }) {
  return (
    <div className="recipe-costs">
      <strong>{label}</strong>
      {bundle.items.map((drop) => (
        <span key={drop.itemId} className={(state.inventory[drop.itemId] ?? 0) >= drop.quantity ? 'cost-met' : 'cost-missing'}>
          <PixelIcon kind="item" id={drop.itemId} />
          <button className="reference-link" onClick={() => onItemClick(drop.itemId)}>{items[drop.itemId].name}</button> {state.inventory[drop.itemId] ?? 0}/{drop.quantity}
        </span>
      ))}
      {bundle.currency > 0 && <span className={state.credits >= bundle.currency ? 'cost-met' : 'cost-missing'}>{bundle.currency} {currency.symbol}</span>}
    </div>
  )
}
