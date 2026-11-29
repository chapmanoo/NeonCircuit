import type { CommandResult, FactionContractRecord, FactionState, PlayerState } from '../engine/types'
import { factionContractRegistry, factionRegistry } from '../content/factions'
import { itemRegistry } from '../content/items'
import { Inventory } from './Inventory'
import { PerformanceTracker } from './PerformanceTracker'

export class FactionNetwork {
  static readonly offerDurationMs = 6 * 60 * 60 * 1000
  static readonly maximumAvailableOffers = 3
  static readonly maximumCompletionsPerCycle = 8

  private readonly state: PlayerState

  constructor(state: PlayerState) {
    this.state = state
  }

  static restore(saved: FactionState | undefined): FactionState {
    if (!saved || typeof saved !== 'object') return {
      unlockedFactionIds: [],
      reputation: {},
      availableOffers: [],
      acceptedContracts: [],
      completedOfferIds: [],
      completionTimestamps: {},
      mulliganReadyAt: [],
      offerSequence: 0,
      firstUnlockOnboardingComplete: false,
    }
    if (saved.completionTimestamps !== undefined &&
      (!saved.completionTimestamps || typeof saved.completionTimestamps !== 'object' ||
        Array.isArray(saved.completionTimestamps) ||
        Object.entries(saved.completionTimestamps).some(([id, timestamps]) =>
          !factionRegistry.has(id) || !Array.isArray(timestamps) ||
          timestamps.some((timestamp) => !Number.isSafeInteger(timestamp) || timestamp < 0)))) {
      throw new Error('Invalid saved faction completion timestamps')
    }
    if (saved.mulliganReadyAt !== undefined &&
      (!Array.isArray(saved.mulliganReadyAt) || saved.mulliganReadyAt.some((time, index) =>
        !Number.isSafeInteger(time) || time < 0 || (index > 0 && time <= saved.mulliganReadyAt![index - 1])))) {
      throw new Error('Invalid saved faction mulligan deadlines')
    }
    if (saved.offerSequence !== undefined && (!Number.isSafeInteger(saved.offerSequence) || saved.offerSequence < 0)) {
      throw new Error('Invalid saved faction offer sequence')
    }
    if (saved.trackedOfferId !== undefined && (typeof saved.trackedOfferId !== 'string' || !saved.trackedOfferId)) {
      throw new Error('Invalid tracked faction offer')
    }
    const copyRequirements = (contract: FactionContractRecord) => {
      if (!Array.isArray(contract.requirements) || contract.requirements.some((requirement) =>
        typeof requirement !== 'object' || requirement === null || Array.isArray(requirement))) {
        throw new Error('Invalid faction contract requirements')
      }
      return contract.requirements.map((requirement) => ({ ...requirement }))
    }
    return {
      unlockedFactionIds: Array.isArray(saved.unlockedFactionIds) ? [...saved.unlockedFactionIds] : [],
      reputation: saved.reputation && typeof saved.reputation === 'object' ? { ...saved.reputation } : {},
      availableOffers: (Array.isArray(saved.availableOffers) ? saved.availableOffers : []).map((offer) =>
        typeof offer === 'object' && offer !== null ? {
          ...offer,
          requirements: copyRequirements(offer),
        } : {
          offerId: '', factionId: '', templateId: '', name: '', description: '',
          requirements: [], currencyReward: 0, reputationReward: 0, offeredAt: 0, expiresAt: 0,
        }),
      acceptedContracts: (Array.isArray(saved.acceptedContracts) ? saved.acceptedContracts : []).map((contract) =>
        typeof contract === 'object' && contract !== null ? {
          ...contract,
          requirements: copyRequirements(contract),
        } : {
          offerId: '', factionId: '', templateId: '', name: '', description: '',
          requirements: [], currencyReward: 0, reputationReward: 0, offeredAt: 0,
        }),
      completedOfferIds: Array.isArray(saved.completedOfferIds) ? [...saved.completedOfferIds] : [],
      completionTimestamps: Object.fromEntries(Object.entries(saved.completionTimestamps ?? {})
        .map(([id, timestamps]) => [id, [...timestamps]])),
      mulliganReadyAt: [...(saved.mulliganReadyAt ?? [])],
      offerSequence: saved.offerSequence ?? 0,
      trackedOfferId: Array.isArray(saved.availableOffers) && saved.availableOffers.some((offer) =>
        offer && typeof offer === 'object' && offer.offerId === saved.trackedOfferId)
        ? undefined : saved.trackedOfferId,
      firstUnlockOnboardingComplete: saved.firstUnlockOnboardingComplete === true,
      pendingFirstFactionId: typeof saved.pendingFirstFactionId === 'string' ? saved.pendingFirstFactionId : undefined,
    }
  }

  stateRecord(): FactionState {
    this.state.factionState ??= FactionNetwork.restore(undefined)
    return this.state.factionState
  }

  isUnlocked(factionId: string): boolean {
    return this.stateRecord().unlockedFactionIds.includes(factionId)
  }

  tierIndex(factionId: string): number {
    const faction = factionRegistry.get(factionId)
    if (!faction) return 0
    const reputation = this.stateRecord().reputation[factionId] ?? 0
    let tier = 0
    faction.tiers.forEach((entry, index) => {
      if (reputation >= entry.requiredReputation) tier = index
    })
    return tier
  }

  tierName(factionId: string): string {
    const faction = factionRegistry.get(factionId)
    if (!faction) return 'Unregistered'
    return faction.tiers[this.tierIndex(factionId)].name
  }

  completionQuota(factionId: string, now: number): { used: number; limit: number; resetsAt: number; cycleStart: number; cycleHours: number } {
    const faction = factionRegistry.get(factionId)
    if (!faction || !this.isUnlocked(factionId)) throw new Error(`Unknown or locked faction: ${factionId}`)
    const cycleHours = faction.tiers[this.tierIndex(factionId)].completionCycleHours
    const duration = cycleHours * 60 * 60 * 1000
    const cycleStart = Math.floor(now / duration) * duration
    const resetsAt = cycleStart + duration
    const timestamps = this.stateRecord().completionTimestamps?.[factionId] ?? []
    const used = timestamps.filter((timestamp) => timestamp >= cycleStart && timestamp < resetsAt).length
    return { used, limit: FactionNetwork.maximumCompletionsPerCycle, resetsAt, cycleStart, cycleHours }
  }

  mulliganStatus(now: number): { available: number; capacity: number; rechargeHours: number; nextReadyAt?: number } {
    const level = this.state.skills.streetwise?.level ?? 1
    const steps = Math.min(4, Math.floor(level / 20))
    const capacity = 2 + steps
    const pending = (this.stateRecord().mulliganReadyAt ?? []).filter((deadline) => deadline > now)
    return {
      available: Math.max(0, capacity - pending.length),
      capacity,
      rechargeHours: 6 - steps,
      nextReadyAt: pending[0],
    }
  }

  refresh(now: number = Date.now()): boolean {
    const record = this.stateRecord()
    let changed = false
    for (const faction of factionRegistry.all()) {
      const eligible = faction.unlockRequirements.every((requirement) =>
        (this.state.skills[requirement.skillId]?.level ?? 1) >= requirement.level)
      if (eligible && !record.unlockedFactionIds.includes(faction.id)) {
        record.unlockedFactionIds.push(faction.id)
        record.reputation[faction.id] ??= 0
        if (!record.pendingFirstFactionId && !record.firstUnlockOnboardingComplete &&
          record.unlockedFactionIds.length === 1) record.pendingFirstFactionId = faction.id
        changed = true
      }
    }
    const priorOfferCount = record.availableOffers.length
    record.availableOffers = record.availableOffers.filter((offer) => (offer.expiresAt ?? 0) > now &&
      this.tierIndex(offer.factionId) >= (factionContractRegistry.get(offer.templateId)?.minimumTier ?? 0))
    if (record.availableOffers.length !== priorOfferCount) changed = true
    if (record.trackedOfferId && !record.acceptedContracts.some((contract) => contract.offerId === record.trackedOfferId)) {
      delete record.trackedOfferId
      changed = true
    }
    while (record.availableOffers.length < FactionNetwork.maximumAvailableOffers) {
      const offer = this.createOffer(now)
      if (!offer) break
      record.availableOffers.push(offer)
      changed = true
    }
    return changed
  }

  track(offerId: string | null): CommandResult {
    const record = this.stateRecord()
    if (offerId === null) {
      delete record.trackedOfferId
      return { success: true, message: 'Faction tracking cleared.' }
    }
    const contract = record.acceptedContracts.find((entry) => entry.offerId === offerId)
    if (!contract) return { success: false, message: 'Only accepted faction contracts can be tracked.' }
    record.trackedOfferId = contract.offerId
    return { success: true, message: `Tracking ${contract.name}.` }
  }

  private createOffer(now: number, excludedTemplateId?: string): FactionContractRecord | null {
    const record = this.stateRecord()
    const unlocked = record.unlockedFactionIds
    const eligible = factionContractRegistry.all().filter((template) =>
      unlocked.includes(template.factionId) && this.tierIndex(template.factionId) >= template.minimumTier)
    if (!eligible.length) return null
    const cycle = Math.floor(now / FactionNetwork.offerDurationMs)
    const factionIds = [...new Set(eligible.map((template) => template.factionId))]
    const willing = factionIds.filter((id) => {
      const quota = this.completionQuota(id, now)
      return quota.used < quota.limit
    })
    const candidates = willing.length ? willing : factionIds
    const offerCount = (id: string) => record.availableOffers.filter((offer) => offer.factionId === id).length
    const minimum = Math.min(...candidates.map(offerCount))
    const leastOffered = candidates.filter((id) => offerCount(id) === minimum)
    const selectedFaction = leastOffered[(cycle + record.acceptedContracts.length + record.completedOfferIds.length) % leastOffered.length]
    const factionTemplates = eligible.filter((template) => template.factionId === selectedFaction)
    const otherTemplates = factionTemplates.filter((template) => template.id !== excludedTemplateId)
    const templates = otherTemplates.length ? otherTemplates : factionTemplates
    const displayed = new Set(record.availableOffers.map((offer) => offer.templateId))
    const undisplayed = templates.filter((template) => !displayed.has(template.id))
    const pool = undisplayed.length ? undisplayed : templates
    const sequence = record.offerSequence ?? 0
    if (!Number.isSafeInteger(sequence + 1)) throw new Error('Faction offer sequence exhausted')
    const seed = [...pool.map((template) => template.id).join('|'), String(cycle), String(sequence)]
      .join(':').split('').reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0)
    const template = pool[seed % pool.length]
    const factionId = template.factionId
    record.offerSequence = sequence + 1
    const offerId = `faction:${factionId}:${template.id}:${cycle}:sequence:${sequence}`
    return {
      offerId,
      factionId,
      templateId: template.id,
      name: template.name,
      description: template.description,
      requirements: template.requirements.map((requirement) => ({ ...requirement })),
      currencyReward: template.currencyReward,
      reputationReward: template.reputationReward,
      offeredAt: now,
      expiresAt: now + FactionNetwork.offerDurationMs,
      acceptedAt: undefined,
    }
  }

  mulligan(offerId: string, now: number = Date.now()): CommandResult {
    const record = this.stateRecord()
    const offer = record.availableOffers.find((entry) => entry.offerId === offerId)
    if (!offer || offer.expiresAt === undefined || offer.expiresAt <= now) {
      return { success: false, message: 'That faction offer is no longer available for a mulligan.' }
    }
    const status = this.mulliganStatus(now)
    if (!status.available) return { success: false, message: 'No mulligans available. Wait for a charge to recharge.' }
    record.availableOffers = record.availableOffers.filter((entry) => entry.offerId !== offerId)
    const replacement = this.createOffer(now, offer.templateId)
    if (!replacement) {
      record.availableOffers.push(offer)
      return { success: false, message: 'No replacement faction offer is available.' }
    }
    record.availableOffers.push(replacement)
    const pending = (record.mulliganReadyAt ?? []).filter((deadline) => deadline > now)
    pending.push(Math.max(now, pending[pending.length - 1] ?? now) + status.rechargeHours * 60 * 60 * 1000)
    record.mulliganReadyAt = pending
    return { success: true, message: `Replaced ${offer.name} with a new faction offer.` }
  }

  cancel(offerId: string, now: number = Date.now()): CommandResult {
    const record = this.stateRecord()
    const contract = record.acceptedContracts.find((entry) => entry.offerId === offerId)
    if (!contract) return { success: false, message: 'That faction contract is not accepted.' }
    const reputation = record.reputation[contract.factionId] ?? 0
    const loss = Math.min(reputation, contract.reputationReward / 2)
    record.reputation[contract.factionId] = reputation - loss
    new PerformanceTracker(this.state).add('milestones', 'Faction reputation lost', loss)
    new PerformanceTracker(this.state).add('milestones', 'Faction contracts cancelled', 1)
    record.acceptedContracts = record.acceptedContracts.filter((entry) => entry.offerId !== offerId)
    this.refresh(now)
    return { success: true, message: `Cancelled ${contract.name}: -${loss} reputation with ${factionRegistry.get(contract.factionId)?.name ?? contract.factionId}.` }
  }

  accept(offerId: string, now: number = Date.now()): CommandResult {
    const record = this.stateRecord()
    const offer = record.availableOffers.find((entry) => entry.offerId === offerId)
    if (!offer) return { success: false, message: 'That faction offer is no longer available.' }
    if (offer.expiresAt === undefined || offer.expiresAt <= now) return { success: false, message: 'That faction offer has expired.' }
    record.availableOffers = record.availableOffers.filter((entry) => entry.offerId !== offerId)
    record.acceptedContracts.push({ ...offer, acceptedAt: now, expiresAt: undefined })
    new PerformanceTracker(this.state).add('milestones', 'Faction contracts accepted', 1)
    this.refresh(now)
    return { success: true, message: `Accepted ${offer.name}. You can complete it whenever you gather the required goods.` }
  }

  submit(offerId: string, now: number = Date.now()): CommandResult {
    const record = this.stateRecord()
    const contract = record.acceptedContracts.find((entry) => entry.offerId === offerId)
    if (!contract) return { success: false, message: 'That faction contract is not accepted.' }
    return this.deliver(contract, now, 'accepted')
  }

  acceptAndComplete(offerId: string, now: number = Date.now()): CommandResult {
    const offer = this.stateRecord().availableOffers.find((entry) => entry.offerId === offerId)
    if (!offer) return { success: false, message: 'That faction offer is no longer available.' }
    if (offer.expiresAt === undefined || offer.expiresAt <= now) return { success: false, message: 'That faction offer has expired.' }
    return this.deliver(offer, now, 'available')
  }

  private deliver(contract: FactionContractRecord, now: number, source: 'available' | 'accepted'): CommandResult {
    const record = this.stateRecord()
    if (record.completedOfferIds.includes(contract.offerId)) return { success: false, message: 'That faction contract has already been paid.' }
    if (!contract.requirements.length) return { success: false, message: 'That faction contract has no delivery requirements.' }
    const quota = this.completionQuota(contract.factionId, now)
    if (quota.used >= quota.limit) {
      return { success: false, message: `${factionRegistry.get(contract.factionId)!.name} has reached its delivery limit. Try again after ${new Date(quota.resetsAt).toISOString()} (UTC).` }
    }
    const inventory = new Inventory(this.state)
    if (!inventory.hasInputs(contract.requirements)) {
      const required = new Map<string, number>()
      for (const requirement of contract.requirements) {
        required.set(requirement.itemId, (required.get(requirement.itemId) ?? 0) + requirement.quantity)
      }
      const missing = [...required]
        .map(([itemId, quantity]) => {
          const available = inventory.get(itemId)
          return available < quantity
            ? `${quantity - available} ${itemRegistry.get(itemId)?.name ?? itemId}`
            : null
        })
        .filter((entry): entry is string => entry !== null)
      return { success: false, message: `Faction delivery is short: missing ${missing.join(', ')}.` }
    }
    if (!inventory.exchange(contract.requirements, [])) {
      return { success: false, message: 'The faction exchange could not be completed safely.' }
    }
    const performance = new PerformanceTracker(this.state)
    for (const requirement of contract.requirements) performance.add('itemsConsumed', requirement.itemId, requirement.quantity)
    record.completionTimestamps ??= {}
    const historyDuration = factionRegistry.get(contract.factionId)!.tiers[0].completionCycleHours * 60 * 60 * 1000
    record.completionTimestamps[contract.factionId] = [
      ...(record.completionTimestamps[contract.factionId] ?? []).filter((timestamp) =>
        timestamp >= now - historyDuration),
      now,
    ]
    this.state.credits += contract.currencyReward
    performance.add('currencyEarned', 'Faction contracts', contract.currencyReward)
    performance.add('milestones', 'Faction contracts completed', 1)
    if (source === 'available') performance.add('milestones', 'Faction contracts accepted', 1)
    performance.add('milestones', 'Faction reputation earned', contract.reputationReward)
    record.reputation[contract.factionId] = (record.reputation[contract.factionId] ?? 0) + contract.reputationReward
    if (source === 'accepted') record.acceptedContracts = record.acceptedContracts.filter((entry) => entry.offerId !== contract.offerId)
    else record.availableOffers = record.availableOffers.filter((entry) => entry.offerId !== contract.offerId)
    record.completedOfferIds.push(contract.offerId)
    this.refresh(now)
    return { success: true, message: `Faction delivery complete: +${contract.currencyReward} PLS and +${contract.reputationReward} reputation with ${factionRegistry.get(contract.factionId)?.name ?? contract.factionId}.` }
  }

  dismissOnboarding(): void {
    const record = this.stateRecord()
    record.firstUnlockOnboardingComplete = true
    record.pendingFirstFactionId = undefined
  }

  validate(saved: FactionState): string[] {
    const errors: string[] = []
    if (typeof saved.firstUnlockOnboardingComplete !== 'boolean') errors.push('Invalid faction onboarding state')
    if (saved.pendingFirstFactionId !== undefined &&
      (typeof saved.pendingFirstFactionId !== 'string' || !factionRegistry.has(saved.pendingFirstFactionId))) {
      errors.push('Invalid pending faction onboarding')
    }
    if (!Array.isArray(saved.unlockedFactionIds) || saved.unlockedFactionIds.some((id) => typeof id !== 'string' || !factionRegistry.has(id))) {
      errors.push('Invalid unlocked faction IDs')
    }
    if (!saved.reputation || typeof saved.reputation !== 'object') errors.push('Invalid faction reputation')
    if (!Array.isArray(saved.completedOfferIds) ||
      saved.completedOfferIds.some((id) => typeof id !== 'string') ||
      new Set(saved.completedOfferIds).size !== saved.completedOfferIds.length) errors.push('Invalid completed faction contracts')
    if (saved.trackedOfferId !== undefined &&
      (typeof saved.trackedOfferId !== 'string' ||
        !(saved.acceptedContracts ?? []).some((contract) => contract.offerId === saved.trackedOfferId))) errors.push('Invalid tracked faction offer')
    for (const [id, reputation] of Object.entries(saved.reputation ?? {})) {
      if (!factionRegistry.has(id) || !Number.isSafeInteger(reputation * 2) || reputation < 0) errors.push(`Invalid reputation: ${id}`)
    }
    const ids = new Set<string>()
    for (const contract of [...(saved.availableOffers ?? []), ...(saved.acceptedContracts ?? [])]) {
      if (ids.has(contract.offerId) || !factionRegistry.has(contract.factionId) ||
        !factionContractRegistry.has(contract.templateId) || !contract.name.trim() ||
        !Number.isFinite(contract.offeredAt) || contract.offeredAt < 0 ||
        (saved.availableOffers.includes(contract) &&
          (!Number.isFinite(contract.expiresAt) || (contract.expiresAt ?? 0) <= contract.offeredAt)) ||
        (saved.acceptedContracts.includes(contract) &&
          (!Number.isFinite(contract.acceptedAt) || (contract.acceptedAt ?? 0) < contract.offeredAt)) ||
        !Number.isSafeInteger(contract.currencyReward) || contract.currencyReward < 0 ||
        !Number.isSafeInteger(contract.reputationReward) || contract.reputationReward < 1 ||
        !contract.requirements.length || !contract.requirements.every((requirement) => itemRegistry.has(requirement.itemId) &&
          Number.isSafeInteger(requirement.quantity) && requirement.quantity > 0)) {
        errors.push(`Invalid faction contract: ${contract.offerId}`)
      }
      ids.add(contract.offerId)
    }
    return errors
  }
}
