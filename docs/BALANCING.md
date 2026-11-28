# Balancing

Balance data is currently content-defined in `src/content/activities.ts`. Experience thresholds use `20 * level * (1 + level * 0.08)`. Item values are defined in `src/content/items.ts`.

Offline simulation is capped at 24 hours.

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

At tier `t` (value `v = 5 + 5t`), setup costs `setupValue × v` PLS (grow-vat 20, rack 25, leach rig 30) plus tiered materials. Upkeep is `upkeepValue × v` PLS (2/3/3) plus 2 cultures, 2 energy cells or 3 salvage. Cycle length is `baseHours + 0.5t` hours (1/2/3 base). Collect XP is `round(activityXp × cycleMs / activityMs × 0.15)`, and setup XP is `20 × activityXp`, paid only the first time each installation is commissioned (tracked in `commissionedInstallations`), so decommission/rebuild loops earn nothing. Output scales by `1 + 0.02 × (level − required)`, floored. For example, a tier-0 grow-vat pays 10 PLS and 2 cultures every hour and returns 10 cultures plus 2 medkits.

## Prepared Combat

Enemy tiers use the same eight district levels. At tier index `t`, XP multiplier is `1 + 0.2*t`. Weapon XP is rounded actual damage times multiplier times two, and Vitality damage XP uses half actual damage times multiplier. Overkill is excluded. Defence uses genuinely avoided/mitigated damage; damage taken also gives rounded Vitality XP at one quarter times multiplier.

The optional combat BOOST awards each non-maxed Defence and Vitality skill 1% of its current next-level XP requirement, rounded down with a minimum of 1 XP. Each skill scales independently. A claimed or missed prompt schedules the next after 60–90 seconds; rapid clicks cannot add rewards. XP is recorded as combat XP and grants active-pet XP like other combat awards.

From tier 3, enemies gain `12*t*t` additional HP, increased attack damage and 60% same-style resistance. Counter styles face 5% resistance; tiers 4-7 pierce 25% armour. The final-tier enemy has 718 HP and 29-123 raw damage, making healing thresholds and defensive gear meaningful.

Overclock grants `10 + 3*t`% damage and `2 + t` accuracy percentage points; Aegis grants `2 + 2*t` evasion points and `3 + 2*t`% damage reduction. Doses last `120 + 30*t` seconds. Armour adds `4 + 2*t` evasion points and `2 + 2*t` mitigation. Guns/tech weapons have 20-round magazines; energy swords hold 20 charges.

Focused seeded encounter tests require a counter-style final-tier setup to achieve at least twice the victories of a resisted setup over two minutes. Offensive pharmaceuticals improve victory count, and defensive pharmaceuticals reduce medical consumption. These comparisons do not promise survival for every random sequence.

## Type Defence and Horizontal Weapon Balance

The cycle is Melee > Ballistic > Tech > Melee. Hit chance is `clamp(baseAccuracy * attackRating / (attackRating + typeDefence) * counterAccuracy, 0.05, 0.95)`, with attack rating `20 + 2*level` and counter accuracy 1.1, 1 or 0.9. Base accuracy includes weapon accuracy, buffs and enemy evasion. Counter power is 1.15, 1 or 0.9.

For ordinary targets, defence base is `12 + 0.8*requiredLevel`, multiplied by 1.8 for their own type, 0.35 for the counter type and 1 otherwise. Signed type armour is `3 + 4*t` for their own type, `-(1+t)` for the counter type and `1 + 2*t` otherwise. Bulwarks have weak melee defence but `8 + 6*t` melee armour; ballistic/tech armour is higher, giving charged melee power a purpose.

Final hit damage is `max(0, floor((rolledPower * powerMultiplier * criticalMultiplier - effectiveArmour) * (1-resistance)))`. Critical multiplier is two, with 10% probability. Tech penetration halves positive flat armour without reducing negative-armour vulnerabilities. Expected DPS averages each possible integer power roll and critical result, then applies hit chance and weapon cadence.

Precision blades use 90% base accuracy and 2.0s cadence; guns use 85% and 2.5s; tech uses 80% and 3.0s with stronger power and 50% armour penetration; heavy swords use 65% and 3.2s with the strongest per-hit power. Local mastery still reduces cadence through the shared modifier resolver.

Acceptance tests compare all four families at every tier's matching skill level: each must lead its preferred target by over 8% expected DPS against every same-tier rival. Seeded ten-minute final-tier bulwark combat additionally requires heavy swords to deliver over 1.5 times the precision blade's actual victories. Cadence, type armour and dose-expiry boundaries must retain exact online/offline parity.
