import { ContentRegistry } from '../domain/ContentRegistry'
import { FactionContractDefinition, FactionDefinition } from '../domain/Faction'
import { itemRegistry } from './items'
import { progressionDistricts, progressionLevels } from './progressionContent'

export const factionRegistry = new ContentRegistry<FactionDefinition>([
  new FactionDefinition(
    'scrap_syndicate',
    'Scrap Syndicate',
    'Salvage crews who turn abandoned districts into reliable supply lines.',
    [{ skillId: 'scavenging', level: 10 }],
    [
      { id: 'runner', name: 'Runner', requiredReputation: 0, completionCycleHours: 12 },
      { id: 'courier', name: 'Courier', requiredReputation: 300, completionCycleHours: 6 },
      { id: 'quartermaster', name: 'Quartermaster', requiredReputation: 750, completionCycleHours: 3 },
    ],
  ),
  new FactionDefinition(
    'deadlight_network',
    'Deadlight Network',
    'An underground information collective that trades intelligence for working components.',
    [{ skillId: 'streetwise', level: 15 }],
    [
      { id: 'contact', name: 'Contact', requiredReputation: 0, completionCycleHours: 12 },
      { id: 'fixer', name: 'Fixer', requiredReputation: 400, completionCycleHours: 6 },
      { id: 'archon', name: 'Archon', requiredReputation: 900, completionCycleHours: 3 },
    ],
  ),
])

export const factionContractRegistry = new ContentRegistry<FactionContractDefinition>([
  new FactionContractDefinition('scrap_wire_run', 'Wire Recovery', 'The Syndicate needs copper stock for district repairs.', 'scrap_syndicate', 0,
    [{ itemId: 'wire_bundle', quantity: 25 }], 180, 40),
  new FactionContractDefinition('scrap_circuit_cache', 'Circuit Cache', 'Supply reclaimed boards for a local fabrication ring.', 'scrap_syndicate', 1,
    [{ itemId: 'circuit', quantity: 12 }], 600, 90),
  new FactionContractDefinition('scrap_processor_lift', 'Processor Lift', 'Move rebuilt processors through a sealed Syndicate channel.', 'scrap_syndicate', 2,
    [{ itemId: 'processor', quantity: 6 }], 900, 180),
  new FactionContractDefinition('deadlight_data_drop', 'Encrypted Data Drop', 'The Network wants raw intelligence in exchange for PLS.', 'deadlight_network', 0,
    [{ itemId: 'encrypted_data', quantity: 8 }], 600, 55),
  new FactionContractDefinition('deadlight_chip_chain', 'Memory Chip Chain', 'Deliver logic chips for a distributed recon sweep.', 'deadlight_network', 1,
    [{ itemId: 'memory_chip', quantity: 20 }], 520, 100),
  new FactionContractDefinition('deadlight_control_batch', 'Control Assembly', 'High-tier contacts require complete control modules.', 'deadlight_network', 2,
    [{ itemId: 'control_module', quantity: 4 }], 2600, 220),
  ...progressionLevels.flatMap((_, tier) => {
    const minimumTier = tier < 3 ? 0 : tier < 6 ? 1 : 2
    const families = [
      { key: 'salvage', quantity: 16, reputation: 54, payoutPercent: 120 },
      { key: 'ore', quantity: 16, reputation: 54, payoutPercent: 120 },
      { key: 'data', quantity: 16, reputation: 54, payoutPercent: 120 },
      { key: 'culture', quantity: 16, reputation: 54, payoutPercent: 120 },
      { key: 'intel', quantity: 12, reputation: 56, payoutPercent: 200 },
      { key: 'alloy', quantity: 14, reputation: 56, payoutPercent: 130 },
      { key: 'ammo', quantity: 12, reputation: 58, payoutPercent: 310 },
      { key: 'circuit', quantity: 10, reputation: 60, payoutPercent: 145 },
      { key: 'energy', quantity: 8, reputation: 62, payoutPercent: 550 },
      { key: 'software', quantity: 8, reputation: 62, payoutPercent: 280 },
      { key: 'medicine', quantity: 12, reputation: 56, payoutPercent: 130 },
      { key: 'overclock', quantity: 10, reputation: 58, payoutPercent: 130 },
      { key: 'aegis', quantity: 10, reputation: 58, payoutPercent: 130 },
      ...['weapon_melee', 'weapon_ballistic', 'weapon_tech', 'weapon_energy_sword', 'armour', 'deck', 'implant', 'drone']
        .map((key) => ({ key, quantity: 4, reputation: 75, payoutPercent: 160 })),
      { key: 'workstation', quantity: 4, reputation: 75, payoutPercent: 225 },
    ]
    return ['scrap_syndicate', 'deadlight_network'].flatMap((factionId) => families.map((family) => {
      const itemId = `${family.key}_t${tier}`
      const item = itemRegistry.get(itemId)
      if (!item) throw new Error(`Missing faction contract item: ${itemId}`)
      return new FactionContractDefinition(
        `${factionId}_${family.key}_t${tier}`, `${item.name} Delivery`,
        `Deliver ${item.name} through the ${progressionDistricts[tier]} supply line.`,
        factionId, minimumTier, [{ itemId, quantity: family.quantity }],
        Math.ceil(item.baseValue * family.quantity * family.payoutPercent / 100), family.reputation + tier * 6,
      )
    }))
  }),
])

export const factions = Object.fromEntries(factionRegistry.all().map((faction) => [faction.id, faction]))
