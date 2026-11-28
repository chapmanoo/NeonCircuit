export const currentVersion = '0.0.2'
export const legacyVersion = '0.0.1'

export interface PatchNote {
  version: string
  title: string
  changes: string[]
}

// Keep releases newest first and add an entry whenever currentVersion changes.
export const patchNotes: PatchNote[] = [
  {
    version: '0.0.2',
    title: 'A clearer view from the street',
    changes: [
      'A guidance drone points new operators towards their first contract and gig.',
      'The Field Guide replaces the Wiki, with reorganized sections and alphabetized skills grouped by category.',
      'Open the Skills sidebar menu to jump straight to any skill without interrupting your current gig.',
      'Your current gig stays visible in the header. On desktop, it also shows the running skill level and XP.',
      'Combat health bars animate damage and healing, change colour as health falls, and warn when no patches are ready. Health changes also appear in the header.',
      'Combat readiness now shows Defence and Vitality levels and XP. Hover over or focus the desktop combat tracker to see them in the header.',
      'Choose a high-contrast or warm-dark palette, and adjust text and panel sizes independently in Settings.',
      'Activity mastery is now called muscle memory throughout the interface and Field Guide.',
      'Optional contracts guide you towards crafting ballistic and tech weapons after the melee loadout.',
      'Returning operators can read new patch notes at login and revisit the release history in the Field Guide.',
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
