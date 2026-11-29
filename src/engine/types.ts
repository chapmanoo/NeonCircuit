import type { EquipmentSlot } from '../domain/EquipmentItem'

export type Rng = () => number
export type FontStyle = 'circuit' | 'classic'
export type ColorScheme = 'neon' | 'contrast' | 'ember'
export type DisplaySize = 'small' | 'medium' | 'large'
export type SecretDiscoveryId = 'prismatic_slime' | `golden_palette:${string}`

export interface SkillState {
  level: number
  experience: number
  mastery: number
}

export interface CombatState {
  health: number
  enemyId: string | null
  enemyHealth: number
  enemyAttackProgressMs: number
  healingItemId: string | null
  defeats: number
  activityId: string | null
  healingThresholdPercent?: number
  pharmaceuticalId?: string | null
  activePharmaceutical?: { itemId: string; expiresAt: number } | null
  experienceBySkill?: Record<string, number>
  events?: string[]
  victories?: number
  enemyDefeats?: Record<string, number>
  consumablesUsed?: Record<string, number>
  /** Real-time timestamp when resting becomes available again. */
  restReadyAt?: number
}

export interface PerformanceStats {
  trackedFrom: number | null
  recoveredHistory: boolean
  experienceBySkill: Record<string, number>
  itemsAcquired: Record<string, number>
  itemsConsumed: Record<string, number>
  itemsSold: Record<string, number>
  activitiesCompleted: Record<string, number>
  currencyEarned: Record<string, number>
  currencySpent: Record<string, number>
  milestones: Record<string, number>
  combat: {
    damageDealt: number
    damageTaken: number
    damageHealed: number
    damageDodged: number
    damageMitigated: number
    attacks: number
    hits: number
    criticalHits: number
    enemyAttacks: number
    dodges: number
    rests: number
  }
}

export interface PlayerState {
  schemaVersion: 1
  lastSeenVersion?: string
  tutorial?: TutorialState
  factionState?: FactionState
  fontStyle?: FontStyle
  colorScheme?: ColorScheme
  textSize?: DisplaySize
  panelSize?: DisplaySize
  credits: number
  inventory: Record<string, number>
  /** Number of item-stack slots. Legacy saves without `inventoryModel` stored a unit capacity instead. */
  inventoryCapacity: number
  inventoryModel?: 'slots'
  skills: Record<string, SkillState>
  activeActivityId: string | null
  activityStopReason?: 'manual' | 'combat' | 'completed' | 'interrupted'
  /** Remaining completed actions for a limited consuming gig; absent means continuous. */
  activityActionsRemaining?: number
  activityProgressMs: number
  lastUpdatedAt: number
  discoveries: string[]
  secretDiscoveries?: SecretDiscoveryId[]
  activityMastery?: Record<string, number>
  equipment?: Partial<Record<EquipmentSlot, string>>
  combat?: CombatState
  weaponState?: { itemId: string; ammunition: number; charges: number } | null
  itemCharges?: Record<string, number[]>
  questProgress?: QuestProgress
  /** Contract currently pinned to the on-screen tracker overlay. */
  trackedContractId?: string
  /** Passive installation bays, indexed by bay; null marks an empty bay. */
  installations?: (InstalledRig | null)[]
  /** Installation IDs whose one-time commissioning XP has been paid. */
  commissionedInstallations?: string[]
  /** Rented gear by slot; the leased item occupies `equipment[slot]` but is never in the inventory. */
  gearLeases?: Partial<Record<EquipmentSlot, { itemId: string; expiresAt: number }>>
  /** Pet ownership and feed deadlines; absent for saves created before the menagerie. */
  pets?: PetCollectionState
  /** Timed activity boost schedule and active acceleration window. */
  boost?: BoostState
  /** Whether LUMEN-8 has explained each BOOST type. */
  boostGuidanceSeen?: { activity: boolean; combat: boolean }
  performance?: PerformanceStats
}

export interface TutorialState {
  /** Stage 4 is the skipped-tutorial handoff; stage 5 grants LUMEN-8 access. */
  stage: number
  /** Legacy save key for access to LUMEN-8's knowledge index. */
  fieldGuideUnlocked: boolean
  /** Only saves created with automatic onboarding opt into it on load. */
  autoOnboarding?: boolean
  replay?: TutorialReplayState
}

export interface TutorialReplayState {
  objectiveIndex: number
  acquiredItems: Record<string, number>
  equipmentConfirmed: boolean
}

export interface BoostState {
  readyAt: number
  expiresAt: number
  activeUntil: number
  activeFrom?: number
}

export interface FactionContractRequirement {
  itemId: string
  quantity: number
}

export interface FactionContractRecord {
  offerId: string
  factionId: string
  templateId: string
  name: string
  description: string
  requirements: FactionContractRequirement[]
  currencyReward: number
  reputationReward: number
  offeredAt: number
  expiresAt?: number
  acceptedAt?: number
}

export interface FactionState {
  unlockedFactionIds: string[]
  reputation: Record<string, number>
  availableOffers: FactionContractRecord[]
  acceptedContracts: FactionContractRecord[]
  completedOfferIds: string[]
  /** Successful turn-in timestamps for each faction's current or preceding cycle. */
  completionTimestamps?: Record<string, number[]>
  /** Sequential recharge deadlines for spent, shared offer mulligans. */
  mulliganReadyAt?: number[]
  /** Monotonic nonce for new offer IDs and deterministic selection. */
  offerSequence?: number
  /** Accepted faction contract pinned independently of the quest tracker. */
  trackedOfferId?: string
  firstUnlockOnboardingComplete: boolean
  pendingFirstFactionId?: string
}

export interface PetCollectionState {
  ownedIds: string[]
  activeId: string | null
  /** Feed deadline by pet ID; a missing deadline means hungry. */
  fedUntil: Record<string, number>
  /** Player-selected feed item for pets with a player-selected feed policy. */
  feedItemIds: Record<string, string>
  progress: Record<string, PetProgressState>
  palettes: Record<string, PetPalette>
}

export interface PetProgressState {
  level: number
  experience: number
}

export type PetPalette = 'base' | 'golden' | 'green' | 'purple' | 'blue' | 'red' | 'black' | 'white'

export interface InstalledRig {
  installationId: string
  /** Real-time start of the current cycle; null while idle awaiting upkeep. */
  startedAt: number | null
}

export interface QuestProgress {
  acquiredItems: Record<string, number>
  objectives: Record<string, Record<string, number>>
  completedIds: string[]
}

export interface ActionReward {
  itemId: string
  quantity: number
}

export interface SimulationSummary {
  elapsedMs: number
  simulatedMs: number
  actionsCompleted: number
  experienceGained: number
  currencyGained: number
  currencySpent: number
  itemsAcquired: Record<string, number>
  itemsConsumed: Record<string, number>
  interruption: ActivityInterruption
  interruptionMessage: string | null
  completionMessage?: string
  skillExperienceGained?: Record<string, number>
  questsCompleted?: string[]
  petsAcquired?: string[]
  petExperienceGained?: Record<string, number>
  petLevelsGained?: Record<string, number>
  /** Leased equipment item IDs returned to the rental desk during this span. */
  gearReturned?: string[]
}

export type ActivityInterruption = 'none' | 'inventory-full' | 'activity-invalid' | 'requirements-unmet' | 'resources-depleted' | 'combat-defeat'

export interface CommandResult {
  success: boolean
  message: string
}

