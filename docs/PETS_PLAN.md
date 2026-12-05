# Pets — Implementation Plan

## Goal

Add a collectible menagerie whose fed pets grant passive bonuses. The operator may have one active pet beside them in the overview scene; that pet costs no feed and grants twice its normal effect. Keep pet definitions and acquisition rules data-driven so new pets do not require pet-specific branches in the simulation or UI.

## Player-facing rules

- Owned pets persist in the save and are managed from a dedicated Menagerie page.
- Each pet independently configures its feed policy, quantity per serving, and feeding interval, creating a useful ongoing item sink. A policy can name a fixed item or let the player choose an eligible inventory item. Only inactive pets consume upkeep; their bonus is disabled while hungry, and pets are never lost for lack of feed.
- One owned pet can be active at a time, selected from the Menagerie and displayed in Equipment's Pet Module. Manage Pet on that module navigates to the Menagerie without changing the active pet. This is not a second inventory equipment slot. The active pet is displayed beside the operator, does not consume feed, and contributes twice its configured bonus.
- Each pet levels independently from 1 to 99 using the skill XP curve. While active, it gains 25% of each individual player XP award, rounded down, without reducing player XP. Other fed pets receive 10% of each activity or combat XP award, retaining fractional XP. Successfully paid inactive upkeep also grants XP at 10% of that item's fence value per hour, settled for the feed interval.
- Reaching level 99 adds 1% action speed to each of that pet's effects and unlocks its golden palette swap. The palette is cosmetic; the active pet doubles the full effect, including the level bonus.
- Pets can be earned through existing contract/accomplishment rewards, found through configured rare activity drops, or bought once from Procurement-gated offers.
- Start without a pet-maintenance skill. Revisit that progression only if feeding needs a deeper mechanic.

Feed policies, intervals, costs, bonus values, rare-drop chances, and Procurement requirements vary by pet. The XP rules are shared by every pet.

## Integration design

### Procurement concept companions

The concepts in `poc/pets` are implemented as one-time Menagerie purchases, using existing Procurement level and currency checks. Each listed effect starts at 3% shorter actions while fed and 6% while active; level 99 adds 1% per effect before the active multiplier.

| Pet | Bonus skills | Procurement level | Price | Inactive upkeep |
| --- | --- | --- | --- | --- |
| Nova Ferret | Scavenging, Infiltration | 10 | 5,000 PLS | 1 Algae Culture (`culture_t0`) every hour |
| Cockatiel | Procurement, Streetwise | 25 | 15,000 PLS | 1 Algae Culture (`culture_t0`) every two hours |
| NEKO-01 | Electronics, Robotics | 40 | 35,000 PLS | 1 Copper Wire (`wire_bundle`) every four hours |

All three use shared pet progression, inactive feeding, active selection and secret level-99 golden palettes. The concept card's suggested global speed and extra Electronics XP are not separate mechanics; the confirmed bonuses above use the existing duration modifier pipeline. Each follows its concept, with the same silhouette in gold. Cockatiel uses a 24x24 frame; NEKO-01 and Nova Ferret use 32x32 frames for their proportions and details. Slimes remain 16x16. Family-based scene motion gives the cyber-cat a breathing sway, the ferret a wiggle and the cockatiel a tilt and hop, respecting reduced motion. They are not slime-merge ingredients.

NEKO-01 uses the supplied reference image with its background removed, fitted and grounded within its existing 32x32 icon frame. Its level-99 variant recolors the chassis gold while retaining the pink lights and cyan connector. In scenes, both variants blink briefly every six seconds in addition to the gentle idle sway; portraits remain static and reduced motion disables the blink. Nova Ferret also uses a background-free reference image, with gold fur at level 99 and the same harness and pose in both palettes. Cockatiel uses its background-free reference pose with gold feathers at level 99. Base and golden artwork retain matching geometry, animation families and ground alignment.

Cockatiel's raised wing holds the reference pose for eight seconds, then moves over 1.6 seconds before repeating. Separate, palette-matched wing and foreground layers support CSS-only playback. Only active scene artwork animates; collection and LUMEN-8's pet portraits remain static. Reduced motion freezes the reference pose.

Larger frames add genuine artwork detail rather than stretching the compact sprites. `PixelArtIcon` records the frame and padded canvas sizes; `PixelIcon` fits existing UI slots or renders at a native pixel scale. Scenes use two screen pixels per frame unit, adapt the pet wrapper and shadow, anchor motion to the feet and reserve extra operator space. Projectile origins follow the operator's adjusted position. Frame size is artwork metadata, not save data or a gameplay modifier.

### Slime content and secret merge

All six colored slimes eat any player-selected stash item, one per two inactive hours. Each has a unique palette and shared XP rules. Each effect starts at 2% shorter actions when fed and 4% when active; level 99 adds 1% per effect before the active multiplier.

| Slime | Bonus skills | Acquisition |
| --- | --- | --- |
| Green | Scavenging | Dead Drop: Salvage Sweep |
| Blue | Extraction, Refining | Wire the Bench |
| Red | Fabrication, Electronics | Field Upgrade |
| Purple | Programming, Hacking | Hot-Wired Hardware |
| Black | Infiltration, Streetwise | 0.01% per completed activity action or combat victory |
| White | Biocultivation, Pharmacology | Procurement level 50, 50,000 PLS |

The Prismatic Slime and merge option remain hidden from player-facing indexes and notes until all six colored slimes are owned at level 99. At that point the Menagerie reveals **Merge Slimes** with an explicit permanent-consumption warning. The player chooses when to merge; it is never automatic.

Merging consumes all six slimes and their per-pet state, creating one level-1 Prismatic Slime. It needs no upkeep, retains every colored slime's base effect while inactive, and doubles all its effects while active within the existing cap. Reaching level 99 again unlocks the extra 1% action speed and Golden palette. If a consumed slime was active, Prismatic becomes active; otherwise the active selection stays unchanged. Palettes are Prismatic (base), Green, Purple, Blue, Red, Black, White and Golden; these are cosmetic only.

Consumed slimes cannot be re-granted by archived contract backfills, purchases or drops. Ownership of a merge-result definition records consumption via its `mergeFrom` ingredients without a duplicate save flag. Restoration rejects coexisting ingredients. Secret-aware indexes exclude consumed ingredients.

- Add a `PetDefinition` and `petRegistry` under `src/domain` and `src/content`, following the existing typed content and `ContentRegistry` patterns. Definitions hold stable IDs, display data, a feed policy, a pet-specific typed bonus, and acquisition metadata.
- Keep the first release's bonus type narrow and compatible with the existing activity-duration modifier pipeline. Resolve pet bonuses alongside other sources in `ActivityModifiers`, including the existing 50% cap; double only the active pet's contribution. Add new effect types through a typed extension when a concrete pet needs them, not through arbitrary callbacks or pet-ID checks.
- Add a `PetCollection` domain service for ownership validation, active-pet selection, purchases, and feed/upkeep queries. Reuse `Inventory`, `SkillProgression`, and normal currency transaction conventions rather than implementing a second inventory or skill model.
- Add an optional `pets` field to `PlayerState`; initialize and validate it in `upgradePlayerState` so existing IndexedDB and JSON saves remain loadable without changing `schemaVersion`. Validate owned IDs, uniqueness, active ownership, feed timestamps, and registry references.
- Store per-pet level and XP with collection state and keep progression rules in a pet progression domain service. Reuse the skill XP threshold curve; award each active pet floor(25% of each player XP award), award other fed pets 10% of each activity/combat XP award with fractional XP retained, and grant 10% of consumed-item value per hour after successful upkeep. Cap levels at 99.
- Process feeding and pet XP in the shared elapsed-time simulation, including while idle and during offline progress. Consume feed atomically, report consumption through the existing simulation summary, and leave a hungry pet owned but inactive-effect. Apply the same offline elapsed-time cap as the rest of `GameSimulation`.
- Add store commands for selecting, acquiring, and purchasing pets. Persist successful changes using the existing store pattern; keep React components as readers of state and callers of store commands.
- Add a Menagerie page and navigation entry. Show owned/available pets, bonus and active multiplier, feed status/cost, acquisition requirements, and clear hungry/locked states.
- Keep the golden palette option absent from the UI until the pet reaches level 99, then reveal the palette selection and apply its 1% per-effect speed bonus. Register base and golden artwork/palette variants through the existing pixel-art validation path.
- Render the active pet as a crisp-pixel sprite grounded behind the operator in `ActivityScene`. Each artwork family has a suitable idle animation that respects reduced-motion settings. Select motion by artwork family, not pet-ID branches, and register artwork through the existing pixel-art validation path.
- Extend content validation, save/persistence tests, and `docs/CONTENT_GUIDE.md` with the pet registration and balancing rules.

## Implementation sequence

1. **Define the content and state model:** add typed pet definitions, registry entries, feed item references, supported bonus type, and registry validation.
2. **Implement collection and save compatibility:** add the optional save field, migration/validation, and `PetCollection` operations for selection, acquisition, and level-gated purchases.
3. **Integrate feeding and effects:** process due feed costs in `GameSimulation` even when idle; expose fed/hungry status; resolve normal and doubled active bonuses through `ActivityModifiers`.
4. **Connect acquisition sources:** award pets through registered quest rewards and rare-drop definitions, and add Procurement-gated one-time offers. Keep all source definitions data-driven.
5. **Add pet progression and palette unlocks:** implement shared 1-99 XP rules for active action XP and successfully paid upkeep; apply the level-99 action-speed bonus and reveal the golden palette.
6. **Build the Menagerie and scene display:** add the page, store actions, accessible statuses, and the active-pet sprite beside the operator.
7. **Document and verify:** update the content guide and roadmap; run focused domain, progression, persistence, content-validation, UI, and full build/test checks.

## Acceptance criteria

- Existing saves without pet data load unchanged; valid pet state survives save/load and JSON import/export, while malformed or unknown pet IDs produce the repository-standard visible load error.
- A pet can be acquired by each supported path, purchases enforce Procurement level and price, and duplicate ownership or invalid active selection cannot grant extra pets or bonuses.
- Loading or importing a save backfills missing pet rewards from already completed contracts without replaying currency or XP payouts or resetting owned pet state. Load-time grants are persisted immediately.
- Inactive pets consume exactly their own configured feed item and quantity at each due interval during both online and offline progress, even while the operator is idle. Different pets can use different items and appetites. Active pets consume no upkeep. Insufficient feed disables the bonus without consuming other inventory or losing the pet.
- Every owned pet has independent level/XP state, gains 25% of each player XP award while active (rounded down), and fed inactive pets gain 10% of activity/combat XP plus value-based XP when scheduled upkeep is successfully paid. Levels stop at 99.
- Each pet gains the 1% per-effect speed bonus at level 99; the golden palette remains cosmetic and is not discoverable in the UI before level 99.
- Selecting an owned pet makes it visible beside the operator, exempts it from feed consumption, and doubles only its bonus. Switching active pets preserves the one-active-pet invariant.
- The Equipment Pet Module shows the active pet with a Manage Pet button, not a dropdown. Manage Pet opens the Menagerie without changing pet state; activation and dismissal are managed there.
- Pet effects use the same modifier resolution and cap as the existing effects, with no pet-ID branches in the core simulation or modifier resolver.
- The Menagerie communicates bonus values, feed requirements/status, active status, and acquisition requirements in accessible text.
- LUMEN-8 includes a searchable, registry-driven Pets index with artwork, effects, upkeep, acquisition sources and shared XP rules, plus a Pets mechanics topic. It does not reveal the secret golden palette.
- Version 0.1.0 patch notes describe the Menagerie, first pet, feed and XP rules and LUMEN-8 knowledge additions without spoiling the secret cosmetic. Returning players see the release through the existing version-acknowledgement flow.
- Slime merge visibility, combined bonuses, no-upkeep behavior, palette round trips and consumed-pet acquisition guards are covered by domain and UI tests. Public patch notes do not reveal the hidden merge.
- Content validation rejects invalid pet definitions, feed references, acquisition requirements, and artwork. Focused tests cover feeding boundaries, offline/idle behavior, effect stacking/capping, save migration/validation, and store/UI commands.

## Deliberately deferred

- A new general achievement framework or pet-care skill.
- Pet breeding, naming, multiple active pets, and further bespoke animations beyond the registered idle-pose and family-based CSS motion.
- Additional bonus families until the first release demonstrates a need beyond activity-duration modifiers.
