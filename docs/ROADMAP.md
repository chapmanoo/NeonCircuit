# Roadmap

## Phase 1 MVP

- Scavenging
- Inventory and item selling
- Skills and experience
- Persistent IndexedDB saves
- Offline progression
- JSON save import/export

## Phase 2 — Playable Production Slice Implemented

- Refining, Electronics and Fabrication, each with three recipes
- Input and currency consumption with atomic output transactions
- Three crafted tools with equipment requirements and duration modifiers
- Activity mastery tracking and integration with blockchain mastery buffs
- Recipe sources, uses, equipment effects and requirements in LUMEN-8's reference index
- Offline production interruption and consumption summaries

Acceptance: gather scrap, refine ingots and wire, assemble a circuit, fabricate and equip a multitool, and verify faster Scavenging. Recipes must stop without overspending when inputs are depleted. Tools, production progress and mastery must survive save/reload.

Later Phase 2 extensions: additional per-activity mastery milestones, permanent purchasable skill upgrades and more equipment slots.

## Phase 3

- Combat and Operations

## Phase 4

- Hacking, cyberdecks, cyberware and research

## Player Feedback — Implemented

- Combat targets appear only after unlocking the skill that counters their style and require that skill's level; an unlocked target can still be fought with another unlocked weapon skill.
- Replaced repetitive combat warnings with concise, in-world Street Intel based on the target and loadout; weapon suggestions omit DPS and supply mechanics, while clearance and supply blockers remain visible separately.
- Reflowed combat encounter cards to keep attack, matchup and enemy threat estimates readable across screen sizes, with clearer labels for damage and defeat time.
- Replaced the cramped mobile bottom navigation with a top menu, including tutorial and faction guidance. Healing thresholds can be edited freely and are validated when the player leaves the field or presses Enter.
- Collapsed LUMEN-8's Skills, Activities and Items index groups by default; the last expanded group in each index is remembered while the app remains open, without changing save data.
- Reserved a dedicated inventory badge row so stack quantities no longer cover tier artwork; activity rows show current input/output stock beside each action's costs and yields.
- Reorganized combat encounter estimates into operator, matchup and threat panels, and removed the repeated generic "Street intel" disclaimer.
- **Procurement city market implemented (0.2.0):** Procurement now visits eight districts with a fixed fee per check, a guaranteed ordinary item, weighted valuable finds with per-district drought protection, permanent contacts, and a ten-card market board of expiring offers that only fills while the screen is open. Nine market companions were added. See the [design record](./PROCURMENT_REWORK.md) and the Procurement Market section of the [architecture notes](./ARCHITECTURE.md).
- Made six-unit Procurement deliveries faster than matching gathering actions, even at their speed-reduction cap, while retaining supplier pricing that prevents resale arbitrage. (Superseded in 0.2.0: the delivery gigs were replaced by paid market visits.)
- Increased XP requirements linearly above level 40 and tapered XP/hour gains from tier 3 onward; reduced active-pet XP share to 25%, added a 1% action-speed bonus at pet level 99, and made newly merged Prismatic Slimes start at level 1. Existing merged saves retain their saved level.
- Added exact hit-chance, damage, evasion and damage-reduction effects to combat-stim choices.
- Let the sidebar discipline list use more available height on tall displays; the Skills page's ranked overview remains available.
- Added a hidden LUMEN-8 Discoveries tab that unlocks after the first secret, shows undiscovered secrets as anonymous entries, tracks golden pet palettes (except Prismatic Slime's) and the Prismatic Slime, and backfills existing saves.
- Added an optional Make X action count to material- and currency-consuming gigs, with persistent online and offline completion.
- Revealed skills and navigation progressively through the opening contracts, with unlock requirements in LUMEN-8. Added post-First-Breach specialist contracts; existing saves follow the same unlocks and stop locked active gigs on load.
- Expanded the Performance Log with cumulative combat damage, healing, dodges, XP, Pulsecoin, items, gig completions and other gameplay totals, including offline progress. Existing saves recover available skill, acquisition and gig history; reconstructed totals can be incomplete.
- Added a tracking-start timestamp and a twice-confirmed Performance Log reset, without resetting gameplay progress. Older logs whose start date was not recorded show it as unknown.
- Added periodic BOOST prompts that temporarily double non-combat action speed for 15 seconds or grant level-scaled Defence and Vitality XP in combat, with 60–90 second cooldown windows.
- Added a tutorial drone that links new players to their first quest and gig. Dispatch Board leads start collapsed; LUMEN-8 explains how to track a contract and its progress.
- Added a Guide Me action to LUMEN-8's actionable tutorial steps and eased the spotlight dimming for readability.
- New operators start idle and decide when to begin their first gig.
- Renamed the Contracts navigation item to Dispatch Board.
- Restored existing progressed operators to Crypto-mining when their save has no active gig; combat setbacks remain idle.
- Reordered LUMEN-8's knowledge to Mechanics, Skills, Activities and Items; skills are grouped by category and alphabetized.
- Rebranded the in-game reference as LUMEN-8, the player's point of contact for knowledge and tips.
- Added optional ballistic and tech weapon fabrication contracts after the melee loadout contract.
- Kept the current gig in a sticky header across pages and show operator health there during combat.
- Added the running skill's level and XP progress to the gig pane and the desktop header.
- Animated combat health in the scene and header, with health-based colour, fading health changes and an out-of-patches warning.
- Added high-contrast and warm-dark colour schemes plus independently adjustable text and panel sizes in settings; display preferences are saved and restored between sessions.
- Standardized player-facing references to muscle memory, including LUMEN-8's knowledge.
- Added Defence and Vitality levels, progress bars and recorded combat XP to combat readiness and the expandable desktop combat tracker.
- **Pet collection implemented:** Six colored slimes provide distinct bonuses with shared 1–99 XP and any-item/two-hour upkeep. Acquisition mixes existing contracts, a global rare drop and a level-50 Procurement purchase. A secret manual merge at six level-99 slimes creates an upkeep-free level-1 Prismatic companion with combined effects and selectable palettes. See the [pet implementation plan](./PETS_PLAN.md).

## Player Feedback - TO-DO
- Surface core LUMEN-8 mechanics guidance earlier for returning or experienced players who have already learned the systems before the full guide becomes available.

## Develop wants — Implemented

- Added grouped, alphabetized skill shortcuts to the sidebar navigation.
- Added release notes for returning players and a searchable patch history through LUMEN-8.
- Added an Ask for a tip panel below LUMEN-8's ordered navigation categories with cycling gameplay tips. All four portraits gently hover with a separately pulsing jet; reduced-motion preferences disable both animations.
- Revised LUMEN-8's onboarding, knowledge greeting and tips with a precise android voice: short status reports, explicit next actions and clear offers of assistance.
- Established a typed NPC definition/registry and shared dialogue, portrait and tip components. LUMEN-8 is content-backed; future contacts can register their own identity, voice, artwork and optional tips without duplicating presentation or altering onboarding saves.
- Added supply recovery to onboarding: missing crafting materials are traced to unlocked guaranteed sources, including nested inputs. LUMEN-8 explains the next action by default; Guide Me optionally spotlights only the current control and never clicks it or navigates for the player. Recovery waits support normal-view breaks; dry wallets are routed to free income.
- Stabilized the LUMEN-8 guidance panel's corner during live progress and scrolling. It prefers bottom-right and only chooses top-right for a new target or viewport size when needed to keep the highlighted control unobstructed.
- Added Minimize Guidance breaks while tutorial gigs run; monitoring continues and LUMEN-8 returns automatically when the waiting milestone completes. An optional Skip Tutorial link jumps to persistent on-call LUMEN-8 access without completing contracts or paying their rewards; the handoff dims the whole interface without retaining the previous quest spotlight. Existing saves retain their knowledge access through the legacy save key.
- Automatic onboarding now applies only to newly created saves. Existing saves without the new eligibility marker have LUMEN-8 access immediately, while an explicitly in-progress tutorial resumes at its saved step after an update. Replay tutorial on LUMEN-8's page rehearses every opening milestone using separate, saved practice baselines and explicit equipment actions, without resetting the save or repeating completed contract rewards. Knowledge access remains available during replay; normal activity costs still apply.
- LUMEN-8, a hovering service droid with bright headlight eyes and original pixel-art portraits (idle welcome, pointing, scanning while gigs run, and on-call handoff), welcomes new operators in a focused overlay. It describes the next tutorial action by default; selecting Guide Me dims the interface and spotlights only that action's control without activating it. One-step instructions follow the opening contract milestones across pages, unlock LUMEN-8's knowledge after Field Upgrade, and leave the player in control.

## Developer wants TO-DO

- weather and daynight cycle; should be smooth/subtle changes when rain starts/stops and day/night should cycle over ~1hr 20 minutes (40 minutes day, 40 minutes night); weather should be rain/heavy rain/overcast/clear skys/foggy. This should make the background more dynamic.
- obfuscate FE code to avoid technical exploitation or data mining
- haggling with fences
- Factions and reputations
    - integrate factions following OO principle to allow easy implementation of new factions
    - Reaching skill thresholds opens the player to oppurtunities with factions; factions offer the player new types of contracts - these act as item syncs; they desire various amounts of different items and reward the player with PLS and progress towards the next tier of reputation with that faction - higher tiers unlock more contracts.
    - Contracts offered by factions are only available for a limited time (several hours for the player to accept), but once the player accepts one they have no limit on when they can complete it. A player can only have a limited number of faction contracts available at a time
    - reputations is hidden from the navigation window and the wiki until the player reaches the conditions to unlock the first faction (it can be any faction they meet the requirements for first); at which point LUMEN-8 informs the player they've attracted the attention of X faction (X is placeholder for whichever faction it is) and proceed to give a small onboarding around the mechanics for the faction and reputation
