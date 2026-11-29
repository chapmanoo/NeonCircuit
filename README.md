# Neon Circuit

A browser-based cyberpunk idle RPG built with React, TypeScript and Vite.

## Development

```powershell
npm install
npm run dev
```

## Validation

```powershell
npm test
npm run build
```

## Deployment

The `main` branch deploys automatically to GitHub Pages after tests pass. In the repository's **Settings > Pages**, set the build and deployment source to **GitHub Actions**. The site will be available at <https://chapmanoo.github.io/NeonCircuit/>.

## Release Notes

For each release, update `currentVersion` and prepend a concise player-facing overview in `src/content/patchNotes.ts`. Summarize features, improvements and fixes; keep exact bonuses, prices, unlock requirements, formulas and artwork implementation details out of release notes. Document gameplay details in LUMEN-8's knowledge index and technical details in the contributor guides. Set the matching npm version with `npm version <version> --no-git-tag-version` so both `package.json` and `package-lock.json` stay in sync. Keep earlier entries for LUMEN-8's patch history. Existing saves without a release version are treated as 0.0.1; the upgrade popup remains pending until dismissed.

Name feature branches exactly after the version being built (for example, `0.1.2`).

## Playable Content

- All 21 originally proposed skills plus Crypto-mining, with activities through level 99
- Automation, a passive farming-style skill: build grow-vats, server racks and leach rigs into up to seven bays, pay upkeep per cycle, and collect hours later (timers run offline)
- Activity selection and automatic action completion
- Inventory capacity and item rarity
- Pulsecoin (PLS), a fictional cryptocurrency used for item selling
- Eight resource-free blockchains with deliberately modest Pulsecoin income
- Activity mastery, next-unlock guidance and searchable skill activities
- Live supply-clock estimates for running jobs with per-action material or currency costs
- Compact Skills overview showing all skill levels together, with shortcuts to browse each skill
- Renewable salvage, ore, data and cultures feeding seven production skills
- Weapons, armour, production tools, cyberdecks, drones, implants and medical supplies
- 32 enemy encounters with type-specific defence, signed flat armour and a clear Melee > Ballistic > Tech > Melee counter cycle
- Four distinct same-tier weapon roles, damage-derived XP, reloads and identical charged-weapon replacements
- Configurable automatic healing and renewable timed combat pharmaceuticals
- Fixer contracts guiding starter production, combat preparation, specialist skills and district clearance through level 99
- Automatic one-time PLS and related-skill XP task rewards, with persistent online/offline milestones
- Hacking, infiltration, supplier purchases, contact contracts and drone businesses
- Inventory search, category filters, 99,999-unit stacks, purchasable storage slots and a bulk sell panel
- Timestamp-based offline progression
- IndexedDB saves with JSON import/export
- Responsive cyberpunk interface
- Original pixel display typography for headings and navigation, with the original typeface available under **Settings > Display Typeface**; the choice is saved with your operator
- Colour scheme, text size and panel size are saved with your operator and restored when you return
- **Settings > About** includes a note from the creator on the use of AI in the project
- Hand-drawn pixel-grid SVG icons for every item, activity and skill, shared across gameplay and LUMEN-8's reference index
- Animated pixel action stage showing the operator rummaging, hammering, hacking, mining blocks or fighting, with themed settings, particle effects, reward floats and combat HP/damage readouts over a parallax neon-city backdrop (reduced-motion aware)

## Craft Your First Tool

Open the **Dispatch Board** for the guided route. Available leads appear first; choose **All contracts** to inspect the full progression ladder. The fixer board tracks gathering, production and equipped gear, recommends combat preparation, and awards modest one-time PLS and related XP. The overview highlights your next contract. Activity leads navigate without changing your running job; press **DEPLOY** yourself when ready.

Skills appear as their associated contracts become available, with Electronics following the copper-wire milestone. Crypto-mining opens alongside Refining through the Mesh Safety Net contract so emergency income stays available. After First Breach, specialist contracts open the remaining skills. LUMEN-8's Skills index shows each unlock requirement. Skipping the tutorial does not bypass these requirements. On loading or importing an existing save, a gig whose skill is still locked stops; skill progress and passive installations are retained.

1. Gather at least 24 Scrap Metal through Scavenging to unlock Refining.
2. Select Refining: smelt 3 Alloy Ingots (12 scrap), then reclaim 2 Copper Wire (3 scrap). Use Make X to set the desired number of actions.
3. Select Electronics: assemble 1 Circuit Board using 1 ingot and 2 wire.
4. Select Fabrication: make 1 Salvage Multitool using the remaining 2 ingots, 1 circuit and 5 PLS.
5. Equip it through Inventory or Equipment for 10% shorter Scavenging actions.

Activities repeat until stopped or their requirements are no longer met. Gigs that consume materials or Pulsecoin also offer an optional Make X action count, capped at the number current supplies can fund; each action produces the yield shown on its card. The gig stops when the count is reached, including offline. Changes to supplies or requirements can still interrupt it early. Running out of materials or Pulsecoin before reaching the count automatically switches you to your highest currently available Crypto-mining blockchain, including during offline progress. Manual stops, completing a count, full storage and missing equipment do not trigger this switch. Recipe cards list per-action costs, owned inputs and outputs. Restock and manually restart the original recipe when ready.

The running gig's supply clock estimates how long its current materials and currency will last at the current action speed, accounting for progress and guaranteed returns. Mastery, random drops, contract rewards, full storage and expiring gear can change the result or interrupt a job sooner. Combat consumption varies with the fight and has no reliable supply countdown.

## Progress Beyond the Starter Loop

Use **Browse skills / combat** to switch between gathering, production, utility and combat, or open **Combat** directly. The progression panel shows your next unlock; enable **Show locked activities** to inspect the complete ladder. Missing-input guides jump to the relevant producer, and item links open LUMEN-8 source/use entries.

LUMEN-8 activity entries include **Open in [skill]** (or **Open in Combat**) to return to the matching action card, including locked activities. This only navigates: choose **DEPLOY** or **ENGAGE** when ready to replace your current activity.

Pixel-art corner badges numbered 1-8 identify district tiers, not your skill level. Activity icons also carry a small skill/action marker; item and enemy families use distinct silhouettes.

The display font is generated from its pixel glyphs with `python tools\build-neon-font.py` (requires the Python `fonttools` package); the generated font is included in the repository.

Extract ores and collect local salvage, then refine alloys and assemble circuits. Fabrication produces weapons, ammunition, armour and workstations; Electronics supplies energy cells and cyberdecks. Biocultivation feeds Pharmacology and Cybernetics. Programming supplies hacking software, while Robotics builds drones for Operations. Later districts unlock at levels 10, 25, 40, 55, 70, 85 and 99.

Choose an enemy in **Combat**. Your equipped weapon determines Close Quarters, Ballistics or Tech Warfare XP, awarded immediately from actual damage. Avoided and mitigated damage trains Defence; battle damage trains Vitality. Loot and mastery require victory. Start level-1 encounters unarmed or manufacture weapons and armour; higher enemies reward counter-style setups.

In **Combat readiness**, select crafted medicine, configure the healing threshold (1-95%), and choose Overclock or Aegis. Pharmaceutical doses renew on expiry while fighting; empty stock continues combat without a boost. Magazines reload matching inventory ammo/energy automatically, and charged weapons cycle only through usable identical copies. Required healing or weapon supplies running out triggers Crypto-mining. Defeat stops combat; stop your activity and rest for free before returning.
