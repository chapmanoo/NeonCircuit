export const currentVersion = '0.1.0'
export const legacyVersion = '0.0.1'

export interface PatchNote {
  version: string
  title: string
  changes: string[]
}

// Keep releases newest first and add an entry whenever currentVersion changes.
export const patchNotes: PatchNote[] = [
  {
    version: '0.1.0',
    title: 'Companions on the circuit',
    changes: [
      'Pets have arrived! Manage your collection and choose one active companion in the new Menagerie.',
      'Meet Green Slime and its colorful companions, alongside Nova Ferret, Cockatiel and NEKO-01, through contracts, rare finds and Procurement.',
      'Raise and feed your pets for skill bonuses, and manage your active companion through the Equipment Pet Module.',
      'Animated companions now accompany your operator, with distinctive artwork and reduced-motion support.',
      'Explore the new Pets index in the Field Guide for detailed companion and progression information.',
      'Existing saves remain compatible, including companion rewards from contracts you already completed.',
    ],
  },
  {
    version: '0.0.2',
    title: 'A clearer view from the street',
    changes: [
      'A guidance drone and expanded contracts help operators find their next steps.',
      'The new Field Guide and improved skill navigation make the circuit easier to explore.',
      'Clearer activity tracking and combat health displays keep your progress and readiness in view.',
      'New display themes and sizing options improve readability and accessibility.',
      'Read release summaries at login and revisit them in the Field Guide.',
    ],
  },
]

export function compareVersions(left: string, right: string): number {
  const parse = (version: string) => {
    if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error('Invalid saved game version')
    const parts = version.split('.').map(Number)
    if (parts.some((part) => !Number.isSafeInteger(part))) throw new Error('Invalid saved game version')
    return parts
  }
  const a = parse(left)
  const b = parse(right)
  for (let index = 0; index < 3; index++) {
    if (a[index] !== b[index]) return a[index] < b[index] ? -1 : 1
  }
  return 0
}

export function notesSince(version: string): PatchNote[] {
  return patchNotes.filter((note) => compareVersions(note.version, version) > 0 && compareVersions(note.version, currentVersion) <= 0)
}
