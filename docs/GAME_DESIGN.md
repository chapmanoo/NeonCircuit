# Game Design

## Progression Loop

All 21 original skills plus Crypto-mining are playable through level 99. Players alternate renewable gathering, processing, equipment manufacturing, utility work and combat. Higher districts introduce new material chains and stronger equipment at levels 10, 25, 40, 55, 70, 85 and 99; the original low-level recipes and saves remain supported.

## Fixer Contracts

The quest board contains nine onboarding contracts, a Crypto-mining safety-net side contract, and seven district clearances through level 99. The starter route gathers 24 scrap, makes and equips a utility tool, then explicitly transitions to district-specific materials for weapons, armour, medkits and pharmaceuticals. Its guaranteed cache covers a supply-free precision blade, armour, six medkits and two Overclock doses; choosing Aegis requires one additional culture.

Preparation requires an idle, fully healed operator with weapon and body armour equipped together, five selected medkits in reserve, a 60-95% healing threshold, a stocked selected pharmaceutical, usable weapon supplies and two free loot spaces. This is a tutorial baseline, not a guarantee of survival or an extra gate on encounters. The first victory teaches counter-style targeting; later clearances guide weapon levels, matching equipment, medical production and real district victories.

Milestones accumulate even before prerequisite contracts are archived. Acquired-item goals retain credit after ingredients are spent; equipment checks record historical milestones. The final preflight check must be satisfied simultaneously. Archived preparation is not a live readiness indicator: players still need to check current health and supplies.

Completed contracts automatically pay once: onboarding grants 5-15 PLS and small related-skill XP amounts; district clearances pay 25-55 PLS and modest scaling XP. Combat rewards train the currently equipped weapon's skill rather than an arbitrary XP track. Rewards grant no mastery, respect registered skill caps and are included in offline summaries. Completed IDs form the persistent payout ledger; import/reload never repays archived contracts. Old saves receive credit only from provable inventory, equipment, discoveries and recorded action mastery, not invented historical totals.

## Pulsecoin and Crypto-mining

Pulsecoin (PLS) is the fictional in-game cryptocurrency. It does not connect to real wallets or networks or perform real cryptocurrency mining.

Crypto-mining is a resource-free fallback when the wallet reaches zero. It occupies the single primary activity slot. Relay, Lattice and Prism unlock at levels 1, 10 and 25; Aurora, Vector, Helix, Nexus and Eclipse extend progression to 99. Every chain pays 1 PLS per block with no gear or input requirement, from 120 PLS/hour on Relay to about 212 on Eclipse. Currency rewards bypass storage capacity.

Later chains improve training XP more substantially than income: Lattice now grants 30 XP/block and Prism 90, avoiding the old mid-level training bottleneck without inflating Pulsecoin rewards. Existing saved XP is preserved; only future completed blocks use the updated rewards.

Each blockchain awards 3 activity-specific mastery XP per block. At 300 mastery XP it permanently reduces action durations in other non-combat skills by 1%, up to 8% across eight chains. Non-mining activities also gain a local 2% reduction per 300 mastery XP, capped at 10%. Equipment and mastery add together with a global 50% duration-reduction cap.

## Skill Ladders

Gathering covers Scavenging, Extraction, Data Mining, Biocultivation and Procurement. Suppliers charge double the delivered resources' resale value plus a 5 PLS handling fee (`SupplierPricing`), so purchases save gathering time rather than generate arbitrage. `ArbitrageAudit` traces every chain that starts from bought goods through crafting, and content validation fails if any of them returns at least what it cost. Free gathering provides guaranteed renewable ingredients; advanced crafting never requires a lucky rare drop.

Hacking consumes software and requires a cyberdeck; Infiltration consumes intelligence and medicine and uses an implant. Streetwise turns contact deliveries into income. Operations uses drones and supplies to run businesses, occupying the same primary activity slot rather than running concurrent queues. Contact-contract and drone-business PLS rewards are 25% higher than their original tier values.

Skill maximums come from their definitions. At the cap, new XP adds to total skill mastery rather than being banked for another level. High-level activities remain useful for resources, endgame equipment and activity mastery. The interface shows XP to the next level, upcoming unlocks, missing-input sources and optional locked-activity listings.

## Production Chain

Seven production skills are playable:

- **Refining:** smelt scrap into alloy ingots, reclaim copper wire, and temper alloys.
- **Electronics:** build circuit boards, rebuilt processors, and control modules.
- **Fabrication:** craft utility tools, production workstations, weapons, armour and ammunition.
- **Cybernetics:** build implants from circuits and cultures.
- **Pharmacology:** prepare healing supplies and timed offensive/defensive pharmaceuticals from cultures and data.
- **Programming:** compile data and circuits into breach software.
- **Robotics:** build drones from alloys and circuits.

Recipes require materials, skill levels, and sometimes Pulsecoin or equipped tools. Inputs and currency are spent only on successful action completion. When materials or currency run out, the player automatically switches to the highest-tier Crypto-mining activity they can currently complete. Unfinished recipe progress is not transferred to mining. Players must restock and manually restart the original recipe; it does not resume automatically. Manual stops, full inventory and missing equipment still leave the player idle. There are no concurrent crafting queues.

The starter loop is Scavenging -> Refining -> Electronics -> Fabrication -> equipment -> faster Scavenging. Copper can be reclaimed deterministically, so this loop never depends on a rare drop.

## Equipment and Storage

Weapon, body, utility, cyberdeck, drone and implant slots each hold one item. Equipping consumes an inventory copy; swapping returns the old item. Unequipping needs space for the equipment and any unused loaded rounds, returned atomically. Only equipped copies grant bonuses. Skill requirements are checked independently of crafting requirements. Partial weapon charges survive swaps, sales and saves.

The gear catalogue rents equipment the player can equip but cannot yet craft and does not already own. The base hourly rate is the greater of 200 PLS and 20 times the item's value. Procurement discounts the base rate by 1% per two levels after level 1, capped at 40% at level 81. Round the discounted hourly rate up to whole PLS before multiplying by the 1- or 4-hour base term. Procurement also adds 5% to that term at each of levels 20, 40, 60, 80 and 99, for up to 25% extra time at the same price. New leases and extensions use the current level; existing expiry times remain unchanged when Procurement levels up. The full bonus-adjusted extension must fit within the 24-hour remaining cap. The discount does not apply to supplier purchases, and rental gear cannot be sold.

Salvage Multitools reduce Scavenging action durations by 10%. Soldering Rigs reduce Electronics by 15% and Fabrication by 10%, and must be equipped to fabricate a Precision Array. Precision Arrays reduce Scavenging by 15%, Refining and Fabrication by 10%, and require Fabrication 10 and Scavenging 10 to equip.

Tool and blockchain bonuses add together before rounding the duration to milliseconds. Partial action progress remains elapsed work time when equipment changes; unequipping a required tool interrupts the action without spending inputs.

Inventory is slot-based. Select any stack to open the sell panel, which sells across every stack of that item: quick buttons (25%, 50%, 75%, All but 1, All), a slider and a number box, always clamped to between 1 and the total owned (`ItemSale`). Each slot holds one stack of a single item, up to 99,999 units (`Inventory.stackLimit`); further units of that item open a new stack in another slot. Players start with 24 slots and can buy 6 more at a time, up to 240 (`InventoryExpansion`). The price of purchase *n* is `ceil(100 * n^1.5)`. Saves from the earlier unit-based model are migrated: each old 100-unit expansion becomes one slot purchase, and capacity is never set below the slots already in use. Search, category filters and item source/use links support the larger resource catalogue.

## Combat

Players select one of 32 enemy encounters, not an XP training track. Equipped melee weapons train Close Quarters, guns train Ballistics and tech weapons train Tech Warfare. Encounter level requirements follow the equipped weapon's combat skill. Level-1 encounters also support unarmed melee. Legacy training activity IDs remain loadable but no longer determine the rewarded skill.

Player and enemy attacks use separate persistent clocks, damage ranges and accuracy. Critical player hits double power before flat armour; final damage is not simply doubled. Successful damaging hits immediately award weapon XP equal to rounded actual damage times the enemy XP multiplier times 1.5, and Vitality XP at 75% of that damage basis. Defensive outcomes award Defence XP from raw incoming damage plus damage avoided or mitigated; actual damage taken grants Vitality XP at half its value. Damage is capped to remaining enemy HP; misses and fully blocked hits grant no damage XP. Mastery and guaranteed loot require victory. Defence levels improve mitigation and evasion; Vitality levels increase maximum health. Armour improves both evasion and mitigation, and implants improve survivability.

### Matchups and Horizontal Progression

The visible counter cycle is **Melee beats Ballistic, Ballistic beats Tech, Tech beats Melee**. Advantages add 15% power and multiply hit chance by 1.1; disadvantages reduce power by 10% and multiply hit chance by 0.9. This is a starting rule, not a guarantee: each enemy has separate melee, ballistic and tech defence ratings, flat armour and optional resistances.

Higher defence against a damage type reduces hit probability, not damage on a successful hit. Attack rating is `20 + 2 * weapon-skill level`. Hit probability is base accuracy (including buffs and target evasion) times `attackRating / (attackRating + typeDefence)` times the matchup multiplier, bounded from 5-95%.

Successful hits roll integer power, apply buffs/counter modifiers and critical power, subtract signed flat armour once, apply resistance, then floor and clamp damage to zero. Positive armour removes damage; negative armour adds damage. Armour penetration reduces only positive armour. XP uses the final actual damage after these steps and the remaining-HP cap.

Each district provides four useful weapon families:

| Weapon family | Base cadence | Role |
| --- | --- | --- |
| Precision melee blade | 2.0s | Accurate, fast and supply-free; excels against lightly armoured ballistic targets. |
| Ballistic weapon | 2.5s | Accurate ranged pressure against weak ballistic defence, especially tech targets. |
| Tech weapon | 3.0s | Stronger energy hits ignore 50% positive flat armour; excels against melee targets. |
| Charged energy sword | 3.2s | Less accurate heavy strikes overcome ballistic bulwark armour; requires identical charged spares. |

Ballistic bulwarks add an armoured matchup at all eight tiers. A sword does not replace the precision blade: heavy hits defeat flat armour, whereas blade speed/accuracy wins against soft targets. Higher tiers raise power, but same-tier alternatives retain distinct preferred matchups. Predictions average all power rolls and critical outcomes to show hit chance, damage ranges, expected DPS and fight time using the same rules as actual attacks.

Guns and tech weapons carry 20-round magazines and automatically reload only matching ammunition or energy from inventory. Supplies are consumed on attacks, including misses, not when loaded. Charged energy swords expend one charge per attack and cycle only through usable identical item IDs; different tiers and depleted copies cannot substitute. Combat switches to recovery mining when both loaded and matching inventory supplies are exhausted.

Select medicine and a whole-number healing threshold from 1-95% maximum health (default 50%). Automatic healing consumes selected medicine until health exceeds that threshold. If medicine runs out when healing is required, combat switches to recovery mining; unselected medicine is never consumed. A threshold below a possible enemy hit is unsafe.

Select one renewable timed pharmaceutical: Overclock grants `20 + 2*t`% damage and `4 + t` accuracy percentage points; Aegis grants `2 + 2*t` evasion points and `3 + 2*t`% damage reduction. Pharmacology provides stronger effects and longer durations at each tier through level 99. Doses renew on expiry while fighting, never stack, and changing selection takes effect after the active dose expires. Pharmaceutical exhaustion removes the boost but does not stop combat. Timers expire during other activities, idle time and offline time; doses never automatically renew outside combat.

Advanced enemies have larger health pools, stronger damage, style resistances and armour piercing. Counter-style weapons, armour, suitable healing thresholds and pharmaceutical choice materially affect victory speed and medical supply consumption. The combat interface exposes these risks, loadout supplies, active-dose timers, per-skill XP and recent outcomes.

Defeat stops combat without automatic mining. Free rest requires an idle player below full health, restores health and then goes on a 15-minute real-time cooldown, so medical supplies are the practical way to recover between fights. Changing or stopping activities clears the encounter, not the player's health. Predictions show damage, accuracy, mitigation and risks without promising survival.

## Automation (Passive Skill)

Automation is a farming-style passive skill trained alongside the active job. Grow-vats (1h base cycle), server racks (2h) and ore leach rigs (3h) come in eight district tiers (+30 min per tier). Players start with two installation bays and unlock more at Automation levels 20, 40, 60, 80 and 95 (seven in total).

- **Setup:** a one-time cost of tiered alloy, circuits and cultures plus PLS. The first time each installation is commissioned it grants 20× the tier's activity XP in Automation XP; rebuilding the same installation later grants none, so decommission/rebuild loops cannot farm XP. The first cycle starts automatically if upkeep is affordable.
- **Upkeep:** each cycle is paid in advance with feedstock (cultures, energy cells or salvage) plus PLS. An unpaid installation stays idle and never runs up debt.
- **Collection:** output waits in the bay until collected, then the next cycle restarts automatically if upkeep can be paid. Base recipe yields are increased to improve output-to-investment payback; output also gains 2% per Automation level above the installation's requirement. Collection fails without consuming anything if storage is full.
- **Decommission:** frees the bay and refunds nothing.

Timers use real timestamps, so cycles keep running while other skills train or the game is closed, and they are not limited by the 24-hour offline cap. Each collection gives roughly 15% of the XP an active skill earns over the same time. Installations intentionally produce more value than their upkeep: their limits are real time, bay count and the setup investment. For that reason they are excluded from the supplier arbitrage audit.

## Offline Progress

Elapsed wall-clock time is capped at 24 hours and processed by the same action simulation used while the browser is open. Buff expiry is an event boundary alongside attack clocks, so renewals and reloads produce the same seeded outcomes online and offline. Timers also expire across wall-clock time excluded by the cap. If supplies run out offline, the remaining time within that same cap is spent on the selected recovery blockchain. Summaries include per-skill battle XP, consumed supplies, production results and subsequent mining rewards, plus the reason and destination of the switch.
