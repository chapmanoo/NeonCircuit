import { petRegistry } from '../content/pets'
import { itemRegistry } from '../content/items'
import { Inventory } from './Inventory'
import { PetProgression } from './PetProgression'
import { PerformanceTracker } from './PerformanceTracker'
import type { PetDefinition } from './Pet'
import type { PetDurationModifier } from './Pet'
import type { RarePetDrop } from './Activity'
import type { CommandResult, PetCollectionState, PetPalette, PetProgressState, PlayerState, Rng, SecretDiscoveryId, SimulationSummary } from '../engine/types'

export interface PetCatalogue {
  get(id: string): PetDefinition | undefined
  all(): PetDefinition[]
}

export interface PetDurationModifierSource extends PetDurationModifier {
  readonly petId: string
  readonly name: string
}

const emptyCollection = (): PetCollectionState => ({
  ownedIds: [],
  activeId: null,
  fedUntil: {},
  feedItemIds: {},
  progress: {},
  palettes: {},
})
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const mergeReady = (pet: PetDefinition, collection: PetCollectionState | undefined): boolean =>
  pet.mergeFrom.length > 0 && !collection?.ownedIds.includes(pet.id) &&
  pet.mergeFrom.every((id) => collection?.ownedIds.includes(id) &&
    collection.progress[id]?.level === PetProgression.maximumLevel)

/** Owns pet collection, active selection, food upkeep, and Procurement purchases. */
export class PetCollection {
  private readonly state: PlayerState
  private readonly catalogue: PetCatalogue

  constructor(state: PlayerState, catalogue: PetCatalogue = petRegistry) {
    this.state = state
    this.catalogue = catalogue
    this.state.pets ??= emptyCollection()
  }

  get ownedIds(): readonly string[] {
    return this.state.pets!.ownedIds
  }

  get activeId(): string | null {
    return this.state.pets!.activeId
  }

  feedItemId(id: string): string | null {
    const pet = this.catalogue.get(id)
    if (!pet) return null
    return pet.feedPolicy.kind === 'fixed' ? pet.feedPolicy.itemId : this.state.pets!.feedItemIds[id] ?? null
  }

  progress(id: string): Readonly<PetProgressState> | undefined {
    return this.state.pets!.progress[id]
  }

  palette(id: string): PetPalette {
    return this.state.pets!.palettes[id] ?? 'base'
  }

  isOwned(id: string): boolean {
    return this.ownedIds.includes(id)
  }

  isConsumed(id: string): boolean {
    return this.ownedIds.some((ownedId) => this.catalogue.get(ownedId)?.mergeFrom.includes(id))
  }

  canMerge(id: string): boolean {
    const pet = this.catalogue.get(id)
    return !!pet && !this.isConsumed(id) && mergeReady(pet, this.state.pets)
  }

  isVisible(id: string): boolean {
    return PetCollection.visibleDefinitions(this.state.pets, this.catalogue).some((pet) => pet.id === id)
  }

  static visibleDefinitions(collection?: PetCollectionState, catalogue: PetCatalogue = petRegistry): PetDefinition[] {
    const consumed = new Set((collection?.ownedIds ?? []).flatMap((id) => catalogue.get(id)?.mergeFrom ?? []))
    return catalogue.all().filter((pet) => !consumed.has(pet.id) &&
      (!pet.mergeFrom.length || collection?.ownedIds.includes(pet.id) || mergeReady(pet, collection)))
  }

  static hasGoldenPaletteDiscovery(pet: PetDefinition): boolean {
    return pet.id !== 'prismatic_slime' && pet.palettes.some((palette) => palette.id === 'golden')
  }

  isFed(id: string, now: number): boolean {
    return this.isOwned(id) && (this.catalogue.get(id)?.feedPolicy.kind === 'none' ||
      id === this.activeId || (this.state.pets!.fedUntil[id] ?? 0) > now)
  }

  modifiers(skillId: string, now: number): PetDurationModifierSource[] {
    const sources: PetDurationModifierSource[] = []
    for (const id of this.ownedIds) {
      if (!this.isFed(id, now)) continue
      const pet = this.catalogue.get(id)
      if (!pet) continue
      const multiplier = id === this.activeId ? 2 : 1
      for (const modifier of pet.modifiers) {
        if (modifier.skillId === skillId) {
          sources.push({ petId: pet.id, name: pet.name, skillId, durationReductionPercent: modifier.durationReductionPercent * multiplier })
        }
      }
    }
    return sources
  }

  /** Feed timers are absolute timestamps so online and offline processing share the same state. */
  nextFeedAt(now: number): number {
    const due = this.ownedIds
      .filter((id) => id !== this.activeId && this.catalogue.get(id)?.feedPolicy.kind !== 'none')
      .map((id) => this.state.pets!.fedUntil[id] ?? Infinity)
      .filter((at) => at > now)
    return due.length ? Math.min(...due) : Infinity
  }

  /** Attempts due upkeep at a simulation boundary; hungry pets retry when the next boundary is reached. */
  processDue(now: number, summary: SimulationSummary, earliest = -Infinity): void {
    for (const id of this.ownedIds) {
      if (id === this.activeId) continue
      const pet = this.catalogue.get(id)
      if (!pet) continue
      if (pet.feedPolicy.kind === 'none') continue
      let fedUntil = this.state.pets!.fedUntil[id]
      if (fedUntil !== undefined && fedUntil > now) continue
      const feedItemId = this.feedItemId(id)
      if (!feedItemId) {
        delete this.state.pets!.fedUntil[id]
        continue
      }
      let dueAt = Math.max(fedUntil ?? now, earliest)
      while (dueAt <= now) {
        if (!new Inventory(this.state).exchange([{ itemId: feedItemId, quantity: pet.feedQuantity }], [])) {
          delete this.state.pets!.fedUntil[id]
          break
        }
        summary.itemsConsumed[feedItemId] = (summary.itemsConsumed[feedItemId] ?? 0) + pet.feedQuantity
        new PerformanceTracker(this.state).add('itemsConsumed', feedItemId, pet.feedQuantity)
        this.awardExperience(id, this.upkeepExperience(pet, feedItemId), summary)
        dueAt += pet.feedIntervalMs
        fedUntil = dueAt
      }
      if (fedUntil !== undefined && dueAt > now) this.state.pets!.fedUntil[id] = dueAt
    }
  }

  /** Advances feeding while the operator is idle, still respecting the simulation's offline cap. */
  processIdle(start: number, end: number, summary: SimulationSummary): void {
    for (const id of this.ownedIds) {
      if (id === this.activeId || this.catalogue.get(id)?.feedPolicy.kind === 'none') continue
      const deadline = this.state.pets!.fedUntil[id]
      if (deadline !== undefined && deadline < start) this.state.pets!.fedUntil[id] = start
    }
    let clock = start
    while (clock <= end) {
      this.processDue(clock, summary)
      clock = this.nextFeedAt(clock)
    }
  }

  activate(id: string | null, now: number): CommandResult {
    if (id !== null && !this.isOwned(id)) return { success: false, message: 'That companion is not in your menagerie.' }
    if (id === this.activeId) return { success: true, message: id ? 'That companion is already active.' : 'No companion is active.' }
    const previous = this.activeId ? this.catalogue.get(this.activeId) : undefined
    if (previous && previous.feedPolicy.kind !== 'none') this.state.pets!.fedUntil[previous.id] = now + previous.feedIntervalMs
    this.state.pets!.activeId = id
    return { success: true, message: id ? `${this.catalogue.get(id)!.name} is now active.` : 'Your active companion has been dismissed.' }
  }

  awardPlayerExperience(amount: number, summary: SimulationSummary, now = this.state.lastUpdatedAt): void {
    if (!Number.isFinite(amount) || amount < 0) throw new Error('Player experience must be a finite non-negative number')
    for (const id of this.ownedIds) {
      const pet = this.catalogue.get(id)
      if (!pet) continue
      const active = id === this.activeId
      if (!active && !this.isFed(id, now)) continue
      const percent = active ? PetProgression.activeExperiencePercent : PetProgression.fedExperiencePercent
      const petExperience = amount * percent / 100
      const earned = active ? Math.floor(petExperience) : petExperience
      if (earned > 0) this.awardExperience(id, earned, summary)
    }
  }

  setFeedItem(id: string, itemId: string | null, now: number): CommandResult {
    const pet = this.catalogue.get(id)
    if (!pet || !this.isOwned(id)) return { success: false, message: 'That companion is not in your menagerie.' }
    if (pet.feedPolicy.kind !== 'player-selected') return { success: false, message: 'That companion does not accept a selected feed item.' }
    if (itemId !== null && (!itemRegistry.has(itemId) || new Inventory(this.state).get(itemId) < pet.feedQuantity)) {
      return { success: false, message: 'Choose an item stack you currently have in your stash.' }
    }
    if (itemId === null) {
      delete this.state.pets!.feedItemIds[id]
      return { success: true, message: `No feed is selected for ${pet.name}.` }
    }
    this.state.pets!.feedItemIds[id] = itemId
    if ((this.state.pets!.fedUntil[id] ?? 0) <= now) this.state.pets!.fedUntil[id] = now
    return { success: true, message: `${itemRegistry.get(itemId)!.name} selected as ${pet.name}'s feed.` }
  }

  setPalette(id: string, palette: PetPalette): CommandResult {
    if (!this.isOwned(id)) return { success: false, message: 'That companion is not in your menagerie.' }
    const pet = this.catalogue.get(id)!
    if (!pet.palettes.some((choice) => choice.id === palette)) {
      return { success: false, message: 'That palette is not available.' }
    }
    if (palette === 'golden' && this.state.pets!.progress[id].level < PetProgression.maximumLevel) {
      return { success: false, message: 'That palette is not available yet.' }
    }
    this.state.pets!.palettes[id] = palette
    if (palette === 'golden' && PetCollection.hasGoldenPaletteDiscovery(pet)) this.recordSecretDiscovery(`golden_palette:${id}`)
    return { success: true, message: 'Companion palette updated.' }
  }

  /** Grants a registered pet once. The caller owns persistence and any player-facing message. */
  acquire(id: string, now: number, record = true): boolean {
    const pet = this.catalogue.get(id)
    if (!pet) throw new Error(`Unknown pet reward: ${id}`)
    if (this.isOwned(id) || this.isConsumed(id) || pet.mergeFrom.length) return false
    this.state.pets!.ownedIds.push(id)
    this.state.pets!.fedUntil[id] = now + pet.feedIntervalMs
    this.state.pets!.progress[id] = { level: 1, experience: 0 }
    if (record) new PerformanceTracker(this.state).add('milestones', 'Companions acquired', 1)
    return true
  }

  purchase(id: string, now: number): CommandResult {
    const pet = this.catalogue.get(id)
    if (!pet?.procurementOffer) return { success: false, message: 'No Procurement offer is on file for that companion.' }
    if (this.isOwned(id)) return { success: false, message: `${pet.name} is already in your menagerie.` }
    if (this.isConsumed(id)) return { success: false, message: `${pet.name} has already joined your merged companion.` }
    const { requiredLevel, price } = pet.procurementOffer
    const level = this.state.skills.procurement?.level ?? 1
    if (level < requiredLevel) return { success: false, message: `${pet.name} requires Procurement level ${requiredLevel}.` }
    if (this.state.credits < price) return { success: false, message: `${pet.name} costs ${price} PLS; your wallet is short.` }
    this.state.credits -= price
    new PerformanceTracker(this.state).add('currencySpent', 'Companions', price)
    this.acquire(id, now)
    return { success: true, message: `Procured ${pet.name} for ${price} PLS.` }
  }

  merge(id: string): CommandResult {
    if (!this.canMerge(id)) return { success: false, message: 'Every required companion must be owned and level 99 before merging.' }
    const pet = this.catalogue.get(id)!
    const collection = this.state.pets!
    const wasActive = collection.activeId !== null && pet.mergeFrom.includes(collection.activeId)
    collection.ownedIds = collection.ownedIds.filter((ownedId) => !pet.mergeFrom.includes(ownedId))
    for (const ingredient of pet.mergeFrom) {
      delete collection.progress[ingredient]
      delete collection.fedUntil[ingredient]
      delete collection.feedItemIds[ingredient]
      delete collection.palettes[ingredient]
    }
    collection.ownedIds.push(id)
    collection.progress[id] = { level: PetProgression.maximumLevel, experience: 0 }
    if (id === 'prismatic_slime') this.recordSecretDiscovery(id)
    new PerformanceTracker(this.state).add('milestones', 'Companions merged', 1)
    if (wasActive) collection.activeId = id
    return { success: true, message: `${pet.name} formed! Your companions' bonus effects are united, with no upkeep required.` }
  }

  rollActivityDrops(drops: readonly RarePetDrop[], rng: Rng, now: number, summary: SimulationSummary): void {
    const globalDrops = this.catalogue.all().flatMap((pet) => pet.activityDropChance === undefined
      ? [] : [{ petId: pet.id, chance: pet.activityDropChance }])
    for (const drop of [...drops, ...globalDrops]) {
      if (this.isOwned(drop.petId) || this.isConsumed(drop.petId)) continue
      if (rng() < drop.chance && this.acquire(drop.petId, now)) {
        summary.petsAcquired ??= []
        summary.petsAcquired.push(drop.petId)
      }
    }
  }

  /** Validates and clones the optional collection field in a save. */
  static restore(saved: unknown, catalogue: PetCatalogue = petRegistry): PetCollectionState {
    if (saved === undefined) return emptyCollection()
    if (!isRecord(saved) || !Array.isArray(saved.ownedIds) || !isRecord(saved.fedUntil)) {
      throw new Error('Invalid saved pets')
    }
    const ownedIds = saved.ownedIds as unknown[]
    const fedUntil = saved.fedUntil
    const activeId = saved.activeId
    const rawProgress = saved.progress === undefined ? {} : saved.progress
    const rawPalettes = saved.palettes === undefined ? {} : saved.palettes
    const rawFeedItemIds = saved.feedItemIds === undefined ? {} : saved.feedItemIds
    if (!isRecord(rawProgress) || !isRecord(rawPalettes) || !isRecord(rawFeedItemIds)) throw new Error('Invalid saved pets')
    if (ownedIds.some((id) => typeof id !== 'string' || !catalogue.get(id)) ||
      new Set(ownedIds).size !== ownedIds.length ||
      !(activeId === null || typeof activeId === 'string') ||
      (typeof activeId === 'string' && !ownedIds.includes(activeId)) ||
      Object.entries(fedUntil).some(([id, at]) => !ownedIds.includes(id) ||
        typeof at !== 'number' || !Number.isFinite(at) || at < 0) ||
      Object.keys(rawProgress).some((id) => !ownedIds.includes(id)) ||
      Object.keys(rawPalettes).some((id) => !ownedIds.includes(id)) ||
      Object.entries(rawFeedItemIds).some(([id, itemId]) => !ownedIds.includes(id) ||
        catalogue.get(id)?.feedPolicy.kind !== 'player-selected' ||
        typeof itemId !== 'string' || !itemRegistry.has(itemId))) throw new Error('Invalid saved pets')
    for (const id of ownedIds as string[]) {
      if (catalogue.get(id)!.mergeFrom.some((ingredient) => ownedIds.includes(ingredient))) {
        throw new Error('Invalid saved pets: merged companions cannot coexist with their ingredients')
      }
    }
    const progress: Record<string, PetProgressState> = {}
    for (const id of ownedIds as string[]) {
      const savedProgress = rawProgress[id]
      if (savedProgress === undefined) {
        progress[id] = { level: 1, experience: 0 }
      } else if (!PetProgression.isValidProgress(savedProgress)) {
        throw new Error('Invalid saved pets')
      } else {
        progress[id] = { level: savedProgress.level, experience: savedProgress.experience }
      }
      if (catalogue.get(id)!.mergeFrom.length && progress[id].level !== PetProgression.maximumLevel) {
        throw new Error('Invalid saved pets: merged companions must be level 99')
      }
    }
    const palettes: Record<string, PetPalette> = {}
    for (const [id, palette] of Object.entries(rawPalettes)) {
      const choice = catalogue.get(id)!.palettes.find((choice) => choice.id === palette)
      if (!choice) throw new Error('Invalid saved pets')
      if (palette === 'golden' && progress[id].level < PetProgression.maximumLevel) throw new Error('Invalid saved pets')
      palettes[id] = choice.id
    }
    return {
      ownedIds: [...ownedIds] as string[],
      activeId: activeId as string | null,
      fedUntil: { ...fedUntil } as Record<string, number>,
      feedItemIds: { ...rawFeedItemIds } as Record<string, string>,
      progress,
      palettes,
    }
  }

  private recordSecretDiscovery(id: SecretDiscoveryId): void {
    this.state.secretDiscoveries ??= []
    if (!this.state.secretDiscoveries.includes(id)) this.state.secretDiscoveries.push(id)
  }

  private awardExperience(
    id: string,
    amount: number,
    summary?: SimulationSummary,
  ): { experienceGained: number; levelsGained: number } {
    const result = new PetProgression(this.state).addExperience(id, amount)
    if (summary && result.experienceGained > 0) {
      summary.petExperienceGained ??= {}
      summary.petExperienceGained[id] = (summary.petExperienceGained[id] ?? 0) + result.experienceGained
    }
    if (summary && result.levelsGained > 0) {
      summary.petLevelsGained ??= {}
      summary.petLevelsGained[id] = this.state.pets!.progress[id].level
    }
    return result
  }

  private upkeepExperience(pet: PetDefinition, itemId: string): number {
    const item = itemRegistry.get(itemId)
    if (!item) throw new Error(`Unknown pet feed item: ${itemId}`)
    return item.baseValue * PetProgression.upkeepExperiencePercentPerHour / 100 * pet.feedIntervalMs / 3_600_000
  }
}
