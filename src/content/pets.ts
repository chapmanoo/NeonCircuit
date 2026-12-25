import { ContentRegistry } from '../domain/ContentRegistry'
import { PetDefinition } from '../domain/Pet'
import type { PetMarketSource } from '../domain/Pet'

const hour = 60 * 60 * 1000
const districtOffer = (home: string, next: string, nextLevel: number): string =>
  `A rare offer that can appear on the ${home} market board while you visit, once ${next} opens at Procurement level ${nextLevel}. It stays until you buy or dismiss it.`
const marketPet = (
  id: string, name: string, description: string, feedItemId: string, feedHours: number,
  skillIds: [string, string], marketSource: PetMarketSource, acquisition: string,
) => new PetDefinition(id, name, description, { kind: 'fixed', itemId: feedItemId }, 1, feedHours * hour,
  skillIds.map((skillId) => ({ skillId, durationReductionPercent: 3 })), undefined, acquisition, { marketSource })

/** Companions found only through the Procurement market. */
const marketPets: PetDefinition[] = [
  marketPet('gutter_rat', 'Gutter Rat', 'A friendly charcoal rat with oversized ears, a patched harness and cyan whisker lights.',
    'culture_t0', 2, ['scavenging', 'procurement'], { kind: 'district-offer', districtId: 'undercity' },
    districtOffer('Undercity', 'Rust District', 10)),
  marketPet('rivet_beetle', 'Rivet Beetle', 'A chunky rust-red mechanical beetle with a bolted shell and amber status eyes.',
    'ore_t1', 3, ['extraction', 'refining'], { kind: 'district-offer', districtId: 'rust_district' },
    districtOffer('Rust District', 'Neon Quarter', 25)),
  marketPet('glimmer_gecko', 'Glimmer Gecko', 'A small violet gecko with a curled tail and mint neon toe pads.',
    'culture_t2', 2, ['data_mining', 'streetwise'], { kind: 'district-offer', districtId: 'neon_quarter' },
    districtOffer('Neon Quarter', 'Sprawl', 40)),
  marketPet('courier_raccoon', 'Courier Raccoon', 'A masked grey raccoon carrying a tiny utility satchel with a teal clasp.',
    'culture_t3', 3, ['fabrication', 'operations'], { kind: 'district-offer', districtId: 'sprawl' },
    districtOffer('Sprawl', 'Corporate Sector', 55)),
  marketPet('proxy_owl', 'Proxy Owl', 'A compact midnight-blue cyber-owl with round cyan lenses and tidy wing plating.',
    'energy_t4', 4, ['programming', 'hacking'], { kind: 'district-offer', districtId: 'corporate_sector' },
    districtOffer('Corporate Sector', 'Biotech District', 70)),
  marketPet('bloom_axolotl', 'Bloom Axolotl', 'A peach-pink axolotl with soft green bioluminescent gills and a little nutrient collar.',
    'culture_t5', 2, ['biocultivation', 'pharmacology'], { kind: 'district-offer', districtId: 'biotech_district' },
    districtOffer('Biotech District', 'Dead Grid', 85)),
  marketPet('static_moth', 'Static Moth', 'A small soot-black techno-moth with folded circuit-pattern wings and violet antenna lights.',
    'energy_t6', 4, ['electronics', 'cybernetics'], { kind: 'district-offer', districtId: 'dead_grid' },
    districtOffer('Dead Grid', 'Citadel', 99)),
  marketPet('crown_fox', 'Crown Fox', 'A cream-and-indigo fox with large ears, a sweeping tail and a restrained cyan forehead crest.',
    'culture_t7', 4, ['robotics', 'infiltration'], { kind: 'district-offer', districtId: 'citadel' },
    'A rare offer that can appear on the Citadel market board while you visit, as soon as Citadel opens at Procurement level 99. It stays until you buy or dismiss it.'),
  marketPet('pocket_pangolin', 'Pocket Pangolin', 'A round little bronze pangolin with overlapping plates and a tiny cyan-lit supply pouch.',
    'culture_t0', 2, ['procurement', 'data_mining'], { kind: 'passive' },
    'A very rare find on any completed paid Procurement visit check in any district, including while you are away.'),
]

const coloredSlimes = [
  new PetDefinition(
    'green_slime',
    'Green Slime',
    'A little friendly blob who sticks close and helps with simple scavenging.',
    { kind: 'player-selected' },
    1,
    2 * 60 * 60 * 1000,
    [{ skillId: 'scavenging', durationReductionPercent: 2 }],
  ),
  new PetDefinition('purple_slime', 'Purple Slime', 'A curious violet blob with a knack for code and digital locks.',
    { kind: 'player-selected' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'programming', durationReductionPercent: 2 }, { skillId: 'hacking', durationReductionPercent: 2 }]),
  new PetDefinition('blue_slime', 'Blue Slime', 'A calm blue blob who helps turn rough resources into useful materials.',
    { kind: 'player-selected' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'extraction', durationReductionPercent: 2 }, { skillId: 'refining', durationReductionPercent: 2 }]),
  new PetDefinition('red_slime', 'Red Slime', 'An energetic scarlet blob who loves a busy workbench.',
    { kind: 'player-selected' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'fabrication', durationReductionPercent: 2 }, { skillId: 'electronics', durationReductionPercent: 2 }]),
  new PetDefinition('black_slime', 'Black Slime', 'A quiet charcoal blob with street smarts and a talent for slipping past trouble.',
    { kind: 'player-selected' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'infiltration', durationReductionPercent: 2 }, { skillId: 'streetwise', durationReductionPercent: 2 }],
    undefined, 'A rare find from any completed activity or combat victory (0.01% chance).',
    { activityDropChance: 0.0001 }),
  new PetDefinition('white_slime', 'White Slime', 'A gentle pearl-white blob who tends cultures and keeps the medicine bench tidy.',
    { kind: 'player-selected' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'biocultivation', durationReductionPercent: 2 }, { skillId: 'pharmacology', durationReductionPercent: 2 }],
    { requiredLevel: 50, price: 50_000 }),
]

export const petRegistry = new ContentRegistry<PetDefinition>([
  ...coloredSlimes,
  new PetDefinition('nova_ferret', 'Nova Ferret', 'A long, mischievous companion with a neon harness and a nose for salvage.',
    { kind: 'fixed', itemId: 'culture_t0' }, 1, 60 * 60 * 1000,
    [{ skillId: 'scavenging', durationReductionPercent: 3 }, { skillId: 'infiltration', durationReductionPercent: 3 }],
    { requiredLevel: 10, price: 5_000 }),
  new PetDefinition('cockatiel', 'Cockatiel', 'A chirpy, curious bird who keeps your supplier contacts in good spirits.',
    { kind: 'fixed', itemId: 'culture_t0' }, 1, 2 * 60 * 60 * 1000,
    [{ skillId: 'procurement', durationReductionPercent: 3 }, { skillId: 'streetwise', durationReductionPercent: 3 }],
    { requiredLevel: 25, price: 15_000 }),
  new PetDefinition('neko_01', 'NEKO-01', 'A loyal cyber-cat with pink status lights and a knack for workshop efficiency.',
    { kind: 'fixed', itemId: 'wire_bundle' }, 1, 4 * 60 * 60 * 1000,
    [{ skillId: 'electronics', durationReductionPercent: 3 }, { skillId: 'robotics', durationReductionPercent: 3 }],
    { requiredLevel: 40, price: 35_000 }),
  ...marketPets,
  new PetDefinition('prismatic_slime', 'Prismatic Slime', 'Six companions united into one shimmering, self-sustaining megaslime.',
    { kind: 'none' }, 1, 2 * 60 * 60 * 1000,
    coloredSlimes.flatMap((pet) => pet.modifiers), undefined,
    'Merge all six colored slimes at level 99. The merge consumes them permanently and preserves all their bonus effects.',
    { mergeFrom: coloredSlimes.map((pet) => pet.id), palettes: [
      { id: 'base', name: 'Prismatic' }, { id: 'green', name: 'Green' }, { id: 'purple', name: 'Purple' },
      { id: 'blue', name: 'Blue' }, { id: 'red', name: 'Red' }, { id: 'black', name: 'Black' },
      { id: 'white', name: 'White' }, { id: 'golden', name: 'Golden' },
    ] }),
])
