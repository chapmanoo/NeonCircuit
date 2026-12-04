import { ActivityDefinition } from '../domain/Activity'
import type { ActivityCosts, RewardDrop } from '../domain/Activity'
import { EquipmentItem } from '../domain/EquipmentItem'
import type { EquipmentSlot } from '../domain/EquipmentItem'
import type { WeaponProfile } from '../domain/EquipmentItem'
import { HealingItem } from '../domain/HealingItem'
import { Item } from '../domain/Item'
import { PharmaceuticalItem } from '../domain/PharmaceuticalItem'
import { SupplierPricing } from '../domain/Market'

export const progressionLevels = [1, 10, 25, 40, 55, 70, 85, 99] as const
export const progressionItems: Item[] = []
export const progressionActivities: ActivityDefinition[] = []

const stack = (itemId: string, quantity = 1): RewardDrop => ({ itemId, quantity })
export const progressionDistricts = ['Undercity', 'Rust District', 'Neon Quarter', 'Sprawl', 'Corporate Sector', 'Biotech District', 'Dead Grid', 'Citadel']
const districts = progressionDistricts
const ores = ['Ferrite Ore', 'Titanium Ore', 'Cobalt Ore', 'Tungsten Ore', 'Iridium Ore', 'Bioalloy Ore', 'Quantum Ore', 'Aetherium Ore']
const alloys = ['Reclaimed Steel', 'Titanium Alloy', 'Cobalt Alloy', 'Tungsten Carbide', 'Iridium Composite', 'Bioalloy', 'Quantum Composite', 'Aetherium Alloy']
const cultures = ['Algae Culture', 'Fungal Culture', 'Enzyme Culture', 'Mycelium Culture', 'Stem-cell Culture', 'Symbiotic Culture', 'Neural Culture', 'Regenerative Culture']
const chains = ['Relay Chain', 'Lattice Chain', 'Prism Chain', 'Aurora Chain', 'Vector Chain', 'Helix Chain', 'Nexus Chain', 'Eclipse Chain']

for (const [tier, level] of progressionLevels.entries()) {
  const suffix = `t${tier}`
  const id = (name: string) => `${name}_${suffix}`
  const value = 5 + tier * 5
  const highTierOffset = tier - 2
  const xp = tier <= 2
    ? 15 + tier * 18 + tier * tier * 8
    : 83 + 40 * highTierOffset + 4 * highTierOffset * highTierOffset
  const time = 6000 + tier * 400
  const rarity = tier < 2 ? 'common' : tier < 4 ? 'uncommon' : tier < 6 ? 'rare' : 'legendary'

  const material = (key: string, name: string, category: 'material' | 'component' | 'consumable' | 'software' = 'material', multiplier = 1) => {
    progressionItems.push(new Item(id(key), `${name} (${districts[tier]})`, `${name} sourced on the streets of the ${districts[tier]}. Feeds the ${districts[tier]} production chain.`, category, rarity, value * multiplier))
  }
  material('salvage', 'Salvage')
  material('ore', ores[tier])
  material('data', 'Network Data', 'component')
  material('culture', cultures[tier])
  material('alloy', alloys[tier], 'material', 2)
  material('circuit', 'Circuit', 'component', 3)
  material('ammo', 'Ballistic Ammunition', 'consumable', 1)
  material('energy', 'Energy Cell', 'consumable', 1)
  material('software', 'Breach Software', 'software', 2)
  material('intel', 'Field Intelligence', 'component', 1)
  progressionItems.push(new HealingItem(id('medicine'), `Medkit ${tier + 1}`, 'Auto-injector trauma patches cooked from cultivated cultures. Restores health mid-fight.', rarity, value * 2, 20 + tier * 20))
  progressionItems.push(new PharmaceuticalItem(id('overclock'), `Overclock ${tier + 1}`, 'A combat stim that sharpens aim and hits harder for a while. Re-doses only while you are fighting.', rarity, value * 3,
    120000 + tier * 30000, { damagePercent: 20 + tier * 2, accuracyPercent: 4 + tier }))
  progressionItems.push(new PharmaceuticalItem(id('aegis'), `Aegis ${tier + 1}`, 'A defensive stim that quickens reflexes and dulls incoming damage for a while.', rarity, value * 3,
    120000 + tier * 30000, { evasionPercent: 2 + tier * 2, damageReductionPercent: 3 + tier * 2 }))

  const gear = (
    key: string, name: string, slot: EquipmentSlot, skillId: string,
    modifiers: { skillId: string; durationReductionPercent: number }[],
    combatStats: { minimumDamage?: number; maximumDamage?: number; accuracy?: number; mitigation?: number; maximumHealth?: number; evasion?: number } = {},
    weapon?: WeaponProfile,
  ) => progressionItems.push(new EquipmentItem(
    id(key), `${name} (${districts[tier]})`, `Street-built ${districts[tier]} kit, hammered together from local alloys and components.`, rarity, value * 8, slot,
    [{ skillId, level }], modifiers, combatStats, weapon,
  ))
  gear('weapon_melee', 'Melee Weapon', 'weapon', 'close_quarters', [], { minimumDamage: 3 + 3 * tier, maximumDamage: 6 + 5 * tier, accuracy: 0.9 },
    { style: 'melee', attackIntervalMs: 2000, role: 'Precision blade: fast, accurate and supply-free; best against lightly armoured ballistic targets.' })
  gear('weapon_ballistic', 'Ballistic Weapon', 'weapon', 'ballistics', [], { minimumDamage: 4 + 3 * tier, maximumDamage: 7 + 5 * tier, accuracy: 0.85 },
    { style: 'ballistic', ammunitionItemId: id('ammo'), magazineCapacity: 20, attackIntervalMs: 2500,
      role: 'Ranged pressure: accurate, steady fire; exploits targets with weak ballistic defence, especially tech opponents.' })
  gear('weapon_tech', 'Tech Weapon', 'weapon', 'tech_warfare', [], { minimumDamage: 7 + 4 * tier, maximumDamage: 12 + 7 * tier, accuracy: 0.8 },
    { style: 'tech', ammunitionItemId: id('energy'), magazineCapacity: 20, attackIntervalMs: 3000, armourPenetrationPercent: 50,
      role: 'Armour disruptor: slower energy attacks ignore half of positive flat armour; best against melee targets.' })
  gear('weapon_energy_sword', 'Energy Sword', 'weapon', 'close_quarters', [],
    { minimumDamage: 8 + tier * 5, maximumDamage: 14 + tier * 9, accuracy: 0.65 },
    { style: 'melee', chargeCapacity: 20, attackIntervalMs: 3200,
      role: 'Heavy breaker: slow, less accurate charged strikes; high per-hit power overcomes ballistic bulwark armour.' })
  gear('armour', 'Armour', 'body', 'defence', [], { mitigation: 2 + 2 * tier, evasion: 0.04 + tier * 0.02 })
  gear('deck', 'Cyberdeck', 'cyberdeck', 'hacking', [{ skillId: 'hacking', durationReductionPercent: 3 + tier }])
  gear('implant', 'Implant', 'implant', 'cybernetics', [{ skillId: 'infiltration', durationReductionPercent: 2 + tier }], { maximumHealth: 15 + 15 * tier })
  gear('drone', 'Operations Drone', 'drone', 'robotics', [{ skillId: 'operations', durationReductionPercent: 2 + tier }])
  gear('workstation', 'Production Workstation', 'utility', 'fabrication',
    [{ skillId: 'refining', durationReductionPercent: 10 + tier * 2 },
      { skillId: 'electronics', durationReductionPercent: 8 + tier * 2 },
      { skillId: 'fabrication', durationReductionPercent: 8 + tier * 2 },
      { skillId: 'extraction', durationReductionPercent: 5 + tier }])

  const action = (
    key: string, name: string, description: string, skill: string,
    outputs: RewardDrop[], costs: ActivityCosts = {}, currencyReward = 0,
    duration = time, experience = xp,
  ) => progressionActivities.push(new ActivityDefinition(
    id(key), `${name} - ${districts[tier]}`, `${description} Turf: ${districts[tier]}.`, skill, level, duration, experience, 3,
    outputs, [], currencyReward, [], costs,
  ))

  action('salvage_run', 'Salvage Run', 'Pick over dumped industrial parts for fabrication and electronics.', 'scavenging', [stack(id('salvage'), 4)])
  action('extract_ore', 'Extract Ore', 'Crack a reliable seam of industrial ore.', 'extraction', [stack(id('ore'), 4)])
  action('harvest_data', 'Harvest Data', 'Skim raw network data and field intel for software and street work.', 'data_mining', [stack(id('data'), 4), stack(id('intel'))])
  action('grow_culture', 'Grow Culture', 'Tend biological cultures for medkits, stims and field supplies.', 'biocultivation', [stack(id('culture'), 4)])
  const supplied = (key: string, quantity: number) => SupplierPricing.cost(progressionItems.find((item) => item.id === id(key))!, quantity)
  const deliveryTime = Math.round(time * 0.45)
  const deliveryXp = Math.round(xp * 0.45)
  action('buy_ore', 'Procure Ore', 'Buy a quick, no-questions ore delivery from a street supplier.', 'procurement', [stack(id('ore'), 6)], { currency: supplied('ore', 6) }, 0, deliveryTime, deliveryXp)
  action('buy_data', 'Procure Data', 'Buy a quick delivery of clean network packets from a broker.', 'procurement', [stack(id('data'), 6)], { currency: supplied('data', 6) }, 0, deliveryTime, deliveryXp)
  action('buy_culture', 'Procure Cultures', 'Buy a quick delivery of biological stock from a back-alley lab.', 'procurement', [stack(id('culture'), 6)], { currency: supplied('culture', 6) }, 0, deliveryTime, deliveryXp)
  action('refine_alloy', 'Refine Alloy', 'Melt ore and salvage down into industrial alloy.', 'refining', [stack(id('alloy'), 2)], { items: [stack(id('ore'), 2), stack(id('salvage'))] })
  action('assemble_tier_circuit', 'Assemble Circuits', 'Solder circuits from refined alloy and salvaged parts.', 'electronics', [stack(id('circuit'), 2)], { items: [stack(id('alloy')), stack(id('salvage'), 2)] })
  action('fabricate_melee', 'Forge Melee Weapon', 'Forge a close-quarters blade from alloy and circuits.', 'fabrication', [stack(id('weapon_melee'))], { items: [stack(id('alloy'), 2), stack(id('circuit'))] })
  action('fabricate_ballistic', 'Build Ballistic Weapon', 'Machine a street firearm from industrial components.', 'fabrication', [stack(id('weapon_ballistic'))], { items: [stack(id('alloy'), 2), stack(id('circuit'), 2)] })
  action('fabricate_tech', 'Build Tech Weapon', 'Wire an energy weapon together from circuits and alloy.', 'fabrication', [stack(id('weapon_tech'))], { items: [stack(id('alloy')), stack(id('circuit'), 3)] })
  action('fabricate_energy_sword', 'Build Energy Sword', 'Build a charged energy blade. A spent sword is only swapped for an identical spare from your stash.', 'fabrication',
    [stack(id('weapon_energy_sword'))], { items: [stack(id('alloy'), 3), stack(id('circuit'), 2)] })
  action('fabricate_armour', 'Build Armour', 'Plate up protective armour from refined material.', 'fabrication', [stack(id('armour'))], { items: [stack(id('alloy'), 3), stack(id('salvage'))] })
  action('build_workstation', 'Build Production Workstation', 'Build a workbench rig that speeds up refining, electronics, fabrication and extraction.', 'fabrication',
    [stack(id('workstation'))], { items: [stack(id('alloy'), 3), stack(id('circuit'), 2)], currency: value * 5 })
  action('make_ammo', 'Make Ammunition', 'Press rounds out of alloy and salvage.', 'fabrication', [stack(id('ammo'), 8)], { items: [stack(id('alloy')), stack(id('salvage'))] })
  action('make_energy', 'Charge Energy Cells', 'Pack energy cells from circuits and alloy.', 'electronics', [stack(id('energy'), 8)], { items: [stack(id('circuit')), stack(id('alloy'))] })
  action('build_deck', 'Build Cyberdeck', 'Assemble the reusable deck every network breach runs through.', 'electronics', [stack(id('deck'))], { items: [stack(id('circuit'), 2), stack(id('alloy'))] })
  action('build_implant', 'Build Implant', 'Fuse circuitry and living tissue into a field implant.', 'cybernetics', [stack(id('implant'))], { items: [stack(id('circuit'), 2), stack(id('culture'), 2)] })
  action('make_medicine', 'Prepare Medkits', 'Cook cultures into trauma patches.', 'pharmacology', [stack(id('medicine'), 2)], { items: [stack(id('culture'), 2), stack(id('data'))] })
  action('make_overclock', 'Synthesize Overclock', 'Cook offensive combat stims for planned fights.', 'pharmacology',
    [stack(id('overclock'), 2)], { items: [stack(id('culture'), 2), stack(id('data'), 2)] })
  action('make_aegis', 'Synthesize Aegis', 'Cook defensive combat stims for the fights that hit back hardest.', 'pharmacology',
    [stack(id('aegis'), 2)], { items: [stack(id('culture'), 3), stack(id('data'))] })
  action('write_software', 'Develop Breach Software', 'Compile network data into single-use breach software.', 'programming', [stack(id('software'), 2)], { items: [stack(id('data'), 2), stack(id('circuit'))] })
  action('build_drone', 'Build Operations Drone', 'Build a reusable drone to run your side businesses.', 'robotics', [stack(id('drone'))], { items: [stack(id('alloy'), 2), stack(id('circuit'), 2)] })
  action('hack_network', 'Breach Network', 'Burn breach software through your slotted cyberdeck to crack a network.', 'hacking', [stack(id('data'), 3 + tier), stack(id('intel'), 2)], { items: [stack(id('software'))], slots: ['cyberdeck'] }, 2 + tier * 3, time + 2000, xp + tier * 5)
  action('infiltrate_site', 'Infiltrate Site', 'Use intel and a field implant to walk protected salvage and circuits out the door.', 'infiltration', [stack(id('salvage'), 3 + tier), stack(id('circuit'))], { items: [stack(id('intel')), stack(id('medicine'))], slots: ['implant'] }, 0, time + 2000)
  action('contact_contract', 'Contact Contract', 'Run intel and medkits to an underground contact for a cut of PLS.', 'streetwise', [stack(id('salvage'), 2)], { items: [stack(id('intel')), stack(id('medicine'))] }, Math.ceil((15 + tier * 10) * 1.25), time + 2000)
  action('run_business', 'Run Drone Business', 'Keep a drone-run business going with your slotted drone, feeding it ammunition and cultures.', 'operations', [stack(id('alloy'), 2), stack(id('circuit'))], { items: [stack(id('ammo'), 2), stack(id('culture'))], slots: ['drone'] }, Math.ceil((5 + tier * 3) * 1.25), time + 3000)

  if (tier >= 3) {
    const miningDuration = [0, 0, 0, 23000, 21500, 20000, 18500, 17000][tier]
    progressionActivities.push(new ActivityDefinition(
      id('validate_chain'), chains[tier], 'Validate public blocks on a deeper chain for one PLS each. No PLS, materials or gear required.',
      'crypto_mining', level, miningDuration, xp * 2, 3, [], [], 1,
      [{ requiredExperience: 300, durationReductionPercent: 1, targetCategories: ['gathering', 'production', 'utility'] }],
    ))
  }
}
