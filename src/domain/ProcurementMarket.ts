import { itemRegistry } from '../content/items'
import { petRegistry } from '../content/pets'
import {
  cardEligible, districtById, districtByActivityId, districts, marketRules, passivePetId, protectedValuableChance, rollOrdinaryQuantity,
} from '../content/procurement'
import type { ContactDefinition, DistrictDefinition, StockEntry } from '../content/procurement'
import { MarketVisitActivity } from './MarketVisitActivity'
import { Inventory } from './Inventory'
import { PerformanceTracker } from './PerformanceTracker'
import { PetCollection } from './PetCollection'
import type { PetCatalogue } from './PetCollection'
import { QuestJournal } from './QuestJournal'
import { SkillProgression } from './SkillProgression'
import type { RequirementCheck } from './ActivityRequirements'
import type {
  ActionReward, CommandResult, MarketDistrictProgress, MarketFind, MarketOffer, MarketOfferKind, PlayerState,
  ProcurementState, Rng, SimulationSummary,
} from '../engine/types'
import { currency } from '../content/currency'

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const count = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
const offerKinds: readonly MarketOfferKind[] = ['flash', 'bulk', 'dealer', 'introduction', 'pet']
const contactIds = new Set(districts.flatMap((district) => district.contacts.map((contact) => contact.id)))
const kindExperience = { flash: 3, bulk: 3.5, dealer: 4, introduction: 3.5 } as const
type OrdinaryKind = Exclude<MarketOfferKind, 'pet'>

export function initialProcurementState(): ProcurementState {
  return {
    districtId: districts[0].id, districts: {}, contacts: [], offers: [], offerSequence: 0,
    arrivalProgressMs: 0, nextArrivalMs: marketRules.arrivalMinMs, recentFinds: [],
  }
}

function pickWeighted<T extends { weight: number }>(entries: readonly T[], rng: Rng): T {
  const total = entries.reduce((sum, entry) => sum + entry.weight, 0)
  let roll = rng() * total
  for (const entry of entries) {
    roll -= entry.weight
    if (roll < 0) return entry
  }
  return entries[entries.length - 1]
}

const between = (range: readonly [number, number], rng: Rng) => Math.round(range[0] + rng() * (range[1] - range[0]))

/** Owns market progress, paid checks, contacts and flash-sale cards. Time and randomness are always injected. */
export class ProcurementMarket {
  private readonly state: PlayerState
  private readonly catalogue: PetCatalogue

  private readonly fallback = initialProcurementState()

  constructor(state: PlayerState, catalogue: PetCatalogue = petRegistry) {
    this.state = state
    this.catalogue = catalogue
  }

  /** Reads never write to the save; commands call `own()` before changing anything. */
  get data(): ProcurementState {
    return this.state.procurement ?? this.fallback
  }

  private own(): ProcurementState {
    return this.state.procurement ??= this.fallback
  }

  get level(): number {
    return this.state.skills.procurement?.level ?? 1
  }

  isUnlocked(district: DistrictDefinition): boolean {
    return this.level >= district.level
  }

  /** The district the operator is standing in; travel is always an explicit choice. */
  get current(): DistrictDefinition {
    return districtById(this.data.districtId) ?? districts[0]
  }

  /** The district of the running visit, if the operator is actively visiting one. */
  get visited(): DistrictDefinition | undefined {
    const activeId = this.state.activeActivityId
    return activeId ? districtByActivityId(activeId) : undefined
  }

  progress(districtId: string): MarketDistrictProgress {
    return this.data.districts[districtId] ?? { checks: 0, purchases: 0, drought: 0 }
  }

  isEstablished(contact: ContactDefinition): boolean {
    const district = districtById(contact.id.split(':')[0])
    if (contact.role === 'supplier') return !!district && this.isUnlocked(district)
    return this.data.contacts.includes(contact.id)
  }

  /** Fraction of the way to the next specialist contact, for display. */
  connectionProgress(district: DistrictDefinition): { next?: ContactDefinition; fraction: number } {
    const next = district.contacts.find((contact) => !this.isEstablished(contact))
    if (!next) return { fraction: 1 }
    const progress = this.progress(district.id)
    return { next, fraction: Math.min(1, Math.max(progress.checks / next.checks, progress.purchases / next.purchases)) }
  }

  travel(districtId: string): CommandResult {
    const district = districtById(districtId)
    if (!district) return { success: false, message: 'That district is not on the city map.' }
    if (!this.isUnlocked(district)) return { success: false, message: `${district.name} opens at Procurement level ${district.level}.` }
    if (district.id === this.data.districtId) return { success: true, message: `You are already in ${district.name}.` }
    this.own()
    const interrupted = this.visited
    if (interrupted) {
      this.state.activeActivityId = null
      this.state.activityStopReason = 'manual'
      delete this.state.activityActionsRemaining
      this.state.activityProgressMs = 0
    }
    this.data.districtId = district.id
    return { success: true, message: `Travelled to ${district.name}.${interrupted ? ' Your visit ended; unpaid progress towards the next check was discarded.' : ''}` }
  }

  /** Aligns the selected district with a visit that is being started, including from a contract lead. */
  beginVisit(activity: MarketVisitActivity): void {
    this.own().districtId = activity.districtId
  }

  private room(district: DistrictDefinition): boolean {
    const inventory = new Inventory(this.state)
    return district.ordinary.some((entry) => inventory.canAdd(entry.itemId, entry.quantity))
  }

  /** Pre-flight check for a paid check, before anything is charged. */
  checkVisit(activity: MarketVisitActivity): RequirementCheck {
    const district = districtById(activity.districtId)!
    const pending = this.data.pending
    if (pending && !new Inventory(this.state).canExchange([], pending.items)) {
      return { reason: 'inventory-full', message: `${district.name} sourcing paused: a paid result is waiting for stash space. Clear room and visit again; nothing more is charged until it is delivered.` }
    }
    if (this.state.credits < activity.currencyCost) {
      return { reason: 'resources-depleted', message: `${district.name} sourcing needs ${activity.currencyCost} ${currency.symbol} per check and your wallet is dry.` }
    }
    if (!pending && !this.room(district)) {
      return { reason: 'inventory-full', message: `${district.name} sourcing paused: your stash has no room for local goods. Nothing was charged.` }
    }
    return { reason: 'none', message: null }
  }

  /** Delivers a held paid result when it now fits; returns false while it is still blocked. */
  deliverPending(summary: SimulationSummary, journal: QuestJournal): boolean {
    const pending = this.data.pending
    if (!pending) return true
    if (!new Inventory(this.state).exchange([], pending.items)) return false
    this.record(pending.items, summary, journal)
    delete this.data.pending
    return true
  }

  private record(items: readonly ActionReward[], summary: SimulationSummary, journal: QuestJournal): void {
    for (const { itemId, quantity } of items) {
      journal.acquire(itemId, quantity)
      summary.itemsAcquired[itemId] = (summary.itemsAcquired[itemId] ?? 0) + quantity
    }
  }

  private remember(find: MarketFind): void {
    this.data.recentFinds = [find, ...this.data.recentFinds].slice(0, marketRules.recentFindLimit)
  }

  /**
   * Resolves one paid check whose fee and XP are charged by the caller: a guaranteed ordinary item, an optional
   * valuable find and an optional passive companion. A result that cannot be stored is held, never rerolled.
   */
  completeCheck(district: DistrictDefinition, now: number, rng: Rng, summary: SimulationSummary, journal: QuestJournal): void {
    this.own()
    const progress = this.data.districts[district.id] ??= { checks: 0, purchases: 0, drought: 0 }
    progress.checks += 1
    const ordinary = pickWeighted(district.ordinary, rng)
    const quantity = ordinary.quantity * rollOrdinaryQuantity(rng())
    const items: ActionReward[] = [{ itemId: ordinary.itemId, quantity }]
    this.remember({ districtId: district.id, itemId: ordinary.itemId, quantity, valuable: false, at: now })
    let valuable: StockEntry | undefined
    if (rng() < protectedValuableChance(district, progress.drought)) {
      valuable = pickWeighted(district.valuable, rng)
      items.push({ itemId: valuable.itemId, quantity: valuable.quantity })
      this.remember({ districtId: district.id, itemId: valuable.itemId, quantity: valuable.quantity, valuable: true, at: now })
    }
    progress.drought = valuable ? 0 : progress.drought + 1
    summary.marketChecks = (summary.marketChecks ?? 0) + 1
    if (new Inventory(this.state).exchange([], items)) this.record(items, summary, journal)
    else this.data.pending = { districtId: district.id, items }
    this.rollPassivePet(now, rng, summary)
    this.establishContacts(district, summary)
  }

  private rollPassivePet(now: number, rng: Rng, summary: SimulationSummary): void {
    const pets = new PetCollection(this.state, this.catalogue)
    if (!this.catalogue.get(passivePetId) || pets.isOwned(passivePetId)) return
    if (rng() < marketRules.passivePetChance && pets.acquire(passivePetId, now)) {
      summary.petsAcquired ??= []
      summary.petsAcquired.push(passivePetId)
    }
  }

  private establishContacts(district: DistrictDefinition, summary?: SimulationSummary): string[] {
    const progress = this.progress(district.id)
    const established: string[] = []
    for (const contact of district.contacts) {
      if (this.isEstablished(contact)) continue
      if (progress.checks >= contact.checks || progress.purchases >= contact.purchases) {
        this.data.contacts.push(contact.id)
        established.push(contact.name)
      }
    }
    if (summary && established.length) summary.contactsEstablished = [...(summary.contactsEstablished ?? []), ...established]
    return established
  }

  /** Removes expired ordinary cards. Pet cards have no expiry. */
  expire(now: number): number {
    const before = this.data.offers.length
    if (!before) return 0
    this.own()
    this.data.offers = this.data.offers.filter((offer) => offer.expiresAt === undefined || offer.expiresAt > now)
    return before - this.data.offers.length
  }

  private petCards(): number {
    return this.data.offers.filter((offer) => offer.kind === 'pet').length
  }

  /**
   * Counts qualifying market-screen time. The caller owns the visibility and open-screen conditions; this only
   * accepts time while a visit is running and never banks more than one arrival.
   */
  watch(elapsedMs: number, now: number, rng: Rng): MarketOffer[] {
    const district = this.visited
    if (!district || !this.isUnlocked(district) || !Number.isFinite(elapsedMs) || elapsedMs <= 0) return []
    this.own()
    this.expire(now)
    this.data.arrivalProgressMs += Math.min(elapsedMs, marketRules.maxWatchStepMs)
    if (this.data.arrivalProgressMs < this.data.nextArrivalMs) return []
    this.data.arrivalProgressMs = 0
    this.data.nextArrivalMs = between([marketRules.arrivalMinMs, marketRules.arrivalMaxMs], rng)
    const created: MarketOffer[] = []
    const petOffer = this.rollPetOffer(district, now, rng)
    if (petOffer) created.push(petOffer)
    const batch = rng() < 0.25 ? 2 : 1
    for (let index = 0; index < batch; index++) {
      const offer = this.rollOrdinaryOffer(district, now, rng)
      if (offer) created.push(offer)
    }
    return created
  }

  /** Whether the district's own companion may currently appear. Independent of every drought counter. */
  petOfferEligible(district: DistrictDefinition): boolean {
    const pet = this.catalogue.get(district.petId)
    if (!pet) return false
    const next = districts[district.tier + 1]
    if (next && this.level < next.level) return false
    if (!next && !this.isUnlocked(district)) return false
    const pets = new PetCollection(this.state, this.catalogue)
    return !pets.isOwned(pet.id) && !this.data.offers.some((offer) => offer.reward.type === 'pet' && offer.reward.petId === pet.id)
  }

  private rollPetOffer(district: DistrictDefinition, now: number, rng: Rng): MarketOffer | undefined {
    if (this.data.offers.length >= marketRules.boardLimit || this.petCards() >= marketRules.petCardLimit) return undefined
    if (!this.petOfferEligible(district)) return undefined
    if (rng() >= marketRules.petOfferChance) return undefined
    return this.publish({
      districtId: district.id, contactId: district.contacts[0].id, kind: 'pet',
      reward: { type: 'pet', petId: district.petId }, price: district.petPrice, experience: 0, createdAt: now,
    })
  }

  private publish(offer: Omit<MarketOffer, 'id'>): MarketOffer {
    this.data.offerSequence += 1
    const created: MarketOffer = { id: `offer_${this.data.offerSequence}`, ...offer }
    this.data.offers.push(created)
    return created
  }

  private candidates(district: DistrictDefinition, contact: ContactDefinition): { entry: StockEntry; kind: OrdinaryKind; quantity: number }[] {
    const unit = 5 * (district.tier + 1)
    const value = (id: string) => itemRegistry.get(id)!.baseValue
    const eligible = (entry: StockEntry, kind: OrdinaryKind) => cardEligible(entry.itemId, marketRules.kindMultiplier[kind])
    switch (contact.role) {
      case 'supplier':
        return district.ordinary.flatMap((entry) => {
          const flash = Math.min(4, Math.max(1, Math.round(4 * unit / value(entry.itemId))))
          const bulk = Math.min(12, Math.max(3, Math.round(12 * unit / value(entry.itemId))))
          return [
            ...(eligible(entry, 'flash') ? [{ entry, kind: 'flash' as const, quantity: flash }] : []),
            ...(eligible(entry, 'bulk') ? [{ entry, kind: 'bulk' as const, quantity: bulk }] : []),
          ]
        })
      case 'quartermaster':
        return district.valuable.filter((entry) => entry.category === 'supply' && eligible(entry, 'flash'))
          .map((entry) => ({ entry, kind: 'flash' as const, quantity: entry.quantity }))
      case 'technician':
        return district.valuable.filter((entry) => entry.category === 'equipment' && eligible(entry, 'dealer'))
          .map((entry) => ({ entry, kind: 'dealer' as const, quantity: entry.quantity }))
      case 'broker':
        return district.valuable.filter((entry) => entry.category === 'component' && eligible(entry, 'introduction'))
          .map((entry) => ({ entry, kind: 'introduction' as const, quantity: entry.quantity }))
    }
  }

  private rollOrdinaryOffer(district: DistrictDefinition, now: number, rng: Rng): MarketOffer | undefined {
    if (this.data.offers.length >= marketRules.boardLimit) return undefined
    const contacts = district.contacts.filter((contact) => this.isEstablished(contact) && this.candidates(district, contact).length)
    if (!contacts.length) return undefined
    const contact = contacts[Math.floor(rng() * contacts.length)]
    const options = this.candidates(district, contact)
    const choice = options[Math.floor(rng() * options.length)]
    const kind = choice.kind
    const price = Math.ceil(itemRegistry.get(choice.entry.itemId)!.baseValue * choice.quantity * marketRules.kindMultiplier[kind])
    const experience = Math.round(district.experiencePerCheck *
      Math.min(10, kindExperience[kind] + 1.5 * Math.sqrt(price / district.fee)))
    const lifetime = between(marketRules.ordinaryLifetimeMs[kind], rng)
    return this.publish({
      districtId: district.id, contactId: contact.id, kind,
      reward: { type: 'item', itemId: choice.entry.itemId, quantity: choice.quantity },
      price, experience, createdAt: now, expiresAt: now + lifetime,
    })
  }

  /** Marks the one-time board explanation as read. */
  explainBoard(): void {
    this.own().marketBoardExplained = true
  }

  dismiss(offerId: string): CommandResult {
    const index = this.data.offers.findIndex((offer) => offer.id === offerId)
    if (index < 0) return { success: false, message: 'That offer is no longer on the board.' }
    this.own().offers.splice(index, 1)
    return { success: true, message: 'Offer dismissed.' }
  }

  /** One validated transaction: nothing is charged or granted unless every check passes. */
  buy(offerId: string, now: number): CommandResult {
    this.expire(now)
    const offer = this.data.offers.find((entry) => entry.id === offerId)
    if (!offer) return { success: false, message: 'That offer expired or was already taken.' }
    this.own()
    const district = districtById(offer.districtId)!
    if (this.data.districtId !== offer.districtId) {
      return { success: false, message: `Travel to ${district.name} to buy this offer.` }
    }
    if (this.state.credits < offer.price) {
      return { success: false, message: `That offer costs ${offer.price.toLocaleString()} ${currency.symbol}; your wallet is short.` }
    }
    const reward = offer.reward
    if (reward.type === 'pet') {
      const pets = new PetCollection(this.state, this.catalogue)
      const pet = this.catalogue.get(reward.petId)
      if (!pet || pets.isOwned(pet.id)) {
        this.data.offers = this.data.offers.filter((entry) => entry.id !== offer.id)
        return { success: false, message: 'That companion is already in your menagerie.' }
      }
      this.state.credits -= offer.price
      new PerformanceTracker(this.state).add('currencySpent', 'Market', offer.price)
      pets.acquire(pet.id, now)
      this.data.offers = this.data.offers.filter((entry) => !(entry.reward.type === 'pet' && entry.reward.petId === pet.id))
      this.touch(district.id).purchases += 1
      this.establishContacts(district)
      return { success: true, message: `Bought ${pet.name} for ${offer.price.toLocaleString()} ${currency.symbol}.` }
    }
    const inventory = new Inventory(this.state)
    if (!inventory.canAdd(reward.itemId, reward.quantity)) return { success: false, message: 'Your stash has no room for that purchase. Nothing was charged.' }
    this.state.credits -= offer.price
    new PerformanceTracker(this.state).add('currencySpent', 'Market', offer.price)
    inventory.add(reward.itemId, reward.quantity)
    new QuestJournal(this.state).acquire(reward.itemId, reward.quantity)
    const levelsBefore = this.level
    new SkillProgression(this.state).addExperience('procurement', offer.experience)
    const summary: SimulationSummary = { elapsedMs: 0, simulatedMs: 0, actionsCompleted: 0, experienceGained: 0, currencyGained: 0, currencySpent: 0,
      itemsAcquired: {}, itemsConsumed: {}, interruption: 'none', interruptionMessage: null }
    new PetCollection(this.state, this.catalogue).awardPlayerExperience(offer.experience, summary, now)
    this.touch(district.id).purchases += offer.kind === 'introduction' ? marketRules.connectionsForIntroduction : 1
    this.data.offers = this.data.offers.filter((entry) => entry.id !== offer.id)
    const contacts = this.establishContacts(district)
    const levelled = this.level > levelsBefore ? ` Procurement reached level ${this.level}.` : ''
    const introduced = contacts.length ? ` ${contacts.join(', ')} now ${contacts.length === 1 ? 'knows' : 'know'} your name.` : ''
    return { success: true, message: `Bought ${reward.quantity.toLocaleString()} ${itemRegistry.get(reward.itemId)!.name} for ${offer.price.toLocaleString()} ${currency.symbol} (+${offer.experience} Procurement XP).${levelled}${introduced}` }
  }

  private touch(districtId: string): MarketDistrictProgress {
    return this.own().districts[districtId] ??= { checks: 0, purchases: 0, drought: 0 }
  }

  /** Validates and clones saved market state; `owned` lets stale companion cards be dropped after a restore. */
  static restore(saved: unknown, ownedPetIds: readonly string[] = [], catalogue: PetCatalogue = petRegistry): ProcurementState | undefined {
    if (saved === undefined) return undefined
    const fail = (): never => { throw new Error('Invalid saved Procurement market') }
    if (!isRecord(saved) || typeof saved.districtId !== 'string' || !districtById(saved.districtId) ||
      !isRecord(saved.districts) || !Array.isArray(saved.contacts) || !Array.isArray(saved.offers) ||
      !count(saved.offerSequence) || typeof saved.arrivalProgressMs !== 'number' || !Number.isFinite(saved.arrivalProgressMs) || saved.arrivalProgressMs < 0 ||
      typeof saved.nextArrivalMs !== 'number' || !Number.isFinite(saved.nextArrivalMs) ||
      saved.nextArrivalMs < marketRules.arrivalMinMs || saved.nextArrivalMs > marketRules.arrivalMaxMs ||
      !Array.isArray(saved.recentFinds) || saved.recentFinds.length > marketRules.recentFindLimit ||
      (saved.migrationNotice !== undefined && typeof saved.migrationNotice !== 'string') ||
      (saved.marketBoardExplained !== undefined && typeof saved.marketBoardExplained !== 'boolean')) return fail()
    const progress: Record<string, MarketDistrictProgress> = {}
    for (const [id, entry] of Object.entries(saved.districts)) {
      if (!districtById(id) || !isRecord(entry) || !count(entry.checks) || !count(entry.purchases) || !count(entry.drought)) return fail()
      progress[id] = { checks: entry.checks, purchases: entry.purchases, drought: entry.drought }
    }
    const specialist = (id: unknown): id is string => typeof id === 'string' && contactIds.has(id) && !id.endsWith(':supplier')
    if (saved.contacts.some((id) => !specialist(id)) || new Set(saved.contacts).size !== saved.contacts.length) return fail()
    const offers: MarketOffer[] = []
    const seen = new Set<string>()
    const livePets = new Set<string>()
    for (const raw of saved.offers as unknown[]) {
      if (!isRecord(raw) || typeof raw.id !== 'string' || seen.has(raw.id) || typeof raw.districtId !== 'string' ||
        !districtById(raw.districtId) || typeof raw.contactId !== 'string' || !contactIds.has(raw.contactId) ||
        !raw.contactId.startsWith(`${raw.districtId}:`) || !offerKinds.includes(raw.kind as MarketOfferKind) ||
        !isRecord(raw.reward) || !count(raw.price) || raw.price < 1 || !count(raw.experience) ||
        typeof raw.createdAt !== 'number' || !Number.isFinite(raw.createdAt)) return fail()
      const kind = raw.kind as MarketOfferKind
      seen.add(raw.id)
      const offer: MarketOffer = {
        id: raw.id, districtId: raw.districtId, contactId: raw.contactId, kind, price: raw.price,
        experience: raw.experience, createdAt: raw.createdAt, reward: { type: 'item', itemId: '', quantity: 0 },
      }
      if (kind === 'pet') {
        const reward = raw.reward
        const pet = typeof reward.petId === 'string' ? catalogue.get(reward.petId) : undefined
        if (reward.type !== 'pet' || !pet || pet.marketSource?.kind !== 'district-offer' || pet.marketSource.districtId !== raw.districtId ||
          raw.expiresAt !== undefined || livePets.has(pet.id)) return fail()
        offer.reward = { type: 'pet', petId: pet.id }
        livePets.add(pet.id)
        if (ownedPetIds.includes(pet.id)) continue
      } else {
        const reward = raw.reward
        if (reward.type !== 'item' || typeof reward.itemId !== 'string' || !itemRegistry.has(reward.itemId) ||
          !count(reward.quantity) || reward.quantity < 1 || typeof raw.expiresAt !== 'number' || !Number.isFinite(raw.expiresAt)) return fail()
        offer.reward = { type: 'item', itemId: reward.itemId, quantity: reward.quantity }
        offer.expiresAt = raw.expiresAt
      }
      offers.push(offer)
    }
    if (offers.length > marketRules.boardLimit || offers.filter((offer) => offer.kind === 'pet').length > marketRules.petCardLimit ||
      saved.offerSequence < seen.size) return fail()
    let pending: ProcurementState['pending']
    if (saved.pending !== undefined) {
      const entry = saved.pending
      if (!isRecord(entry) || typeof entry.districtId !== 'string' || !districtById(entry.districtId) || !Array.isArray(entry.items) ||
        !entry.items.length || entry.items.some((item: unknown) => !isRecord(item) || typeof item.itemId !== 'string' ||
          !itemRegistry.has(item.itemId) || !count(item.quantity) || item.quantity < 1)) return fail()
      pending = { districtId: entry.districtId, items: (entry.items as ActionReward[]).map(({ itemId, quantity }) => ({ itemId, quantity })) }
    }
    const recentFinds = (saved.recentFinds as unknown[]).map((raw): MarketFind => {
      if (!isRecord(raw) || typeof raw.districtId !== 'string' || !districtById(raw.districtId) || typeof raw.itemId !== 'string' ||
        !itemRegistry.has(raw.itemId) || !count(raw.quantity) || typeof raw.valuable !== 'boolean' ||
        typeof raw.at !== 'number' || !Number.isFinite(raw.at)) return fail()
      return { districtId: raw.districtId, itemId: raw.itemId, quantity: raw.quantity, valuable: raw.valuable, at: raw.at }
    })
    return {
      districtId: saved.districtId, districts: progress, contacts: [...saved.contacts as string[]], offers,
      offerSequence: saved.offerSequence, arrivalProgressMs: saved.arrivalProgressMs, nextArrivalMs: saved.nextArrivalMs,
      ...(pending ? { pending } : {}), recentFinds,
      ...(saved.migrationNotice !== undefined ? { migrationNotice: saved.migrationNotice } : {}),
      ...(saved.marketBoardExplained !== undefined ? { marketBoardExplained: saved.marketBoardExplained } : {}),
    }
  }
}
