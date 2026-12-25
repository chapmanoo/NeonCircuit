import { ContentRegistry } from '../domain/ContentRegistry'
import { PixelArtIcon } from '../domain/PixelArtIcon'
import type { IconImage, PixelPalette } from '../domain/PixelArtIcon'
import nekoImage from '../assets/neko_01.png'
import nekoGoldenImage from '../assets/neko_01_golden.png'
import nekoBlinkImage from '../assets/neko_01_blink.png'
import novaImage from '../assets/nova_ferret.png'
import novaGoldenImage from '../assets/nova_ferret_golden.png'
import cockatielImage from '../assets/cockatiel.png'
import cockatielFront from '../assets/cockatiel_front.png'
import cockatielWing from '../assets/cockatiel_wing.png'
import cockatielGoldenImage from '../assets/cockatiel_golden.png'
import cockatielGoldenFront from '../assets/cockatiel_golden_front.png'
import cockatielGoldenWing from '../assets/cockatiel_golden_wing.png'
import gutterRatImage from '../assets/gutter_rat.png'
import gutterRatGolden from '../assets/gutter_rat_golden.png'
import rivetBeetleImage from '../assets/rivet_beetle.png'
import rivetBeetleGolden from '../assets/rivet_beetle_golden.png'
import glimmerGeckoImage from '../assets/glimmer_gecko.png'
import glimmerGeckoGolden from '../assets/glimmer_gecko_golden.png'
import courierRaccoonImage from '../assets/courier_raccoon.png'
import courierRaccoonGolden from '../assets/courier_raccoon_golden.png'
import proxyOwlImage from '../assets/proxy_owl.png'
import proxyOwlGolden from '../assets/proxy_owl_golden.png'
import bloomAxolotlImage from '../assets/bloom_axolotl.png'
import bloomAxolotlGolden from '../assets/bloom_axolotl_golden.png'
import staticMothImage from '../assets/static_moth.png'
import staticMothGolden from '../assets/static_moth_golden.png'
import crownFoxImage from '../assets/crown_fox.png'
import crownFoxGolden from '../assets/crown_fox_golden.png'
import pocketPangolinImage from '../assets/pocket_pangolin.png'
import pocketPangolinGolden from '../assets/pocket_pangolin_golden.png'
import { CombatActivityDefinition } from '../domain/CombatActivity'
import { itemRegistry } from './items'
import { activityRegistry } from './activities'
import { skillRegistry } from './skills'
import { enemyRegistry } from './combat'
import { installationRegistry } from './installations'
import { petRegistry } from './pets'
import { progressionLevels } from './progressionContent'
import { pixelSprites } from './pixelSprites'
import type { PixelSpriteName } from './pixelSprites'

interface Artwork { family: PixelSpriteName; palette?: PixelPalette; sprite?: readonly string[]; frameSize?: 16 | 24 | 32; image?: IconImage; goldenImage?: IconImage }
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
/** Market companions use full illustrations; the 32px sprite only satisfies the shared icon contract. */
const marketArtwork = (src: string, goldenSrc: string): Artwork => ({
  family: 'ferret', frameSize: 32, image: { src }, goldenImage: { src: goldenSrc },
  palette: { o: '#292431', s: '#694a4f', m: '#b78c6b', l: '#ffe3bd', a: '#65e4dc', e: '#fff9e7', p: '#f5a5a7' },
})

const petArtwork: Record<string, Artwork> = {
  neko_01: { family: 'cyberCat', frameSize: 32, image: { src: nekoImage, idleOverlay: nekoBlinkImage },
    goldenImage: { src: nekoGoldenImage, idleOverlay: nekoBlinkImage },
    palette: { s: '#223447', m: '#3f5d78', l: '#8aa5bb', a: '#ff78b0', c: '#66e4dc', e: '#ff91c5', p: '#ffb5ca', v: '#101320' } },
  nova_ferret: { family: 'ferret', frameSize: 32, image: { src: novaImage }, goldenImage: { src: novaGoldenImage },
    palette: { o: '#292431', s: '#694a4f', m: '#b78c6b', l: '#ffe3bd', a: '#65e4dc', e: '#fff9e7', p: '#f5a5a7' } },
  cockatiel: { family: 'cockatiel', frameSize: 24,
    image: { src: cockatielImage, idleLayers: { back: cockatielWing, front: cockatielFront } },
    goldenImage: { src: cockatielGoldenImage, idleLayers: { back: cockatielGoldenWing, front: cockatielGoldenFront } },
    palette: { s: '#4a6277', m: '#8fa2b3', l: '#ffe695', a: '#ff8d89', b: '#fff1d2', e: '#fffaf0', k: '#d49a62', p: '#ec9b9f' } },
  gutter_rat: marketArtwork(gutterRatImage, gutterRatGolden),
  rivet_beetle: marketArtwork(rivetBeetleImage, rivetBeetleGolden),
  glimmer_gecko: marketArtwork(glimmerGeckoImage, glimmerGeckoGolden),
  courier_raccoon: marketArtwork(courierRaccoonImage, courierRaccoonGolden),
  proxy_owl: marketArtwork(proxyOwlImage, proxyOwlGolden),
  bloom_axolotl: marketArtwork(bloomAxolotlImage, bloomAxolotlGolden),
  static_moth: marketArtwork(staticMothImage, staticMothGolden),
  crown_fox: marketArtwork(crownFoxImage, crownFoxGolden),
  pocket_pangolin: marketArtwork(pocketPangolinImage, pocketPangolinGolden),
  green_slime: { family: 'slime', palette: { s: '#347c45', m: '#58d65e', l: '#a5f58a', a: '#efffc4' } },
  purple_slime: { family: 'slime', palette: { s: '#67428d', m: '#ab72e1', l: '#d6a5ff', a: '#f5e8ff' } },
  blue_slime: { family: 'slime', palette: { s: '#28598d', m: '#519ee8', l: '#99d7ff', a: '#e0f5ff' } },
  red_slime: { family: 'slime', palette: { s: '#8e3243', m: '#e86576', l: '#ffadb5', a: '#ffe9cf' } },
  black_slime: { family: 'slime', palette: { s: '#202530', m: '#424b60', l: '#77849b', a: '#d0dced' } },
  white_slime: { family: 'slime', palette: { s: '#8998ad', m: '#dbe5ef', l: '#ffffff', a: '#b9e8ff' } },
  prismatic_slime: { family: 'slime',
    sprite: pixelSprites.slime.map((row, index) => row.replace(/m/g, ['r', 'p', 'b', 'g', 'w'][Math.min(4, Math.floor(index / 3))])),
    palette: { s: '#5e567d', l: '#fff4dc', a: '#ffffff', r: '#ef748d', p: '#c28bea',
      b: '#65b9f3', g: '#72e9a1', w: '#f2dd92' } },
}
const goldenPetPalette: PixelPalette = { m: '#d8ad4c', l: '#fff0a8', a: '#ffd45c' }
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
  return new PixelArtIcon(id, name, artwork.family, artwork.sprite ?? pixelSprites[artwork.family], artwork.palette, tier, marker, tone, artwork.frameSize, artwork.image)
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
for (const pet of petRegistry.all()) {
  const artwork = requireArtwork(petArtwork, pet.id)
  iconRegistry.add(create(`pet:${pet.id}`, pet.name, artwork))
  for (const palette of pet.palettes.filter((palette) => palette.id !== 'base')) {
    if (palette.id === 'golden' && artwork.image && !artwork.goldenImage) throw new Error(`Missing golden artwork: ${pet.id}`)
    const variant = palette.id === 'golden'
      ? { ...artwork, sprite: pixelSprites[artwork.family], palette: { ...artwork.palette, ...goldenPetPalette, s: '#897039' },
        image: artwork.goldenImage }
      : requireArtwork(petArtwork, `${palette.id}_slime`)
    iconRegistry.add(create(`pet:${pet.id}:${palette.id}`, `${pet.name} - ${palette.name}`, variant))
  }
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
