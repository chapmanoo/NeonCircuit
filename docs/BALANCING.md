# Balancing

Balance data is currently content-defined in `src/content/activities.ts` and `src/content/progressionContent.ts`. Experience thresholds use `floor(20 * level * (1 + level * 0.08) * (1 + max(0, level - 40) * 0.05))`. Levels 1–40 retain the original curve; requirements then rise by 5% per level above 40. At the level cap, new XP adds to total skill mastery instead of being banked. Item values are defined in `src/content/items.ts`.

Offline simulation is capped at 24 hours.

## Faction contracts

Each faction offers deliveries across all eight district tiers and production families. Reputation tier 0 unlocks item tiers 0–2, tier 1 unlocks 3–5, and tier 2 unlocks 6–7. Lower-chain contracts request more items; raw-material deliveries are designed for quick completions and reputation, while later-chain contracts pay more PLS and reputation per turn-in and a larger premium over fencing their requested goods. The premium varies by family because ammo and energy are produced in batches and have a low fence value. Batch yields can make an ammo delivery faster than an alloy delivery despite its later position in the chain. Reputation increases by 6 per district tier. For example, at tier 0, 16 ore pays 96 PLS and 54 reputation, while 14 alloy pays 182 PLS and 56 reputation, 10 circuits pay 218 PLS and 60 reputation, and 4 ballistic weapons pay 256 PLS and 75 reputation. A workstation payout accounts for its recipe's PLS cost. This prioritizes reward per limited turn-in, not guaranteed PLS per hour. The six original templates retain their IDs, and existing offer/accepted snapshots retain their original terms.

Each faction accepts eight deliveries per UTC-aligned cycle, independently of other factions. Current cycle lengths are 12, 6 and 3 hours by reputation tier. Unaccepted offers may be mulliganed using shared charges. At Streetwise 1 the player has two charges, recharging one at a time every six hours; at levels 20, 40, 60 and 80 capacity rises by one and new recharge times drop by one hour, to a maximum of six charges and two hours. Already scheduled recharge deadlines do not change on level-up. Cancelling an accepted contract loses half its saved reputation reward, capped at current reputation; half points are retained. Demotion removes higher-tier unaccepted offers, not accepted contracts.

## Crypto-mining

| Blockchain | Crypto-mining level | Block interval | PLS per block | PLS per hour |
| --- | --- | --- | --- | --- |
| Relay Chain | 1 | 30 seconds | 1 | 120 |
| Lattice Chain | 10 | 27 seconds | 1 | 133 (long-run average 133.33) |
| Prism Chain | 25 | 24 seconds | 1 | 150 |

These rates are deliberately far below selling guaranteed starting salvage (5,760 PLS/hour before inventory interruptions). Mining is a reliable recovery option, not the dominant income source. Partial block progress persists. Relay Chain can earn at most 2,880 PLS during one capped offline calculation.

Each blockchain has a milestone at 300 mastery XP (100 blocks) providing 1% shorter actions in other non-combat skills. Bonuses add before applying to base duration; duration is rounded to the nearest millisecond with a minimum of 1 millisecond. Three mastered blockchains reduce the starting Scavenging action from 5,000 to 4,850 milliseconds. Mining does not benefit from its own cross-skill modifiers.

## Production recipes

All actions grant 3 activity mastery XP. Durations below are unmodified base values.

| Skill | Recipe | Level | Inputs | PLS cost | Time | XP | Output |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Refining | Smelt Alloy Ingots | 1 | 4 scrap | 0 | 6s | 10 | 1 ingot |
| Refining | Reclaim Copper Wire | 1 | 3 scrap | 0 | 5s | 8 | 2 wire |
| Refining | Temper Alloy | 5 | 2 ingots + 2 scrap | 0 | 8s | 18 | 1 tempered alloy |
| Electronics | Assemble Circuit Boards | 1 | 2 wire + 1 ingot | 0 | 7s | 12 | 1 circuit |
| Electronics | Rebuild Processors | 5 | 2 circuits + 1 wire + 1 scrap | 0 | 9s | 20 | 1 processor |
| Electronics | Build Control Modules | 10 | 2 processors + 2 circuits + 1 ingot | 0 | 12s | 28 | 1 control module |
| Fabrication | Fabricate Salvage Multitools | 1 | 2 ingots + 1 circuit | 5 | 10s | 16 | 1 multitool |
| Fabrication | Fabricate Soldering Rigs | 5 | 2 ingots + 2 circuits + 1 processor | 10 | 12s | 22 | 1 rig |
| Fabrication | Fabricate Precision Arrays | 10 | 2 tempered alloy + 1 control module + 1 scrap; equipped rig | 15 | 16s | 32 | 1 array |

A starter multitool needs 15 guaranteed scrap if all wire is reclaimed, 5 PLS, and 40 seconds of production after gathering. Its 10% duration reduction changes the starting Scavenging interval from 5s to 4.5s; one mastered blockchain plus the tool gives 4.45s. Tool bonuses apply only while equipped. Higher recipes retain demand for starter scrap and circuits.

## Automation Installations

At tier `t` (value `v = 5 + 5t`), setup costs `setupValue × v` PLS (grow-vat 20, rack 25, leach rig 30) plus tiered materials. Upkeep is `upkeepValue × v` PLS (2/3/3) plus 2 cultures, 2 energy cells or 3 salvage. Cycle length is `baseHours + 0.5t` hours (1/2/3 base). Collect XP is `round(activityXp × cycleMs / activityMs × 0.15)`, and setup XP is `20 × activityXp`, paid only the first time each installation is commissioned (tracked in `commissionedInstallations`), so decommission/rebuild loops earn nothing. Output scales by `1 + 0.02 × (level − required)`, floored. Base yields are 15 cultures and 3 medkits per tier-0 grow-vat cycle, 18 data and 3 software per server-rack cycle, and 21 ore and 4 alloy per leach-rig cycle. A tier-0 grow-vat pays 10 PLS and 2 cultures every hour.

## Prepared Combat

Enemy tiers use the same eight district levels. At tier index `t`, XP multiplier is `1 + 0.2*t`. Weapon XP is rounded actual damage times multiplier times 1.5; Vitality gains 75% of that damage basis and half of actual damage taken. Defence gains XP from raw incoming damage plus damage avoided or mitigated, so a hit still trains Defence. Overkill is excluded.

The optional combat BOOST awards each non-maxed Defence and Vitality skill 1% of its current next-level XP requirement, rounded down with a minimum of 1 XP. Each skill scales independently. A claimed or missed prompt schedules the next after 60–90 seconds; rapid clicks cannot add rewards. XP is recorded as combat XP and grants active-pet XP like other combat awards.

From tier 3, enemies gain `12*t*t` additional HP, increased attack damage and 60% same-style resistance. Counter styles face 5% resistance; tiers 4-7 pierce 25% armour. The final-tier enemy has 718 HP and 29-123 raw damage, making healing thresholds and defensive gear meaningful.

Overclock grants `20 + 2*t`% damage and `4 + t` accuracy percentage points; Aegis grants `2 + 2*t` evasion points and `3 + 2*t`% damage reduction. Doses last `120 + 30*t` seconds. Armour adds `4 + 2*t` evasion points and `2 + 2*t` mitigation. Guns/tech weapons have 20-round magazines; energy swords hold 20 charges.

Focused seeded encounter tests require a counter-style final-tier setup to achieve at least twice the victories of a resisted setup over two minutes. Offensive pharmaceuticals improve victory count, and defensive pharmaceuticals reduce medical consumption. These comparisons do not promise survival for every random sequence.

## Type Defence and Horizontal Weapon Balance

The cycle is Melee > Ballistic > Tech > Melee. Hit chance is `clamp(baseAccuracy * attackRating / (attackRating + typeDefence) * counterAccuracy, 0.05, 0.95)`, with attack rating `20 + 2*level` and counter accuracy 1.1, 1 or 0.9. Base accuracy includes weapon accuracy, buffs and enemy evasion. Counter power is 1.15, 1 or 0.9.

For ordinary targets, defence base is `12 + 0.8*requiredLevel`, multiplied by 1.8 for their own type, 0.35 for the counter type and 1 otherwise. Signed type armour is `3 + 4*t` for their own type, `-(1+t)` for the counter type and `1 + 2*t` otherwise. Bulwarks have weak melee defence but `8 + 6*t` melee armour; ballistic/tech armour is higher, giving charged melee power a purpose.

Final hit damage is `max(0, floor((rolledPower * powerMultiplier * criticalMultiplier - effectiveArmour) * (1-resistance)))`. Critical multiplier is two, with 10% probability. Tech penetration halves positive flat armour without reducing negative-armour vulnerabilities. Expected DPS averages each possible integer power roll and critical result, then applies hit chance and weapon cadence.

Precision blades use 90% base accuracy and 2.0s cadence; guns use 85% and 2.5s; tech uses 80% and 3.0s with stronger power and 50% armour penetration; heavy swords use 65% and 3.2s with the strongest per-hit power. Local mastery still reduces cadence through the shared modifier resolver.

Acceptance tests compare all four families at every tier's matching skill level: each must lead its preferred target by over 8% expected DPS against every same-tier rival. Seeded ten-minute final-tier bulwark combat additionally requires heavy swords to deliver over 1.5 times the precision blade's actual victories. Cadence, type armour and dose-expiry boundaries must retain exact online/offline parity.


## First Balance Pass (0.1.2)

The shared XP threshold curve was left unchanged after an idealized active-training simulation using each unlocked tier's generated activity XP (`15 + 18t + 8t²`) and duration (`6 + 0.4t` seconds), without material stops, modifiers or quests. Estimated time by level band: 1–9, 9.0 min; 10–24, 32.5 min; 25–39, 47.3 min; 40–54, 57.5 min; 55–69, 65.6 min; 70–84, 72.5 min; 85–98, 72.7 min. This baseline does not show later levels accelerating, so the first pass targets combat XP instead of altering the global curve.

Seeded 10-minute encounter simulations use equal player skill levels, tier-matched weapons and armour, selected counter-style targets, and 1,000 medkits and doses. These are deterministic comparison data, not survival guarantees.

| Tier | Weapon XP before → after | Defence XP before → after | Vitality XP before → after | Victories before → after |
| --- | ---: | ---: | ---: | ---: |
| 0 | 4,428 → 3,325 | 258 → 601 | 1,202 → 1,710 | 123 → 120 |
| 3 | 23,116 → 17,327 | 4,421 → 10,869 | 6,282 → 9,638 | 41 → 41 |
| 7 | 18,995 → 14,250 | 14,928 → 42,004 | 7,809 → 13,233 | 5 → 5 |

At tier 0, Overclock's 10%/2-point baseline produced 128 victories; 15%/3 points produced 129, 20%/4 points produced 134, and 25%/5 points produced 146 in the same seeded run. The selected tier formula yields 20%/4 points at tier 0 and grows more slowly at later tiers. Aegis already reduced tier-0 medkit use from 4 to 1 without increasing victories, so its effects were retained.

Five additional seeds confirmed the direction of the stim effects across tiers. Over 10 minutes, no-stim versus Overclock victories ranged from 116–124 versus 133–143 at tier 0, 39–41 versus 51–56 at tier 3, and 4–5 versus 9–10 at tier 7. Aegis reduced medkit use from 3–4 to 1 at tier 0, 19–25 to 14–17 at tier 3, and 32–44 to 20–29 at tier 7.

| Installation | Tier-0 payback before → after | Tier-7 payback before → after |
| --- | ---: | ---: |
| Grow-vat | 3.8 h → 2.2 h | 17.1 h → 10.1 h |
| Server rack | 8.5 h → 4.9 h | 23.5 h → 13.6 h |
| Leach rig | 10.3 h → 6.3 h | 22.3 h → 13.6 h |

Payback uses base item values, includes one-time setup and per-cycle upkeep, and assumes collection at the minimum required Automation level. It excludes inventory constraints and the real time needed to acquire setup materials.

Contact-contract and drone-business PLS rewards are 1.25× their original tier values, rounded up. With all input materials supplied, one-hour activity simulations yielded contact-contract PLS of 7,018 → 8,886 at tier 0 and 28,998 → 36,500 at tier 7; drone-business PLS of 2,123 → 2,967 at tier 0 and 8,957 → 11,365 at tier 7. Quest rewards are included in these totals.

For a tier-0 scavenging run, an active Green Slime gained 3,208 XP/hour. A fed inactive Green Slime gained 627 XP in the same hour of player training, versus only 9.6 XP from 24 hours of feeding upkeep alone under the prior rule. Fed inactive pets now also earn 10% of each player activity/combat XP award; fractional XP is retained.

## Player Feedback Rebalance

The shared XP curve now preserves its original pacing through level 40, then adds a 5% multiplier per level above 40. Activity XP retains the original tier formula through tier 2 (`15 + 18t + 8t²`); from tier 3 onward it uses `83 + 40(t−2) + 4(t−2)²`. This keeps XP/hour increasing with tier, but reduces tier-7 base XP/hour from about 217,772 to 156,681 (28%). Under the same idealized tier-matched activity-rate model used above, estimated time by band is: 1–9, 9.0 min; 10–24, 32.5 min; 25–39, 47.3 min; 40–54, 88.4 min; 55–69, 167.6 min; 70–84, 265.8 min; 85–98, 349.7 min. These are continuous-training estimates without supply interruptions or modifiers; the late-game bands are intentionally longer to reduce overnight tier skipping.

Active pets now receive 25% of each player XP award (down from 50%); fed inactive pets retain their 10% share. All owned pets gain an additional 1% action-speed bonus per effect at level 99, with the normal active-pet doubling applied afterward. A newly merged Prismatic Slime starts at level 1 and can be trained without upkeep; already merged saves keep their existing level.

Procurement delivers six items per action in 45% of the matching gathering action's base time. Even at the 50% gathering speed-reduction cap, a delivery finishes sooner and yields more items per unit of active time under equal BOOST conditions; earning the required PLS is not included in that comparison. Delivery XP scales with its shorter duration to keep base XP/hour approximately unchanged. The price remains twice the delivery's resale value plus a handling fee, preventing direct resale and audited crafting arbitrage.

## Observations and Feedback
### V 0.1.1
- No purpose in exp/hr after level 99 in a skill; feel unrewarding
- defence and vitality level up MUCH slower than other combat skills, even with the new BOOST function
- XP curve feels a bit too slow to begin in a skill and far too fast for later levels
- as player damage increased, it becomes harder to level defence as the player is often beating the opponent long before they have a change to mitigate damage taken themselves
- active pets level up very quick, passive/fed pets in the menagierie level up much too slowly
- automation bays resource rewards are far too low for the time and resource investments
- combat stims feel useless or not impactful enough to seek out using them; especially at lower combat encounters
- PLS income feels low outside of offloading a large amount of supply of player inventory