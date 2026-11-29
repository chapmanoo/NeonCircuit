import type { CommandResult, InstalledRig, PlayerState } from '../engine/types'
import type { RewardDrop } from './Activity'
import type { InstallationDefinition, ResourceBundle } from './Installation'
import { Inventory } from './Inventory'
import { SkillProgression } from './SkillProgression'
import { QuestJournal } from './QuestJournal'
import { PerformanceTracker } from './PerformanceTracker'

export type BayPhase = 'locked' | 'empty' | 'idle' | 'running' | 'ready'

export interface BayStatus {
  index: number
  phase: BayPhase
  installation: InstallationDefinition | null
  /** Milliseconds until the running cycle finishes (0 otherwise). */
  remainingMs: number
  /** 0-100 completion of the running cycle. */
  percent: number
  /** Skill level that unlocks this bay. */
  unlockLevel: number
}

interface InstallationLookup { get(id: string): InstallationDefinition | undefined }
interface ItemLookup { get(id: string): { name: string } | undefined }

/** Runs passive installations in skill-unlocked bays against real time, independently of the active activity. */
export class InstallationBays {
  static readonly skillId = 'automation'
  /** Skill level required for each bay, in order. */
  static readonly bayUnlockLevels = [1, 1, 20, 40, 60, 80, 95] as const
  private readonly state: PlayerState
  private readonly catalogue: InstallationLookup
  private readonly items: ItemLookup

  constructor(state: PlayerState, catalogue: InstallationLookup, items: ItemLookup) {
    this.state = state
    this.catalogue = catalogue
    this.items = items
  }

  get level(): number {
    return this.state.skills[InstallationBays.skillId]?.level ?? 1
  }

  get unlockedBays(): number {
    return InstallationBays.bayUnlockLevels.filter((level) => level <= this.level).length
  }

  private get rigs(): (InstalledRig | null)[] {
    this.state.installations ??= []
    return this.state.installations
  }

  status(index: number, now: number): BayStatus {
    const unlockLevel = InstallationBays.bayUnlockLevels[index] ?? Infinity
    const rig = this.rigs[index] ?? null
    const installation = rig ? this.catalogue.get(rig.installationId) ?? null : null
    const base = { index, installation, unlockLevel, remainingMs: 0, percent: 0 }
    if (!installation) return { ...base, phase: index < this.unlockedBays ? 'empty' : 'locked' }
    if (rig?.startedAt == null) return { ...base, phase: 'idle' }
    const elapsed = Math.max(0, now - rig.startedAt)
    if (elapsed >= installation.cycleMs) return { ...base, phase: 'ready', percent: 100 }
    return { ...base, phase: 'running', remainingMs: installation.cycleMs - elapsed, percent: elapsed / installation.cycleMs * 100 }
  }

  all(now: number): BayStatus[] {
    return InstallationBays.bayUnlockLevels.map((_, index) => this.status(index, now))
  }

  readyCount(now: number): number {
    return this.all(now).filter((bay) => bay.phase === 'ready').length
  }

  /** Explains what is missing to pay for a bundle, or null when it is affordable. */
  shortfall(bundle: ResourceBundle): string | null {
    const missing = bundle.items.filter((drop) => new Inventory(this.state).get(drop.itemId) < drop.quantity)
    if (missing.length) return `Short on ${this.describe(missing)}.`
    if (this.state.credits < bundle.currency) return `Needs ${bundle.currency} PLS in your wallet.`
    return null
  }

  build(index: number, installationId: string, now: number): CommandResult {
    const installation = this.catalogue.get(installationId)
    const bay = this.status(index, now)
    if (!installation) return { success: false, message: 'No blueprint on file for that installation.' }
    if (bay.phase === 'locked') return { success: false, message: `Bay ${index + 1} lease opens at Automation level ${bay.unlockLevel}.` }
    if (bay.phase !== 'empty') return { success: false, message: `Bay ${index + 1} already has a rig in it. Scrap it first.` }
    if (this.level < installation.requiredLevel) return { success: false, message: `${installation.name} is beyond your wiring skills: requires Automation level ${installation.requiredLevel}.` }
    const missing = this.shortfall(installation.setup)
    if (missing) return { success: false, message: `Can't wire up ${installation.name}. ${missing}` }
    this.pay(installation.setup)
    this.rigs[index] = { installationId, startedAt: null }
    new PerformanceTracker(this.state).add('milestones', 'Installations built', 1)
    const firstBuild = !this.isCommissioned(installationId)
    if (firstBuild) {
      this.commissioned.push(installationId)
      new SkillProgression(this.state).addExperience(installation.skillId, installation.setupExperience)
    }
    const started = this.start(index, now)
    const bonus = firstBuild ? ` First commissioning: +${installation.setupExperience} XP.` : ''
    return { success: true, message: `${installation.name} wired into bay ${index + 1}.${bonus} ${started.success ? started.message : `Stalled: ${started.message}`}` }
  }

  /** Commissioning XP is a one-time bonus per installation, so rebuilding cannot farm it. */
  isCommissioned(installationId: string): boolean {
    return this.commissioned.includes(installationId)
  }

  private get commissioned(): string[] {
    this.state.commissionedInstallations ??= []
    return this.state.commissionedInstallations
  }

  /** Pays one cycle of upkeep and starts the clock. */
  start(index: number, now: number): CommandResult {
    const bay = this.status(index, now)
    if (bay.phase !== 'idle' || !bay.installation) return { success: false, message: 'Only a stalled rig can be spun up for a new cycle.' }
    const missing = this.shortfall(bay.installation.upkeep)
    if (missing) return { success: false, message: `Upkeep unpaid; the rig stays dark. ${missing}` }
    this.pay(bay.installation.upkeep)
    this.rigs[index] = { installationId: bay.installation.id, startedAt: now }
    new PerformanceTracker(this.state).add('milestones', 'Installation cycles started', 1)
    return { success: true, message: `Upkeep paid; the rig hums to life for ${formatDuration(bay.installation.cycleMs)}.` }
  }

  /** Stores a finished cycle's output, awards XP, then restarts the cycle if upkeep can be paid. */
  collect(index: number, now: number): CommandResult {
    const bay = this.status(index, now)
    if (bay.phase !== 'ready' || !bay.installation) return { success: false, message: 'This rig has no haul ready yet.' }
    const output = bay.installation.yieldFor(this.level).filter((drop) => drop.quantity > 0)
    if (!new Inventory(this.state).exchange([], output)) return { success: false, message: 'Not enough free stash slots to take this haul.' }
    const journal = new QuestJournal(this.state)
    new PerformanceTracker(this.state).add('milestones', 'Installation hauls collected', 1)
    for (const drop of output) journal.acquire(drop.itemId, drop.quantity)
    new SkillProgression(this.state).addExperience(bay.installation.skillId, bay.installation.experience)
    this.rigs[index] = { installationId: bay.installation.id, startedAt: null }
    const restart = this.start(index, now)
    return { success: true, message: `Hauled in ${this.describe(output)} (+${bay.installation.experience} XP). ${restart.success ? 'Next cycle spun up.' : `Rig stalled: ${restart.message}`}` }
  }

  collectAll(now: number): CommandResult {
    const ready = this.all(now).filter((bay) => bay.phase === 'ready')
    if (!ready.length) return { success: false, message: 'No rigs have a haul waiting.' }
    const results = ready.map((bay) => this.collect(bay.index, now))
    const collected = results.filter((result) => result.success).length
    return { success: collected > 0, message: `Swept ${collected}/${ready.length} rigs.${results.some((result) => !result.success) ? ' Free stash slots to take the rest.' : ''}` }
  }

  /** Removes the installation without refunding its setup or unpaid cycle. */
  decommission(index: number): CommandResult {
    const rig = this.rigs[index]
    if (!rig) return { success: false, message: `Bay ${index + 1} is already dark.` }
    this.rigs[index] = null
    new PerformanceTracker(this.state).add('milestones', 'Installations decommissioned', 1)
    return { success: true, message: `Bay ${index + 1} stripped bare. Nothing you sank into the build comes back.` }
  }

  private pay(bundle: ResourceBundle): void {
    const inventory = new Inventory(this.state)
    const performance = new PerformanceTracker(this.state)
    for (const drop of bundle.items) {
      inventory.remove(drop.itemId, drop.quantity)
      performance.add('itemsConsumed', drop.itemId, drop.quantity)
    }
    this.state.credits -= bundle.currency
    performance.add('currencySpent', 'Installations', bundle.currency)
  }

  private describe(drops: readonly RewardDrop[]): string {
    return drops.map((drop) => `${drop.quantity}× ${this.items.get(drop.itemId)?.name ?? drop.itemId}`).join(', ')
  }

  /** Validates saved bays, throwing on any corrupt entry so the save is not replaced. */
  static restore(saved: unknown, catalogue: InstallationLookup): (InstalledRig | null)[] {
    if (saved === undefined) return []
    if (!Array.isArray(saved) || saved.length > InstallationBays.bayUnlockLevels.length) throw new Error('Invalid saved installations')
    return saved.map((entry: unknown) => {
      if (entry === null) return null
      const rig = entry as Partial<InstalledRig>
      if (typeof rig.installationId !== 'string' || !catalogue.get(rig.installationId) ||
        !(rig.startedAt === null || (Number.isFinite(rig.startedAt) && (rig.startedAt ?? -1) >= 0))) throw new Error('Invalid saved installations')
      return { installationId: rig.installationId, startedAt: rig.startedAt ?? null }
    })
  }

  /** Validates the commissioned ledger; older saves count anything currently installed as already commissioned. */
  static restoreCommissioned(saved: unknown, rigs: readonly (InstalledRig | null)[], catalogue: InstallationLookup): string[] {
    if (saved !== undefined && (!Array.isArray(saved) || saved.some((id) => typeof id !== 'string' || !catalogue.get(id)))) {
      throw new Error('Invalid saved commissioned installations')
    }
    const ids = new Set<string>(saved as string[] | undefined ?? [])
    for (const rig of rigs) if (rig) ids.add(rig.installationId)
    return [...ids]
  }
}

export function formatDuration(ms: number): string {
  const minutes = Math.ceil(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  return hours ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`
}
