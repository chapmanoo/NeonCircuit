# Project: Cyberpunk Incremental RPG

## 1. Your role

Act as an experienced game designer, principal software engineer, systems architect and UI/UX designer. Work with me to design and incrementally implement a browser-based cyberpunk idle RPG inspired by the gameplay depth, progression systems and interconnected mechanics of Melvor Idle and Melvor 2.

Reference material:
- https://melvor2wiki.github.io/
- https://wiki.melvoridle.com/

Use these games as inspiration for mechanical principles, not as a source of code, copyrighted assets, balancing tables, or directly replicated content.

The objective is to create an original, extensible game with its own identity, setting and mechanics.

Do not immediately begin implementing the entire game. First inspect the existing repository, establish requirements, identify architectural decisions and produce a phased development plan.

## 2. Game vision

The game takes place in a sprawling dystopian cyberpunk megacity controlled by corporations, criminal syndicates, autonomous machines and competing underground factions.

The player begins as an insignificant street-level operator with minimal equipment, money and reputation.

Through training skills, gathering resources, manufacturing equipment, hacking networks, completing contracts, engaging in combat and installing cybernetic augmentations, the player gradually becomes one of the most powerful independent operators in the city.

The game should primarily be menu-driven, rather than featuring a controllable character in a rendered world.

It should support both active and idle gameplay, rewarding players for making intelligent decisions about progression without requiring continuous interaction.

### Core design pillars

- Long-term character progression.
- Interconnected and meaningful skill systems.
- Resource gathering and production chains.
- Equipment and character optimisation.
- Automated combat.
- Meaningful offline progression.
- Unlockable locations and gameplay mechanics.
- Rare items and collection milestones.
- Multiple viable progression paths.
- A satisfying sense of discovery.
- An economy with meaningful resource sinks.
- Extensibility for future content.
- No reliance on artificial daily engagement mechanics or pay-to-win systems.

The player should regularly encounter situations where progression in one skill creates opportunities in another.

## 3. Core gameplay loop

The fundamental gameplay loop should be:

1. Select an activity to perform.
2. Automatically repeat that activity over time.
3. Earn experience, resources, currency or equipment.
4. Unlock new activities through progression.
5. Process acquired resources into more valuable materials.
6. Manufacture or purchase improved equipment.
7. Improve efficiency and combat capabilities.
8. Access more dangerous and rewarding content.
9. Discover new progression opportunities.
10. Repeat at increasingly advanced levels.

The gameplay loop should encourage players to alternate between activities rather than indefinitely training one skill.

For example:

- Scavenge electronic components.
- Refine the components into circuitry.
- Manufacture a cyberdeck.
- Use the cyberdeck to infiltrate corporate networks.
- Acquire encrypted research data.
- Use that data to unlock advanced cybernetic implants.
- Manufacture and install those implants.
- Gain access to previously inaccessible combat encounters.

## 4. Skill system

Design a modular skill system with an initial maximum level of 99, configurable for future expansion.

Each skill should support:

- Experience and levels.
- Configurable experience curves.
- Level-gated activities.
- Action completion intervals.
- Resource requirements.
- Resource outputs.
- Equipment modifiers.
- Unlockable upgrades.
- Activity-specific mastery.
- Rare rewards.
- Skill-specific progression milestones.
- Integration with other skills.

Consider the following proposed skills. These are candidates to evaluate, not a requirement to implement every skill immediately.

### Gathering skills

| Skill | Purpose |
|---|---|
| Scavenging | Recover scrap metal, electronic components and abandoned technology. |
| Extraction | Obtain minerals, industrial materials and rare alloys. |
| Data Mining | Harvest data, encryption keys and information from digital networks. |
| Biocultivation | Grow synthetic organisms, medicinal compounds and biological materials. |
| Procurement | Acquire resources through underground contacts and supply networks. |

### Production skills

| Skill | Purpose |
|---|---|
| Refining | Convert raw resources into usable industrial materials. |
| Electronics | Manufacture circuitry, processors, sensors and cyberdeck components. |
| Fabrication | Manufacture weapons, armour, tools and mechanical equipment. |
| Cybernetics | Manufacture, upgrade and maintain cybernetic implants. |
| Pharmacology | Produce medical supplies, stimulants and combat-enhancing compounds. |
| Programming | Develop software, hacking utilities and combat scripts. |
| Robotics | Construct drones, automated machinery and robotic companions. |

### Utility skills

| Skill | Purpose |
|---|---|
| Hacking | Infiltrate systems, bypass security and acquire restricted resources. |
| Infiltration | Conduct covert operations, espionage and high-risk extraction missions. |
| Streetwise | Improve criminal contacts, trading opportunities and underground access. |
| Operations | Manage passive businesses, infrastructure and automated resource production. |

### Combat skills

| Skill | Purpose |
|---|---|
| Close Quarters | Melee weapons and close-range combat proficiency. |
| Ballistics | Conventional firearms and ranged weapons. |
| Tech Warfare | Energy weapons, offensive software and electronic warfare. |
| Defence | Damage mitigation and defensive equipment proficiency. |
| Vitality | Health, survivability and physical resilience. |

Evaluate these skills for overlap, gameplay depth and meaningful interactions before finalising the skill roster.

Avoid implementing skills that exist only to increase the number of available skills.

## 5. Activity and mastery system

Every trainable skill should consist of individual activities.

For example, Scavenging might contain:

- Abandoned Alleyways.
- Residential Waste Facilities.
- Industrial Scrapyards.
- Decommissioned Androids.
- Corporate Disposal Sites.
- Military Wreckage.
- Forbidden Research Facilities.

Each activity should define:

- Unique identifier.
- Display name and description.
- Required skill level.
- Base action duration.
- Experience reward.
- Input resources.
- Guaranteed outputs.
- Probabilistic outputs.
- Rare reward tables.
- Mastery experience.
- Optional equipment requirements.
- Optional location requirements.
- Relevant modifiers.

Introduce activity-specific mastery that rewards continued investment in particular activities.

Potential mastery rewards include:

- Reduced action duration.
- Increased resource yield.
- Improved rare drop chances.
- Reduced resource consumption.
- Additional output opportunities.

Mastery should create a reason to revisit lower-level activities and should complement rather than replace skill progression.

Avoid hardcoding activity-specific behaviour when it can be represented through reusable configuration.

## 6. Inventory and item system

Create a comprehensive item system supporting:

- Raw materials.
- Refined materials.
- Manufactured components.
- Consumables.
- Weapons.
- Armour.
- Cybernetic implants.
- Cyberdecks.
- Software.
- Drones.
- Research data.
- Quest items.
- Collectibles.
- Unique equipment.

Items should support configurable properties, including:

- Unique stable identifiers.
- Name and description.
- Item category.
- Rarity.
- Base value.
- Stackability.
- Equipment slots.
- Skill requirements.
- Stat modifiers.
- Sale restrictions.
- Acquisition sources.

Provide an inventory interface with:

- Search.
- Filtering.
- Sorting.
- Item locking.
- Quantity selection.
- Selling.
- Equipment management.
- Item source information.
- Item usage information.
- Multiple inventory tabs.
- Configurable inventory capacity.

Players should be able to discover where an item comes from and what it is used for without needing an external wiki.

## 7. Equipment and cybernetic augmentations

Design equipment as a major progression system.

Suggested equipment slots:

- Primary weapon.
- Secondary weapon.
- Headgear.
- Body armour.
- Leg armour.
- Footwear.
- Gloves.
- Utility device.
- Cyberdeck.
- Drone.

Cybernetic augmentation slots should be separate from conventional equipment.

Suggested augmentation slots:

- Neural interface.
- Optical implants.
- Skeletal enhancements.
- Arm implants.
- Leg implants.
- Circulatory system.
- Subdermal armour.

Cybernetics should provide distinctive character-building opportunities rather than simply increasing damage.

Examples:

- Optical implants increase critical hit chance or improve scavenging.
- Neural processors reduce hacking action duration.
- Reinforced limbs increase melee damage.
- Synthetic lungs improve resistance to environmental hazards.
- Industrial arm replacements improve fabrication efficiency.
- Memory accelerators increase experience gains.

Consider introducing a cyberware capacity system that limits how many powerful implants can be installed simultaneously.

Players should make meaningful trade-offs when configuring their character.

Support multiple equipment and augmentation loadouts in later development phases.

## 8. Combat system

Create an automated, primarily single-player combat system.

The player selects an enemy, combat area or mission and automatically engages in combat until:

- The encounter is completed.
- The player manually stops.
- The player dies.
- A required resource is depleted.
- A configured safety condition is reached.

Combat should support:

- Health.
- Attack accuracy.
- Evasion.
- Minimum and maximum damage.
- Attack intervals.
- Critical hits.
- Damage mitigation.
- Damage types.
- Resistances.
- Status effects.
- Equipment modifiers.
- Enemy-specific abilities.
- Ammunition and energy consumption.
- Automatic healing.
- Loot tables.
- Combat experience.

Develop three primary combat archetypes:

1. Close Quarters: physical melee attacks, durability and burst damage.
2. Ballistics: firearms, precision attacks and sustained ranged damage.
3. Tech Warfare: energy weapons, offensive hacking and electronic disruption.

Consider a soft counter system in which different combat archetypes perform better against particular enemy types without making alternative approaches completely unviable.

Potential status effects include:

- Bleeding.
- Burning.
- Corrosion.
- Electrical disruption.
- System overheating.
- Neural interference.
- Armour degradation.

Combat should be deterministic where appropriate and use an injectable random number generator for probabilistic outcomes.

Create a combat prediction interface that allows players to understand:

- Expected damage.
- Enemy maximum potential damage.
- Estimated healing consumption.
- Relevant resistances.
- Potential risks.
- Whether an encounter can likely be safely completed while idle.

Avoid guaranteeing survival when unpredictable combat effects make such guarantees impossible.

## 9. World and location progression

The game world should be divided into progressively more dangerous districts within a megacity.

Example districts:

1. The Undercity — abandoned infrastructure, scavengers and low-level criminals.
2. Rust District — industrial facilities, scrapyards and malfunctioning machines.
3. Neon Quarter — nightlife, organised crime and underground markets.
4. The Sprawl — dense residential zones and competing street gangs.
5. Corporate Sector — restricted facilities and private security forces.
6. Biotech District — experimental organisms and medical corporations.
7. The Dead Grid — abandoned networks and rogue artificial intelligence.
8. The Citadel — heavily fortified corporate headquarters.

Districts should unlock through combinations of:

- Skill levels.
- Reputation.
- Completed contracts.
- Equipment requirements.
- Access credentials.
- Previous combat achievements.

Locations can contain:

- Gathering activities.
- Combat enemies.
- Merchants.
- Hacking targets.
- Faction representatives.
- Contracts.
- Unique resources.
- High-level missions.

The world should expand as the player progresses, making new areas feel meaningfully different rather than simply presenting enemies with larger health pools.

## 10. Operations and dungeon equivalents

Introduce multi-encounter combat activities called Operations.

Operations act as the equivalent of RPG dungeons, raids or extended missions.

Examples:

- Abandoned Manufacturing Plant.
- Syndicate Weapons Depot.
- Corporate Black Site.
- Automated Security Complex.
- Orbital Communications Facility.
- Rogue AI Containment Vault.
- The Executive Tower.

Operations should support:

- Entry requirements.
- Multiple sequential encounters.
- Unique enemy combinations.
- Boss encounters.
- Completion rewards.
- Rare equipment drops.
- Repeatable completion.
- Unique mechanics.
- Optional difficulty variants.
- Completion tracking.

Higher-level Operations should require preparation across multiple skills.

Completing an Operation might unlock a blueprint, new district, permanent upgrade, faction opportunity or previously inaccessible activity.

## 11. Hacking system

Hacking should be a flagship mechanic of the game rather than a generic gathering skill with a cyberpunk name.

Players use cyberdecks and software to infiltrate increasingly complex systems.

Potential targets:

- Public access terminals.
- Security cameras.
- Civilian databases.
- Commercial networks.
- Criminal communications.
- Corporate research servers.
- Autonomous defence systems.
- Artificial intelligence cores.

Hacking outcomes may depend on:

- Hacking level.
- Cyberdeck processing capability.
- Installed software.
- Target security rating.
- Encryption strength.
- Available memory.
- Trace risk.

Rewards may include:

- Credits.
- Valuable data.
- Research blueprints.
- Access credentials.
- Corporate intelligence.
- Unique software.
- Unlockable activities.

Consider a trace or heat mechanic in which more lucrative targets create greater risk.

Develop the initial hacking system as an automated, abstract game mechanic. Consider optional interactive mechanics only after the idle gameplay foundation is complete.

## 12. Economy

Use Credits as the primary currency.

Introduce secondary currencies only where they serve a meaningful purpose.

Players should be able to earn Credits through:

- Selling resources.
- Selling manufactured items.
- Completing contracts.
- Defeating enemies.
- Hacking.
- Operating businesses.

Currency sinks may include:

- Equipment purchases.
- Inventory expansion.
- Blueprint acquisition.
- Cybernetic installations.
- Infrastructure upgrades.
- Merchant services.
- Faction access.
- Permanent skill upgrades.

Design the economy around meaningful opportunity costs.

A resource should not become irrelevant immediately after its associated skill level is surpassed.

Where appropriate, advanced recipes should require lower-tier components to maintain demand for early-game resources.

Do not introduce multiplayer trading or a player-driven marketplace during the initial development phases.

## 13. Contracts, quests and factions

Create a contract system supporting both structured quests and repeatable activities.

Potential objectives:

- Gather specified resources.
- Manufacture equipment.
- Defeat enemies.
- Complete an Operation.
- Hack a restricted network.
- Deliver manufactured goods.
- Reach a specified skill level.
- Recover rare technology.

Introduce factions such as:

- Megacorporations.
- Criminal syndicates.
- Underground hacker collectives.
- Independent mercenaries.
- Industrial unions.
- Cybernetic liberation movements.
- Rogue artificial intelligence networks.

Faction reputation may unlock:

- Exclusive merchants.
- Restricted recipes.
- Unique equipment.
- Special contracts.
- New locations.
- Permanent bonuses.

Consider conflicting faction interests as a later expansion feature.

The quest system should be data-driven, with reusable objective and reward definitions.

## 14. Passive systems and automation

Players should eventually unlock systems that provide passive resources independently of their primary activity.

Potential systems include:

- Automated scavenging drones.
- Industrial manufacturing facilities.
- Data mining servers.
- Underground businesses.
- Synthetic cultivation facilities.
- Mercenary networks.

These systems should require investment and maintenance or have limited production capacity.

By default, the player should perform only one primary activity at a time.

Additional concurrent activities must be explicitly supported by the progression system and should not undermine the importance of selecting which skill to train.

Avoid introducing unnecessary automation that removes meaningful gameplay decisions.

## 15. Research and discoveries

Introduce a research system that allows players to unlock advanced technology.

Research may require:

- Credits.
- Encrypted research data.
- Rare components.
- Specific skill levels.
- Previously unlocked technologies.
- Unique boss rewards.

Potential research rewards:

- New crafting recipes.
- Additional cybernetic implants.
- Improved manufacturing techniques.
- Advanced hacking software.
- New automation capabilities.
- Access to restricted content.

Consider representing research as a branching technology tree.

Research should provide an additional progression dimension without becoming a mandatory repetitive grind for every minor upgrade.

## 16. Idle and offline progression

Offline progression is a fundamental requirement, not an optional future feature.

The game must support:

- Activities continuing while the browser tab is inactive.
- Activities progressing while the game is closed.
- Timestamp-based progression.
- Configurable maximum offline duration, initially 24 hours.
- Accurate resource consumption.
- Accurate experience rewards.
- Probabilistic loot outcomes.
- Activity interruption when resources are depleted.
- Inventory capacity restrictions.
- Combat interruptions and death.
- Offline progression summaries.

Do not rely on browser timers as the authoritative source of elapsed game time.

The game simulation should calculate progression from elapsed time.

Avoid naively simulating every millisecond of offline activity. Use efficient event-based or batched calculations where appropriate, while preserving gameplay correctness.

Online and offline progression must use the same underlying rules.

The offline summary should display:

- Time elapsed.
- Time successfully spent performing activities.
- Experience gained.
- Levels gained.
- Resources consumed.
- Items acquired.
- Enemies defeated.
- Reasons for any activity interruption.

Consider system-clock manipulation, excessively large elapsed durations, integer overflow, duplicate rewards and interrupted saves.

## 17. Collection and completion tracking

Introduce long-term completion goals, including:

- Discovered items.
- Defeated enemies.
- Completed Operations.
- Mastered activities.
- Maximum-level skills.
- Completed contracts.
- Unlocked research.
- Installed augmentations.
- Discovered locations.
- Achievements.

Provide a completion interface with category-specific and overall completion percentages.

Consider adding an integrated database or Codex that records discovered gameplay information.

Rare rewards and completion milestones should provide goals beyond simply increasing character levels.

## 18. User interface and visual direction

The game should feel like an advanced cyberpunk operating system used by an underground operator.

The visual identity should be original and inspired by:

- Futuristic computer terminals.
- Industrial interfaces.
- Corporate surveillance systems.
- Neon-lit megacities.
- Dark tactical dashboards.

Use:

- Dark charcoal and near-black backgrounds.
- Muted cyan, magenta and amber accents.
- Clear typography.
- Restrained glow effects.
- Distinct item rarity indicators.
- Progress bars.
- Consistent iconography.
- Accessible contrast.
- Information-rich interfaces.

Prioritise usability and readability over excessive visual effects.

Suggested navigation:

- Overview.
- Skills.
- Combat.
- Operations.
- Inventory.
- Equipment.
- Cyberware.
- Hacking.
- Research.
- Contracts.
- Factions.
- Market.
- Infrastructure.
- Codex.
- Completion.
- Settings.

The main layout should contain:

- A persistent navigation sidebar.
- A header showing Credits, character information and active activity.
- A primary content area.
- Contextual information panels where appropriate.
- A notification system.
- Accessible tooltips.

The player should always be able to determine:

- What they are currently doing.
- How long the current action takes.
- What rewards they are receiving.
- What resources they are consuming.
- What they will unlock next.

Support desktop browsers first while maintaining a responsive interface suitable for mobile devices.

Do not sacrifice information clarity to achieve a cyberpunk aesthetic.

## 19. Technical architecture

Inspect the existing repository before proposing a technology stack.

If this is a greenfield project, evaluate the following preferred stack:

- React.
- TypeScript with strict mode.
- Vite.
- Zustand or an equivalent lightweight state management solution.
- IndexedDB for persistent save data.
- Tailwind CSS or a maintainable component styling solution.
- Vitest for unit and integration testing.
- Playwright for end-to-end testing.

Recommend alternatives where they provide a demonstrable benefit.

Initially, the game should be a client-side, single-player application without mandatory backend infrastructure.

The architecture should allow future additions such as optional cloud saves without requiring the game simulation to be rewritten.

Separate the following responsibilities:

- Game simulation engine.
- Domain models.
- Skill systems.
- Combat systems.
- Inventory management.
- Modifier resolution.
- Content definitions.
- Persistence and save migrations.
- Application state.
- User interface.

The game engine must not depend on React or browser-specific UI components.

Game logic should be executable and testable independently of the interface.

Use strong typing and clear domain boundaries.

Prefer simple, maintainable solutions over unnecessary design patterns or speculative abstractions.

## 20. Data-driven content architecture

The game must be designed so that new content can be introduced with minimal changes to core game logic.

Represent content through strongly typed, validated definitions.

Content categories should include:

- Skills.
- Activities.
- Items.
- Recipes.
- Equipment.
- Augmentations.
- Enemies.
- Loot tables.
- Locations.
- Operations.
- Contracts.
- Factions.
- Research.
- Achievements.

Use stable identifiers rather than display names for cross-references.

Provide automated validation for:

- Duplicate identifiers.
- Invalid item references.
- Missing prerequisites.
- Invalid reward probabilities.
- Negative resource quantities.
- Impossible requirements.
- Circular research dependencies.
- Invalid equipment slots.

Where practical, a new scavenging activity, enemy, crafting recipe or equipment item should be addable through a content definition without modifying the simulation engine.

Do not create bespoke components or classes for every individual piece of content.

## 21. Modifier system

Design a reusable modifier system supporting effects from equipment, mastery, cybernetics, research, upgrades and other progression systems.

Example modifiers:

- Increased skill experience.
- Reduced action duration.
- Increased resource yield.
- Resource preservation chance.
- Item duplication chance.
- Increased combat accuracy.
- Increased maximum damage.
- Damage resistance.
- Increased maximum health.
- Improved rare drop probability.

Define explicit rules for:

- Flat modifiers.
- Additive percentage modifiers.
- Multiplicative modifiers.
- Conditional modifiers.
- Modifier priorities.
- Minimum and maximum limits.
- Stacking behaviour.
- Rounding.

Avoid distributing modifier calculations across unrelated systems.

Players should be able to inspect the sources contributing to important calculated values.

## 22. Save system

Implement versioned, persistent game saves.

Required capabilities:

- Automatic saving.
- Manual saving.
- Save import and export.
- Schema versioning.
- Save migrations.
- Validation.
- Recovery from corrupted saves.
- Backup saves.
- Resetting progress with confirmation.

Persist player progression separately from static game content.

Account for content changes between game versions.

Do not silently destroy an existing save when introducing new features or changing data structures.

Design save handling to prevent multiple browser tabs from unintentionally generating duplicate progression or overwriting newer save data.

## 23. Testing requirements

Testing is mandatory for core game mechanics.

Include tests covering:

- Experience and level calculations.
- Action completion.
- Resource consumption.
- Inventory transactions.
- Recipe requirements.
- Mastery progression.
- Modifier stacking.
- Equipment requirements.
- Combat damage.
- Loot generation.
- Death and activity interruption.
- Offline progression.
- Save serialisation.
- Save migrations.
- Content validation.

Use injectable clocks and random number generators so that simulation tests are reproducible.

Test important invariants, including:

- Resources cannot become negative.
- Experience cannot be awarded twice for the same completed action.
- Online and offline progression produce equivalent outcomes under equivalent conditions.
- Activities stop when their requirements are no longer satisfied.
- Save loading does not duplicate rewards.
- Invalid content definitions fail validation.

Do not consider a core gameplay system complete without appropriate automated tests.

## 24. Game balancing

Keep balancing values configurable and separate from core gameplay logic.

The game should support:

- Configurable experience curves.
- Configurable action intervals.
- Configurable drop rates.
- Configurable item values.
- Configurable enemy statistics.
- Configurable crafting requirements.
- Configurable unlock requirements.

Develop a simulation or balancing utility capable of estimating:

- Experience per hour.
- Resources per hour.
- Credits per hour.
- Expected time to acquire rare items.
- Expected time to reach skill milestones.
- Combat survivability.
- Production chain bottlenecks.

The early game should provide frequent meaningful unlocks.

The mid-game should encourage interaction between skills.

The late game should focus on optimisation, rare rewards, high-level content and completion goals.

Avoid exponential inflation or progression curves that make large sections of the game obsolete.

Do not copy Melvor Idle's balancing tables directly.

## 25. Development roadmap

Implement the game incrementally using playable vertical slices.

### Phase 0 — Planning and architecture

- Inspect the repository.
- Confirm requirements and assumptions.
- Propose the technology stack.
- Define domain models.
- Establish simulation architecture.
- Define content schemas.
- Establish testing infrastructure.
- Produce an implementation roadmap.

### Phase 1 — Core idle gameplay

- Application shell.
- Navigation.
- Player state.
- Game simulation.
- Experience and levels.
- Scavenging.
- Inventory.
- Credits.
- Basic item selling.
- Action progress.
- Persistent saves.
- Offline progression.

The player must be able to select an activity, acquire resources, level up, sell items, close the application and return to meaningful progress.

### Phase 2 — Interconnected skills

- Refining.
- Electronics.
- Fabrication.
- Crafting recipes.
- Equipment.
- Mastery.
- Modifier system.
- Skill upgrades.
- Multi-stage production chains.

The player must be able to gather resources and manufacture equipment that improves their ability to gather additional resources.

### Phase 3 — Combat

- Combat simulation.
- Combat skills.
- Enemy definitions.
- Combat locations.
- Weapons and armour.
- Consumables.
- Loot tables.
- Death handling.
- Combat prediction.
- Basic Operations.

The player must be able to manufacture equipment, defeat enemies and use combat rewards to improve their character.

### Phase 4 — Cyberpunk identity

- Hacking.
- Cyberdecks.
- Programming.
- Cybernetic augmentations.
- Research.
- District progression.

Introduce the mechanics that distinguish this game from other idle RPGs.

### Phase 5 — World expansion

- Contracts.
- Factions.
- Reputation.
- Advanced Operations.
- Additional production skills.
- Additional districts.
- Unique equipment.

### Phase 6 — Long-term progression

- Infrastructure.
- Passive production.
- Robotics.
- Achievements.
- Completion tracking.
- Codex.
- Advanced equipment loadouts.
- Endgame content.

### Phase 7 — Polish and release readiness

- Accessibility.
- Responsive design.
- Performance optimisation.
- Game balancing.
- Save migration testing.
- Expanded automated tests.
- Onboarding.
- Documentation.
- Deployment.

Each phase must have clearly defined acceptance criteria and leave the game in a functional state.

## 26. Working agreements

Follow these engineering principles throughout development:

- Inspect existing code before making changes.
- Preserve functioning systems unless there is a justified reason to replace them.
- Do not silently introduce new dependencies.
- Do not implement unrelated features.
- Do not attempt to implement every phase in one change.
- Avoid premature optimisation.
- Avoid excessive abstractions.
- Avoid duplicated business logic.
- Use clear and consistent naming.
- Keep content separate from game mechanics.
- Keep game mechanics separate from UI rendering.
- Document significant architectural decisions.
- Identify risks and trade-offs.
- Run relevant tests after each implementation milestone.
- Report failing tests and unresolved issues accurately.

When requirements are ambiguous, explain the ambiguity and recommend a solution.

Treat the proposed skill list, item names, locations and progression values as design candidates rather than immutable requirements.

Maintain the following project documentation:

- README.md
- docs/GAME_DESIGN.md
- docs/ARCHITECTURE.md
- docs/ROADMAP.md
- docs/BALANCING.md
- docs/CONTENT_GUIDE.md
- docs/decisions/

Keep documentation aligned with implemented functionality.

## 27. Initial assignment

For your first response, do not write application code.

Instead:

1. Inspect the existing repository and summarise its current state.
2. Evaluate the proposed game design.
3. Identify overlapping or unnecessary gameplay systems.
4. Recommend an initial skill roster.
5. Define the core MVP gameplay loop.
6. Recommend a technology stack and justify the choices.
7. Propose the application architecture.
8. Propose a directory structure.
9. Define the initial domain models and content schemas.
10. Explain how the game simulation and offline progression will operate.
11. Identify technical and gameplay design risks.
12. Establish a testing strategy.
13. Create a detailed implementation backlog for Phase 1.
14. Define acceptance criteria for each Phase 1 milestone.
15. Identify decisions that require my approval.

Present the plan in a structured format.

Wait for approval of the architectural plan before beginning implementation.