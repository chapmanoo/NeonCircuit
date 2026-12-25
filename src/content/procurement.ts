import { itemRegistry } from './items'
import { factionContractRegistry } from './factions'
import { progressionActivities, progressionDistricts, progressionLevels } from './progressionContent'
import { MarketVisitActivity } from '../domain/MarketVisitActivity'

export type StockCategory = 'ordinary' | 'component' | 'supply' | 'equipment'
export type ContactRole = 'supplier' | 'quartermaster' | 'technician' | 'broker'
export type FrequencyBand = 'Common' | 'Uncommon' | 'Rare' | 'Very rare'

/** Market tuning. These are starting values, measured in `procurement.test.ts` rather than assumed. */
export const marketRules = {
  checkIntervalMs: 30_000,
  boardLimit: 10,
  petCardLimit: 3,
  arrivalMinMs: 180_000,
  arrivalMaxMs: 300_000,
  /** Longest slice of screen time one watch update may count, so background throttling cannot create catch-up arrivals. */
  maxWatchStepMs: 5_000,
  /** Chance per qualifying arrival check, in the home district, that an eligible pet offer appears. */
  petOfferChance: 0.02,
  /** Chance per completed paid check, in any district, of the shared passive companion. */
  passivePetChance: 0.00015,
  droughtThresholdChecks: 60,
  droughtRampChecks: 60,
  droughtChanceCeiling: 0.35,
  recentFindLimit: 8,
  ordinaryLifetimeMs: { flash: [480_000, 720_000], bulk: [600_000, 900_000], dealer: [720_000, 900_000], introduction: [720_000, 900_000] },
  /** Share of a district's valuable expected value given to each category. */
  valuableShare: { component: 0.3, supply: 0.3, equipment: 0.4 },
  /** Fixed PLS charge per check is this many PLS times the district's tier number (1-8). The average check is worth exactly this when fenced. */
  feePerTier: 12,
  /** Units of the ordinary item delivered by one paid check, as relative weights. */
  ordinaryQuantity: { sizes: [1, 2, 3, 4, 5], weights: [50, 30, 10, 5, 5] },
  checkExperienceShare: 0.5,
  kindMultiplier: { flash: 1.5, bulk: 1.35, dealer: 2, introduction: 1.7 },
  /** Cards must cost at least this multiple of the best faction payout per unit, so they cannot fund turn-in loops. */
  factionGuard: 1.1,
  connectionsForIntroduction: 2,
} as const

export const passivePetId = 'pocket_pangolin'

const districtIds = ['undercity', 'rust_district', 'neon_quarter', 'sprawl', 'corporate_sector', 'biotech_district', 'dead_grid', 'citadel'] as const

/** Home-district companions and their one-time card prices. */
export const districtPetOffers: Record<string, { petId: string; price: number }> = {
  undercity: { petId: 'gutter_rat', price: 12_000 },
  rust_district: { petId: 'rivet_beetle', price: 25_000 },
  neon_quarter: { petId: 'glimmer_gecko', price: 45_000 },
  sprawl: { petId: 'courier_raccoon', price: 70_000 },
  corporate_sector: { petId: 'proxy_owl', price: 100_000 },
  biotech_district: { petId: 'bloom_axolotl', price: 140_000 },
  dead_grid: { petId: 'static_moth', price: 190_000 },
  citadel: { petId: 'crown_fox', price: 250_000 },
}

export interface StockEntry {
  itemId: string
  quantity: number
  category: StockCategory
  /** Ordinary: relative weight within the ordinary pool. Valuable: probability per paid check before drought protection. */
  weight: number
}

export interface ContactDefinition {
  id: string
  name: string
  role: ContactRole
  description: string
  /** Paid checks in this district that establish the connection, or purchases from its market, whichever comes first. */
  checks: number
  purchases: number
}

export interface DistrictDefinition {
  id: string
  name: string
  tier: number
  level: number
  description: string
  activityId: string
  intervalMs: number
  fee: number
  experiencePerCheck: number
  ordinary: StockEntry[]
  valuable: StockEntry[]
  contacts: ContactDefinition[]
  petId: string
  petPrice: number
}

const districtText: { description: string; contacts: [string, string, string, string] }[] = [
  { description: 'Flooded service tunnels where salvage vendors trade out of the backs of dead vans.',
    contacts: ['Moth', 'Sister Valve', 'Tin Ana', 'Old Wick'] },
  { description: 'Foundry blocks where rusted gantries hide fixers who swap anything that has been smelted, welded or stolen.',
    contacts: ['Rusty Kade', 'Quartermaster Ozz', 'Gearwright Pim', 'Broker Hale'] },
  { description: 'Neon arcades and night stalls: loud, bright, and full of people who know what fell off which freighter.',
    contacts: ['Lumen Lou', 'Quartermaster Vee', 'Bright Dax', 'Broker Sable'] },
  { description: 'Sprawling stacked markets where every balcony is a counter and every stairwell a courier route.',
    contacts: ['Cart Mara', 'Quartermaster Bo', 'Wirehand Jun', 'Broker Reyes'] },
  { description: 'Glass concourses where procurement desks and compliance kiosks hide a thriving grey market.',
    contacts: ['Dock Agent Wen', 'Procurement Lead Ames', 'Kiosk Tech Orlo', 'Broker Castellan'] },
  { description: 'Humid lab arcades where splice clinics and vat houses sell what their licences never mention.',
    contacts: ['Vat-hand Ilse', 'Clinic Steward Sorrel', 'Splice Tech Beck', 'Broker Mirren'] },
  { description: 'A dead power grid where scavenger guilds barter by candlelight over buried reactor halls.',
    contacts: ['Scrapper Dov', 'Grid Warden Kest', 'Hollow Tech Ro', 'Broker Nyx'] },
  { description: 'The Citadel concourse: hushed, tiered galleries where every transaction is witnessed and nothing is free.',
    contacts: ['Gate Steward Isolde', 'Armoury Clerk Venn', 'Artificer Soren', 'Broker Lucan'] },
]

const contactRoles: { role: ContactRole; label: string; description: string; checks: number; purchases: number }[] = [
  { role: 'supplier', label: 'Street supplier', description: 'Bulk raw materials and basic stock.', checks: 0, purchases: 0 },
  { role: 'quartermaster', label: 'Quartermaster', description: 'Field medical supplies and combat stims.', checks: 25, purchases: 3 },
  { role: 'technician', label: 'Back-alley technician', description: 'Finished gear: weapons, armour, decks, implants and drones.', checks: 100, purchases: 8 },
  { role: 'broker', label: 'Specialist broker', description: 'Components and larger, less common purchases.', checks: 250, purchases: 15 },
]

const ordinaryKeys = ['salvage', 'ore', 'data', 'culture', 'intel', 'ammo', 'energy', 'alloy'] as const
const componentKeys = ['circuit', 'software'] as const
const supplyKeys = ['medicine', 'overclock', 'aegis'] as const
const equipmentKeys = ['weapon_melee', 'weapon_ballistic', 'weapon_tech', 'weapon_energy_sword', 'armour', 'deck', 'implant', 'drone', 'workstation'] as const

/** Goods that predate the tiered chains, assigned to a district deliberately rather than by name. */
const legacyStock: Record<number, Partial<Record<StockCategory, string[]>>> = {
  0: { ordinary: ['scrap_metal', 'wire_bundle', 'alloy_ingot'], component: ['memory_chip', 'circuit'], equipment: ['salvage_tool'] },
  1: { component: ['encrypted_data', 'tempered_alloy', 'processor'], equipment: ['soldering_rig'] },
  2: { component: ['control_module'], equipment: ['precision_tool'] },
}

/** Items intentionally absent from every district pool. */
export const excludedMarketItems: readonly string[] = []

const quantityFor: Record<StockCategory, number> = { ordinary: 1, component: 2, supply: 3, equipment: 1 }

/** Best faction turn-in payout per fence value, floored at 1. */
export function factionPayoutRatio(itemId: string): number {
  const value = itemRegistry.get(itemId)?.baseValue ?? 0
  if (value <= 0) return 1
  return factionContractRegistry.all().reduce((best, contract) => {
    const requirement = contract.requirements.find((entry) => entry.itemId === itemId)
    return requirement ? Math.max(best, contract.currencyReward / (requirement.quantity * value)) : best
  }, 1)
}

const worth = (itemId: string) => itemRegistry.get(itemId)!.baseValue * factionPayoutRatio(itemId)

function buildStock(tier: number, fee: number): { ordinary: StockEntry[]; valuable: StockEntry[] } {
  const categories: Record<StockCategory, string[]> = {
    ordinary: ordinaryKeys.map((key) => `${key}_t${tier}`),
    component: componentKeys.map((key) => `${key}_t${tier}`),
    supply: supplyKeys.map((key) => `${key}_t${tier}`),
    equipment: equipmentKeys.map((key) => `${key}_t${tier}`),
  }
  for (const [category, ids] of Object.entries(legacyStock[tier] ?? {})) categories[category as StockCategory].push(...ids)
  for (const ids of Object.values(categories)) {
    for (const id of ids) if (!itemRegistry.has(id)) throw new Error(`Missing market stock item: ${id}`)
  }
  const ordinaryIds = categories.ordinary.filter((id) => !excludedMarketItems.includes(id))
  /** Ordinary weights fall with the square of worth, so common goods dominate and richer goods stay occasional. */
  const ordinary = ordinaryIds.map((itemId): StockEntry => ({ itemId, quantity: 1, category: 'ordinary', weight: 1 / worth(itemId) ** 2 }))
  /** Break-even design: the average paid check is worth exactly the fee when fenced, so the valuable pool receives whatever the ordinary delivery leaves. */
  const ordinaryWeight = ordinary.reduce((sum, entry) => sum + entry.weight, 0)
  const ordinaryFence = ordinary.reduce((sum, entry) =>
    sum + entry.weight / ordinaryWeight * itemRegistry.get(entry.itemId)!.baseValue, 0) * meanOrdinaryQuantity()
  const valuableCategories = (['component', 'supply', 'equipment'] as const).map((category) => ({
    category, ids: categories[category].filter((id) => !excludedMarketItems.includes(id)),
  }))
  // Fenced value of the valuable pool per unit of expected worth, so the total can be solved for.
  const fencePerWorth = valuableCategories.reduce((sum, { category, ids }) => sum + ids.reduce((inner, itemId) =>
    inner + marketRules.valuableShare[category] / ids.length * itemRegistry.get(itemId)!.baseValue / worth(itemId), 0), 0)
  const valuableValue = Math.max(0, fee - ordinaryFence) / fencePerWorth
  const valuable = valuableCategories.flatMap(({ category, ids }) => ids.map((itemId): StockEntry => ({
    itemId, category, quantity: quantityFor[category],
    weight: valuableValue * marketRules.valuableShare[category] / ids.length / (worth(itemId) * quantityFor[category]),
  })))
  return { ordinary, valuable }
}

const ore = (tier: number) => progressionActivities.find((activity) => activity.id === `extract_ore_t${tier}`)!

export const districts: DistrictDefinition[] = progressionLevels.map((level, tier) => {
  const id = districtIds[tier]
  const fee = marketRules.feePerTier * (tier + 1)
  const reference = ore(tier)
  const { ordinary, valuable } = buildStock(tier, fee)
  const text = districtText[tier]
  const pet = districtPetOffers[id]
  return {
    id, name: progressionDistricts[tier], tier, level, description: text.description,
    activityId: `visit_market_t${tier}`, intervalMs: marketRules.checkIntervalMs, fee,
    experiencePerCheck: Math.max(1, Math.round(reference.experience * marketRules.checkIntervalMs / reference.durationMs * marketRules.checkExperienceShare)),
    ordinary, valuable,
    contacts: contactRoles.map((role, index) => ({
      id: `${id}:${role.role}`, name: text.contacts[index], role: role.role, description: `${role.label}. ${role.description}`,
      checks: role.checks, purchases: role.purchases,
    })),
    petId: pet.petId, petPrice: pet.price,
  }
})

export const districtById = (id: string): DistrictDefinition | undefined => districts.find((district) => district.id === id)
export const districtByActivityId = (activityId: string): DistrictDefinition | undefined => districts.find((district) => district.activityId === activityId)

export const marketVisitActivities = districts.map((district) => new MarketVisitActivity(
  district.activityId, `${district.name} Market Visit`,
  `Pay fixed local sourcing costs and let the ${district.name} contacts find stock for you. ${district.description}`,
  district.id, district.level, district.intervalMs, district.experiencePerCheck, 3, district.fee,
))

/** Probability that one paid check finds a valuable item, before drought protection. */
export const valuableChance = (district: DistrictDefinition): number =>
  district.valuable.reduce((sum, entry) => sum + entry.weight, 0)

/** Valuable-find chance after `drought` consecutive checks without one. */
export function protectedValuableChance(district: DistrictDefinition, drought: number): number {
  const base = valuableChance(district)
  const progress = Math.min(1, Math.max(0, drought - marketRules.droughtThresholdChecks) / marketRules.droughtRampChecks)
  return base + (Math.max(base, marketRules.droughtChanceCeiling) - base) * progress
}

export interface PoolEntry {
  itemId: string
  quantity: number
  category: StockCategory
  /** Probability per paid check, before drought protection. */
  chance: number
  band: FrequencyBand
  /** Average paid checks per find of this item. */
  checksPerFind: number
}

export function frequencyBand(chance: number): FrequencyBand {
  return chance >= 0.05 ? 'Common' : chance >= 0.01 ? 'Uncommon' : chance >= 0.002 ? 'Rare' : 'Very rare'
}

/** Complete local pool with per-check probabilities. Every paid check also delivers one ordinary item. */
export function districtPool(district: DistrictDefinition): PoolEntry[] {
  const ordinaryTotal = district.ordinary.reduce((sum, entry) => sum + entry.weight, 0)
  return [
    ...district.ordinary.map((entry) => ({ entry, chance: entry.weight / ordinaryTotal })),
    ...district.valuable.map((entry) => ({ entry, chance: entry.weight })),
  ].map(({ entry, chance }) => ({
    itemId: entry.itemId, quantity: entry.quantity, category: entry.category, chance,
    band: frequencyBand(chance), checksPerFind: 1 / chance,
  }))
}

export interface DistrictExpectation {
  /** Fence value of the average paid check's items. */
  fenceValue: number
  /** Best faction turn-in value of the same items. */
  turnInValue: number
  valuableChance: number
}

/** Average units delivered by the ordinary item of one paid check. */
export function meanOrdinaryQuantity(): number {
  const { sizes, weights } = marketRules.ordinaryQuantity
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return sizes.reduce((sum, size, index) => sum + size * weights[index], 0) / total
}

/** Maps a uniform roll to the number of units in the ordinary delivery. */
export function rollOrdinaryQuantity(roll: number): number {
  const { sizes, weights } = marketRules.ordinaryQuantity
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  let remaining = roll * total
  for (const [index, size] of sizes.entries()) {
    remaining -= weights[index]
    if (remaining < 0) return size
  }
  return sizes[sizes.length - 1]
}

export function districtExpectation(district: DistrictDefinition): DistrictExpectation {
  const ordinaryTotal = district.ordinary.reduce((sum, entry) => sum + entry.weight, 0)
  const sum = (entries: StockEntry[], probability: (entry: StockEntry) => number, unit: (itemId: string) => number, scale = 1) =>
    entries.reduce((total, entry) => total + probability(entry) * entry.quantity * scale * unit(entry.itemId), 0)
  const value = (itemId: string) => itemRegistry.get(itemId)!.baseValue
  const ordinaryProbability = (entry: StockEntry) => entry.weight / ordinaryTotal
  const valuableProbability = (entry: StockEntry) => entry.weight
  const units = meanOrdinaryQuantity()
  return {
    fenceValue: sum(district.ordinary, ordinaryProbability, value, units) + sum(district.valuable, valuableProbability, value),
    turnInValue: sum(district.ordinary, ordinaryProbability, worth, units) + sum(district.valuable, valuableProbability, worth),
    valuableChance: valuableChance(district),
  }
}

/** Whether an item can appear on a card at the given multiplier without beating its best faction turn-in. */
export function cardEligible(itemId: string, multiplier: number): boolean {
  return multiplier >= factionPayoutRatio(itemId) * marketRules.factionGuard
}
