import { ContentRegistry } from '../domain/ContentRegistry'
import { InstallationDefinition } from '../domain/Installation'
import type { RewardDrop } from '../domain/Activity'
import { InstallationBays } from '../domain/InstallationBays'
import { progressionDistricts, progressionLevels } from './progressionContent'

interface InstallationFamily {
  key: string
  name: string
  description: string
  baseHours: number
  setup: (id: (key: string) => string) => RewardDrop[]
  setupValue: number
  upkeep: (id: (key: string) => string) => RewardDrop[]
  upkeepValue: number
  outputs: (id: (key: string) => string) => RewardDrop[]
}

const stack = (itemId: string, quantity: number): RewardDrop => ({ itemId, quantity })

/** Families are tiered automatically; add a new family here to add a new passive installation line. */
const families: InstallationFamily[] = [
  {
    key: 'grow_vat', name: 'Hydroponic Grow-Vat', baseHours: 1,
    description: 'A sealed nutrient vat that grows cultures and distils medkits. Feed it starter cultures each cycle.',
    setup: (id) => [stack(id('alloy'), 4), stack(id('circuit'), 2), stack(id('culture'), 4)], setupValue: 20,
    upkeep: (id) => [stack(id('culture'), 2)], upkeepValue: 2,
    outputs: (id) => [stack(id('culture'), 15), stack(id('medicine'), 3)],
  },
  {
    key: 'server_rack', name: 'Server Rack', baseHours: 2,
    description: 'A stolen-power rack that scrapes data and compiles breach software. Burns energy cells each cycle.',
    setup: (id) => [stack(id('circuit'), 6), stack(id('alloy'), 2)], setupValue: 25,
    upkeep: (id) => [stack(id('energy'), 2)], upkeepValue: 3,
    outputs: (id) => [stack(id('data'), 18), stack(id('software'), 3)],
  },
  {
    key: 'leach_rig', name: 'Ore Leach Rig', baseHours: 3,
    description: 'A chemical leach rig that strips ore from salvage and casts a little alloy. Needs salvage feedstock each cycle.',
    setup: (id) => [stack(id('alloy'), 6), stack(id('circuit'), 2)], setupValue: 30,
    upkeep: (id) => [stack(id('salvage'), 3)], upkeepValue: 3,
    outputs: (id) => [stack(id('ore'), 21), stack(id('alloy'), 4)],
  },
]

export const installationRegistry = new ContentRegistry<InstallationDefinition>()
for (const [tier, level] of progressionLevels.entries()) {
  const id = (key: string) => `${key}_t${tier}`
  const value = 5 + tier * 5
  const activityXp = 15 + tier * 18 + tier * tier * 8
  const activityMs = 6000 + tier * 400
  for (const family of families) {
    const cycleMs = Math.round((family.baseHours + tier * 0.5) * 3_600_000)
    installationRegistry.add(new InstallationDefinition(
      id(family.key), `${family.name} (${progressionDistricts[tier]})`, family.description, InstallationBays.skillId, level, cycleMs,
      { items: family.setup(id), currency: family.setupValue * value },
      { items: family.upkeep(id), currency: family.upkeepValue * value },
      family.outputs(id),
      // Roughly 15% of the XP an active skill earns over the same real time.
      Math.round(activityXp * (cycleMs / activityMs) * 0.15),
      activityXp * 20,
    ))
  }
}

export const installations = Object.fromEntries(installationRegistry.all().map((entry) => [entry.id, entry])) as Record<string, InstallationDefinition>
