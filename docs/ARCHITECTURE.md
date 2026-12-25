# Architecture

## Boundaries

- `src/engine` contains browser-independent progression and simulation logic.
- `src/content` contains strongly typed data definitions.
- `src/app` contains Zustand application state.
- `src/features` contains shared skill-resource views, equipment management and LUMEN-8's reference index.
- IndexedDB persistence is isolated behind `src/engine/persistence.ts`.
- Shared reusable domain abstractions live in `src/domain`: `ContentEntity`, `ContentRegistry`, `Item`, `SkillDefinition`, `ActivityDefinition`, `Inventory`, `SkillProgression`, and `EnemyDefinition`.
- New skills should add a `SkillDefinition` and register it with `skillRegistry`. Initial player state and old-save upgrades create missing skill states from that registry. Activity browsing, skill cards and LUMEN-8 reference access use the activity's skill ID rather than a hardcoded Scavenging level.
- New items should extend or instantiate `Item` and register it in `itemRegistry`.
- Normal activities instantiate `ActivityDefinition`; combat uses the reusable `CombatActivityDefinition` subclass with enemy/style metadata. Register either in `activityRegistry`, without branching on activity IDs.

## Simulation

The simulation accepts elapsed milliseconds and an injected random function. It completes actions in batches, validates inventory capacity, awards experience once per action, and updates activity progress.

Online and offline progress call the same `processElapsed` function.
Work and pet upkeep cover at most the first 24 hours of an elapsed span; remaining wall-clock lease and pharmaceutical timers still expire at the current time.

## Currency and mastery

Currency identity is defined in `src/content/currency.ts`. The existing `credits` save field remains the numeric Pulsecoin balance to preserve old saves without currency conversion or loss.

`ActivityDefinition` supports optional direct currency rewards and typed mastery bonuses. `GameSimulation` awards currency and activity-specific mastery exactly once per completed action. `ActivityModifiers` resolves unlocked cross-skill duration reductions and their sources for both the engine and UI. Content, rather than mining-specific engine branches, defines blockchain rewards and milestones.

`activityMastery` is an additive, optional save field for backward compatibility. The save upgrade preserves balances, existing skill-wide mastery, active actions and timestamps; it adds missing registered skills and initializes activity mastery without fabricating historical per-activity progress.

## Production and equipment

Crafting recipes are normal `ActivityDefinition` instances with typed `ActivityCosts`: item inputs, currency cost, and required equipped item IDs. There is no separate crafting timer or duplicate recipe table.

`ActivityRequirements` supplies the same level, equipment, material, wallet and capacity checks to the UI, commands and simulation. `Inventory.exchange` aggregates item quantities and validates the full transaction before modifying anything; output capacity is checked after input consumption, by counting the stack slots (`ceil(quantity / 99,999)` per item) the resulting inventory would use. `GameSimulation` spends currency and grants XP/mastery only alongside a successful exchange. Resource-depleted interruptions select the highest required-level Crypto-mining activity that passes the same requirements check. The simulation continues with its remaining elapsed budget and resets action progress on the switch, without recursively applying a new offline cap. Notifications and summaries preserve the original interruption and name the recovery activity. Other interruption types still stop without recovery.

`EquipmentItem` extends `Item` with typed slots, skill requirements and duration modifiers. `Equipment` owns equipping, swapping and unequipping transactions. `ActivityModifiers` resolves equipment and blockchain bonuses once each and exposes their sources. Adding a recipe or tool requires content registration, not a new simulation branch.

The optional `equipment` save field defaults to an empty loadout on legacy saves; missing production skills default to level 1. Existing inventory, wallet, XP and mastery are preserved. Invalid saved loadouts and unsupported save versions raise a visible loading error instead of resetting the save.

## Factions and Reputation

`FactionDefinition` and `FactionContractDefinition` extend `ContentEntity`; `factionRegistry` and `factionContractRegistry` hold typed faction and contract content. `FactionNetwork` owns unlock discovery, reputation tiers, deterministic timed offers, acceptance, atomic item turn-in and first-unlock onboarding state. UI components consume its read-only state and store commands rather than faction-ID branches.

Optional `factionState` preserves legacy saves. It stores unlocked faction IDs, reputation points, available offer snapshots, accepted contract snapshots, completed offer IDs and first-onboarding state. Reputation tiers are derived from ascending content thresholds. Available offers expire from wall-clock timestamps and accepted contracts have no expiry. `upgradePlayerState` restores and validates faction records, unlocks already-qualified factions and refreshes at the save's real-time clock; `GameSimulation.processElapsed` refreshes the network before work and idle updates.

Offer templates are selected deterministically for each faction network cycle and slot. Each new offer expires six hours after creation; existing saved offers retain their original expiry. Offer and contract records snapshot item requirements and PLS/reputation rewards, so active contracts cannot change when content is reloaded or edited. Acceptance removes an available offer and refills the network; submission uses `Inventory.exchange` atomically, grants PLS/reputation once and records the stable completed offer ID.
Refilled slots prefer unlocked factions with remaining turn-in capacity, balancing offers among those factions. Existing offers remain available for acceptance even if their faction has reached its limit.

Each faction accepts at most eight turn-ins per fixed UTC-aligned cycle. `FactionTier.completionCycleHours` defines its cycle length; promotion immediately uses the shorter tier's current cycle and counts any turn-ins within that cycle. Per-faction turn-in timestamps are saved alongside the payout and retained for the longest tier cycle. Existing saves without timestamps start with an empty quota history. A full quota blocks only that faction's turn-ins, not acceptance or other factions; wall-clock timestamps make reset work after reload and offline time.

Faction navigation and field-guide mechanics stay hidden until at least one registered faction unlocks. The first unlock queues a one-time LUMEN-8 dialog behind existing tutorial/replay guidance. LUMEN-8 directs the player to the real faction navigation button, then explains the reputation board; completing or skipping the guidance persists the existing onboarding flag without accepting a contract.

On narrow screens the navigation is a top menu. Tutorial and faction guidance direct players to the menu control before highlighting a hidden navigation destination; selecting a destination closes the menu.

## Guided Contracts

`QuestDefinition` extends `ContentEntity` with typed acquisition, activity, equipment, level and composite-preparation objectives, prerequisites, navigation leads and rewards. `questRegistry` defines the tutorial and district ladder. Validation checks references, targets, reward skills and prerequisite cycles.

`QuestJournal` owns historical milestone evaluation and one-time payouts. `GameSimulation` records actual acquired quantities and updates contracts at completed production actions and combat event boundaries, so reward-induced level changes occur identically online and offline. Victory objectives use activity mastery, never generic completed-action totals. Store equipment/preparation commands refresh the journal and persist together with their payouts; tick completions also save immediately.

Optional `questProgress` stores acquisition counts, objective high-water marks and completed IDs, preserving schema version 1. Legacy migration infers only guaranteed drops from recorded completed-action mastery and known owned/discovered items; rare-drop totals are not invented. Existing journal saves are validated and deep-cloned without replaying payouts. The React board only reads this state; following a lead changes browsing, never the active simulation.

Persistence snapshots state before asynchronously opening IndexedDB, keeping the completed-contract ledger, PLS, XP and display preferences in the same saved transaction even if another tick or command runs meanwhile. Saves from the same session are committed in request order; loading waits for pending saves, and concurrent hydration requests share one load.

## NPC Presentation

`NpcDefinition` extends `ContentEntity`; `npcRegistry` holds stable NPC identities, roles, portrait/motion data, dialogue and optional tips. LUMEN-8's content lives in `src/content/npcs.ts`. Dialogue formatting is browser-independent and rejects missing variables; content validation rejects missing artwork, invalid portrait settings and incomplete tips.

`src/features/npcs` contains NPC-independent dialogue, portrait and tip components. Static, hovering and thruster portraits use the same renderer; conversation state and accessibility IDs are local to each tip panel. Feature controllers retain behavior: `TutorialDrone` still owns onboarding milestones, focus, highlighting, pause and skip, while the knowledge page selects LUMEN-8 as its contact. NPC definitions do not own quest rewards or persistence.

`ActivitySupplyRecovery` derives a restocking step from live inventory and registered guaranteed activity outputs. It recursively accounts for the output batch's inputs, checks activity eligibility, avoids supply cycles and uses free income for currency shortages. It does not mutate inventory or quests. Onboarding highlights skill-menu navigation for recovery and resumes the original objective once its required inputs are present; paused recovery is keyed to its resource target, not only the contract milestone.

New saves set `tutorial.autoOnboarding`; unmarked existing saves migrate to completed guidance with knowledge access unlocked. `TutorialReplay` tracks a separate objective cursor and per-step acquisition baselines, so archived contracts and existing inventory cannot skip practice steps. Successful equipment commands confirm the equipment practice step. The application store persists replay transitions; the original `QuestJournal` still owns real, one-time payouts. Replay keeps knowledge access and normal activity costs, supports interruption/reload, and ends without changing the completed-contract ledger.

## Full Skill Progression

`progressionContent.ts` generates typed, connected resource/recipe/equipment definitions from district tiers; `combat.ts` uses those same tier levels for enemy ladders. Legacy IDs and values remain registered. Content tests verify guaranteed renewable acquisition paths, supplier prices and increasing activity XP rates. Integration tests execute every max-level activity with a valid prepared loadout.

`SkillProgression` reads the registered skill maximum. `ActivityModifiers` includes bounded local mastery, cross-skill bonuses and equipment, capped at 50% in the same resolver used by UI and simulation. `InventoryExpansion` owns priced capacity purchases; store commands persist successful transactions.

## Passive Installations

`InstallationDefinition` (setup and upkeep `ResourceBundle`s, outputs, cycle length, XP) is a `ContentEntity` held in `installationRegistry`. `InstallationBays` is the single command/query object for `PlayerState.installations`: it handles bay unlocks, phase derivation (`locked`/`empty`/`idle`/`running`/`ready`) from `startedAt` and a supplied `now`, build/start/collect/decommission, and save restoration. It reuses `Inventory`, `SkillProgression` and `QuestJournal` instead of duplicating payment, XP or quest tracking. Because phases are derived from timestamps, `processElapsed` never touches installations, and online, offline and reload behave identically. Store commands persist each successful transaction; the UI only reads `BayStatus`.

## Procurement Market

`src/content/procurement.ts` defines the eight districts (generated from the shared tier levels), their fixed fees and XP, contacts, stock and tuning constants in `marketRules`. Stock is built from item IDs and an explicit legacy-item assignment, never from display names: ordinary goods are the baseline roll, while components, supplies and equipment form the valuable pool. A valuable item's per-check chance is its category's share of a fixed expected value divided by its worth (fence value times the best faction turn-in ratio), so pricier goods are rarer and faction payouts cannot make a visit profitable. `validateContent` requires every item to be stocked or explicitly excluded and bounds expected fence and turn-in value below the fee.

`MarketVisitActivity` is a normal `ActivityDefinition` with the district fee as its currency cost and no fixed drops, so visits occupy the single active-gig slot and run through the shared online/offline loop in `GameSimulation`. `ProcurementMarket` is the single command/query owner for `PlayerState.procurement`: pre-flight checks (a held result is delivered, or the stash is known full, before any fee), `completeCheck` (ordinary item, valuable roll with per-district drought counters, the passive companion roll and contact progress; a result that does not fit is stored once as `pending` and never rerolled), `watch` (qualifying screen time, capped per call so background throttling cannot create catch-up arrivals), card generation, expiry, purchase and dismissal. Reads never write to the save; commands do. Time and randomness are injected. Ordinary cards keep absolute expiry timestamps; companion cards have none and share the board cap with a three-card limit. Companion offer rolls use a fixed chance and never consult drought progress.

`ActivityModifiers` keeps a visit's posted cadence and fee, exposing pet, muscle-memory and BOOST bonuses as `experienceMultiplier` instead. Paid checks skip the global activity pet drops, so the Black Slime is unobtainable from Procurement. The store's `tick` forwards elapsed time to `watch` only when the market panel has reported itself open and the document is visible. `ProcurementMarket.restore` validates saved offers, pending results, contacts and counters, drops cards for companions already owned and rejects invalid data without replacing the save. `ProcurementMigration` retires the three delivery gigs: a running delivery is stopped with a notice, muscle memory and completion history carry to the matching visit, and nothing is rewarded.

## Pet Platform

`PetDefinition` entries are held in `petRegistry`, with six colored slimes, nine market companions (`marketSource`: eight district offers and one passive find) and a secret Prismatic merge result. `PetCollection` owns validated collection state, one active pet, Procurement purchases, player-selected/fixed/no-upkeep feed policies, and feed deadlines. `GameSimulation` advances inactive upkeep in the shared online/offline clock, including while idle; fed pet-specific duration modifiers are resolved by `ActivityModifiers`, with the active pet doubled and the existing 50% cap retained. Active pets receive floor(25% of each activity/combat XP award); paid upkeep grants passive XP from the consumed item's fence value. Level-99 pets gain 1% action speed per effect. Both simulations share global and activity-specific pet drop processing. A definition's `mergeFrom` list gates its secret discovery until all ingredients reach 99; merging consumes them and creates a level-1 result. Owned merge results prevent ingredient reacquisition and preserve combined bonuses without duplicate ownership flags. Palette choices are definition-driven and validated on restore. Optional pet state upgrades legacy saves and backfills missing archived rewards without changing the save schema version; shared secret-aware indexes, the Menagerie, Pet Module and overview scene consume definitions without pet-ID branches.

## Combat Simulation

`CombatSimulation` advances to the next player attack, enemy attack or absolute pharmaceutical-expiry event, preserving clocks and enemy health across ticks. `GameSimulation` shares a single elapsed budget across combat, crafting and resource-depletion mining recovery. Damage-derived weapon/Vitality XP and defensive-outcome XP are recorded immediately; mastery and loot require victory. Canonical enemy entries replace skill-labelled training in the UI while legacy IDs remain loadable.

Canonical encounters use a separate counter-style unlock skill: melee targets require Tech Warfare, ballistic targets require Close Quarters, and tech targets require Ballistics. Targets are hidden in the combat list and field guide until that skill is unlocked; the locked-activities filter only reveals targets above the unlocked skill's level. Both the unlock skill and equipped weapon skill must be available, but only the unlock skill supplies the encounter's level requirement. Weapon damage still trains its own skill. Existing active encounters that no longer meet these requirements stop on load or the next tick.

`CombatRules` owns the type counter cycle, attack-rating versus type-defence accuracy, signed flat armour, penetration and critical power. Prediction and actual attacks use the same damage function; expected DPS averages all integer rolls and critical outcomes rather than approximating blocked damage from endpoints. Enemy profiles hold type defence/armour, and weapon profiles hold cadence, penetration and a reusable role description. `ActivityModifiers` resolves weapon cadence with existing mastery so engine clocks and UI progress agree. Fields are optional for compatibility; no balance branches depend on individual weapon/enemy IDs.

The optional `combat` save field also holds configurable healing, selected/active pharmaceutical, absolute dose expiry, per-skill XP and recent outcomes. `PharmaceuticalItem` and `HealingItem` are typed reusable supplies. Buff expiry uses simulation time, including idle time and wall-clock time beyond the offline cap; renewal only occurs during combat.

The combat threshold input keeps an unsaved draft while edited. Blur or Enter submits it through the store's existing 1–95 whole-percent validation; invalid entries display the store notice and revert to the last saved threshold.

`WeaponLoadout` owns magazine reloads, per-attack spending and identical charged-copy replacement. `weaponState` stores the equipped copy's supplies; `itemCharges` tracks returned partial/depleted inventory copies, with unrecorded copies implicitly fully charged. `Inventory.remove` maintains copy metadata, including sales. Equipment transactions return loaded rounds atomically and preserve charges. Save upgrades initialize legacy fields, validate supplies/timers and reject invalid state visibly. Store activity transitions reset encounters, not health or active doses; predictions and rest use the same combat service.
