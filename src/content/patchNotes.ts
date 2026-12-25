export const currentVersion = '0.2.0'
export const legacyVersion = '0.0.1'

export interface PatchNote {
  version: string
  title: string
  changes: string[]
}

// Keep releases newest first and add an entry whenever currentVersion changes.
export const patchNotes: PatchNote[] = [
  {
    version: '0.2.0',
    title: 'The city is your supply chain',
    changes: [
      'Procurement is now a city market: pay a fixed fee per check in a district and your contacts find local stock, with at least one ordinary item every check and rare valuable finds that grow likelier after a dry spell.',
      'Eight districts open from Undercity to the Citadel. Each has its own contacts, stock and prices, and any ordinary item you could otherwise craft can turn up there.',
      'Keep the market screen open during a visit to see the market board: expiring flash sales, bulk consignments, dealer offers and introductions. Expiry continues while you are away, and offers never appear while the screen is closed.',
      'Passive visits are a complete route to level 99, online and offline, with a 24-hour offline cap. Active shopping earns more XP for a visible extra cost.',
      'Nine new companions join the Menagerie: eight rare district offers that stay until bought or dismissed, and one rare find from any paid visit. Each has its own boosts and upkeep.',
      'The three old delivery gigs are retired. A running delivery is stopped on load, your muscle memory carries over to the matching visit, and nothing is lost or rewarded.',
    ],
  },
  {
    version: '0.1.8',
    title: 'A steadier signal',
    changes: [
      'A little maintenance under the hood keeps the circuit running more smoothly.',
      'Memory shards get a closer check on import, and a recovery screen offers a way back if the interface glitches.',
    ],
  },
  {
    version: '0.1.7',
    title: 'A clearer circuit',
    changes: [
      'LUMEN-8 now shows individual mechanics topics and groups Skills, Activities and Items into collapsible indexes.',
      'Inventory quantities and activity input and output stock are easier to read, while combat encounters show clearer matchup and threat information.',
      'Mobile navigation now opens from a top menu, with tutorial and faction guidance updated to match.',
      'Healing thresholds can be edited freely and are checked when you finish the entry.',
      'Combat targets appear as their counter-style skills unlock, with level requirements tied to those skills. Your equipped weapon still determines combat training.',
      'Street Intel offers target-specific advice on your loadout and readiness; clearance and supply blockers are shown separately.',
      'Active encounters that no longer meet their skill requirements stop when loading or on the next tick.',
      'Procurement delivers larger batches faster than gathering, with supplier prices above resale value.',
      'Higher-level training and companion progression have been rebalanced for a steadier journey.',
      'Combat stim choices describe their effects, and the discipline list uses more space on taller screens.',
    ],
  },
  {
    version: '0.1.6',
    title: 'Guidance on the circuit',
    changes: [
      'LUMEN-8 explains each tutorial step first; Guide Me optionally highlights the current action without taking control.',
      'Dispatch Board leads start collapsed. The tutorial now explains tracking a named contract, and its tracker remains visible during guidance.',
      'Tutorial progress is saved so you can continue after an update or a break.',
      'LUMEN-8 briefly explains BOOST the first time you use it in a gig and in combat.',
      'LUMEN-8 may have more to share with observant operators.'
    ],
  },
  {
    version: '0.1.5',
    title: 'Operators back on the circuit',
    changes: [
      'Existing progressed operators with no active gig resume in Crypto-mining.',
      'Non-combat gigs switch to Crypto-mining when resources run out.',
      'Combat defeats and medical-supply interruptions remain idle until you choose your next move.',
    ],
  },
  {
    version: '0.1.4',
    title: 'A smoother first shift',
    changes: [
      "Use Guide Me to spotlight LUMEN-8's current tutorial action whenever you want.",
      'New operators now begin idle and can choose when to start their first gig.',
      'Find contracts from the Dispatch Board navigation.',
    ],
  },
  {
    version: '0.1.3',
    title: 'A clearer path through the circuit',
    changes: [
      'Set an optional Make X count for gigs that consume materials or Pulsecoin, including while offline.',
      'Discover skills as you progress through contracts, with new specialist contracts and unlock requirements in LUMEN-8.',
      'Existing saves retain their skill progress and passive installations; active gigs in locked skills stop on load.',
      'Explore expanded Performance Log records for combat, experience, Pulsecoin, items and gigs, including offline progress. Some older history is recovered where available.',
      'Clear the Performance Log independently of gameplay progress, with confirmation before resetting your records.',
      'Select an equipment slot to see and swap to alternatives from your locker.',
      'Combat now stops if a weapon swap selects a locked skill, and spent charged-weapon replacements appear in the Performance Log.',
    ],
  },
  {
    version: '0.1.2',
    title: 'Factions on the circuit',
    changes: [
      'Build reputation with the Scrap Syndicate and Deadlight Network by completing faction delivery contracts.',
      'Discover new faction offers, exchange unwanted offers and unlock more contracts as your reputation grows.',
      'Track contracts and their objectives while you explore the circuit.',
      'Combat training is more evenly shared across weapon, Defence and Vitality skills.',
      'Fed inactive companions now grow alongside your active work.',
      'Automation installations bring in larger resource hauls, while Overclock and repeatable PLS rewards have been rebalanced.',
      'Level-capped skills turn new XP into muscle memory instead of losing it.',
    ],
  },
  {
    version: '0.1.1',
    title: 'Overclock the circuit',
    changes: [
      'Periodic BOOST prompts now appear during activities, giving you a chance to overclock your current gig or encounter.',
      'Activating BOOST on a gig doubles action speed for 15 seconds, accelerating both progress and rewards.',
      'During combat, BOOST grants Defence and Vitality experience that grows with your skill levels.',
      'Missed or used BOOST prompts start a new 60–90 second cooldown.',
      'You can replay the introductory tutorial through LUMEN-8 whenever you need a refresher.',
      'Display preferences are now remembered more reliably between sessions.',
    ],
  },
  {
    version: '0.1.0',
    title: 'Companions on the circuit',
    changes: [
      'Pets have arrived! Manage your collection and choose one active companion in the new Menagerie.',
      'Meet Green Slime and its colorful companions, alongside Nova Ferret, Cockatiel and NEKO-01, through contracts, rare finds and Procurement.',
      'Raise and feed your pets for skill bonuses, and manage your active companion through the Equipment Pet Module.',
      'Animated companions now accompany your operator, with distinctive artwork and reduced-motion support.',
      'Explore the new Pets index with LUMEN-8 for detailed companion and progression information.',
      'Existing saves remain compatible, including companion rewards from contracts you already completed.',
    ],
  },
  {
    version: '0.0.2',
    title: 'A clearer view from the street',
    changes: [
      'A guidance drone and expanded contracts help operators find their next steps.',
      'LUMEN-8 knowledge and improved skill navigation make the circuit easier to explore.',
      'Clearer activity tracking and combat health displays keep your progress and readiness in view.',
      'New display themes and sizing options improve readability and accessibility.',
      'Read release summaries at login and revisit them with LUMEN-8.',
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
