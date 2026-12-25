import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import './App.css'
import './effects.css'
import brandMark from './assets/neon-circuit.svg'
import { activities } from './content/activities'
import { items } from './content/items'
import { skills } from './content/skills'
import { PerformanceLog } from './features/performanceLog/PerformanceLog'
import { currency } from './content/currency'
import { lumen8 } from './content/npcs'
import { currentVersion, legacyVersion, notesSince } from './content/patchNotes'
import { useGameStore, selectActions } from './app/gameStore'
import { experienceRequired, inventorySlotsUsed, upgradePlayerState } from './engine/progression'
import { saveGame } from './engine/persistence'
import { useShallow } from 'zustand/react/shallow'
import { publishClock, readClock } from './app/clock'
import { Clocked } from './app/Clocked'
import { downloadSave } from './engine/saveExport'
import { LumenFieldGuide } from './features/lumenFieldGuide/LumenFieldGuide'
import type { FieldGuideExpandedGroups } from './features/lumenFieldGuide/LumenFieldGuide'
import { ActivityModifiers } from './domain/ActivityModifiers'
import { ActivityRequirements } from './domain/ActivityRequirements'
import { ActivitySupplyEstimate } from './domain/ActivitySupplyEstimate'
import { ActivityResources } from './features/skills/ActivityResources'
import { EquipmentPage } from './features/equipment/EquipmentPage'
import { EquipmentItem } from './domain/EquipmentItem'
import { InventoryExpansion } from './domain/InventoryExpansion'
import { Inventory } from './domain/Inventory'
import { SkillProgressionPanel } from './features/skills/SkillProgressionPanel'
import { CombatPanel, CombatSkillProgress } from './features/skills/CombatPanel'
import { CombatActivityDefinition } from './domain/CombatActivity'
import { CombatSimulation } from './domain/CombatSimulation'
import { EncounterList } from './features/skills/EncounterList'
import { ContractTracker, NextContract, QuestBoard, TutorialDrone } from './features/quests/QuestBoard'
import type { QuestLead } from './domain/QuestDefinition'
import { questRegistry } from './content/quests'
import { petRegistry } from './content/pets'
import { PixelIcon } from './features/shared/PixelIcon'
import { ActivityScene } from './features/shared/ActivityScene'
import { NpcDialogue } from './features/npcs/NpcDialogue'
import { boostSpeedMultiplier, boostWindow } from './engine/boost'
import { CityBackdrop } from './features/shared/CityBackdrop'
import { HealthBar } from './features/shared/HealthBar'
import { SellPanel } from './features/inventory/SellPanel'
import { AutomationPanel } from './features/automation/AutomationPanel'
import { ProcurementPanel } from './features/procurement/ProcurementPanel'
import { MarketVisitActivity } from './domain/MarketVisitActivity'
import { AutomationSummary } from './features/automation/AutomationSummary'
import { PatchNotes } from './features/shared/PatchNotes'
import { InstallationBays } from './domain/InstallationBays'
import { PetPage } from './features/pets/PetPage'
import type { SkillDefinition } from './domain/Skill'
import type { PlayerState, SkillState } from './engine/types'
import { factionRegistry } from './content/factions'
import { FactionPage, FactionTracker } from './features/factions/FactionPage'
import { FactionOnboarding } from './features/factions/FactionOnboarding'
import { SkillUnlocks, stopLockedActivity } from './domain/SkillUnlocks'
import { resumeProgressedIdleOperator } from './domain/ActivityRecovery'

const activityModifiers = new ActivityModifiers()
const activityRequirements = new ActivityRequirements()
const activitySupplyEstimate = new ActivitySupplyEstimate()
const combatSimulation = new CombatSimulation()
const skillCategories = ['gathering', 'production', 'utility', 'passive', 'combat'] as const

function RunningSkillProgress({ definition, skill }: { definition: SkillDefinition; skill: SkillState }) {
  const atMaximum = skill.level >= definition.maximumLevel
  const required = experienceRequired(skill.level)
  const percent = atMaximum ? 100 : Math.min(100, skill.experience / required * 100)
  return <div className="running-skill-progress" aria-label="Running gig skill progress">
    <div className="section-heading">
      <strong>{definition.name} · Level {skill.level}/{definition.maximumLevel}</strong>
      <span>{atMaximum ? 'MAX LEVEL' : `LEVEL ${skill.level + 1} NEXT`}</span>
    </div>
    <div className="progress-track" role="progressbar" aria-label={`${definition.name} level progress`}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percent)}>
      <div style={{ width: `${percent}%` }} />
    </div>
    <p>{atMaximum ? 'Peak calibration reached.' : `${skill.experience.toLocaleString()} / ${required.toLocaleString()} XP`}</p>
  </div>
}

function CombatHeaderSkill({ definition, skill, state }: { definition: SkillDefinition; skill: SkillState; state: PlayerState }) {
  const [expanded, setExpanded] = useState(false)
  return <div className="header-skill-combat"
    onMouseEnter={() => setExpanded(true)}
    onMouseLeave={(event) => {
      if (!event.currentTarget.contains(event.currentTarget.ownerDocument.activeElement)) setExpanded(false)
    }}
    onFocus={() => setExpanded(true)}
    onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) setExpanded(false)
    }}
    onKeyDown={(event) => {
      if (event.key === 'Escape') setExpanded(false)
    }}>
    <RunningSkillProgress definition={definition} skill={skill} />
    <button className="header-skill-toggle" type="button" aria-label="Toggle Defence and Vitality experience"
      aria-controls="header-combat-progress" aria-expanded={expanded} onClick={() => setExpanded((open) => !open)}>
      {expanded ? '−' : '+'}
    </button>
    <CombatSkillProgress state={state} id="header-combat-progress" hidden={!expanded} />
  </div>
}

function HeaderHealth({ state }: { state: PlayerState }) {
  const maximum = combatSimulation.maximumHealth(state)
  const health = Math.max(0, Math.min(state.combat?.health ?? 100, maximum))
  const [change, setChange] = useState({ delta: 0, version: 0 })
  const previousHealth = useRef(health)

  useEffect(() => {
    if (previousHealth.current === health) return
    const delta = health - previousHealth.current
    previousHealth.current = health
    setChange((current) => ({ delta, version: current.version + 1 }))
  }, [health])

  useEffect(() => {
    if (!change.version) return
    const timer = window.setTimeout(() => setChange((current) => ({ ...current, delta: 0 })), 2400)
    return () => window.clearTimeout(timer)
  }, [change.version])

  const noHealing = !combatSimulation.hasReadiedHealing(state)
  return <div className="header-health">
    <small>OPERATOR HEALTH</small>
    <strong className="header-health-value">
      {change.delta !== 0 && <span key={change.version} aria-hidden="true"
        className={`header-health-change ${change.delta > 0 ? 'health-gain' : 'health-loss'}`}>
        {change.delta > 0 ? '+' : ''}{change.delta}
      </span>}
      {health}/{maximum} HP
    </strong>
    <HealthBar state={state} warn={noHealing} />
    {noHealing && <small className="header-health-warning">NO PATCHES READY</small>}
  </div>
}

function App() {
  const hydrated = useGameStore((current) => current.hydrated)
  const state = useGameStore((current) => current.state)
  const activeTab = useGameStore((current) => current.activeTab)
  const notice = useGameStore((current) => current.notice)
  const offlineSummary = useGameStore((current) => current.offlineSummary)
  const actions = useGameStore(useShallow(selectActions))
  const store = { ...actions, hydrated, state, activeTab, notice, offlineSummary }
  const skillUnlocks = new SkillUnlocks(state)
  const lastSeenVersion = state.lastSeenVersion ?? legacyVersion
  const [saleItemId, setSaleItemId] = useState<string | null>(null)
  const [selectedSkill, setSelectedSkillId] = useState('scavenging')
  const selectedSkillId = skillUnlocks.isUnlocked(selectedSkill) ? selectedSkill : 'scavenging'
  const [activitySearch, setActivitySearch] = useState('')
  const [actionLimits, setActionLimits] = useState<Record<string, string>>({})
  const [showLocked, setShowLocked] = useState(false)
  const [inventorySearch, setInventorySearch] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState('all')
  const [lumenFieldGuideItemId, setLumenFieldGuideItemId] = useState<string | null>(null)
  const [fieldGuideExpandedGroups, setFieldGuideExpandedGroups] = useState<FieldGuideExpandedGroups>({})
  const [skillsMenuOpen, setSkillsMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [mobileLayout, setMobileLayout] = useState(() => window.innerWidth <= 620)
  const [aboutOpen, setAboutOpen] = useState(false)
  const [factionGuidanceStarted, setFactionGuidanceStarted] = useState(false)
  const [boostGuidancePrompt, setBoostGuidancePrompt] = useState<'activity' | 'combat' | null>(null)
  const skillsButton = useRef<HTMLButtonElement>(null)
  const factionButton = useRef<HTMLButtonElement>(null)
  const mobileMenuButton = useRef<HTMLButtonElement>(null)
  const patchDialog = useRef<HTMLElement>(null)
  const topbar = useRef<HTMLElement>(null)
  const showPatchNotes = store.hydrated && !store.offlineSummary && lastSeenVersion !== currentVersion
  const lastTick = useRef(0)
  const { hydrate, tick } = actions
  const tutorialVisible = store.hydrated && !store.offlineSummary && !showPatchNotes && (state.tutorial?.stage ?? 5) < 5
  const tutorialIntro = tutorialVisible && (state.tutorial?.stage ?? 0) === 0
  const pendingFactionId = state.factionState?.pendingFirstFactionId
  const factionOnboardingVisible = store.hydrated && !store.offlineSummary && !showPatchNotes &&
    !tutorialVisible && !!pendingFactionId
  const factionIntro = factionOnboardingVisible && !factionGuidanceStarted
  const visibleSkills = Object.values(skills).filter((definition) => skillUnlocks.isUnlocked(definition.id))
  const tutorialStage = state.tutorial?.stage ?? 5
  const guidedOpening = tutorialStage < 4 && !state.tutorial?.replay
  const equipmentIntroduced = (state.questProgress?.objectives.field_upgrade?.tool ?? 0) >= 1 ||
    (state.questProgress?.completedIds.includes('field_upgrade') ?? false)
  const combatNavigationSkill = [combatSimulation.skillId(state), 'close_quarters', 'ballistics', 'tech_warfare']
    .find((id) => skillUnlocks.isUnlocked(id))
  const canNavigate = (tab: typeof store.activeTab) => {
    if (tab === 'skills') return !guidedOpening || tutorialStage >= 2
    if (tab === 'equipment') return !guidedOpening || equipmentIntroduced
    if (tab === 'combat') return Boolean(combatNavigationSkill)
    if (tab === 'performance-log') return !guidedOpening || tutorialStage >= 2
    if (tab === 'inventory') return !guidedOpening || tutorialStage >= 2
    if (tab === 'pets' || tab === 'factions') return !guidedOpening
    return true
  }

  useEffect(() => {
    const update = () => setMobileLayout(window.innerWidth <= 620)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  useEffect(() => {
    if (!mobileLayout || !mobileMenuOpen) return
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMobileMenuOpen(false)
      setSkillsMenuOpen(false)
      mobileMenuButton.current?.focus()
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [mobileLayout, mobileMenuOpen])

  useLayoutEffect(() => {
    const header = topbar.current
    const main = header?.parentElement
    if (!header || !main) return
    const update = () => main.style.setProperty('--sell-panel-top', `${header.getBoundingClientRect().height}px`)
    update()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update)
    observer?.observe(header)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      main.style.removeProperty('--sell-panel-top')
    }
  }, [store.hydrated])

  useEffect(() => {
    if (showPatchNotes) patchDialog.current?.focus({ preventScroll: true })
  }, [showPatchNotes])

  useEffect(() => {
    void hydrate()
  }, [hydrate])

  useEffect(() => {
    if (!hydrated) return
    lastTick.current = Date.now()
    publishClock(lastTick.current)
    const timer = window.setInterval(() => {
      const now = Date.now()
      publishClock(now)
      tick(now - lastTick.current)
      lastTick.current = now
    }, 250)
    return () => window.clearInterval(timer)
  }, [tick, hydrated])

  useEffect(() => {
    if (!boostGuidancePrompt) return
    const timer = window.setTimeout(() => setBoostGuidancePrompt(null), 8000)
    return () => window.clearTimeout(timer)
  }, [boostGuidancePrompt])

  useEffect(() => {
    const timer = window.setInterval(() => useGameStore.getState().autosave(), 5000)
    return () => window.clearInterval(timer)
  }, [])

  // Components that must move while nothing else changes read the clock through <Clocked>; this value serves renders that already update.
  const clock = readClock()
  const skill = state.skills[selectedSkillId]
  const active = state.activeActivityId ? activities[state.activeActivityId] : null
  const activeDuration = active ? activityModifiers.resolveDuration(active, state, clock) : null
  const runningSkillId = active ? active instanceof CombatActivityDefinition ? combatSimulation.skillId(state) : active.skillId : null
  const runningSkill = runningSkillId ? state.skills[runningSkillId] : null
  const runningSkillDefinition = runningSkillId ? skills[runningSkillId] : null
  const supplyEstimate = active ? activitySupplyEstimate.estimate(active, state, clock) : null
  const boost = boostWindow(state.boost)
  const boostActive = !!active && !(active instanceof CombatActivityDefinition) && boost.start <= clock && boost.end > clock
  const displayedDurationMs = boostActive && active && !(active instanceof MarketVisitActivity) ? (activeDuration?.durationMs ?? active.durationMs) / boostSpeedMultiplier : (activeDuration?.durationMs ?? active?.durationMs)
  const progress = activeDuration ? Math.min(100, (state.activityProgressMs / activeDuration.durationMs) * 100) : 0
  const inventoryUsed = inventorySlotsUsed(state)
  const expansion = new InventoryExpansion(state)
  const openItem = (id: string) => {
    if (!state.tutorial?.fieldGuideUnlocked) return
    setLumenFieldGuideItemId(id)
    store.setTab('lumen-field-guide')
  }
  const selectSkill = (id: string) => {
    if (!skillUnlocks.isUnlocked(id)) {
      useGameStore.setState({ notice: { success: false, message: skillUnlocks.requirement(id) } })
      return false
    }
    setSelectedSkillId(id)
    setActivitySearch('')
    return true
  }
  const activateBoost = () => {
    const guidanceContext = store.activateBoost()
    if (guidanceContext) setBoostGuidancePrompt(guidanceContext)
  }
  const openActivity = (id: string) => {
    const activity = activities[id]
    const combat = activity instanceof CombatActivityDefinition
    const skillId = combat ? combatNavigationSkill : activity.skillId
    if (!skillId || !selectSkill(skillId)) return
    setActivitySearch(activity.name)
    setShowLocked(true)
    store.setTab(combat ? 'combat' : 'overview')
  }
  const followContractLead = (lead: QuestLead) => {
    if (state.tutorial?.stage === 1) store.setTutorialStage(2)
    if (lead.type === 'activity') {
      openActivity(lead.id)
    } else {
      if (!canNavigate(lead.tab)) {
        useGameStore.setState({ notice: { success: false, message: 'Continue the opening contracts to access this section.' } })
        return
      }
      if (lead.tab === 'combat' && (!combatNavigationSkill || !selectSkill(combatNavigationSkill))) return
      store.setTab(lead.tab)
    }
  }
  const visibleActivities = Object.values(activities).filter((activity) =>
    activity.skillId === selectedSkillId && (showLocked || activity.requiredLevel <= skill.level) &&
    `${activity.name} ${activity.description}`.toLowerCase().includes(activitySearch.toLowerCase()),
  ).sort((left, right) => left.requiredLevel - right.requiredLevel)
  const combatPreview = active instanceof CombatActivityDefinition ? active :
    visibleActivities.find((activity): activity is CombatActivityDefinition => activity instanceof CombatActivityDefinition)
  const inventory = new Inventory(state)
  const visibleInventory = inventory.stacks().filter(({ itemId: id }) =>
    (inventoryFilter === 'all' || items[id].category === inventoryFilter) &&
    `${items[id].name} ${items[id].description}`.toLowerCase().includes(inventorySearch.toLowerCase()))
    .sort((left, right) => items[left.itemId].name.localeCompare(items[right.itemId].name) || left.index - right.index)
  const inventoryCategories = Array.from(new Set(visibleInventory.map(({ itemId }) => items[itemId].category))).sort()

  const exportSave = () => downloadSave(state)

  const importSave = async (file: File) => {
    try {
      const imported = JSON.parse(await file.text()) as typeof state
      if (imported.schemaVersion !== 1 || !imported.skills?.scavenging) throw new Error('Unsupported save')
      const upgraded = upgradePlayerState(imported)
      const stopped = stopLockedActivity(upgraded)
      const resumed = stopped ? undefined : resumeProgressedIdleOperator(upgraded)
      await saveGame(upgraded)
      setSelectedSkillId('scavenging')
      setSkillsMenuOpen(false)
      useGameStore.setState({ state: upgraded, hydrated: true, offlineSummary: null,
        notice: stopped ? { success: false, message: stopped } :
          resumed ? { success: true, message: `Existing operator recovered: ${resumed.name} (Crypto-mining) is online.` } : null })
    } catch {
      window.alert('Memory shard corrupted: this save could not be decoded.')
    }
  }

  if (!store.hydrated) {
    return <main className="content">
      <p role={store.notice ? 'alert' : 'status'}>{store.notice?.message ?? 'Connecting to your operator...'}</p>
      {store.notice && <label>Import a compatible save <input aria-label="Import save" type="file" accept="application/json"
        onChange={(event) => event.target.files?.[0] && void importSave(event.target.files[0])} /></label>}
    </main>
  }

  return (
    <div className={`app-shell font-${state.fontStyle ?? 'circuit'} theme-${state.colorScheme ?? 'neon'} text-${state.textSize ?? 'medium'} panels-${state.panelSize ?? 'medium'}`}>
      <CityBackdrop />
      <aside className="sidebar" inert={tutorialIntro || factionIntro}>
        <div className="brand"><img src={brandMark} alt="" width="38" height="38" /><strong>NEON//CIRCUIT</strong></div>
        <button ref={mobileMenuButton} className="mobile-menu-toggle" type="button" aria-label="Navigation menu"
          aria-expanded={mobileMenuOpen} aria-controls="main-navigation" data-tutorial-target="navigation:menu"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && mobileMenuOpen) {
              event.stopPropagation()
              setMobileMenuOpen(false)
              setSkillsMenuOpen(false)
            }
          }}
          onClick={() => {
            if (mobileMenuOpen) setSkillsMenuOpen(false)
            setMobileMenuOpen((open) => !open)
          }}><span aria-hidden="true">{mobileMenuOpen ? '×' : '☰'}</span></button>
        <nav id="main-navigation" data-mobile-open={mobileMenuOpen} onKeyDown={(event) => {
          if (event.key !== 'Escape') return
          if (skillsMenuOpen) {
            event.stopPropagation()
            setSkillsMenuOpen(false)
            skillsButton.current?.focus()
          } else if (mobileLayout && mobileMenuOpen) {
            event.stopPropagation()
            setMobileMenuOpen(false)
            mobileMenuButton.current?.focus()
          }
        }}>
          {(['overview', 'skills', 'quests',
            ...(state.factionState?.unlockedFactionIds.length ? ['factions'] as const : []),
            'combat', 'inventory', 'equipment', 'pets',
            ...(state.tutorial?.fieldGuideUnlocked ? ['lumen-field-guide'] as const : []), 'performance-log', 'settings'] as const).filter(canNavigate).map((tab) => (
            <Fragment key={tab}>
              <button className={`${store.activeTab === tab ? 'nav-item active' : 'nav-item'}${tab === 'factions' && factionOnboardingVisible && factionGuidanceStarted && store.activeTab !== 'factions' ? ' tutorial-highlight' : ''}`}
                ref={tab === 'skills' ? skillsButton : tab === 'factions' ? factionButton : undefined}
                data-tutorial-target={tab === 'quests' || tab === 'skills' || tab === 'equipment' ? `navigation:${tab}` : undefined}
                aria-expanded={tab === 'skills' ? skillsMenuOpen : undefined} aria-controls={tab === 'skills' ? 'sidebar-skill-shortcuts' : undefined}
                onClick={() => {
                  if (tab === 'skills') setSkillsMenuOpen((open) => !open)
                  else {
                    setSkillsMenuOpen(false)
                    if (mobileLayout) {
                      setMobileMenuOpen(false)
                      mobileMenuButton.current?.focus()
                    }
                  }
                  if (tab === 'combat' && combatNavigationSkill) selectSkill(combatNavigationSkill)
                  store.setTab(tab)
                }}>
                {tab === 'lumen-field-guide' ? lumen8.name : tab === 'quests' ? 'dispatch board' : tab === 'performance-log' ? 'performance log' : tab}
              </button>
              {tab === 'skills' && <div id="sidebar-skill-shortcuts" className="skill-shortcuts" aria-label="Skill shortcuts" hidden={!skillsMenuOpen}>
                {skillCategories.filter((category) => visibleSkills.some((definition) => definition.category === category)).map((category) => <section key={category} aria-label={`${category} skills`}>
                  <h3>{category}</h3>
                  {visibleSkills.filter((definition) => definition.category === category)
                    .sort((left, right) => left.name.localeCompare(right.name)).map((definition) =>
                      <button key={definition.id} className="skill-shortcut" data-tutorial-target={`skill:${definition.id}`} aria-current={store.activeTab === 'overview' && selectedSkillId === definition.id ? 'page' : undefined}
                        onClick={() => {
                          selectSkill(definition.id)
                          store.setTab('overview')
                          if (tutorialVisible || window.innerWidth <= 620) {
                            setSkillsMenuOpen(false)
                            if (window.innerWidth <= 620) {
                              setMobileMenuOpen(false)
                              mobileMenuButton.current?.focus()
                            }
                          }
                        }}>{definition.name}</button>)}
                </section>)}
              </div>}
            </Fragment>
          ))}
        </nav>
        <div className="system-status"><span className="status-dot" /> UPLINK STABLE</div>
      </aside>

      <main inert={tutorialIntro || factionIntro}>
        <header className="topbar" ref={topbar}>
          <div className="header-identity">
            <div><small>OPERATOR 01</small><strong>STREET-LEVEL CLEARANCE</strong></div>
            <div className="credits"><small>{currency.name.toUpperCase()}</small><strong>{state.credits.toLocaleString()} {currency.symbol}</strong></div>
          </div>
          <div className="header-skill">
            {runningSkill && runningSkillDefinition
              ? active instanceof CombatActivityDefinition
                ? <CombatHeaderSkill state={state} definition={runningSkillDefinition} skill={runningSkill} />
                : <RunningSkillProgress definition={runningSkillDefinition} skill={runningSkill} />
              : <small>NO ACTIVE SKILL</small>}
          </div>
          <div className="active-header">
            <div><small>CURRENT GIG</small><strong>{active?.name ?? 'OFF THE CLOCK'}</strong></div>
            {active instanceof CombatActivityDefinition && <HeaderHealth state={state} />}
          </div>
        </header>

        <div className="content">
          {store.notice && (
            <div className={`game-notice ${store.notice.success ? 'success' : 'error'}`} role={store.notice.success ? 'status' : 'alert'}>
              <span>{store.notice.message}</span>
              <button aria-label="Dismiss notification" onClick={store.dismissNotice}>Dismiss</button>
            </div>
          )}
          {(store.activeTab === 'overview' || store.activeTab === 'combat') && (
            <>
              <div className="page-heading">
                <div><small>UNDERCITY // NODE 1</small><h1>{store.activeTab === 'combat' ? 'Combat Operations' : 'Operator Overview'}</h1></div>
                <span className="level-chip">LVL {skill.level}</span>
              </div>

              <div className="play-layout">
              <aside className="play-rail" aria-label="Operator status">
              {store.activeTab === 'overview' && <NextContract state={state} onOpen={() => store.setTab('quests')} />}
              {store.activeTab === 'overview' && skillUnlocks.isUnlocked(InstallationBays.skillId) && <Clocked>{(now) =>
                <AutomationSummary state={state} now={now} onOpen={() => selectSkill(InstallationBays.skillId)} />}</Clocked>}

              {active ? (
                <section className="action-panel">
                  <div className="action-meta">
                    <div><small>RUNNING GIG</small><h2 className="icon-heading"><PixelIcon kind="activity" id={active.id} size={48} />{active.name}</h2></div>
                    <button className="stop-button" onClick={store.stopActivity}>STOP</button>
                  </div>
                  <ActivityScene activity={active} state={state} now={clock} onBoost={activateBoost} />
                  <p>{active.description}</p>
                  {state.activityActionsRemaining !== undefined && <p className="reward-line">
                    MAKE X // {state.activityActionsRemaining.toLocaleString()} action{state.activityActionsRemaining === 1 ? '' : 's'} remaining
                  </p>}
                  <p className="reward-line">{active instanceof CombatActivityDefinition ? 'Every landed hit and every blow you shrug off feeds your combat skills.' : `+${active.experience} ${skills[active.skillId].name} XP`}
                    {active.currencyReward > 0 && ` / +${active.currencyReward} ${currency.symbol}`}
                  </p>
                  {runningSkill && runningSkillDefinition && <RunningSkillProgress definition={runningSkillDefinition} skill={runningSkill} />}
                  {!(active instanceof CombatActivityDefinition) && <ActivityResources activity={active} inventory={state.inventory} balance={state.credits} onItemClick={openItem} />}
                  {supplyEstimate && <p className="supply-estimate">
                    {Number.isFinite(supplyEstimate.remainingMs)
                      ? `SUPPLY CLOCK // ~${ActivitySupplyEstimate.formatTime(supplyEstimate.remainingMs)} until inputs run short (${supplyEstimate.actions.toLocaleString()} actions)`
                      : 'SUPPLY CLOCK // No net input drain at current rates'}
                    <br /><small>Estimate at current speed and stock. Muscle memory, drops, rewards, full storage or expiring gear can change it or stop the gig sooner.</small>
                  </p>}
                  {active instanceof CombatActivityDefinition && <p className="supply-estimate">
                    SUPPLY CLOCK // Combat use varies with the fight; ammo, patches and stims have no reliable countdown.
                  </p>}
                  {activeDuration && activeDuration.sources.length > 0 && (
                    <p className="reward-line">Rig bonuses: {activeDuration.reductionPercent}% {active instanceof MarketVisitActivity ? 'extra XP per check' : 'shorter actions'}
                      {' ('}{activeDuration.sources.map((source) => source.name).join(', ')}{')'}
                    </p>
                  )}
                  <div className="progress-track" role="progressbar" aria-label="Action progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><div style={{ width: `${progress}%` }} /></div>
                  <div className="progress-meta"><span>{Math.round(progress)}%</span><span>{((displayedDurationMs ?? active.durationMs) / 1000).toFixed(2)} SEC / ACTION</span></div>
                </section>
              ) : (
                <section className="action-panel idle-panel">
                  <ActivityScene activity={null} state={state} now={clock} onBoost={activateBoost} />
                  <p>Your operator is idling in the dark. Pick a gig below and put them to work.</p>
                </section>
              )}

                {combatNavigationSkill && <CombatPanel state={state} activity={combatPreview} onRest={store.rest} onMedicine={store.selectMedicine}
                  onThreshold={store.setHealingThreshold} onPharmaceutical={store.selectPharmaceutical} />}
              </aside>

              <section className="play-main">
                <div className="progression-controls">
                  <label>Discipline
                    <select aria-label="Choose a skill" value={selectedSkillId} onChange={(event) => selectSkill(event.target.value)}>
                      {skillCategories.filter((category) => visibleSkills.some((definition) => definition.category === category)).map((category) => (
                        <optgroup label={category.toUpperCase()} key={category}>
                          {visibleSkills.filter((definition) => definition.category === category).map((definition) =>
                            <option key={definition.id} value={definition.id}>{definition.name} · {state.skills[definition.id].level}/{definition.maximumLevel}</option>)}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  <label>Scan for gigs
                    <input aria-label="Search activities" value={activitySearch} onChange={(event) => setActivitySearch(event.target.value)} placeholder="Filter this discipline..." />
                  </label>
                  <label className="checkbox-control"><input type="checkbox" checked={showLocked} onChange={(event) => setShowLocked(event.target.checked)} />Show locked activities</label>
                </div>
                {skills[selectedSkillId].category === 'combat' ?
                  <EncounterList state={state} showLocked={showLocked} search={activitySearch} onStart={store.startActivity}
                    onSource={(id, name) => { if (selectSkill(id)) { setShowLocked(true); setActivitySearch(name) } }} /> :
                  selectedSkillId === 'procurement' ?
                  <ProcurementPanel state={state} onTravel={store.travelToDistrict} onStart={store.startActivity} onStop={store.stopActivity}
                    onBuy={store.buyMarketOffer} onDismiss={store.dismissMarketOffer} onItemClick={openItem}
                    onExplainBoard={store.explainMarketBoard} onDismissNotice={store.dismissMarketNotice} onScreenOpen={store.setMarketScreenOpen} /> :
                  skills[selectedSkillId].category === 'passive' ?
                  <Clocked>{(now) => <AutomationPanel state={state} now={now} onBuild={store.buildInstallation} onStart={store.startInstallation}
                                      onCollect={store.collectInstallation} onCollectAll={store.collectAllInstallations} onDecommission={store.decommissionInstallation} onItemClick={openItem} />}</Clocked> :
                  <>
                <SkillProgressionPanel state={state} skillId={selectedSkillId} />
                <div className="section-heading"><h2>{skills[selectedSkillId].name} Activities</h2><span>LEVEL {skill.level}</span></div>
                <p className="skill-description">{skills[selectedSkillId].description}</p>
                <div className="activity-grid">
                  {visibleActivities.map((activity) => {
                    const unlocked = skill.level >= activity.requiredLevel
                    const duration = activityModifiers.resolveDuration(activity, state).durationMs
                    const check = activityRequirements.check(activity, state)
                    const maxActions = activitySupplyEstimate.estimate(activity, state, clock)?.actions
                    const limit = actionLimits[activity.id] ?? ''
                    const cappedLimit = limit !== '' && /^\d+$/.test(limit) && maxActions !== undefined
                      ? String(Math.min(Number(limit), maxActions, Number.MAX_SAFE_INTEGER)) : limit
                    return (
                      <article className={state.activeActivityId === activity.id ? 'activity-card selected' : 'activity-card'} key={activity.id}>
                        <div className="activity-index"><PixelIcon kind="activity" id={activity.id} size={48} /></div>
                        <div>
                          <small>{unlocked ? 'NODE OPEN' : `CLEARANCE LVL ${activity.requiredLevel}`}</small>
                          <h3>{activity.name}</h3>
                          <p>{activity.description}</p>
                          <div className="reward-line">+{activity.experience} XP / {(duration / 1000).toFixed(2)}s
                            {activity.currencyReward > 0 && ` / +${activity.currencyReward} ${currency.symbol}`}</div>
                          <ActivityResources activity={activity} inventory={state.inventory} balance={state.credits} onItemClick={openItem} />
                          {activity.currencyReward > 0 && (
                            <p>{Math.floor(3600000 / duration * activity.currencyReward)} {currency.symbol}/hour
                              {activity.skillId === 'crypto_mining' ? '. Zero overhead; the chain pays even when your stash is full.' : ' gross, before input costs.'}</p>
                          )}
                          {activity instanceof CombatActivityDefinition ?
                            <p>{combatSimulation.predict(activity, state).risks.join(' ')} How fast you put them down depends on your chrome, your aim and how much punishment they can take.</p> :
                            <p>{Math.floor(3600000 / duration * activity.experience).toLocaleString()} base XP/hour, not counting time spent sourcing supplies.</p>}
                          <p>Muscle memory: {state.activityMastery?.[activity.id] ?? 0} XP.</p>
                          {activity.inputs.some((input) => (state.inventory[input.itemId] ?? 0) < input.quantity) && (
                            <details className="source-guide"><summary>Where to source missing inputs</summary><ul>
                              {activity.inputs.filter((input) => (state.inventory[input.itemId] ?? 0) < input.quantity).map((input) => {
                                const source = Object.values(activities).find((candidate) => candidate.guaranteedDrops.some((drop) => drop.itemId === input.itemId))
                                return <li key={input.itemId}>{items[input.itemId].name}: {source ?
                                  <button className="reference-link" onClick={() => { if (selectSkill(source.skillId)) { setShowLocked(true); setActivitySearch(source.name) } }}>
                                    {source.name} ({skills[source.skillId].name} {source.requiredLevel})
                                  </button> : <button className="reference-link" onClick={() => openItem(input.itemId)}>{lumen8.line('itemLookup')}</button>}</li>
                              })}
                            </ul></details>
                          )}
                          {activity.masteryBonuses.map((bonus, index) => (
                            <p key={index}>Muscle memory: {state.activityMastery?.[activity.id] ?? 0}/{bonus.requiredExperience} XP.
                              {' '}{bonus.durationReductionPercent}% shorter actions in other non-combat skills.</p>
                          ))}
                          {check.message && <p className="requirement-message">{check.message}</p>}
                        </div>
                        <div className="activity-actions">
                          {(activity.inputs.length > 0 || activity.currencyCost > 0) && <label className="action-limit">
                            Make X actions
                            <input type="text" inputMode="numeric" aria-label={`Make X actions for ${activity.name}`}
                              placeholder="Continuous" value={cappedLimit}
                              onChange={(event) => {
                                const value = event.target.value
                                const capped = value !== '' && /^\d+$/.test(value) && maxActions !== undefined
                                  ? String(Math.min(Number(value), maxActions, Number.MAX_SAFE_INTEGER)) : value
                                setActionLimits((limits) => ({ ...limits, [activity.id]: capped }))
                              }} />
                            <span>{Number.isFinite(maxActions) ? `Max ${maxActions?.toLocaleString()} actions with current supplies. ` : 'No net supply limit. '}
                              Blank repeats until stopped. Each action yields the amount shown above.</span>
                          </label>}
                          <button data-tutorial-target={`activity:${activity.id}`} disabled={check.reason !== 'none' || state.activeActivityId === activity.id} onClick={() => {
                            store.startActivity(activity.id, cappedLimit === '' ? undefined : /^\d+$/.test(cappedLimit) ? Number(cappedLimit) : NaN)
                          }}>
                            {state.activeActivityId === activity.id ? 'RUNNING' : !unlocked ? 'LOCKED' : check.reason === 'none' ? 'JACK IN' : 'NOT READY'}
                          </button>
                        </div>
                      </article>
                    )
                  })}
                  {visibleActivities.length === 0 && <p className="empty">No gigs match that scan. Clear the filter or reveal locked gigs.</p>}
                </div>
                </>}
              </section>
              </div>
            </>
          )}

          {store.activeTab === 'quests' && <QuestBoard state={state} onNavigate={followContractLead}
            onTrack={store.setTrackedContract} />}

          {store.activeTab === 'performance-log' && <PerformanceLog state={state} onReset={store.resetPerformanceLog} />}

          {store.activeTab === 'skills' && (
            <section>
              <div className="page-heading"><div><small>NEURAL PROFILE // SKILL MATRIX</small><h1>Skills</h1></div></div>
              <section className="skill-overview" aria-label="Skill overview">
                <div className="section-heading"><h2>Skill overview</h2><span>{visibleSkills.length} DISCIPLINES</span></div>
                <div className="skill-overview-grid">
                  {visibleSkills.map((definition) => (
                    <button className="skill-overview-card" key={definition.id}
                      aria-label={`Browse ${definition.name}, level ${state.skills[definition.id].level} of ${definition.maximumLevel}`}
                      onClick={() => { selectSkill(definition.id); store.setTab('overview') }}>
                      <PixelIcon kind="skill" id={definition.id} />
                      <span><strong>{definition.name}</strong><small>Level {state.skills[definition.id].level} / {definition.maximumLevel}</small></span>
                    </button>
                  ))}
                </div>
              </section>
              <div className="skill-panel-list">
              {visibleSkills.map((definition) => {
                const progress = state.skills[definition.id]
                return (
              <article className="skill-panel" key={definition.id}>
                <div className="skill-icon"><PixelIcon kind="skill" id={definition.id} size={48} /></div>
                <div className="skill-details">
                  <small>{definition.category.toUpperCase()}</small>
                  <h2>{definition.name} <span>LVL {progress.level}</span></h2>
                  <p>{definition.description}</p>
                  <button className="train-button" onClick={() => { selectSkill(definition.id); store.setTab('overview') }}>JACK INTO {definition.name}</button>
                  <div className="progress-track"><div style={{ width: `${progress.level >= definition.maximumLevel ? 100 : Math.min(100, progress.experience / experienceRequired(progress.level) * 100)}%` }} /></div>
                  <p>{progress.level >= definition.maximumLevel ? 'PEAK CALIBRATION // MAX LEVEL' : `${progress.experience} / ${experienceRequired(progress.level)} XP`}</p>
                  <div className="mastery-row"><span>TOTAL MUSCLE MEMORY</span><strong>{progress.mastery} XP</strong></div>
                  <details><summary>Gig muscle memory and unlocks</summary>
                  {Object.values(activities).filter((activity) => activity.skillId === definition.id)
                    .sort((left, right) => left.requiredLevel - right.requiredLevel).map((activity) => (
                    <div className="mastery-row" key={activity.id}>
                      <span>Level {activity.requiredLevel} · {activity.name}: {state.activityMastery?.[activity.id] ?? 0} muscle memory XP</span>
                      <strong>{activity.masteryBonuses.map((bonus) =>
                        `${(state.activityMastery?.[activity.id] ?? 0) >= bonus.requiredExperience ? 'ONLINE' : `AT ${bonus.requiredExperience} XP`}: ${bonus.durationReductionPercent}% shorter actions`,
                      ).join(' / ')}</strong>
                    </div>
                  ))}
                  </details>
                </div>
              </article>
                )
              })}
              </div>
            </section>
          )}

          {store.activeTab === 'inventory' && (
            <section>
              <div className="page-heading">
                <div><small>STASH // LOCKER UNIT</small><h1>Inventory</h1></div>
                <span className="level-chip">{inventoryUsed} / {state.inventoryCapacity} SLOTS</span>
              </div>
              <div className="progression-controls">
                <label>Scan stash<input aria-label="Search inventory" value={inventorySearch} onChange={(event) => setInventorySearch(event.target.value)} /></label>
                <label>Category<select aria-label="Inventory category" value={inventoryFilter} onChange={(event) => setInventoryFilter(event.target.value)}>
                  <option value="all">Everything</option>
                  {Array.from(new Set(Object.values(items).map((item) => item.category))).map((category) => <option key={category} value={category}>{category}</option>)}
                </select></label>
                <button className="train-button" disabled={state.inventoryCapacity >= expansion.maximumCapacity || state.credits < expansion.cost}
                  onClick={store.expandInventory}>{state.inventoryCapacity >= expansion.maximumCapacity ? 'LOCKER FULLY EXPANDED'
                    : `RENT +${expansion.slotsOnPurchase} SLOTS · ${expansion.cost.toLocaleString()} PLS`}</button>
              </div>
              <p className="inventory-hint">Every locker slot holds one stack of up to {Inventory.stackLimit.toLocaleString()} units; overflow spills into a fresh stack. Pick a stack to offload any amount to the street market.</p>
              <div className={`inventory-layout${saleItemId && state.inventory[saleItemId] ? ' selling' : ''}`}>
              {saleItemId && (state.inventory[saleItemId] ?? 0) > 0 && (
                <SellPanel key={saleItemId} state={state} itemId={saleItemId} onSell={store.sellItem}
                  onClose={() => setSaleItemId(null)} onOpenItem={openItem} />
              )}
              <div className="inventory-list">
                {visibleInventory.length === 0 && <p className="empty">Nothing in the stash matches. Scrounge up some goods or clear your scan filters.</p>}
                {inventoryCategories.map((category) => (
                  <section className="inventory-category" key={category} aria-label={`${category} items`}>
                    <h2>{category}</h2>
                    <div className="inventory-grid">
                      {visibleInventory.filter(({ itemId }) => items[itemId].category === category).map(({ itemId, quantity, index, stackCount }) => {
                        const item = items[itemId]
                        const label = stackCount > 1 ? `${item.name} (stack ${index} of ${stackCount})` : item.name
                        return (
                          <article className="inventory-card" key={`${itemId}#${index}`}>
                            <button className={`inventory-slot inventory-art ${item.rarity}`} aria-label={`Select ${label} to sell`}
                              aria-describedby={`inventory-quantity-${itemId}-${index}`}
                              aria-pressed={saleItemId === itemId} title={`${label} · ${item.description} · ${item.baseValue} ${currency.symbol} each`}
                              onClick={() => setSaleItemId(itemId)}>
                              <PixelIcon kind="item" id={itemId} size={72} />
                              <strong className="inventory-quantity" id={`inventory-quantity-${itemId}-${index}`}>x{quantity.toLocaleString()}</strong>
                            </button>
                            <h3>{item.name}</h3>
                            {item instanceof EquipmentItem && index === 1 && (
                              <button className="inventory-equip" onClick={() => store.equipItem(itemId)}>SLOT IN {item.name}</button>
                            )}
                          </article>
                        )
                      })}
                    </div>
                  </section>
                ))}
                <section className="inventory-category" aria-label="Empty slots">
                  <h2>Empty slots <span>{inventory.freeSlots()} available</span></h2>
                  <div className="inventory-grid" aria-hidden="true">
                    {Array.from({ length: inventory.freeSlots() }, (_, index) => <div className="inventory-empty-slot" key={index} />)}
                  </div>
                </section>
              </div>
              </div>
            </section>
          )}

          {store.activeTab === 'equipment' && <EquipmentPage state={state} onEquip={store.equipItem} onUnequip={store.unequipItem}
            onRent={store.rentGear} onSelectPet={() => {
              if (canNavigate('pets')) store.setTab('pets')
              else useGameStore.setState({ notice: { success: false, message: 'Continue the opening contracts to access companions.' } })
            }} />}

          {store.activeTab === 'factions' && state.factionState?.unlockedFactionIds.length && (
            <Clocked>{(now) => <FactionPage state={state} now={now}
              onAccept={store.acceptFactionContract} onSubmit={store.submitFactionContract}
              onAcceptAndComplete={store.acceptAndCompleteFactionContract}
              onMulligan={store.mulliganFactionOffer} onCancel={store.cancelFactionContract}
              onTrack={store.setTrackedFactionOffer} />}</Clocked>
          )}

          {store.activeTab === 'pets' && <Clocked>{(now) => <PetPage state={state} now={now} onSetActive={store.setActivePet}
            onPurchase={store.purchasePet} onSetFeedItem={store.setPetFeedItem} onSetPalette={store.setPetPalette} onMerge={store.mergePets} />}</Clocked>}

          {store.activeTab === 'lumen-field-guide' && (
            <LumenFieldGuide key={lumenFieldGuideItemId ?? 'home'} initialItemId={lumenFieldGuideItemId} expandedGroups={fieldGuideExpandedGroups} onExpandedGroupsChange={setFieldGuideExpandedGroups} playerState={state} playerSkills={state.skills} inventory={state.inventory} activityMastery={state.activityMastery ?? {}} balance={state.credits} equipment={state.equipment ?? {}} pets={state.pets} factions={state.factionState} onOpenActivity={openActivity} onOpenSkill={(id) => { if (selectSkill(id)) store.setTab('overview') }}
              onReplayTutorial={() => {
                store.startTutorialReplay()
                setLumenFieldGuideItemId(null)
                setSkillsMenuOpen(false)
                store.setTab('overview')
              }} />
          )}

          {store.activeTab === 'settings' && (
            <section>
              <div className="page-heading"><div><small>OPERATOR CONFIG // BIOS</small><h1>System</h1></div></div>
              <div className="settings-grid">
                <article>
                  <h3>Display Accessibility</h3>
                  <p>Adjust the interface palette, lettering and panel spacing independently. Medium matches the original sizes.</p>
                  <label htmlFor="color-scheme">Colour scheme</label>
                  <select id="color-scheme" value={state.colorScheme ?? 'neon'} onChange={(event) => {
                    if (event.target.value === 'neon' || event.target.value === 'contrast' || event.target.value === 'ember') store.setColorScheme(event.target.value)
                  }}>
                    <option value="neon">Neon - original</option>
                    <option value="contrast">High contrast dark</option>
                    <option value="ember">Ember - warm dark</option>
                  </select>
                  <label htmlFor="text-size">Text size</label>
                  <select id="text-size" value={state.textSize ?? 'medium'} onChange={(event) => {
                    if (event.target.value === 'small' || event.target.value === 'medium' || event.target.value === 'large') store.setTextSize(event.target.value)
                  }}>
                    <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
                  </select>
                  <label htmlFor="panel-size">Panel size</label>
                  <select id="panel-size" value={state.panelSize ?? 'medium'} onChange={(event) => {
                    if (event.target.value === 'small' || event.target.value === 'medium' || event.target.value === 'large') store.setPanelSize(event.target.value)
                  }}>
                    <option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option>
                  </select>
                </article>
                <article>
                  <h3>Display Typeface</h3>
                  <p>Choose your deck's lettering. Circuit uses pixel-built headings; Classic restores the original interface type.</p>
                  <label htmlFor="font-style">Typeface</label>
                  <select id="font-style" value={state.fontStyle ?? 'circuit'} onChange={(event) => {
                    if (event.target.value === 'circuit' || event.target.value === 'classic') store.setFontStyle(event.target.value)
                  }}>
                    <option value="circuit">Circuit - pixel display</option>
                    <option value="classic">Classic - original</option>
                  </select>
                </article>
                <article><h3>Save Management</h3><p>Your operator's memory is cached on this deck (IndexedDB) and synced automatically.</p><button onClick={exportSave}>BURN SAVE SHARD</button></article>
                <article><h3>Import Save</h3><p>Slot in an exported JSON save shard.</p><input aria-label="Import save" type="file" accept="application/json" onChange={(event) => event.target.files?.[0] && void importSave(event.target.files[0])} /></article>
                <article><h3>Reset Progress</h3><p>Wipe this operator's memory and start fresh from the gutter.</p><button className="danger" onClick={() => {
                  if (window.confirm('Flatline this operator? All progression will be wiped.')) {
                    store.reset()
                    setSelectedSkillId('scavenging')
                    setSkillsMenuOpen(false)
                    store.setTab('overview')
                  }
                }}>WIPE OPERATOR</button></article>
                <article>
                  <h3>About</h3>
                  <p>A note from the creator about how this game was made.</p>
                  <button type="button" aria-expanded={aboutOpen} aria-controls="about-note" onClick={() => setAboutOpen((open) => !open)}>About</button>
                  <div id="about-note" hidden={!aboutOpen}>
                    <h4>A note from the creator</h4>
                    <p>I use GitHub Copilot to review and generate code, to help with the tone of the dialogue, and to refine and create artwork and animations for this project. The game systems and mechanics are inspired by games such as Runescape and Melvor Idle.</p>
                    <p>I work full-time in an AI-heavy industry, and making this game gives me a way to practise and build skills I can use in my job. It's also a chance to make something I enjoy, with the freedom to take it in whatever direction feels fun to me.</p>
                    <p>Thanks for playing.</p>
                  </div>
                </article>
              </div>
            </section>
          )}
        </div>
      </main>
      {!store.offlineSummary && !showPatchNotes && !factionOnboardingVisible &&
        (!tutorialVisible || (!tutorialIntro && !!state.trackedContractId)) && <div className={`contract-tracker-stack${tutorialVisible ? ' tutorial-tracker-stack' : ''}`}>
        <ContractTracker state={state} onClose={() => store.setTrackedContract(null)} />
        {!tutorialVisible && state.factionState?.trackedOfferId && <Clocked>{(now) => <FactionTracker state={state} now={now} onClose={() => store.setTrackedFactionOffer(null)} />}</Clocked>}
      </div>}

      {store.offlineSummary && (
        <div className="offline-modal">
          <article>
            <small>UPLINK RESTORED</small>
            <h2>While You Were Offline</h2>
            <p>{Math.floor(store.offlineSummary.elapsedMs / 3600000)}h off-grid · {store.offlineSummary.actionsCompleted} actions completed</p>
            {store.offlineSummary.marketChecks ? <p>Paid market checks: {store.offlineSummary.marketChecks.toLocaleString()}</p> : null}
            {store.offlineSummary.contactsEstablished?.length ? <p>New market contacts: {store.offlineSummary.contactsEstablished.join(', ')}</p> : null}
            <p>+{store.offlineSummary.currencyGained} {currency.symbol} / +{store.offlineSummary.experienceGained} XP</p>
            {store.offlineSummary.questsCompleted?.length ? <><h3>Contracts paid out</h3><ul>
              {store.offlineSummary.questsCompleted.map((id) => <li key={id}>{questRegistry.get(id)!.name}</li>)}
            </ul></> : null}
            {store.offlineSummary.petsAcquired?.length ? <><h3>Companions secured</h3><ul>
              {store.offlineSummary.petsAcquired.map((id) => <li key={id}>{petRegistry.get(id)?.name ?? id}</li>)}
            </ul></> : null}
            {store.offlineSummary.skillExperienceGained && <p>{Object.entries(store.offlineSummary.skillExperienceGained).map(([id, amount]) => `${skills[id].name}: +${amount} XP`).join(' · ')}</p>}
            {store.offlineSummary.petExperienceGained && <><h3>Companion progress</h3><ul>
              {Object.entries(store.offlineSummary.petExperienceGained).map(([id, amount]) =>
                <li key={id}>{petRegistry.get(id)?.name ?? id}: +{Number(amount.toFixed(2))} XP
                  {store.offlineSummary?.petLevelsGained?.[id] ? ` · Level ${store.offlineSummary.petLevelsGained[id]}` : ''}</li>)}
            </ul></>}
            {store.offlineSummary.currencySpent > 0 && <p>Burned: {store.offlineSummary.currencySpent} {currency.symbol}</p>}
            {Object.keys(store.offlineSummary.itemsConsumed).length > 0 && (
              <><h3>Used up</h3><ul>{Object.entries(store.offlineSummary.itemsConsumed).map(([id, quantity]) => <li key={id}>{quantity} {items[id]?.name ?? id}</li>)}</ul></>
            )}
            {Object.keys(store.offlineSummary.itemsAcquired).length > 0 && (
              <><h3>Hauled in</h3><ul>{Object.entries(store.offlineSummary.itemsAcquired).map(([id, quantity]) => <li key={id}>{quantity} {items[id]?.name ?? id}</li>)}</ul></>
            )}
            {store.offlineSummary.interruptionMessage && <p>{store.offlineSummary.interruptionMessage}</p>}
            {store.offlineSummary.completionMessage && <p>{store.offlineSummary.completionMessage}</p>}
            <button onClick={() => useGameStore.setState({ offlineSummary: null })}>COPY THAT</button>
          </article>
        </div>
      )}
      {tutorialVisible && <TutorialDrone state={state} activeTab={store.activeTab} onAdvance={store.setTutorialStage} onReplayAdvance={store.advanceTutorialReplay}
        selectedSkillId={selectedSkillId} skillsMenuOpen={skillsMenuOpen} mobileMenuClosed={mobileLayout && !mobileMenuOpen} />}
      {boostGuidancePrompt && <aside className="boost-guidance-toast" role="status" aria-label="LUMEN-8 BOOST explanation">
        <NpcDialogue npc={lumen8} pose="pointing"
          title={lumen8.line(boostGuidancePrompt === 'combat' ? 'combatBoostTitle' : 'activityBoostTitle')}
          instruction={lumen8.line(boostGuidancePrompt === 'combat' ? 'combatBoost' : 'activityBoost')}
          instructionId="boost-guidance-instruction" />
      </aside>}
      {factionOnboardingVisible && pendingFactionId && (
        <FactionOnboarding factionName={factionRegistry.get(pendingFactionId)?.name ?? pendingFactionId}
          started={factionGuidanceStarted} onStart={() => setFactionGuidanceStarted(true)}
          onFinish={() => { store.dismissFactionOnboarding(); setFactionGuidanceStarted(false) }}
          activeTab={store.activeTab} navigationButton={mobileLayout && !mobileMenuOpen ? mobileMenuButton : factionButton}
          mobileMenuClosed={mobileLayout && !mobileMenuOpen} />
      )}
      {showPatchNotes && (
        <div className="offline-modal patch-modal">
          <article ref={patchDialog} role="dialog" aria-modal="true" aria-labelledby="patch-notes-title" tabIndex={-1} onKeyDown={(event) => {
            if (event.key === 'Escape') store.dismissPatchNotes()
            if (event.key === 'Tab') {
              event.preventDefault()
              event.currentTarget.querySelector<HTMLButtonElement>('button')?.focus()
            }
          }}>
            <small>UPLINK UPDATE</small>
            <h2 id="patch-notes-title">What's New in {currentVersion}</h2>
            <p>Changes since version {lastSeenVersion}. Ask {lumen8.name} for these notes again any time.</p>
            {notesSince(lastSeenVersion).length > 0 ? <PatchNotes notes={notesSince(lastSeenVersion)} /> : <p>No release notes are available for this update.</p>}
            <button onClick={store.dismissPatchNotes}>GOT IT</button>
          </article>
        </div>
      )}
    </div>
  )
}

export default App
