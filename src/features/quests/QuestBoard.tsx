import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NpcDialogue } from '../npcs/NpcDialogue'
import { lumen8 } from '../../content/npcs'
import { onboardingQuestIds, questRegistry } from '../../content/quests'
import { activities } from '../../content/activities'
import { skills } from '../../content/skills'
import { currency } from '../../content/currency'
import { items } from '../../content/items'
import { ActivitySupplyRecovery } from '../../domain/ActivitySupplyRecovery'
import { TutorialReplay } from '../../domain/TutorialReplay'
import { QuestJournal } from '../../domain/QuestJournal'
import type { QuestDefinition, QuestLead } from '../../domain/QuestDefinition'
import type { PlayerState } from '../../engine/types'

const supplyRecovery = new ActivitySupplyRecovery()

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

export function TutorialDrone({ state, onAdvance, onReplayAdvance, activeTab, selectedSkillId, skillsMenuOpen, mobileMenuClosed }: {
  state: PlayerState
  onAdvance: (stage: number) => void
  onReplayAdvance: () => void
  activeTab: string
  selectedSkillId: string
  skillsMenuOpen: boolean
  mobileMenuClosed: boolean
}) {
  const journal = new QuestJournal(state)
  const tutorial = state.tutorial ?? { stage: 5, fieldGuideUnlocked: true }
  const replay = tutorial.replay
  const isReplaying = replay !== undefined
  const replaySession = new TutorialReplay(state)
  const replayEntry = replay ? replaySession.current() : undefined
  const skipped = tutorial.stage === 4
  const quest = skipped ? undefined : replay ? replayEntry?.quest : onboardingQuestIds
    .map((id) => questRegistry.get(id)!)
    .find((entry) => journal.status(entry) !== 'completed')
  const objective = skipped ? undefined : replay ? replayEntry?.objective
    : quest?.objectives.find((entry) => journal.progress(quest.id, entry.id) < entry.target)
  const progress = objective && quest ? replay ? replaySession.progress() : journal.progress(quest.id, objective.id) : 0
  const missingEquipmentItem = objective?.kind === 'equip' && !!objective.itemId &&
    state.equipment?.[objective.slot] !== objective.itemId && !(state.inventory[objective.itemId] > 0)
  const equipmentLead = objective?.kind === 'equip'
    ? objective.leads.find((entry) => entry.type === 'tab' && entry.tab === 'equipment')
    : undefined
  const lead = objective?.kind === 'equip'
    ? missingEquipmentItem ? objective.leads.find((entry) => entry.type === 'activity') ?? equipmentLead : equipmentLead
    : objective?.leads[0]
  const objectiveActivity = lead?.type === 'activity' ? activities[lead.id] : undefined
  const recovery = objectiveActivity ? supplyRecovery.next(objectiveActivity, state) : null
  const restocking = recovery?.kind === 'activity' ? recovery : null
  const recovering = restocking !== null
  const guidedActivity = restocking?.activity ?? objectiveActivity
  const rehearsingEquipment = !!replay && objective?.kind === 'equip' &&
    state.equipment?.[objective.slot] === objective.itemId
  const targetId = tutorial.stage === 0 ? null : restocking ? `activity:${restocking.activity.id}`
    : tutorial.stage === 1 && activeTab !== 'quests'
    ? 'navigation:quests' : objective?.kind === 'equip'
      ? rehearsingEquipment ? `unequip:${objective.slot}`
        : missingEquipmentItem && lead?.type === 'activity' ? `activity:${lead.id}` : `equip:${objective.itemId}`
    : lead?.type === 'activity' ? `activity:${lead.id}` : null
  const button = useRef<HTMLButtonElement>(null)
  const coach = useRef<HTMLElement>(null)
  const updatePosition = useRef<(() => void) | null>(null)
  const [spotlight, setSpotlight] = useState<{ top: number; left: number; width: number; height: number } | null>(null)
  const [targetAction, setTargetAction] = useState<'menu' | 'navigation' | 'skills' | 'skill' | 'contract' | 'activity' | 'equipment' | 'equipment-navigation' | 'unequip' | null>(null)
  const guidedTarget = useRef<HTMLElement | null>(null)
  const [activeGuidanceKey, setActiveGuidanceKey] = useState<string | null>(null)
  const [coachOnTop, setCoachOnTop] = useState(false)
  const [pausedObjective, setPausedObjective] = useState<string | null>(null)
  const questId = quest?.id
  const objectiveKind = objective?.kind
  const resourceKey = restocking ? `${restocking.activity.id}:${restocking.resource.kind === 'item' ? restocking.resource.itemId : 'currency'}:${restocking.resource.quantity}` : ''
  const objectiveKey = objective ? `${questId}:${objective.id}:${resourceKey}` : null
  const guidanceKey = `${tutorial.stage}:${objectiveKey ?? ''}:${targetId ?? ''}:${targetAction ?? ''}`
  const guiding = !!targetId && activeGuidanceKey === guidanceKey
  const running = !!guidedActivity && state.activeActivityId === guidedActivity.id
  const paused = pausedObjective !== null && pausedObjective === objectiveKey && running
  const intro = tutorial.stage === 0

  useEffect(() => {
    if (replay && !intro && !skipped && objective && progress >= objective.target) onReplayAdvance()
  }, [replay, intro, skipped, objective, progress, onReplayAdvance])

  useLayoutEffect(() => {
    if (tutorial.stage >= 5 || paused) return
    if (intro || !questId) {
      const previous = document.activeElement
      button.current?.focus()
      return () => { if (previous instanceof HTMLElement && previous.isConnected) previous.focus() }
    }
    const findTarget = () => {
      const visibleTarget = (element: HTMLElement | null | undefined) =>
        mobileMenuClosed && element?.closest('#main-navigation')
          ? document.querySelector<HTMLElement>('[data-tutorial-target="navigation:menu"]')
          : element ?? null
      const target = [...document.querySelectorAll<HTMLElement>(`[data-tutorial-target="${targetId}"]`)]
        .find((element) => !element.closest('[hidden]') && (!recovering || !element.closest('.quest-board')))
      const contract = target?.closest<HTMLDetailsElement>('.contract-card')
      if (guiding && contract && !contract.open) contract.open = true
      if (target) return visibleTarget(target)
      if (guidedActivity && (tutorial.stage > 1 || recovering)) {
        return visibleTarget(document.querySelector<HTMLElement>(skillsMenuOpen
          ? `[data-tutorial-target="skill:${guidedActivity.skillId}"]`
          : '[data-tutorial-target="navigation:skills"]'))
      }
      if (isReplaying && objectiveKind === 'equip') {
        return visibleTarget(document.querySelector<HTMLElement>('[data-tutorial-target="navigation:equipment"]'))
      }
      return visibleTarget(document.querySelector<HTMLElement>('[data-tutorial-target="navigation:quests"]'))
    }
    const target = findTarget()
    if (guiding) {
      target?.scrollIntoView?.({ block: 'center', behavior: 'instant' })
      if (target && !target.matches(':disabled')) target.focus({ preventScroll: true })
    }
    let positionedTarget: HTMLElement | null = null
    let viewportWidth = 0
    let viewportHeight = 0
    const update = () => {
      const target = findTarget()
      guidedTarget.current = target
      const bounds = target?.getBoundingClientRect()
      setTargetAction(!target ? null : target.dataset.tutorialTarget === 'navigation:menu' ? 'menu'
        : target.dataset.tutorialTarget === 'navigation:quests' ? 'navigation'
        : target.dataset.tutorialTarget === 'navigation:skills' ? 'skills'
        : target.dataset.tutorialTarget?.startsWith('skill:') ? 'skill'
        : target.dataset.tutorialTarget === 'navigation:equipment' ? 'equipment-navigation'
        : target.dataset.tutorialTarget?.startsWith('unequip:') ? 'unequip'
        : target.closest('.quest-board') ? 'contract' : objectiveKind === 'equip' ? 'equipment' : 'activity')
      // Keep the corner stable while live layout shifts move the spotlight.
      if (target !== positionedTarget || viewportWidth !== window.innerWidth || viewportHeight !== window.innerHeight) {
        positionedTarget = target
        viewportWidth = window.innerWidth
        viewportHeight = window.innerHeight
        const panel = coach.current?.getBoundingClientRect()
        const overlapsBottom = !!bounds && !!panel &&
          bounds.right + 8 > viewportWidth - panel.width - 16 && bounds.left - 8 < viewportWidth - 16 &&
          bounds.bottom + 8 > viewportHeight - panel.height - 16 && bounds.top - 8 < viewportHeight - 16
        setCoachOnTop(overlapsBottom && !!bounds && !!panel && bounds.top - 8 > panel.height + 16)
      }
      const next = guiding && bounds && bounds.width > 0 && bounds.height > 0
        ? { top: bounds.top - 8, left: bounds.left - 8, width: bounds.width + 16, height: bounds.height + 16 }
        : null
      setSpotlight((current) => current?.top === next?.top && current?.left === next?.left &&
        current?.width === next?.width && current?.height === next?.height ? current : next)
    }
    update()
    updatePosition.current = update
    // Coalesce layout-affecting events into a single frame; no work runs while nothing changes.
    let frame = 0
    const scheduleUpdate = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        update()
      })
    }
    window.addEventListener('resize', scheduleUpdate)
    window.addEventListener('scroll', scheduleUpdate, true)
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver(scheduleUpdate)
    observer?.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['hidden', 'open', 'class', 'disabled'] })
    return () => {
      updatePosition.current = null
      if (frame) window.cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', scheduleUpdate)
      window.removeEventListener('scroll', scheduleUpdate, true)
    }
  }, [intro, targetId, activeTab, questId, objectiveKind, paused, guiding,
    selectedSkillId, skillsMenuOpen, mobileMenuClosed, guidedActivity, recovering, tutorial.stage, isReplaying])

  useLayoutEffect(() => { updatePosition.current?.() }, [state])

  useEffect(() => {
    if (!guiding) return
    const target = guidedTarget.current
    if (!target) {
      setActiveGuidanceKey(null)
      return
    }
    const finishStep = () => setActiveGuidanceKey(null)
    target.addEventListener('click', finishStep, { once: true })
    return () => target.removeEventListener('click', finishStep)
  }, [guidanceKey, guiding])

  if (tutorial.stage >= 5) return null
  if (paused) return <button className="tutorial-resume" onClick={() => setPausedObjective(null)}>
    {lumen8.line('paused')}
  </button>
  const waiting = !intro && running && targetAction === 'activity'
  const pose = intro ? 'welcome' : !quest ? 'handoff'
    : running && targetAction === 'activity' ? 'scanning' : 'pointing'
  const resourceName = restocking?.resource.kind === 'item' ? items[restocking.resource.itemId].name : currency.symbol
  const resourceProgress = restocking?.resource.kind === 'item' ? state.inventory[restocking.resource.itemId] ?? 0 : state.credits
  const title = intro ? lumen8.line(replay ? 'replayTitle' : 'introTitle') : skipped ? lumen8.line('skippedTitle')
    : restocking ? lumen8.line('supplyTitle', { item: resourceName })
    : quest ? objective?.label ?? quest.name : lumen8.line(replay ? 'replayCompleteTitle' : 'completeTitle')
  const instruction = intro
    ? lumen8.line(replay ? 'replayIntro' : 'intro')
    : skipped ? lumen8.line('skipped')
    : !quest ? lumen8.line(replay ? 'replayComplete' : 'complete')
    : recovery?.kind === 'blocked' ? lumen8.line('supplyBlocked', { reason: recovery.message })
    : targetAction === 'menu' ? lumen8.line('mobileNavigation')
    : targetAction === 'skills' && guidedActivity ? lumen8.line('skillsNavigation', { skill: skills[guidedActivity.skillId].name, activity: guidedActivity.name })
    : targetAction === 'skill' && guidedActivity ? lumen8.line('skillSelection', { skill: skills[guidedActivity.skillId].name, activity: guidedActivity.name })
    : restocking && objectiveActivity ? lumen8.line(running ? 'supplyWaiting' : 'supplyActivity', {
      item: resourceName, progress: resourceProgress, target: restocking.resource.quantity,
      activity: restocking.activity.name, goal: objectiveActivity.name,
    })
    : targetAction === 'navigation' ? lumen8.line('navigation')
    : targetAction === 'equipment-navigation' ? lumen8.line('equipmentNavigation')
    : targetAction === 'unequip' ? lumen8.line('equipmentRehearsal')
    : targetAction === 'contract' && quest && objective ? lumen8.line('contract', { contract: quest.name })
    : targetAction === 'equipment' ? lumen8.line('equipment')
    : running && objective ? lumen8.line('waiting', {
      objective: objective.label, progress, target: objective.target,
    })
    : lumen8.line('activity', { activity: guidedActivity?.name ?? objectiveActivity?.name ?? 'the gig' })
  const action = () => {
    if (intro) {
      onAdvance(1)
    } else if (!quest) onAdvance(5)
  }
  const guide = () => {
    const target = guidedTarget.current
    if (target && !target.matches(':disabled')) setActiveGuidanceKey(guidanceKey)
  }
  const activeSpotlight = guiding && !intro && quest ? spotlight : null

  return <>
    {activeSpotlight && <div className="tutorial-spotlight" style={activeSpotlight} aria-hidden="true" />}
    <section ref={coach} className={`tutorial-drone tutorial-coach${intro ? ' tutorial-intro' : ''}${!intro && quest && coachOnTop ? ' tutorial-coach-on-top' : ''}`}
      style={!intro && quest && coachOnTop ? { top: 16, bottom: 'auto' } : undefined}
      role={intro ? 'dialog' : 'region'} aria-modal={intro ? true : undefined}
      aria-label={intro ? `Meet ${lumen8.name}` : 'Tutorial drone'}
      aria-describedby="tutorial-instruction" onKeyDown={(event) => {
        if (intro && event.key === 'Tab') {
          const controls = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
          const first = controls[0]
          const last = controls[controls.length - 1]
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last?.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first?.focus()
          }
        }
      }}>
    <NpcDialogue npc={lumen8} pose={pose} title={title} instruction={instruction} instructionId="tutorial-instruction" />
    <div className="npc-actions">
      {(intro || !quest) && <button ref={button} className="train-button tutorial-highlight" onClick={action}>
        {lumen8.line(intro ? replay ? 'replayBegin' : 'begin' : 'connect')}
      </button>}
      {!intro && quest && !waiting && targetAction && <button className="train-button" onClick={guide}>{lumen8.line('guideMe')}</button>}
      {waiting && <button className="train-button" onClick={() => setPausedObjective(objectiveKey)}>{lumen8.line('standby')}</button>}
    </div>
    {(intro || quest) && <button className="tutorial-skip" onClick={() => onAdvance(4)}>Skip Tutorial</button>}
    </section>
  </>
}

export function ContractTracker({ state, onClose }: { state: PlayerState; onClose: () => void }) {
  if (!state.trackedContractId) return null
  const quest = questRegistry.get(state.trackedContractId)
  if (!quest) return null
  const journal = new QuestJournal(state)
  const status = journal.status(quest)
  const finished = quest.objectives.filter((objective) =>
    journal.progress(quest.id, objective.id) >= objective.target).length

  return <aside className="contract-tracker" aria-label={`Tracked contract: ${quest.name}`}>
    <header>
      <div><small>TRACKED CONTRACT // {status === 'completed' ? 'PAID & ARCHIVED' : status === 'locked' ? 'QUEUED' : 'OPEN'}</small>
        <h2>{quest.name}</h2></div>
      <button type="button" aria-label={`Stop tracking ${quest.name}`} onClick={onClose}>CLOSE</button>
    </header>
    <p>{finished}/{quest.objectives.length} milestones</p>
    <ul>
      {quest.objectives.map((objective) => {
        const count = journal.progress(quest.id, objective.id)
        const done = count >= objective.target
        return <li key={objective.id} className={done ? 'objective-done' : ''}>
          <div><strong>{objective.label}</strong><span>{done ? 'CLEAR' : `${count}/${objective.target}`}</span></div>
          <progress aria-label={`${quest.name}: ${objective.label}`} max={objective.target} value={count} />
        </li>
      })}
    </ul>
  </aside>
}

export function QuestBoard({ state, onNavigate, onTrack }: {
  state: PlayerState
  onNavigate: (lead: QuestLead) => void
  onTrack: (contractId: string | null) => void
}) {
  const [view, setView] = useState(state.tutorial?.replay ? 'all' : 'available')
  const journal = new QuestJournal(state)
  const all = questRegistry.all()
  const completed = all.filter((quest) => journal.status(quest) === 'completed').length
  const visible = all.filter((quest) => view === 'all' || journal.status(quest) === view)
  return <section className="quest-board">
    <div className="page-heading"><div><small>FIXER NETWORK // OPERATOR ONBOARDING</small><h1>Fixer Contracts</h1></div>
      <span className="level-chip">{completed}/{all.length} DONE</span></div>
    <p className="skill-description">Your fixer has a ladder for you: build a supply chain, kit out a proper combat loadout, then fight your way to Citadel clearance.
      Milestones tick over and payouts wire through automatically, even while you're jacked out. Leads only pull up the right screen; they never start or stop your current gig.
      Opening contracts unlocks skills as their work becomes relevant; LUMEN-8 lists each unlock requirement. Archived checks are history, not proof your stash is still stocked. Reward XP still respects skill level caps.</p>
    <div className="progression-controls"><label>Dispatch filter
      <select aria-label="Contract view" value={view} onChange={(event) => setView(event.target.value)}>
        <option value="all">All contracts</option><option value="available">Open leads</option>
        <option value="locked">Queued contracts</option><option value="completed">Paid & archived</option>
      </select></label></div>
    <div className="contract-list">
      {visible.map((quest) => {
        const status = journal.status(quest)
        const finished = quest.objectives.filter((objective) => journal.progress(quest.id, objective.id) >= objective.target).length
        return <details className={`contract-card ${status}`} key={quest.id}>
          <summary><div><small>{quest.category.toUpperCase()} // {status === 'completed' ? 'PAID & ARCHIVED' : status === 'locked' ? 'QUEUED' : 'OPEN LEAD'}</small>
            <h2>{quest.name}</h2><span>{finished}/{quest.objectives.length} milestones</span></div></summary>
          <div className="contract-body">
            <div className="contract-track-action">
              <button type="button" aria-pressed={state.trackedContractId === quest.id}
                onClick={() => onTrack(state.trackedContractId === quest.id ? null : quest.id)}>
                {state.trackedContractId === quest.id ? 'UNTRACK' : 'TRACK'}
              </button>
            </div>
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
                  <button className="reference-link"
                    data-tutorial-target={lead.type === 'activity' ? `activity:${lead.id}` :
                      lead.tab === 'equipment' && objective.kind === 'equip' ? `equip:${objective.itemId}` : undefined}
                    key={lead.type === 'activity' ? lead.id : lead.tab} onClick={() => onNavigate(lead)}>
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
