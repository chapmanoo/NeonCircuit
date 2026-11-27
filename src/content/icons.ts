import { ContentRegistry } from '../domain/ContentRegistry'
import { PixelArtIcon } from '../domain/PixelArtIcon'
import type { PixelPalette } from '../domain/PixelArtIcon'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { itemRegistry } from './items'
import { activityRegistry } from './activities'
import { skillRegistry } from './skills'
import { enemyRegistry } from './combat'
import { installationRegistry } from './installations'
import { progressionLevels } from './progressionContent'
import { pixelSprites } from './pixelSprites'
import type { PixelSpriteName } from './pixelSprites'

interface Artwork { family: PixelSpriteName; palette?: PixelPalette }
interface SkillArtwork extends Artwork { marker: readonly string[] }

const itemArtwork: Record<string, Artwork> = {
  scrap_metal: { family: 'scrap' }, wire_bundle: { family: 'wire', palette: { m: '#daa477', l: '#ffdab3' } },
  memory_chip: { family: 'chip' }, encrypted_data: { family: 'encrypted' },
  alloy_ingot: { family: 'ingot' }, tempered_alloy: { family: 'tempered' },
  circuit: { family: 'circuit' }, processor: { family: 'processor' }, control_module: { family: 'module' },
  salvage_tool: { family: 'tool' }, soldering_rig: { family: 'soldering' }, precision_tool: { family: 'precision' },
  salvage: { family: 'salvage' }, ore: { family: 'ore', palette: { m: '#a0acbb', l: '#dce4ee' } },
  data: { family: 'data' }, culture: { family: 'culture', palette: { m: '#8be3ab', a: '#bbe975' } },
  alloy: { family: 'ingot' }, ammo: { family: 'ammo', palette: { m: '#dfb878', l: '#ffdfaa' } },
  energy: { family: 'energy' }, software: { family: 'software' }, intel: { family: 'intel' },
  medicine: { family: 'medicine', palette: { m: '#bbdce6', a: '#fa8196' } },
  overclock: { family: 'overclock', palette: { m: '#de88bd', a: '#ffcc78' } },
  aegis: { family: 'aegis', palette: { m: '#7fc2ed', a: '#c5ebff' } },
  weapon_melee: { family: 'blade' }, weapon_ballistic: { family: 'gun' },
  weapon_tech: { family: 'tech', palette: { a: '#e69cec' } },
  weapon_energy_sword: { family: 'energySword', palette: { a: '#bfa0ff', l: '#ede1ff' } },
  armour: { family: 'armour' }, deck: { family: 'deck' }, implant: { family: 'implant' },
  drone: { family: 'drone' }, workstation: { family: 'workstation' },
}

const skillArtwork: Record<string, SkillArtwork> = {
  scavenging: { family: 'salvage', marker: ['.mmm.', 'm...m', 'm...m', '.mmm.', '....m'] },
  crypto_mining: { family: 'coin', marker: ['mm...', 'mmm..', '.mmm.', '..mmm', '...mm'], palette: { m: '#e2ba70', l: '#ffedbf' } },
  refining: { family: 'furnace', marker: ['..m..', '.mm..', 'mmm.m', 'mmmmm', '.mmm.'] },
  electronics: { family: 'circuit', marker: ['.m.m.', 'mmmmm', '.m.m.', 'mmmmm', '.m.m.'] },
  fabrication: { family: 'tool', marker: ['m...m', 'mm.mm', '.mmm.', '..m..', '..m..'] },
  extraction: { family: 'pickaxe', marker: ['mmmm.', '...mm', '..m..', '.m...', 'm....'] },
  data_mining: { family: 'data', marker: ['.mmm.', 'mmmmm', 'm...m', 'm...m', '.mmm.'] },
  biocultivation: { family: 'culture', marker: ['.mmm.', '..m..', '.m.m.', 'm...m', '.mmm.'] },
  procurement: { family: 'contact', marker: ['m....', '.mmmm', '.m..m', '.mmmm', '..m.m'] },
  cybernetics: { family: 'implant', marker: ['..m..', '.mmm.', 'mm.mm', '.mmm.', '..m..'] },
  pharmacology: { family: 'medicine', marker: ['..m..', '..m..', 'mmmmm', '..m..', '..m..'] },
  programming: { family: 'software', marker: ['.m.m.', 'm...m', 'm.m.m', 'm...m', '.m.m.'] },
  robotics: { family: 'drone', marker: ['m...m', '..m..', '.mmm.', '..m..', 'm...m'] },
  hacking: { family: 'encrypted', marker: ['.mmm.', '.m.m.', 'mmmmm', 'm.m.m', 'mmmmm'] },
  infiltration: { family: 'hood', marker: ['.mmm.', 'm...m', 'm.m.m', 'm...m', '.mmm.'] },
  streetwise: { family: 'contact', marker: ['.mmm.', '.mmm.', '..m..', '.mmm.', 'mmmmm'] },
  operations: { family: 'workstation', marker: ['.m.m.', 'mmmmm', '.m.m.', 'mmmmm', '..m..'] },
  close_quarters: { family: 'blade', marker: ['....m', '...m.', 'm.m..', '.mm..', 'm.m..'] },
  ballistics: { family: 'gun', marker: ['.mmm.', 'm.m.m', 'mmmmm', 'm.m.m', '.mmm.'] },
  tech_warfare: { family: 'tech', marker: ['..mm.', '.mm..', 'mmmm.', '..mm.', '.mm..'] },
  defence: { family: 'armour', marker: ['mmmmm', 'm...m', 'm...m', '.m.m.', '..m..'] },
  vitality: { family: 'heart', marker: ['mm.mm', 'mmmmm', 'mmmmm', '.mmm.', '..m..'], palette: { m: '#ed879a', l: '#ffe0e7' } },
  automation: { family: 'vat', marker: ['..m..', 'm.m.m', '.mmm.', 'm.m.m', '..m..'], palette: { a: '#8be3ab' } },
}
const installationArtwork: Record<string, Artwork> = {
  grow_vat: { family: 'vat', palette: { a: '#8be3ab' } },
  server_rack: { family: 'serverRack', palette: { a: '#88deba' } },
  leach_rig: { family: 'leachRig', palette: { a: '#a0acbb' } },
}
const scenes: Record<string, PixelSpriteName> = {
  abandoned_alleyways: 'dumpster', residential_waste: 'appliance', industrial_scrapyards: 'wreck',
}
const enemies: Record<string, Artwork> = {
  melee: { family: 'enemyMelee', palette: { m: '#9ab2be', a: '#f19388' } },
  ballistic: { family: 'enemyBallistic', palette: { m: '#c0b28a', a: '#f0ae65' } },
  tech: { family: 'enemyTech', palette: { m: '#9aa7ef', a: '#f59cec' } },
  bulwark: { family: 'bulwark', palette: { m: '#a5b3bc', a: '#f19388' } },
}
const tones: Record<string, string> = { gathering: '#88deba', production: '#f0ae65', utility: '#b9a0ed', combat: '#fa8196', passive: '#e5cf74' }

function requireArtwork<T>(artwork: Record<string, T>, id: string): T {
  const definition = artwork[id]
  if (!definition) throw new Error(`Missing pixel artwork definition: ${id}`)
  return definition
}

function itemDefinition(id: string): { artwork: Artwork; tier?: number } {
  const match = /^(.*)_t([0-7])$/.exec(id)
  return { artwork: requireArtwork(itemArtwork, match ? match[1] : id), tier: match ? Number(match[2]) : undefined }
}

function create(id: string, name: string, artwork: Artwork, tier?: number, marker?: readonly string[], tone?: string) {
  return new PixelArtIcon(id, name, artwork.family, pixelSprites[artwork.family], artwork.palette, tier, marker, tone)
}

export const iconRegistry = new ContentRegistry<PixelArtIcon>()
for (const item of itemRegistry.all()) {
  const { artwork, tier } = itemDefinition(item.id)
  iconRegistry.add(create(`item:${item.id}`, item.name, artwork, tier))
}
for (const skill of skillRegistry.all()) {
  const artwork = requireArtwork(skillArtwork, skill.id)
  iconRegistry.add(create(`skill:${skill.id}`, skill.name, artwork, undefined, artwork.marker, tones[skill.category]))
}
for (const enemy of enemyRegistry.all()) {
  const family = /^enemy_(.+)_t[0-7]$/.exec(enemy.id)?.[1] ?? enemy.style
  iconRegistry.add(create(`enemy:${enemy.id}`, enemy.name, requireArtwork(enemies, family)))
}
for (const installation of installationRegistry.all()) {
  const match = /^(.*)_t([0-7])$/.exec(installation.id)
  if (!match) throw new Error(`Installation ids must end in a tier: ${installation.id}`)
  iconRegistry.add(create(`installation:${installation.id}`, installation.name, requireArtwork(installationArtwork, match[1]), Number(match[2]),
    skillArtwork.automation.marker, tones.passive))
}
for (const activity of activityRegistry.all()) {
  if (activity instanceof CombatActivityDefinition) {
    const match = /^enemy_(.+)_t([0-7])$/.exec(activity.enemyId)
    if (!match) throw new Error(`Missing encounter artwork: ${activity.enemyId}`)
    iconRegistry.add(create(`activity:${activity.id}`, activity.name, requireArtwork(enemies, match[1]), Number(match[2])))
    continue
  }
  const skill = skillRegistry.get(activity.skillId)
  if (!skill) throw new Error(`Unknown artwork skill: ${activity.skillId}`)
  const skillArt = requireArtwork(skillArtwork, skill.id)
  const drop = activity.guaranteedDrops[0]
  const artwork = scenes[activity.id] ? { family: scenes[activity.id] } :
    drop ? itemDefinition(drop.itemId).artwork : skillArt
  const tier = progressionLevels.reduce((highest, level, index) => activity.requiredLevel >= level ? index : highest, 0)
  iconRegistry.add(create(`activity:${activity.id}`, activity.name, artwork, tier, skillArt.marker, tones[skill.category]))
}
