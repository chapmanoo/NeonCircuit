import { useState } from 'react'
import { questRegistry } from '../../content/quests'
import { activities } from '../../content/activities'
import { skills } from '../../content/skills'
import { currency } from '../../content/currency'
import { QuestJournal } from '../../domain/QuestJournal'
import type { QuestDefinition, QuestLead } from '../../domain/QuestDefinition'
import type { PlayerState } from '../../engine/types'

function rewardText(quest: QuestDefinition): string {
  return [
    `${quest.rewards.currency} ${currency.symbol}`,
    ...Object.entries(quest.rewards.experience).map(([id, amount]) => `${amount} ${skills[id].name} XP`),
    ...(quest.rewards.weaponExperience ? [`${quest.rewards.weaponExperience} XP to your wielded weapon skill`] : []),
  ].join(' / ')
}

export function NextContract({ state, onOpen }: { state: PlayerState; onOpen: () => void }) {
  const next = new QuestJournal(state).next()
  return <section className="contract-summary">
    <div><small>FIXER DISPATCH // NEXT CONTRACT</small><h2>{next?.name ?? 'Dispatch queue empty'}</h2>
      <p>{next ? `Payout: ${rewardText(next)}` : 'Your fixer has nothing left for you. Keep sharpening your loadouts, muscle memory and supply lines.'}</p></div>
    <button className="train-button" onClick={onOpen}>Check the dispatch board</button>
  </section>
}

export function TutorialDrone({ state, onOpenContracts, onNavigate }: {
  state: PlayerState
  onOpenContracts: () => void
  onNavigate: (lead: QuestLead) => void
}) {
  const journal = new QuestJournal(state)
  const firstQuest = questRegistry.get('salvage_sweep')!
  if (journal.status(firstQuest) !== 'available') return null

  return <section className="tutorial-drone" aria-label="Tutorial drone">
    <div>
      <small>GUIDANCE DRONE // ONBOARDING</small>
      <h2>First shift, operator?</h2>
      <p>Your fixer left a starter contract. Sweep the alleyways for Scrap Metal, then check in for the next lead.</p>
    </div>
    <div className="tutorial-drone-actions">
      <button className="train-button" onClick={onOpenContracts}>View first quest</button>
      <button className="train-button" onClick={() => onNavigate({ type: 'activity', id: 'abandoned_alleyways' })}>View first gig</button>
    </div>
  </section>
}

export function QuestBoard({ state, onNavigate }: { state: PlayerState; onNavigate: (lead: QuestLead) => void }) {
  const [view, setView] = useState('available')
  const journal = new QuestJournal(state)
  const all = questRegistry.all()
  const completed = all.filter((quest) => journal.status(quest) === 'completed').length
  const visible = all.filter((quest) => view === 'all' || journal.status(quest) === view)
  return <section className="quest-board">
    <div className="page-heading"><div><small>FIXER NETWORK // OPERATOR ONBOARDING</small><h1>Fixer Contracts</h1></div>
      <span className="level-chip">{completed}/{all.length} DONE</span></div>
    <p className="skill-description">Your fixer has a ladder for you: build a supply chain, kit out a proper combat loadout, then fight your way to Citadel clearance.
      Milestones tick over and payouts wire through automatically, even while you're jacked out. Leads only pull up the right screen; they never start or stop your current gig.
      Contracts point the way but never lock you out of anything. Archived checks are history, not proof your stash is still stocked. Reward XP still respects skill level caps.</p>
    <div className="progression-controls"><label>Dispatch filter
      <select aria-label="Contract view" value={view} onChange={(event) => setView(event.target.value)}>
        <option value="all">All contracts</option><option value="available">Open leads</option>
        <option value="locked">Queued contracts</option><option value="completed">Paid & archived</option>
      </select></label></div>
    <div className="contract-list">
      {visible.map((quest) => {
        const status = journal.status(quest)
        const finished = quest.objectives.filter((objective) => journal.progress(quest.id, objective.id) >= objective.target).length
        return <details className={`contract-card ${status}`} key={quest.id} open={status === 'available'}>
          <summary><div><small>{quest.category.toUpperCase()} // {status === 'completed' ? 'PAID & ARCHIVED' : status === 'locked' ? 'QUEUED' : 'OPEN LEAD'}</small>
            <h2>{quest.name}</h2><span>{finished}/{quest.objectives.length} milestones</span></div></summary>
          <div className="contract-body">
            <p>{quest.description}</p>
            {status === 'locked' && <p className="requirement-message">Your fixer wants these closed out first: {quest.prerequisites
              .filter((id) => !state.questProgress?.completedIds.includes(id)).map((id) => questRegistry.get(id)!.name).join(', ')}.</p>}
            <p className="reward-line">{status === 'completed' ? 'Payout wired' : 'One-time payout'}: {rewardText(quest)}</p>
            <ul className="contract-objectives">{quest.objectives.map((objective) => {
              const count = journal.progress(quest.id, objective.id)
              const done = count >= objective.target
              return <li key={objective.id} className={done ? 'objective-done' : ''}>
                <div className="objective-heading"><strong>{objective.label}</strong><span>{done ? 'CLEAR' : `${count}/${objective.target}`}</span></div>
                <progress aria-label={objective.label} max={objective.target} value={count} />
                {objective.kind === 'ready' && status !== 'completed' && <ul className="preflight-checks">
                  {journal.preparationChecks(objective).map((check) => <li key={check.label} className={check.done ? 'cost-met' : 'cost-missing'}>
                    {check.done ? 'GREEN' : 'MISSING'} // {check.label}
                  </li>)}
                </ul>}
                <div className="contract-leads">{objective.leads.map((lead) =>
                  <button className="wiki-link" key={lead.type === 'activity' ? lead.id : lead.tab} onClick={() => onNavigate(lead)}>
                    {lead.type === 'activity' ? `Scope out ${activities[lead.id].name}` : `Go to ${lead.tab}`}
                  </button>)}</div>
              </li>
            })}</ul>
          </div>
        </details>
      })}
      {visible.length === 0 && <p className="empty">No contracts in this view. Switch the filter to All contracts to see the full ladder.</p>}
    </div>
  </section>
}
