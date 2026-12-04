# Content Guide

Content uses stable IDs and typed definitions.

## Writing Voice

Player-facing text outside LUMEN-8's reference index (UI labels, notices, combat log, descriptions, contracts) speaks in-universe: a street-level fixer voice using terms such as *gig*, *jack in*, *stash*, *slot in*, *rig*, *haul*, *stim*, *patch*, *flatline* and *fence*. Keep every number, requirement and consequence explicit; the flavour frames the mechanic and never hides it. LUMEN-8 reference articles stay instructive and documentation-first. Accessible names (`aria-label`) stay plain.

## Adding an Activity

Add an `ActivityDefinition` entry in `src/content/activities.ts`. Reference a valid skill ID and existing item IDs. Set the required level, duration, experience and drop probabilities.

An activity can optionally specify `currencyReward` (a non-negative whole Pulsecoin amount per action) and `masteryBonuses`. Each bonus defines a mastery XP threshold, a duration reduction percentage and target skill categories. Bonuses apply only to other skills. Mining activities have empty item drop arrays and earn their currency directly, so inventory capacity is not a prerequisite.

The final optional constructor argument is `ActivityCosts`. Set `items` to positive whole input quantities, `currency` to the per-action Pulsecoin cost, and `equipment` to required equipped item IDs. Use the normal guaranteed drop array for recipe outputs. The shared simulation performs the exchange and switches resource-depleted activities to the highest currently completable Crypto-mining activity. Tier selection comes from registered activities' required levels, not a hardcoded blockchain list.

## Adding a Skill

Register a `SkillDefinition` in `src/content/skills.ts`, then add its activities to the activity registry. Initial and upgraded saves receive its level-1 state automatically. The skill browser, skill cards and LUMEN-8 reference index read these registries.

## Adding an NPC

Register an `NpcDefinition` in `src/content/npcs.ts` with a stable ID, name, role, description, default pose, portrait map and dialogue entries. `npcRegistry` follows the same `ContentEntity`/`ContentRegistry` protocol as other content; `validateContent` checks every NPC at startup. LUMEN-8 is the first registered NPC, not a special case in the shared renderers.

Portraits require an imported image `src`. Static portraits omit `motion`; hovering portraits use `motion: 'hover'`. An optional `thrusterSplitPercent` between 0 and 100 separates the body and jet for independently animated thrust. Do not assign drone motion to human NPCs. All shared motion respects reduced-motion preferences.

Dialogue keys are inferred from the definition. Use `npc.line('key', { objective, progress, target })` to substitute named `{objective}`, `{progress}` and `{target}` placeholders. Missing entries, variables or requested poses throw descriptive errors, never another NPC's dialogue or artwork. Keep voice and copy in content, not in React components.

Use `NpcDialogue` and `NpcPortrait` from `src/features/npcs` for presentation. Feature controllers choose dialogue, poses, highlighted controls and callbacks; definitions and renderers do not mutate quests, rewards or saves. Supply a unique `instructionId` when a surrounding dialogue references its instruction with `aria-describedby`.

NPCs may provide `tips: { greeting, entries, pose? }`. Render these with `<NpcTips key={npc.id} npc={npc} />`; the key starts a fresh conversation when switching contacts. Each panel has its own accessible controls and conversation state. NPCs without tips do not need this capability. Adding another contact requires definition/artwork registration and a feature entry point, not changes to the shared components. Preserve the legacy `tutorial.fieldGuideUnlocked` save key for existing LUMEN-8 knowledge access.

`onboardingQuestIds` in `src/content/quests.ts` is the shared introductory sequence. Its replay currently supports acquisition and equipment objectives; extend `TutorialReplay` explicitly before adding another objective kind. Replay records new receipts relative to each step's saved baseline, not existing contract completion, and requires a successful equipment action. Never clear contract history to replay guidance. Only new saves receive `tutorial.autoOnboarding`; existing saves can opt in through LUMEN-8's Replay tutorial action.

## Adding a Passive Installation

Add an `InstallationFamily` to `families` in `src/content/installations.ts` with a key, base cycle hours, and setup, upkeep and output item builders. The generator creates all eight district tiers with scaled PLS costs, cycle lengths and XP. Then give the key an entry in `installationArtwork` (`src/content/icons.ts`), using a sprite from `pixelSprites.ts`. Validation checks the skill, level, icon and every referenced item. A new passive skill needs `category: 'passive'`. The App renders the bay panel instead of activity cards for passive skills, and LUMEN-8 lists their installations.

## Adding an Item

Register an `Item` in `src/content/items.ts`. Keep the ID stable across save versions. Item values and sale proceeds are in Pulsecoin (PLS).

## Adding a Pet

Register a `PetDefinition` in `src/content/pets.ts`. Give each pet its own feed policy (`fixed` item, `player-selected` inventory item, or `none` for self-sustaining pets), quantity per serving, interval, and typed bonus effects. Only inactive pets with upkeep consume feed; the active pet is feed-free. All pets share progression rules: floor 25% of each individual activity/combat XP award while active, and passive XP equal to 10% of the consumed item's fence value per hour, paid only when a feed succeeds. Fed inactive pets receive 10% of activity/combat XP awards. Levels reuse the skill XP curve and cap at 99; level 99 adds 1% action speed per effect. Pet artwork is registered by pet ID in `petArtwork` in `src/content/icons.ts` using an existing `pixelSprites` family or a newly authored sprite. Definition `palettes` lists allowed cosmetic choices; the golden variant uses the shared gold palette. Content validation checks feed policy, skill, offer, merge ingredient and artwork references.

Quest rewards can grant registered pet IDs through `QuestRewards.pets`; activity rare finds use `ActivityDefinition.petDrops`. Both routes share `PetCollection.acquire`, so duplicate grants do not duplicate ownership. The Menagerie reads definitions and collection state; it does not contain pet-specific content branches. Existing saves receive an empty collection through `upgradePlayerState`. `GameSimulation` processes feeding online, offline, and while idle; missing feed leaves the pet owned but hungry. Active pets are feed-free and double their duration modifier, which is still subject to the shared 50% activity-duration cap. A newly merged Prismatic Slime starts at level 1; prior merged saves keep their saved level.

Use `procurementOffer: { requiredLevel, price }` for one-time Menagerie purchases. Nova Ferret, Cockatiel and NEKO-01 follow the concept art in `poc/pets`; their agreed offers, fixed feed items and bonuses are listed in [PETS_PLAN.md](./PETS_PLAN.md). Fixed-feed pets consume only their registered item, not another tier or a player-selected substitute. Add a family selector under `.scene-pet .pixel-icon[data-icon-family="..."]` in `src/effects.css` for suitable scene idle motion. Pet artwork may specify `frameSize: 16 | 24 | 32`; slimes use the compact default, Cockatiel uses 24, and NEKO-01 and Nova Ferret use 32. Keep the visible feet at zero-based sprite row `frameSize - 2`, leaving the final row transparent. NEKO-01, Nova Ferret and Cockatiel use transparent reference-image cutouts fitted to the same ground anchor instead of their pixel-grid paths, with matching golden images; NEKO-01 also has a shared blink overlay. Scene icons render at two screen pixels per frame unit, with a size-aware wrapper, ground-level transform origin and extra operator spacing. Base and golden variants share their frame size, family and motion.

Cockatiel uses matching foreground and wing image layers for each palette: its raised wing moves briefly after an eight-second hold. Menagerie and LUMEN-8's pet icons stay static, and reduced motion freezes the reference pose.

Use definition `activityDropChance` for finds from every completed action or combat victory; `PetCollection.rollActivityDrops` is shared by both simulations and skips owned/consumed pets before rolling. Black Slime uses 0.0001, not a percentage value. Existing contract rewards are backfilled on load/import without repeating currency/XP payouts.

Use `mergeFrom` to define a secret merge result. Every ingredient must be owned at level 99 before the Menagerie reveals the merge button; `PetCollection.merge` permanently consumes the ingredients and creates the result at level 99. Prismatic combines the six colored slimes' modifiers, uses feed policy `none`, and offers its prismatic base, six colors and golden palette. It is not a drop, quest reward or purchase. Consumed IDs are derived from owned merge-result definitions and cannot be reacquired, including by contract backfills. `visibleDefinitions` is shared by the Menagerie and LUMEN-8, hiding the secret until eligible and hiding consumed ingredients afterward. See [PETS_PLAN.md](./PETS_PLAN.md) for slime bonuses and acquisition routes.

## Pixel Artwork

`src/content/pixelSprites.ts` contains hand-drawn, limited-palette sprites. Compact icons default to a 16-by-16 frame; larger companions can use 24-by-24 or 32-by-32 frames composed with the shared `PixelCanvas`. `.` is transparent; `o`, `s`, `m`, `l` and `a` are outline, shadow, material, highlight and accent pixels. `PixelArtIcon` validates artwork against its declared frame size, adds eight pixels of canvas padding and caches one SVG path per color. Larger frames do not support tier badges or skill markers. The shared `PixelIcon` component uses the icon's canvas size for its SVG viewBox: `size` fits fixed UI slots, while optional `pixelScale` preserves integer source-pixel scaling in scenes without changing accessible text labels.

Register item IDs (or tiered item-family stems) in `itemArtwork` in `src/content/icons.ts`. Tier suffixes `_t0` through `_t7` add numbered, color-coded district badges (1-8). Each weapon, medical supply and equipment family has its own silhouette. Add new skill artwork and a 5-by-5 action marker to `skillArtwork`; activity icons automatically reuse their first guaranteed output's artwork, their skill marker and their level tier. Activities with no item output use the skill sprite. Scene overrides distinguish the starter scavenging locations; combat artwork follows the enemy family rather than legacy training labels.

The icon registry uses `item:`, `activity:`, `skill:`, `enemy:`, `installation:` and `pet:` ID namespaces. Each pet defines its own typed bonus effects. Pet golden-palette variants use the same sprite with a shared palette swap and are only exposed by the Menagerie at level 99. New content without matching artwork throws a clear registration error instead of displaying a generic fallback. Run the icon coverage tests when extending content.

## Action Scenes and Visual Effects

The current-activity panel shows an animated pixel stage instead of only a progress bar. `src/content/operatorSprites.ts` builds operator frames (up to 32-by-32, same letter palette as icons) from reusable head, torso, leg, arm and tool layers. `PixelAnimation` validates that a motion has at least two equal-sized frames and a 60-2000ms frame duration; `PixelCanvas` is the shared rasterizer used by icons and animations.

`src/content/scenes.ts` maps each skill to an `ActionScene` (motion, verb, particle effect and setting) and each combat style (`melee`, `ballistic`, `tech`) to a fighting scene; `ActionSceneDirector` resolves the scene for the active activity or the idle state. When adding a skill, add one entry to the skill scene map — content validation fails if any non-combat activity has no scene. Settings (`street`, `foundry`, `lab`, `netspace`, `market`, `arena`) control the stage colours and seeded `PixelSkyline`; effects (`dust`, `sparks`, `code`, `bubbles`, `coins`, `scan`, `slash`, `tracer`, `bolt`) are styled in `src/effects.css`. Combat stages also show HP meters, the enemy sprite, hit flashes and damage numbers. All motion respects `prefers-reduced-motion`.

## Adding Equipment

Register an `EquipmentItem` (an `Item` subclass) with its slot, skill requirements and per-skill duration reductions. New slots can be added to the shared `equipmentSlots` definition. Equipping and modifier resolution do not need item-specific code. Identical spare tools stack in inventory; only the equipped copy contributes modifiers.

Supported slots include `utility`, `weapon`, `body`, `cyberdeck`, `drone` and `implant`. Optional combat statistics supply minimum/maximum damage, base weapon accuracy, flat mitigation, evasion and maximum health. The final optional `WeaponProfile` specifies style, matching ammunition ID and magazine capacity, or charge capacity for replaceable charged weapons. Use `HealingItem` for medical supplies, and `PharmaceuticalItem` for validated durations and damage/accuracy/evasion/damage-reduction effects.

## Tiers, Requirements and Combat

Add connected tier definitions in `src/content/progressionContent.ts`; the current tier levels are 1, 10, 25, 40, 55, 70, 85 and 99. Keep existing IDs stable and provide guaranteed renewable sources for every recipe ingredient. Price procurement with `SupplierPricing.cost`. `validateContent` runs `ArbitrageAudit`, which rejects any recipe chain fed by purchased goods that sells for at least its PLS cost.

`ActivityCosts.skills` adds supporting skill requirements. `slots` requires an equipped slot without tying a recipe to one specific item; `equipment` still supports exact-item prerequisites. Non-mining activities receive local mastery duration reductions automatically, and the shared modifier resolver caps total reduction at 50%.

For combat, register an `EnemyDefinition` with level, XP multiplier, style resistances and optional armour piercing. `defenceRatings` maps damage types to non-negative hit-defence ratings; `armour` maps types to signed flat armour (positive reduces successful-hit damage, negative increases it). `combat.ts` creates canonical `CombatActivityDefinition` entries with `isEncounter` set to true; register them in the activity registry. Legacy entries remain registered for saves but are excluded from primary encounter/LUMEN-8 browsing. Combat skill and supplies come from the equipped `WeaponProfile`, not the activity's legacy style or recipe inputs. Damage and defensive outcomes award XP immediately; mastery and loot require victory.

`WeaponProfile.attackIntervalMs` controls base combat cadence, `armourPenetrationPercent` affects positive target armour, and `role` documents the family's purpose in combat and LUMEN-8 views. Omitted fields preserve legacy cadence and zero penetration. `CombatRules` owns the counter cycle, accuracy, signed-armour damage and exact expected-hit calculations; predictions and real attacks share it. New enemies and weapon families need data registration, not item-ID branches. Verify a concrete preferred same-tier matchup instead of making one weapon uniformly superior.

Content validation runs when the application store initializes and in automated tests. It checks input/output references, positive quantities, currency costs, attainable level requirements, equipment references and modifier skill references.

## Adding a Faction

Register a `FactionDefinition` in `src/content/factions.ts` with a stable ID, display copy, one or more skill unlock requirements and ascending reputation tiers. Unlock requirements use registered skill IDs and valid 1-99 levels. Tier thresholds are positive and strictly ascending; tier 0 is the reputation floor.

Each tier's `completionCycleHours` sets its faction's fixed UTC-aligned turn-in cycle. Use positive whole hours that do not increase at higher tiers. Each faction accepts up to eight turn-ins in its current cycle; a tier increase immediately changes the cycle and retains turn-ins that fall within it. Current factions use 12, 6 and 3 hours.

Register `FactionContractDefinition` entries for that faction with existing item IDs, positive whole quantities, PLS/reputation rewards and a valid minimum tier index. Keep template IDs stable because accepted contracts snapshot requirements/rewards but retain template lineage for validation and display.

The generated catalog covers every production family at all eight district tiers for both factions. Item tiers 0–2 require reputation tier 0, 3–5 require tier 1, and 6–7 require tier 2. Along production chains, request fewer units of later goods but pay more PLS and reputation per delivery and a larger premium over fencing; account for batch sizes and recipe costs. New definitions must pay more PLS than the fence value of the complete requested bundle; `validateContent` enforces this. Existing offers and accepted contracts keep their saved rewards.

`FactionNetwork` handles unlocking, offer expiry/refill, mulligans, cancellations and atomic submission. It does not select factions or contracts by ID branches. Players with the required goods can accept and complete an offer in one transaction, respecting its faction's turn-in limit. Mulligans replace unaccepted offers; cancelling accepted contracts deducts half the saved reputation reward, stopping at zero. Demotion withdraws unaccepted offers above the new tier, but does not invalidate accepted contracts. Players can track one accepted faction contract independently of the fixer contract tracker; tracking clears when the contract is cancelled or completed. `validateContent` checks faction, skill, tier and item references at startup. Reputation and faction visibility remain hidden until a registered unlock requirement is met. The Faction page, field guide and first-contact LUMEN-8 onboarding read the shared faction state.

## Adding a Contract

Register a `QuestDefinition` in `src/content/quests.ts`, using stable contract and objective IDs. Provide typed objectives, prerequisite contract IDs, activity/tab leads and a `QuestRewards` value. `acquire` accumulates real item receipts; `activity` counts completed actions from mastery (combat mastery means victories); `equip` checks a reusable slot and optional exact item/minimum equipment level; `level` accepts any listed skill; `ready` checks the shared starter combat-preparation baseline. Targets and rewards are non-negative whole numbers (targets must be positive).

Rewards specify PLS in `currency`, related skill IDs/amounts in `experience`, and optionally `weaponExperience` for the actual equipped combat skill. The journal applies registered level caps, never grants mastery, and pays only when all objectives and prerequisites are satisfied. The UI and online/offline simulation consume the same definitions; new contracts need no item-specific simulation or page branches. Keep archived IDs/targets stable across releases because they are the payout ledger.
