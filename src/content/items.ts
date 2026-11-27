import { Item } from '../domain/Item'
import { ContentRegistry } from '../domain/ContentRegistry'
import { EquipmentItem } from '../domain/EquipmentItem'
import { progressionItems } from './progressionContent'

export const itemRegistry = new ContentRegistry<Item>([
  new Item('scrap_metal', 'Scrap Metal', 'Salvaged industrial metal used for fabrication and refining.', 'material', 'common', 4),
  new Item('wire_bundle', 'Copper Wire', 'Usable wiring recovered from abandoned equipment.', 'component', 'common', 7),
  new Item('memory_chip', 'Memory Chip', 'A damaged but readable data and logic component.', 'component', 'uncommon', 18),
  new Item('encrypted_data', 'Encrypted Data', 'A rare corporate packet of potentially valuable information.', 'component', 'rare', 40),
  new Item('alloy_ingot', 'Alloy Ingot', 'A usable ingot smelted from scrap. A foundation for circuits and tools.', 'material', 'common', 18),
  new Item('tempered_alloy', 'Tempered Alloy', 'Hardened alloy reinforced with reclaimed metal for precision tools.', 'material', 'uncommon', 48),
  new Item('circuit', 'Circuit Board', 'Reclaimed copper tracks mounted on an alloy substrate.', 'component', 'common', 38),
  new Item('processor', 'Rebuilt Processor', 'A compact logic unit assembled from circuits and salvage.', 'component', 'uncommon', 100),
  new Item('control_module', 'Control Module', 'A linked processor assembly used for advanced tool control.', 'component', 'rare', 320),
  new EquipmentItem('salvage_tool', 'Salvage Multitool', 'A field tool that reduces Scavenging action time by 10%.', 'common', 85, 'utility',
    [{ skillId: 'scavenging', level: 1 }],
    [{ skillId: 'scavenging', durationReductionPercent: 10 }]),
  new EquipmentItem('soldering_rig', 'Portable Soldering Rig', 'A precision station: 15% shorter Electronics actions and 10% shorter Fabrication actions.', 'uncommon', 220, 'utility',
    [{ skillId: 'fabrication', level: 5 }],
    [{ skillId: 'electronics', durationReductionPercent: 15 }, { skillId: 'fabrication', durationReductionPercent: 10 }]),
  new EquipmentItem('precision_tool', 'Precision Salvage Array', 'A controlled recovery array: 15% shorter Scavenging actions, 10% shorter Refining and Fabrication actions.', 'rare', 470, 'utility',
    [{ skillId: 'fabrication', level: 10 }, { skillId: 'scavenging', level: 10 }],
    [{ skillId: 'scavenging', durationReductionPercent: 15 }, { skillId: 'refining', durationReductionPercent: 10 }, { skillId: 'fabrication', durationReductionPercent: 10 }]),
  ...progressionItems,
])

export const items = Object.fromEntries(itemRegistry.all().map((item) => [item.id, item])) as Record<string, Item>
