import { ContentRegistry } from '../domain/ContentRegistry'
import { QuestDefinition } from '../domain/QuestDefinition'
import type { QuestLead, QuestObjective } from '../domain/QuestDefinition'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { activityRegistry } from './activities'
import { itemRegistry } from './items'
import { skillRegistry } from './skills'
import { enemyRegistry } from './combat'
import { progressionDistricts, progressionLevels } from './progressionContent'
import { equipmentSlots } from '../domain/EquipmentItem'
import { petRegistry } from './pets'

const action = (id: string): QuestLead => ({ type: 'activity', id })
const tab = (name: Extract<QuestLead, { type: 'tab' }>['tab']): QuestLead => ({ type: 'tab', tab: name })
const acquire = (id: string, label: string, target: number, itemIds: string[], ...activities: string[]): QuestObjective =>
  ({ id, label, target, kind: 'acquire', itemIds, leads: activities.map(action) })
const equipped = (id: string, label: string, slot: 'weapon' | 'body' | 'utility', activity: string, minimumLevel = 1, itemId?: string): QuestObjective =>
  ({ id, label, target: 1, kind: 'equip', slot, minimumLevel, itemId, leads: [action(activity), tab('equipment')] })
const victories = (minimumLevel: number): string[] => activityRegistry.all()
  .filter((activity) => activity instanceof CombatActivityDefinition &&
    (enemyRegistry.get(activity.enemyId)?.profile.requiredLevel ?? 1) >= minimumLevel)
  .map((activity) => activity.id)

export const onboardingQuestIds = ['salvage_sweep', 'wire_the_bench', 'field_upgrade'] as const

export const questRegistry = new ContentRegistry<QuestDefinition>([
  new QuestDefinition('salvage_sweep', 'Dead Drop: Salvage Sweep',
    'Your fixer needs an operator, not another casualty. Collect 24 Scrap Metal from the alleyways; 15 builds your first tool, with a small reserve. Stop gathering once stocked.',
    'tutorial', [], [acquire('scrap', 'Collect Scrap Metal', 24, ['scrap_metal'], 'abandoned_alleyways')],
    { currency: 5, experience: { scavenging: 12 }, pets: ['green_slime'] }),
  new QuestDefinition('wire_the_bench', 'Wire the Bench',
    'Smelt three ingots, reclaim two wire, then assemble one circuit board. These are lifetime production milestones: spending ingredients never removes credit.',
    'tutorial', ['salvage_sweep'], [
      acquire('alloy', 'Produce Alloy Ingots', 3, ['alloy_ingot'], 'smelt_scrap'),
      acquire('wire', 'Recover Copper Wire', 2, ['wire_bundle'], 'reclaim_wire'),
      acquire('circuit', 'Assemble a Circuit Board', 1, ['circuit'], 'assemble_circuit'),
    ], { currency: 8, experience: { refining: 12, electronics: 12 }, pets: ['blue_slime'] }),
  new QuestDefinition('field_upgrade', 'Field Upgrade',
    'Spend the remaining two ingots, circuit board and 5 PLS on a Salvage Multitool. Equip it in your utility slot for faster Scavenging. Short on PLS? Follow the Mesh Safety Net side contract.',
    'tutorial', ['wire_the_bench'], [
      acquire('tool', 'Build a Salvage Multitool', 1, ['salvage_tool'], 'craft_salvage_tool'),
      equipped('utility', 'Equip the Salvage Multitool', 'utility', 'craft_salvage_tool', 1, 'salvage_tool'),
    ], { currency: 8, experience: { fabrication: 15 }, pets: ['red_slime'] }),
  new QuestDefinition('district_supplies', 'Undercity Supply Cache',
    'Combat gear uses district resources, NOT the starter ingots or circuit boards. Gather local salvage, ore, network data and cultures. This cache funds a blade, armour, six medkits and two Overclock doses.',
    'tutorial', ['field_upgrade'], [
      acquire('salvage', 'Collect Undercity Salvage', 12, ['salvage_t0'], 'salvage_run_t0'),
      acquire('ore', 'Extract Ferrite Ore', 8, ['ore_t0'], 'extract_ore_t0'),
      acquire('data', 'Harvest Undercity Network Data', 8, ['data_t0'], 'harvest_data_t0'),
      acquire('culture', 'Grow Algae Cultures', 8, ['culture_t0'], 'grow_culture_t0'),
    ], { currency: 8, experience: { scavenging: 10, extraction: 10, data_mining: 10, biocultivation: 10 } }),
  new QuestDefinition('industrial_backbone', 'Industrial Backbone',
    'Refine eight Reclaimed Steel (four actions), then assemble four Undercity circuits (two actions). Check per-action costs and stop when you have enough; recipes repeat automatically.',
    'tutorial', ['district_supplies'], [
      acquire('alloy', 'Refine Reclaimed Steel', 8, ['alloy_t0'], 'refine_alloy_t0'),
      acquire('circuit', 'Assemble Undercity Circuits', 4, ['circuit_t0'], 'assemble_tier_circuit_t0'),
    ], { currency: 10, experience: { refining: 20, electronics: 20 } }),
  new QuestDefinition('armour_up', 'Steel Before Blood',
    'Forge and equip a precision melee weapon and body armour. A blade needs no ammunition and counters the Scavenger Lookout. Other weapon families are valid too, but guns/tech need matching supplies and energy swords spend charges.',
    'tutorial', ['industrial_backbone'], [
      equipped('weapon', 'Equip a combat weapon', 'weapon', 'fabricate_melee_t0'),
      equipped('body', 'Equip body armour', 'body', 'fabricate_armour_t0'),
    ], { currency: 10, experience: { fabrication: 20, defence: 10 } }),
  new QuestDefinition('ballistic_blueprint', 'Street-Level Firepower',
    'Try the ballistic route: build an Undercity firearm at the Fabrication bench. It hits hard from range, but needs ammunition.',
    'side', ['armour_up'], [
      { id: 'weapon', label: 'Fabricate a Ballistic Weapon', target: 1, kind: 'activity',
        activityIds: ['fabricate_ballistic_t0'], leads: [action('fabricate_ballistic_t0')] },
    ], { currency: 5, experience: { fabrication: 10 } }),
  new QuestDefinition('tech_blueprint', 'Hot-Wired Hardware',
    'Try the tech route: build an Undercity energy weapon at the Fabrication bench. It punches through armour, but needs charged cells.',
    'side', ['armour_up'], [
      { id: 'weapon', label: 'Fabricate a Tech Weapon', target: 1, kind: 'activity',
        activityIds: ['fabricate_tech_t0'], leads: [action('fabricate_tech_t0')] },
    ], { currency: 5, experience: { fabrication: 10 }, pets: ['purple_slime'] }),
  new QuestDefinition('trauma_insurance', 'Trauma Insurance',
    'Prepare six medkits (three actions) and two Overclock doses (one action). Aegis is an alternative defensive boost; it needs one extra culture, so grow more if needed. Do not enter combat with an empty medical reserve.',
    'tutorial', ['armour_up'], [
      acquire('medicine', 'Prepare Medkit 1 supplies', 6, ['medicine_t0'], 'make_medicine_t0'),
      acquire('pharmaceutical', 'Synthesize Overclock 1 or Aegis 1', 2, ['overclock_t0', 'aegis_t0'], 'make_overclock_t0', 'make_aegis_t0'),
    ], { currency: 10, experience: { pharmacology: 20 } }),
  new QuestDefinition('combat_ready', 'Preflight: No Loose Ends',
    'Equip weapon and armour together. Select medicine with at least five units in reserve, set healing to 60-95% (70% is a good start), and select a stocked pharmaceutical. Stop and rest to full health; leave two free inventory slots. Loaded or matching spare weapon supplies must be usable. This checklist is a starting setup, not a survival guarantee.',
    'tutorial', ['trauma_insurance'], [
      { id: 'ready', label: 'Pass the complete combat preparation check', target: 1, kind: 'ready',
        activityIds: ['battle_enemy_ballistic_t0', 'battle_enemy_tech_t0', 'battle_enemy_melee_t0'],
        leads: [tab('equipment'), tab('combat'), tab('inventory')] },
    ], { currency: 5, experience: { vitality: 10 } }),
  new QuestDefinition('first_breach', 'First Breach: Earn Your Street Name',
    'Win an encounter. With a precision blade, target the Scavenger Lookout: Melee beats Ballistic. Guns counter the Service Drone; tech counters the Scrap Brawler. Defence and flat armour still matter. Weapon hits award XP; only a victory stamps this contract.',
    'tutorial', ['combat_ready'], [
      { id: 'victory', label: 'Win your first encounter', target: 1, kind: 'activity', activityIds: victories(1), leads: [tab('combat')] },
    ], { currency: 15, experience: { defence: 15, vitality: 15 }, weaponExperience: 35 }),
  new QuestDefinition('relay_lifeline', 'Mesh Safety Net',
    'Validate a free block to learn your emergency income route. Non-combat resource exhaustion switches to your highest eligible blockchain, even offline. Restock and manually restart the original job; mining never resumes it for you. Combat setbacks stay idle so you can rest and choose when to return.',
    'side', ['salvage_sweep'], [
      { id: 'block', label: 'Validate a Crypto-mining block', target: 1, kind: 'activity',
        activityIds: activityRegistry.all().filter((activity) => activity.skillId === 'crypto_mining').map((activity) => activity.id),
        leads: [action('relay_chain')] },
    ], { currency: 5, experience: { crypto_mining: 10 } }),
  ...([
    ['procurement', 'Broker Connections', 'visit_market_t0', 'Visit the Undercity market and let a street supplier find you stock.'],
    ['programming', 'Code on the Street', 'write_software_t0', 'Compile breach software from network data and circuits.'],
    ['cybernetics', 'Under the Skin', 'build_implant_t0', 'Build a field implant from circuitry and cultures.'],
    ['robotics', 'A Helping Hand', 'build_drone_t0', 'Assemble a drone for the work ahead.'],
    ['hacking', 'Open Channel', 'hack_network_t0', 'Slot a cyberdeck and use breach software to crack a network.'],
    ['infiltration', 'Through the Back Door', 'infiltrate_site_t0', 'Use an implant and field intelligence to infiltrate a site.'],
    ['streetwise', 'Calling in Favors', 'contact_contract_t0', 'Deliver intelligence and medical supplies to a contact.'],
    ['operations', 'Side Business', 'run_business_t0', 'Slot a drone and supply it to start a business operation.'],
  ] as const).map(([skillId, name, activityId, description]) =>
    new QuestDefinition(`specialist_${skillId}`, name, description, 'side', ['first_breach'], [
      { id: 'gig', label: `Complete a ${skillRegistry.get(skillId)!.name} gig`, target: 1, kind: 'activity',
        activityIds: [activityId], leads: [action(activityId)] },
    ], { currency: 5, experience: { [skillId]: 10 } })),
  new QuestDefinition('specialist_automation', 'Hands Off the Controls',
    'Commission an installation in Automation and bring the skill to level 2.', 'side', ['first_breach'], [
      { id: 'level', label: 'Reach Automation level 2', target: 2, kind: 'level',
        skillIds: ['automation'], leads: [tab('skills')] },
    ], { currency: 5, experience: { automation: 10 } }),
  ...progressionLevels.slice(1).map((level, index) => {
    const tier = index + 1
    return new QuestDefinition(`district_clearance_t${tier}`, `${progressionDistricts[tier]} Clearance // Level ${level}`,
      'Train your weapon skill and Defence, develop the matching gathering/production tiers, then manufacture local gear and medical supplies. Use recipe input links to rebuild the supply chain. Choose a counter-style target, check its damage against your healing threshold and replenish ammo, energy or identical charged spares before deployment.',
      'progression', [tier === 1 ? 'first_breach' : `district_clearance_t${tier - 1}`], [
        { id: 'level', label: `Reach level ${level} in any weapon skill`, target: level, kind: 'level',
          skillIds: ['close_quarters', 'ballistics', 'tech_warfare'], leads: [tab('combat')] },
        equipped('weapon', `Equip a level ${level}+ combat weapon`, 'weapon', `fabricate_melee_t${tier}`, level),
        equipped('body', `Equip level ${level}+ body armour`, 'body', `fabricate_armour_t${tier}`, level),
        acquire('medicine', `Prepare Medkit ${tier + 1} supplies`, 10, [`medicine_t${tier}`], `make_medicine_t${tier}`),
        acquire('pharmaceutical', `Prepare tier ${tier + 1} pharmaceutical doses`, 2,
          [`overclock_t${tier}`, `aegis_t${tier}`], `make_overclock_t${tier}`, `make_aegis_t${tier}`),
        { id: 'victory', label: `Win a level ${level}+ encounter`, target: 1, kind: 'activity',
          activityIds: victories(level), leads: [tab('combat')] },
      ], { currency: 20 + tier * 5, experience: { defence: 15 + level, fabrication: 15 + level, pharmacology: 15 + level },
        weaponExperience: 30 + level * 3 })
  }),
])

export function validateQuests(): string[] {
  const errors: string[] = []
  for (const quest of questRegistry.all()) {
    errors.push(...quest.validate())
    for (const id of Object.keys(quest.rewards.experience)) if (!skillRegistry.has(id)) errors.push(`${quest.id}: unknown reward skill`)
    for (const id of quest.rewards.pets ?? []) {
      if (!petRegistry.has(id)) errors.push(`${quest.id}: unknown pet reward ${id}`)
      if (petRegistry.get(id)?.mergeFrom.length) errors.push(`${quest.id}: merged pets cannot be quest rewards`)
    }
    for (const id of quest.prerequisites) if (!questRegistry.has(id)) errors.push(`${quest.id}: unknown prerequisite ${id}`)
    for (const objective of quest.objectives) {
      if (objective.kind === 'acquire' && (!objective.itemIds.length || objective.itemIds.some((id) => !itemRegistry.has(id)))) errors.push(`${quest.id}: unknown objective item`)
      if ((objective.kind === 'activity' || objective.kind === 'ready') && (!objective.activityIds.length ||
        objective.activityIds.some((id) => !activityRegistry.has(id)))) errors.push(`${quest.id}: unknown objective activity`)
      if (objective.kind === 'ready' && objective.activityIds.some((id) => !(activityRegistry.get(id) instanceof CombatActivityDefinition))) errors.push(`${quest.id}: preparation requires combat encounters`)
      if (objective.kind === 'level' && (!objective.skillIds.length || objective.skillIds.some((id) =>
        (skillRegistry.get(id)?.maximumLevel ?? 0) < objective.target))) errors.push(`${quest.id}: invalid objective skill level`)
      if (objective.kind === 'equip' && (!equipmentSlots.includes(objective.slot) || (objective.itemId && !itemRegistry.has(objective.itemId)))) errors.push(`${quest.id}: invalid objective equipment`)
      for (const lead of objective.leads) if (lead.type === 'activity' && !activityRegistry.has(lead.id)) errors.push(`${quest.id}: unknown activity lead`)
    }
  }
  const visited = new Set<string>()
  const visiting = new Set<string>()
  const visit = (id: string) => {
    if (visiting.has(id)) { errors.push(`${id}: cyclic contract prerequisites`); return }
    if (visited.has(id)) return
    visiting.add(id)
    questRegistry.get(id)?.prerequisites.forEach(visit)
    visiting.delete(id)
    visited.add(id)
  }
  questRegistry.all().forEach((quest) => visit(quest.id))
  return errors
}
