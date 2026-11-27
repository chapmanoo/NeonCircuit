import { useEffect, useRef, useState } from 'react'
import './App.css'
import './effects.css'
import brandMark from './assets/neon-circuit.svg'
import { activities } from './content/activities'
import { items } from './content/items'
import { skills } from './content/skills'
import { currency } from './content/currency'
import { useGameStore } from './app/gameStore'
import { experienceRequired, inventorySlotsUsed, upgradePlayerState } from './engine/progression'
import { saveGame } from './engine/persistence'
import { WikiPage } from './features/wiki/WikiPage'
import { ActivityModifiers } from './domain/ActivityModifiers'
import { ActivityRequirements } from './domain/ActivityRequirements'
import { ActivitySupplyEstimate } from './domain/ActivitySupplyEstimate'
import { ActivityResources } from './features/skills/ActivityResources'
import { EquipmentPage } from './features/equipment/EquipmentPage'
import { EquipmentItem } from './domain/EquipmentItem'
import { InventoryExpansion } from './domain/InventoryExpansion'
import { Inventory } from './domain/Inventory'
import { SkillProgressionPanel } from './features/skills/SkillProgressionPanel'
import { CombatPanel } from './features/skills/CombatPanel'
import { CombatActivityDefinition } from './domain/CombatActivity'
import { CombatSimulation } from './domain/CombatSimulation'
import { EncounterList } from './features/skills/EncounterList'
import { NextContract, QuestBoard } from './features/quests/QuestBoard'
import type { QuestLead } from './domain/QuestDefinition'
import { questRegistry } from './content/quests'
import { PixelIcon } from './features/shared/PixelIcon'
import { ActivityScene } from './features/shared/ActivityScene'
import { CityBackdrop } from './features/shared/CityBackdrop'
import { SellPanel } from './features/inventory/SellPanel'
import { AutomationPanel } from './features/automation/AutomationPanel'
import { AutomationSummary } from './features/automation/AutomationSummary'
import { InstallationBays } from './domain/InstallationBays'

const activityModifiers = new ActivityModifiers()
const activityRequirements = new ActivityRequirements()
const activitySupplyEstimate = new ActivitySupplyEstimate()
const combatSimulation = new CombatSimulation()

function App() {
  const store = useGameStore()
  const state = store.state
  const [saleItemId, setSaleItemId] = useState<string | null>(null)
  const [selectedSkillId, setSelectedSkillId] = useState('scavenging')
  const [activitySearch, setActivitySearch] = useState('')
  const [showLocked, setShowLocked] = useState(false)
  const [inventorySearch, setInventorySearch] = useState('')
  const [inventoryFilter, setInventoryFilter] = useState('all')
  const [wikiItemId, setWikiItemId] = useState<string | null>(null)
  const lastTick = useRef(Date.now())
  const [clock, setClock] = useState(() => Date.now())

  useEffect(() => {
    void store.hydrate()
  }, [store.hydrate])

  useEffect(() => {
    if (!store.hydrated) return
    lastTick.current = Date.now()
    const timer = window.setInterval(() => {
      const now = Date.now()
      store.tick(now - lastTick.current)
      lastTick.current = now
      setClock(now)
    }, 250)
    return () => window.clearInterval(timer)
  }, [store.tick, store.hydrated])

  useEffect(() => {
    const timer = window.setInterval(() => {
      const current = useGameStore.getState()
      if (current.hydrated) void saveGame(current.state).catch((error: unknown) => {
        useGameStore.setState({ notice: { success: false, message: `Autosave glitched: ${error instanceof Error ? error.message : String(error)}` } })
      })
    }, 5000)
    return () => window.clearInterval(timer)
  }, [])

  const skill = state.skills[selectedSkillId]
  const active = state.activeActivityId ? activities[state.activeActivityId] : null
  const activeDuration = active ? activityModifiers.resolveDuration(active, state) : null
  const supplyEstimate = active ? activitySupplyEstimate.estimate(active, state) : null
  const progress = activeDuration ? Math.min(100, (state.activityProgressMs / activeDuration.durationMs) * 100) : 0
  const inventoryUsed = inventorySlotsUsed(state)
  const expansion = new InventoryExpansion(state)
  const openItem = (id: string) => {
    setWikiItemId(id)
    store.setTab('wiki')
  }
  const selectSkill = (id: string) => {
    setSelectedSkillId(id)
    setActivitySearch('')
  }
  const openActivity = (id: string) => {
    const activity = activities[id]
    const combat = activity instanceof CombatActivityDefinition
    selectSkill(combat ? combatSimulation.skillId(state) : activity.skillId)
    setActivitySearch(activity.name)
    setShowLocked(true)
    store.setTab(combat ? 'combat' : 'overview')
  }
  const followContractLead = (lead: QuestLead) => {
    if (lead.type === 'activity') {
      openActivity(lead.id)
    } else {
      if (lead.tab === 'combat') selectSkill('close_quarters')
      store.setTab(lead.tab)
    }
  }
  const visibleActivities = Object.values(activities).filter((activity) =>
    activity.skillId === selectedSkillId && (showLocked || activity.requiredLevel <= skill.level) &&
    `${activity.name} ${activity.description}`.toLowerCase().includes(activitySearch.toLowerCase()),
  ).sort((left, right) => left.requiredLevel - right.requiredLevel)
  const combatPreview = active instanceof CombatActivityDefinition ? active :
    visibleActivities.find((activity): activity is CombatActivityDefinition => activity instanceof CombatActivityDefinition)
  const visibleInventory = new Inventory(state).stacks().filter(({ itemId: id }) =>
    (inventoryFilter === 'all' || items[id].category === inventoryFilter) &&
    `${items[id].name} ${items[id].description}`.toLowerCase().includes(inventorySearch.toLowerCase()))
    .sort((left, right) => items[left.itemId].name.localeCompare(items[right.itemId].name) || left.index - right.index)

  const exportSave = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `cyberpunk-idle-save-${new Date().toISOString().slice(0, 10)}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const importSave = async (file: File) => {
    try {
      const imported = JSON.parse(await file.text()) as typeof state
      if (imported.schemaVersion !== 1 || !imported.skills?.scavenging) throw new Error('Unsupported save')
      const upgraded = upgradePlayerState(imported)
      await saveGame(upgraded)
      useGameStore.setState({ state: upgraded, notice: null })
    } catch {
      window.alert('Memory shard corrupted: this save could not be decoded.')
    }
  }

  return (
    <div className={`app-shell font-${state.fontStyle ?? 'circuit'}`}>
      <CityBackdrop />
      <aside className="sidebar">
        <div className="brand"><img src={brandMark} alt="" width="38" height="38" /><strong>NEON//CIRCUIT</strong></div>
        <nav>
          {(['overview', 'skills', 'quests', 'combat', 'inventory', 'equipment', 'wiki', 'settings'] as const).map((tab) => (
            <button className={store.activeTab === tab ? 'nav-item active' : 'nav-item'} key={tab} onClick={() => { if (tab === 'combat') selectSkill('close_quarters'); store.setTab(tab) }}>
              {tab}
            </button>
          ))}
        </nav>
        <div className="system-status"><span className="status-dot" /> UPLINK STABLE</div>
      </aside>

      <main>
        <header className="topbar">
          <div><small>OPERATOR 01</small><strong>STREET-LEVEL CLEARANCE</strong></div>
          <div className="credits"><small>{currency.name.toUpperCase()}</small><strong>{state.credits.toLocaleString()} {currency.symbol}</strong></div>
          <div className="active-header"><small>CURRENT GIG</small><strong>{active?.name ?? 'OFF THE CLOCK'}</strong></div>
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
              {store.activeTab === 'overview' && <AutomationSummary state={state} now={clock} onOpen={() => selectSkill(InstallationBays.skillId)} />}

              {active ? (
                <section className="action-panel">
                  <div className="action-meta">
                    <div><small>RUNNING GIG</small><h2 className="icon-heading"><PixelIcon kind="activity" id={active.id} size={48} />{active.name}</h2></div>
                    <button className="stop-button" onClick={store.stopActivity}>STOP</button>
                  </div>
                  <ActivityScene activity={active} state={state} />
                  <p>{active.description}</p>
                  <p className="reward-line">{active instanceof CombatActivityDefinition ? 'Every landed hit and every blow you shrug off feeds your combat skills.' : `+${active.experience} ${skills[active.skillId].name} XP`}
                    {active.currencyReward > 0 && ` / +${active.currencyReward} ${currency.symbol}`}
                  </p>
                  {!(active instanceof CombatActivityDefinition) && <ActivityResources activity={active} inventory={state.inventory} balance={state.credits} onItemClick={openItem} />}
                  {supplyEstimate && <p className="supply-estimate">
                    {Number.isFinite(supplyEstimate.remainingMs)
                      ? `SUPPLY CLOCK // ~${ActivitySupplyEstimate.formatTime(supplyEstimate.remainingMs)} until inputs run short (${supplyEstimate.actions.toLocaleString()} actions)`
                      : 'SUPPLY CLOCK // No net input drain at current rates'}
                    <br /><small>Estimate at current speed and stock. Mastery, drops, rewards, full storage or expiring gear can change it or stop the gig sooner.</small>
                  </p>}
                  {active instanceof CombatActivityDefinition && <p className="supply-estimate">
                    SUPPLY CLOCK // Combat use varies with the fight; ammo, patches and stims have no reliable countdown.
                  </p>}
                  {activeDuration && activeDuration.sources.length > 0 && (
                    <p className="reward-line">Rig bonuses: {activeDuration.reductionPercent}% shorter actions
                      {' ('}{activeDuration.sources.map((source) => source.name).join(', ')}{')'}
                    </p>
                  )}
                  <div className="progress-track" role="progressbar" aria-label="Action progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><div style={{ width: `${progress}%` }} /></div>
                  <div className="progress-meta"><span>{Math.round(progress)}%</span><span>{((activeDuration?.durationMs ?? active.durationMs) / 1000).toFixed(2)} SEC / ACTION</span></div>
                </section>
              ) : (
                <section className="action-panel idle-panel">
                  <ActivityScene activity={null} state={state} />
                  <p>Your operator is idling in the dark. Pick a gig below and put them to work.</p>
                </section>
              )}

                <CombatPanel state={state} activity={combatPreview} onRest={store.rest} onMedicine={store.selectMedicine}
                  onThreshold={store.setHealingThreshold} onPharmaceutical={store.selectPharmaceutical} />
              </aside>

              <section className="play-main">
                <div className="progression-controls">
                  <label>Discipline
                    <select aria-label="Choose a skill" value={selectedSkillId} onChange={(event) => selectSkill(event.target.value)}>
                      {(['gathering', 'production', 'utility', 'passive', 'combat'] as const).map((category) => (
                        <optgroup label={category.toUpperCase()} key={category}>
                          {Object.values(skills).filter((definition) => definition.category === category).map((definition) =>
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
                    onSource={(id, name) => { selectSkill(id); setShowLocked(true); setActivitySearch(name) }} /> :
                  skills[selectedSkillId].category === 'passive' ?
                  <AutomationPanel state={state} now={clock} onBuild={store.buildInstallation} onStart={store.startInstallation}
                    onCollect={store.collectInstallation} onCollectAll={store.collectAllInstallations} onDecommission={store.decommissionInstallation} onItemClick={openItem} /> :
                  <>
                <SkillProgressionPanel state={state} skillId={selectedSkillId} />
                <div className="section-heading"><h2>{skills[selectedSkillId].name} Activities</h2><span>LEVEL {skill.level}</span></div>
                <p className="skill-description">{skills[selectedSkillId].description}</p>
                <div className="activity-grid">
                  {visibleActivities.map((activity) => {
                    const unlocked = skill.level >= activity.requiredLevel
                    const duration = activityModifiers.resolveDuration(activity, state).durationMs
                    const check = activityRequirements.check(activity, state)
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
                          {activity.guaranteedDrops.length > 0 && (
                            <p>Yield: {activity.guaranteedDrops.map((drop) =>
                              <button className="wiki-link" key={drop.itemId} onClick={() => openItem(drop.itemId)}><PixelIcon kind="item" id={drop.itemId} />{drop.quantity} {items[drop.itemId].name}{' '}</button>)}</p>
                          )}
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
                                  <button className="wiki-link" onClick={() => { selectSkill(source.skillId); setShowLocked(true); setActivitySearch(source.name) }}>
                                    {source.name} ({skills[source.skillId].name} {source.requiredLevel})
                                  </button> : <button className="wiki-link" onClick={() => openItem(input.itemId)}>Look it up in the Wiki</button>}</li>
                              })}
                            </ul></details>
                          )}
                          {activity.masteryBonuses.map((bonus, index) => (
                            <p key={index}>Muscle memory: {state.activityMastery?.[activity.id] ?? 0}/{bonus.requiredExperience} XP.
                              {' '}{bonus.durationReductionPercent}% shorter actions in other non-combat skills.</p>
                          ))}
                          {check.message && <p className="requirement-message">{check.message}</p>}
                        </div>
                        <button disabled={check.reason !== 'none' || state.activeActivityId === activity.id} onClick={() => store.startActivity(activity.id)}>
                          {state.activeActivityId === activity.id ? 'RUNNING' : !unlocked ? 'LOCKED' : check.reason === 'none' ? 'JACK IN' : 'NOT READY'}
                        </button>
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

          {store.activeTab === 'quests' && <QuestBoard state={state} onNavigate={followContractLead} />}

          {store.activeTab === 'skills' && (
            <section>
              <div className="page-heading"><div><small>NEURAL PROFILE // SKILL MATRIX</small><h1>Skills</h1></div></div>
              <section className="skill-overview" aria-label="Skill overview">
                <div className="section-heading"><h2>Skill overview</h2><span>{Object.keys(skills).length} DISCIPLINES</span></div>
                <div className="skill-overview-grid">
                  {Object.values(skills).map((definition) => (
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
              {Object.values(skills).map((definition) => {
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
                      <span>Level {activity.requiredLevel} · {activity.name}: {state.activityMastery?.[activity.id] ?? 0} mastery XP</span>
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
                <SellPanel key={saleItemId} state={state} itemId={saleItemId} onSell={store.sellItem} onClose={() => setSaleItemId(null)} />
              )}
              <div className="inventory-list">
                {visibleInventory.length === 0 && <p className="empty">Nothing in the stash matches. Scrounge up some goods or clear your scan filters.</p>}
                {visibleInventory.map(({ itemId, quantity, index, stackCount }) => {
                  const item = items[itemId]
                  const stackKey = `${itemId}#${index}`
                  const label = stackCount > 1 ? `${item.name} (stack ${index} of ${stackCount})` : item.name
                  return (
                    <article className={`inventory-row${saleItemId === itemId ? ' selected' : ''}`} key={stackKey}>
                      <div className={`inventory-art ${item.rarity}`}><PixelIcon kind="item" id={itemId} size={48} /></div>
                      <div className="item-info"><small>{item.category.toUpperCase()} // {item.rarity.toUpperCase()}{stackCount > 1 ? ` // STACK ${index}/${stackCount}` : ''}</small><h3>{item.name}</h3><p>{item.description}</p>
                        <button className="wiki-link" onClick={() => openItem(itemId)}>Sources & uses</button></div>
                      <strong className="quantity">x{quantity.toLocaleString()}</strong>
                      <div className="sell-controls">
                        <button aria-label={`Select ${label} to sell`} aria-pressed={saleItemId === itemId}
                          onClick={() => setSaleItemId(itemId)}>FENCE · {item.baseValue} {currency.symbol}</button>
                      </div>
                      {item instanceof EquipmentItem && index === 1 && (
                        <button className="inventory-equip" onClick={() => store.equipItem(itemId)}>SLOT IN {item.name}</button>
                      )}
                    </article>
                  )
                })}
              </div>
              </div>
            </section>
          )}

          {store.activeTab === 'equipment' && <EquipmentPage state={state} onEquip={store.equipItem} onUnequip={store.unequipItem} onRent={store.rentGear} />}

          {store.activeTab === 'wiki' && (
            <WikiPage key={wikiItemId ?? 'home'} initialItemId={wikiItemId} playerSkills={state.skills} inventory={state.inventory} activityMastery={state.activityMastery ?? {}} balance={state.credits} equipment={state.equipment ?? {}} onOpenActivity={openActivity} onOpenSkill={(id) => { selectSkill(id); store.setTab('overview') }} />
          )}

          {store.activeTab === 'settings' && (
            <section>
              <div className="page-heading"><div><small>OPERATOR CONFIG // BIOS</small><h1>System</h1></div></div>
              <div className="settings-grid">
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
                <article><h3>Reset Progress</h3><p>Wipe this operator's memory and start fresh from the gutter.</p><button className="danger" onClick={() => window.confirm('Flatline this operator? All progression will be wiped.') && store.reset()}>WIPE OPERATOR</button></article>
              </div>
            </section>
          )}
        </div>
      </main>

      {store.offlineSummary && (
        <div className="offline-modal">
          <article>
            <small>UPLINK RESTORED</small>
            <h2>While You Were Offline</h2>
            <p>{Math.floor(store.offlineSummary.elapsedMs / 3600000)}h off-grid · {store.offlineSummary.actionsCompleted} actions completed</p>
            <p>+{store.offlineSummary.currencyGained} {currency.symbol} / +{store.offlineSummary.experienceGained} XP</p>
            {store.offlineSummary.questsCompleted?.length ? <><h3>Contracts paid out</h3><ul>
              {store.offlineSummary.questsCompleted.map((id) => <li key={id}>{questRegistry.get(id)!.name}</li>)}
            </ul></> : null}
            {store.offlineSummary.skillExperienceGained && <p>{Object.entries(store.offlineSummary.skillExperienceGained).map(([id, amount]) => `${skills[id].name}: +${amount} XP`).join(' · ')}</p>}
            {store.offlineSummary.currencySpent > 0 && <p>Burned: {store.offlineSummary.currencySpent} {currency.symbol}</p>}
            {Object.keys(store.offlineSummary.itemsConsumed).length > 0 && (
              <><h3>Used up</h3><ul>{Object.entries(store.offlineSummary.itemsConsumed).map(([id, quantity]) => <li key={id}>{quantity} {items[id]?.name ?? id}</li>)}</ul></>
            )}
            {Object.keys(store.offlineSummary.itemsAcquired).length > 0 && (
              <><h3>Hauled in</h3><ul>{Object.entries(store.offlineSummary.itemsAcquired).map(([id, quantity]) => <li key={id}>{quantity} {items[id]?.name ?? id}</li>)}</ul></>
            )}
            {store.offlineSummary.interruptionMessage && <p>{store.offlineSummary.interruptionMessage}</p>}
            <button onClick={() => useGameStore.setState({ offlineSummary: null })}>COPY THAT</button>
          </article>
        </div>
      )}
    </div>
  )
}

export default App
