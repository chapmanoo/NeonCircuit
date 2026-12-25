# Procurement redesign: the city is your supply chain

## Status and scope

Implemented in 0.2.0. The sections below remain the design record; the "Implemented values (0.2.0)" section at the end lists where the shipped tuning departs from or fixes the recommendations. Numerical targets are starting values that the content tests bound rather than prove balanced.

## Problem

Procurement currently resembles gathering with a currency cost: three delivery actions per district buy ore, data, or cultures. Increasing their batch sizes gives numerical efficiency, but little distinct identity.

The replacement should fulfil this fantasy:

> You know where to go and who to talk to. Other people make, find, and build things; you have the PLS and connections to get them.

Its primary reward is access to useful goods and alternative progression routes, not merely passive stat bonuses.

## Confirmed decisions

- Hybrid idle/active skill: passive progression remains viable; attentive shopping is noticeably faster.
- Visiting a district occupies the normal active-gig slot. Automation continues independently.
- Each district can provide any normal tradable item associated with that area, including permanent equipment.
- Quest-only and secret rewards retain their existing acquisition rules.
- Existing pet purchases and existing Procurement benefits remain. The Black Slime is not obtainable from Procurement; its drop stays limited to the other skills.
- Add nine new pets: one exclusive to rare persistent offers in each of the eight districts, plus one rare passive companion find available in every district.
- Pet offers alone do not expire: each stays until bought or dismissed. Dismissed offers can reappear; each pet can be bought only once.
- District pet offers are unaffected by bad-luck protection and cannot spawn until the next market tier is unlocked, encouraging return visits. Citadel is exempt from the next-tier requirement because it is the final district.
- Every new pet follows the existing companion art style and has its own boost combination, feeding requirements and golden palette.
- Passive spending is a fixed amount per tier, not a player-selected supply focus or per-item purchase price.
- Every paid acquisition check can find local items; cheaper items occur more frequently and expensive items less frequently.
- Every paid check delivers a small ordinary acquisition, with an additional chance of a valuable find.
- Valuable-find odds gradually improve after a long drought; no particular item is guaranteed.
- Online opportunities are flash sales, with real expiry except for pet offers and at most 10 cards held at once.
- New cards spawn only while the market screen is open and Procurement is running.
- Expiry continues through navigation, reload, and offline time.
- Offline progress grants ordinary acquisitions and XP, with a chance of the new all-district passive pet, but no new flash sales.

All numerical targets below are recommendations for later balancing, not confirmed tuning.

## Core identity and trade-offs

| Route | What makes it worth choosing | What it costs |
| --- | --- | --- |
| Gathering | Reliable, targeted raw materials without a PLS fee | Active-gig time; must process materials yourself |
| Crafting | Predictable access to a chosen item and production XP | Inputs and production time |
| Automation | Independent, planned background output | Setup, upkeep, bays and collection cycles |
| Procurement | Broad access to raw and finished goods without training their production chains | PLS, active-gig time and uncertain passive selection |

Procurement should be a valid buyer playstyle, not the best route to every item. Gear leases already let a player use equipment they cannot craft for a limited time; procurement's distinct offer is permanent ownership at a premium, found through visiting.

For example, an operator might buy medkits and ammunition instead of maintaining those production chains, or obtain a local weapon without Fabrication. They must still meet the item's normal equip/use requirements. Purchased items grant Procurement XP through market rules, not the production XP that making them would have awarded.

## 1. Visit a district

The skill page becomes a city-market view rather than a list of ore/data/culture gigs.

Use the existing city progression and names:

| Procurement level | District |
| --- | --- |
| 1 | Undercity |
| 10 | Rust District |
| 25 | Neon Quarter |
| 40 | Sprawl |
| 55 | Corporate Sector |
| 70 | Biotech District |
| 85 | Dead Grid |
| 99 | Citadel |

Recommendation: Procurement level controls market access; do not additionally require local crafting levels or combat clearance. This lets it actually serve as an alternative supply route. A district market is unlocked when the Procurement level in the table above is reached and by nothing else. "Next-tier unlock" in the pet rules means that level threshold. Specialist quests such as Broker Connections gate only their own contract content, never district access or pet eligibility. Existing specialist unlock progression remains, with its first-delivery objective redesigned for the new loop.

One district is visited at a time. Travelling is an explicit choice; levelling never silently moves the player to a more expensive district. Lower districts remain useful for cheaper training and low-tier supplies.

Districts should have distinct descriptions, contact identities and item previews, not eight visually identical lists with different numbers.

## 2. Passive browsing: pay for access, find local stock

### Spending and acquisition

- Each district has a displayed fixed PLS charge per acquisition check and a fixed check interval.
- Show both the per-check charge and the equivalent hourly spend before starting.
- A completed paid check grants Procurement XP, delivers a small ordinary acquisition and rolls for an additional valuable local find.
- No extra item-price debit follows a passive find: the fixed browsing charge already paid for the opportunity.
- Cheap goods appear more often; equipment and valuable finished goods are much rarer.
- Multiple quantities of inexpensive goods may be bundled, but pricing must account for the whole bundle.
- No paid check returns empty-handed. Its ordinary acquisition is included in the fixed fee; a valuable find is an occasional addition, not a replacement for the baseline.
- Every ordinary tradable local item has a nonzero acquisition chance. Do not make gear technically available but effectively unobtainable within a plausible progression window.
- Do not auto-sell, auto-equip or silently discard purchases.

The visible explanation should be plain: "Pay local sourcing costs. Common stock arrives often; valuable finds take longer. No particular item is guaranteed."

### Weighting recommendation

Do not use rarity labels alone: many current items share a rarity despite different values. Weight by economic value and item category, with explicit exceptions only where justified.

Set a district's total expected acquisition value first, including its guaranteed baseline and bad-luck protection, then allocate that value across raw materials, components, supplies and equipment. Within each allocation, more valuable items receive lower drop probabilities. This avoids adding many cheap items accidentally making every other item inaccessible.

### Bad-luck protection

After a long run of ordinary-only paid checks, gradually increase the chance of a valuable extra acquisition up to a defined ceiling. A successful valuable find resets that district's drought progress. The extra item's identity remains weighted within the local valuable pool; the player cannot select or guarantee one exact item.

Track drought progress per district, preserve it across offline time and reloads, and advance it only on completed paid checks. Travelling must neither reset progress nor transfer cheap-tier progress into a more expensive district. Cards, expired offers, failed payments and inventory pauses do not advance it. The threshold and maximum improved chance require economy tuning.

Display the complete pool with frequency bands and estimated acquisition ranges. Include exact rates in the detailed reference if the game exposes equivalent drop information elsewhere.

Provisional feel target: checks around every 30 seconds; small goods arrive every paid check, while gear is an occasional find rather than a dependable replacement for crafting. Set actual PLS charges from the existing income economy rather than inventing eight prices in isolation.

### Failure and interruption rules

- Check affordability before charging. Never overdraft or advance XP for unpaid time.
- Full inventory pauses sourcing without consuming another fee or deleting the rolled reward. Use a single pending paid result if a check cannot be delivered; do not reroll it.
- If an already-full stash is known before a check starts, pause before charging.
- On PLS exhaustion, use the existing free Crypto-mining recovery convention, with a clear message. Do not automatically resume spending when money returns.
- Inventory blockage does not trigger an unrelated income activity.
- Switching district does not complete, refund, or reroll a partially paid check. Charge only at check completion and preserve elapsed progress only within its original district, or explicitly discard unpaid partial progress.
- A visible stop control ends future spending immediately.

Recommendation: explain the maximum affordable visit duration using the current wallet. An optional wallet reserve is a possible later safeguard, not part of the confirmed design.

## 3. Contacts: progression through access, not another stat bar

Introduce local contacts as the faces of the market. Meet a district's basic contact when its market unlocks; establish additional specialist connections through a clearly displayed amount of paid visiting or successful purchases.

Examples:

- Street supplier: bulk raw materials and components.
- Quartermaster: ammunition, energy cells and field medical supplies.
- Back-alley technician: finished gear, decks, implants and drones.
- Specialist broker: less common local stock and larger purchases.

Their value is changing which opportunities can appear, not duplicating faction reputation. No new spendable contact currency or separate friendship grind.

All local tradable items remain possible passive finds even before their specialist contact is established. Contacts improve deliberate buying opportunities; they do not contradict the full local pool.

Recommend account-wide permanent introductions, with district-specific stock. Return visits should not require rebuilding relationships.

Preserve the distinction from Streetwise: Streetwise does jobs for contacts to earn PLS; Procurement spends PLS through contacts to source goods.

## 4. Active layer: expiring opportunities

### Card behaviour

- Cards appear in a dedicated market-board area; never force a modal over another task.
- Maximum 10 unpurchased cards across the whole Procurement board, not 10 per district.
- At capacity, stop generating new cards; never replace an existing card silently.
- A card contains its contact, district, exact reward, full PLS price and XP award. Ordinary cards show their expiry; pet cards show "Stays until bought or dismissed" instead of a countdown.
- Single-purchase, immediate transactions; buying removes the card.
- Dismissal is optional and gives no reward or immediate replacement.
- No refresh button, no sale regeneration on navigation/reload, and no ordinary-card banking beyond expiry. Pet cards remain until bought or dismissed.
- Existing cards stay visible on the board when travelling. Recommendation: purchase requires visiting the card's district, clearly shown, rather than buying citywide while elsewhere.
- Spawn only while the market screen is visible and Procurement is the running gig. Hidden/background browser time does not count as watching the market.
- Ordinary cards keep absolute expiry timestamps even if the player leaves or goes offline. Pet cards persist unchanged through navigation, district switching, reload and offline time.
- No catch-up burst for time spent away from the screen.

### Opportunity types

| Type | Decision offered | Reward profile |
| --- | --- | --- |
| Flash sale | Is this useful stock worth buying now? | Modestly discounted ordinary goods; small XP bonus |
| Bulk consignment | Commit more PLS for a substantial supply buffer | Larger quantities and higher total XP |
| Side-street dealer | Pay a premium for a specific scarce finished item | Valuable access; larger XP award |
| Specialist introduction | Buy through an established new connection | Expanded future offer variety; no exclusive power item |

Avoid adding scams, hidden failure chances, forced haggling minigames or buy-before-seeing mystery boxes. The spending decision is the interaction.

### Recommended initial tuning envelope

- One arrival check every 3-5 minutes of qualifying market-screen time; occasional small batches can make a visit feel busy.
- Ordinary cards last around 8-15 minutes.
- Expensive or uncommon opportunities can last longer so reading and affordability decisions are possible.
- District pet offers are the sole non-expiring exception. They stay until bought or dismissed, and dismissed offers can recur until the pet is owned; see Market companions below.
- Rare cards recur; no unique gear, pet, permanent unlock or essential progression reward is lost forever by ignoring one.
- A player checking every few minutes should have more useful decisions, not need rapid clicking.
- The 10-card limit is a ceiling, not a target the player must constantly clear.

## 5. XP: active buying is better, not compulsory

Passive paid checks must support the full skill progression without purchasing a single flash sale.

Recommendation: in a sustained session with the same district access, an engaged player who makes reasonably affordable purchases gains about 1.5-2 times the passive XP per hour. This is a per-engaged-hour target, not a promise that a short active session doubles an entire offline day's XP.

Flash-sale XP should combine:

1. A small successful-transaction award.
2. A sublinear contribution from actual PLS spent, relative to district costs.
3. A bounded premium for uncommon offer categories.

Thus a large rare purchase grants more total XP, but tenfold spending does not automatically grant tenfold XP. Display the final award before buying. Existing pet purchases and ordinary gear leases should not become repeatable XP purchases.

Do not award XP for merely seeing, dismissing, expiring or unsuccessfully buying a card. Do not generate unrestricted training XP from selling and rebuying the same stock.

Tune arrival rates and awards to the target, rather than imposing a separate daily XP quota or making passive XP intentionally miserable.

Provisional sanity check: at 30-second checks and a card arrival roughly every 4 minutes, passive play earns about 8 check-XP units per 4 minutes. An engaged player who buys about one card per arrival needs each card to award roughly 4-8 check-XP units to land at 1.5-2 times passive XP. Set card awards in that range, then verify in T022 rather than treating it as tuned.

## 6. Idle fairness

The player's baseline skill, contacts and normal item access work while unattended. The active advantage is selecting useful stock and accelerating Procurement XP at additional cost.

Offline:

- Resolve the same paid passive checks, rates, requirements and inventory limits as online.
- Respect the existing 24-hour simulation cap.
- Do not charge for time beyond that cap.
- Roll the all-district passive companion on eligible paid checks, using the same chance as online.
- Do not create flash-sale cards or simulate missed sale purchases, including district pet offers.
- Expire previously generated ordinary cards using real elapsed time; retain pet cards until bought or dismissed.
- Show PLS spent, items acquired, XP gained, elapsed paid visiting and any interruption.
- Offline spend and volume are bounded by the 24-hour cap (at most 2,880 checks per 30-second cadence) and the wallet. No separate offline cap is added; the district's fee table must show the full-cap worst-case spend so T003 can verify it is a convenience cost rather than a drain.

The honest trade-off is that flash-sale hunting deliberately rewards screen time. Ordinary skill progression remains complete offline, but discovering the eight new district pet offers is an intentional active-shopping collection reward. Once discovered, a pet offer waits until bought or dismissed, including while offline; dismissed offers can recur. No pet is required to unlock a district or complete Procurement progression. The ninth new pet is available through passive visiting, including offline.

## 7. Make higher levels worth pursuing

Higher Procurement levels provide:

- Access to new district-wide item pools, including finished products.
- New contacts and more useful offer categories.
- Larger bulk purchase opportunities appropriate to local supply needs.
- Existing cheaper/longer gear leases.
- Existing level-gated pet purchases.
- A new district-specific pet offered through rare, recurring cards that stay until bought or dismissed.

Keep valuable equipment eligible for passive finds and explicit purchases at appropriate rates/prices, even if the player cannot craft it. Otherwise the core fantasy collapses back into buying ore.

Do not add large universal discounts or escalating card-frequency bonuses by default. Unlocking access already gives substantial power and is easier to balance than compounding reductions.

Preserve existing Procurement speed bonuses, including the Cockatiel, without increasing fixed hourly spending. Proposed treatment: Procurement duration-reduction modifiers from pets, muscle memory and temporary BOOST never change the check interval or fee. They instead increase Procurement XP per completed paid check by the same percentage (a 3% reduction becomes +3% XP), stacking additively under the existing combined modifier cap. They do not change ordinary acquisitions, valuable-find odds or drought progress, so they cannot inflate item income. Gear-lease discounts are unaffected. Muscle memory earned on the legacy delivery activities migrates to the visit activities (see T015).

## 8. Economy guardrails

This design intentionally buys convenience at a premium. A lucky equipment find can exceed the fee for one check; that is not itself an exploit. Expected value across many checks, stock availability and downstream uses matter.

Evaluate:

- Direct fence resale.
- Bought inputs crafted into more valuable goods.
- Faction turn-ins, which can substantially exceed fence prices.
- Currency-producing activity inputs.
- Discounts, bulk pricing, passive finds and rare cards together.
- Pet feeding value and any XP consequences of acquiring cheap feeding stock.

Do not claim the existing activity-based arbitrage audit covers a random marketplace automatically. Procurement distributions and sale transactions need equivalent economic modelling later.

Guardrail: no repeatable self-funding buying/reselling/crafting/contract loop that also grants Procurement progression without an intended external cost. Evaluate faction quotas and replenishing card supply over time, not just one transaction.

An illustrative passive target is fence value noticeably below spend, but do not use a fixed resale ratio as the sole balancing rule. High-payout faction goods may require lower availability or higher sale prices.

All cards show fixed outcomes, not paid rerolls. No requirement to buy junk to reveal better offers. Never grant free rerolls through save/reload, full inventory, district switching or failed transactions.

## 9. Presentation

Top panel:

- Procurement level and XP.
- Selected district and unlocked city destinations.
- Start/stop visit action and current status.
- Fixed PLS/check, PLS/hour, wallet and estimated affordable duration.
- Passive acquisition preview and recent finds.

Main panel:

- Local contacts and their established/undiscovered status.
- Clear progress towards the next connection.
- Flash-sale board with ordinary-offer countdowns, persistent-pet labels, readable costs and purchase requirements.
- A separate catalogue/pool view so players understand what local visiting can find.

Use a persistent badge or compact status indicator for new cards, not repeated attention-grabbing overlays. Explain once that cards require the market screen to be open. Reduced-motion and existing accessibility settings apply.

## 10. Market companions

### Confirmed scope and acquisition

- Add exactly nine new companions, in addition to all existing pets: eight district pets and one shared passive find.
- Each district's pet appears only as a rare offer generated while actively browsing that district. Once generated, it stays until bought or dismissed, even through travel, reload or offline time. It is not an always-available shop purchase or an ordinary passive item drop.
- For the first seven districts, unlock the next market tier before the current district's pet offer can appear. Generate it only while visiting its home district after that unlock, not while browsing the newly unlocked district. Citadel's pet becomes eligible when Citadel itself unlocks; no nonexistent higher tier is required.
- Eligibility uses actual market unlocks, not merely a historical visit or local crafting/combat level. A return visit needs no separate travel-count or revisit-streak mechanic. Dead Grid's and Citadel's pets both become eligible at level 99; the player chooses which district to browse first and nothing is lost by order.
- Proposed starting chance: each qualifying market-screen arrival check (about every 4 minutes) in a pet's home district rolls 2% for that pet, if it is eligible, unowned and has no live offer. That is roughly 3.3 hours of qualifying home-district screen time on average, with a 95th percentile near 10 hours. The chance is fixed and tuned only through configuration.
- Pet-offer spawn chances are independent of all bad-luck protection: unsuccessful rolls, item drought progress, time spent waiting and previous dismissals never increase their chance.
- Pet cards occupy the existing global 10-card limit, but at most 3 pet cards may be live at once so ordinary offers always keep at least 7 slots. While 3 pet cards are live, further pet rolls are skipped, not banked. They show the pet's appearance, boosts, feed requirements, price and "Stays until bought or dismissed" before purchase; they have no expiry countdown.
- Each pet can be bought only once. Buying permanently suppresses further offers for that pet; dismissing without buying leaves it eligible to reappear through normal rare generation in its district.
- Pet offers never expire automatically. There are no seasonal windows, one-time-only sightings or permanently missable companions. The eight district pets do require qualifying market-screen time but never a specific lucky outcome beyond their fixed per-check chance.
- The shared pet can be found rarely on a completed paid passive check in any of the eight districts, whether the market screen is open, closed or offline.
- Pet acquisition is separate from tradable item pools: it does not replace the guaranteed ordinary goods, consume inventory space, or remove a valuable-item roll.
- Pets cannot be fenced, traded as item stacks or consumed by existing slime merges.

The roster, names, boost values, feed intervals and visual treatments below are proposed content, not finalized balance. The requirements are: nine pets, the confirmed acquisition split, a distinct boost combination per pet, a fixed feeding requirement per pet, and a golden variant per pet. The specific values in the roster table may still change in Step 1.

### Proposed roster

Boost percentages are base skill action-duration reductions using the existing pet modifier model. They are not direct yield, damage or sale-frequency bonuses. All nine are proposed at 3%, matching the existing fixed-feed companions (Nova Ferret, Cockatiel, NEKO-01), because each carries ongoing upkeep; the 2% slimes are the free-feed tier. Procurement effects follow the XP-efficiency treatment in section 7 rather than accelerating wallet drain.

| Home district / pet-offer eligibility | Pet | Base appearance | Base boosts | Inactive feeding requirement | Golden variant |
| --- | --- | --- | --- | --- | --- |
| Undercity / after Rust District unlock (level 10) | Gutter Rat | Friendly charcoal rat with oversized ears, a patched harness and cyan whisker lights | Scavenging 3%; Procurement 3% | 1 Algae Culture (`culture_t0`) every 2 hours | Warm gold fur and harness trim; retain cyan whiskers and dark facial detail |
| Rust District / after Neon Quarter unlock (level 25) | Rivet Beetle | Chunky rust-red mechanical beetle with a bolted shell and amber status eyes | Extraction 3%; Refining 3% | 1 Titanium Ore (`ore_t1`) every 3 hours | Brass-gold shell with pale-gold rivets; retain amber eyes and dark joints |
| Neon Quarter / after Sprawl unlock (level 40) | Glimmer Gecko | Small violet gecko with a curled tail and mint neon toe pads | Data Mining 3%; Streetwise 3% | 1 Enzyme Culture (`culture_t2`) every 2 hours | Golden body and pale belly; retain mint toe pads and violet accents |
| Sprawl / after Corporate Sector unlock (level 55) | Courier Raccoon | Masked grey raccoon carrying a tiny utility satchel with a teal clasp | Fabrication 3%; Operations 3% | 1 Mycelium Culture (`culture_t3`) every 3 hours | Gold-and-cream coat; preserve dark mask, tail bands and teal clasp |
| Corporate Sector / after Biotech District unlock (level 70) | Proxy Owl | Compact midnight-blue cyber-owl with round cyan lenses and tidy wing plating | Programming 3%; Hacking 3% | 1 Energy Cell (`energy_t4`) every 4 hours | Champagne-gold plating; preserve cyan lenses and dark wing separation |
| Biotech District / after Dead Grid unlock (level 85) | Bloom Axolotl | Peach-pink axolotl with soft green bioluminescent gills and a little nutrient collar | Biocultivation 3%; Pharmacology 3% | 1 Symbiotic Culture (`culture_t5`) every 2 hours | Golden body with cream belly; retain green gill lights and readable pink detailing |
| Dead Grid / after Citadel unlock (level 99) | Static Moth | Small soot-black techno-moth with folded circuit-pattern wings and violet antenna lights | Electronics 3%; Cybernetics 3% | 1 Energy Cell (`energy_t6`) every 4 hours | Gold circuit-pattern wings; retain violet lights and dark body contrast |
| Citadel / on Citadel unlock (level 99; final-tier exception) | Crown Fox | Cream-and-indigo fox with large ears, a sweeping tail and a restrained cyan forehead crest | Robotics 3%; Infiltration 3% | 1 Regenerative Culture (`culture_t7`) every 4 hours | Gold-and-ivory coat; preserve indigo contrast and cyan crest |
| Any market / rare passive check | Pocket Pangolin | Round little bronze pangolin with overlapping plates and a tiny cyan-lit supply pouch | Procurement 3%; Data Mining 3% | 1 Algae Culture (`culture_t0`) every 2 hours | Bright gold plates with pale-gold edges; retain cyan pouch and dark plate outlines |

Fixed mechanical-pet feeds represent consumed maintenance materials, following the existing wire-fed NEKO-01 precedent. Foods and upkeep must be visible before adopting a pet and obtainable through the area's supply routes. Higher-tier pets are collection sidegrades with distinct combinations, not automatically stronger replacements for early pets.

### Shared progression, feeding and palettes

- Use the existing level 1-99 companion progression, active-pet selection, XP sharing and inactive-upkeep rules. Do not introduce a separate market-pet levelling system.
- Preserve the current active-pet rule: active pets do not consume inactive feeding upkeep, and their listed effects are doubled. Fed inactive pets contribute their ordinary effects; hungry inactive pets contribute none and are never lost.
- Apply the existing level-99 bonus and combined skill-duration cap. Evaluate the cumulative effects of nine extra companions rather than balancing each in isolation.
- Each pet has its own base and golden artwork. Golden is a cosmetic palette swap unlocked at level 99 through the existing palette selector, not another rare acquisition or a stronger pet.
- Include all nine golden palettes in the existing discovery tracking and save restoration.
- Existing pets, palette unlocks, fixed purchases and Prismatic Slime requirements remain unchanged. Do not add these pets to the six-slime merge.

### Visual direction

Match the existing Nova Ferret, Cockatiel and NEKO-01 family: appealing companion proportions, expressive faces, crisp pixel-art edges, dark outlines, restrained shading and small cyberpunk accessories or emissive accents. Each silhouette must be recognizable in the Menagerie, pet module, offer card and compact icons.

Use the existing image-backed icon registration and supported frame sizing. Preserve transparent backgrounds and aspect ratios; avoid full illustration backgrounds, photorealism, heavy bloom and blurry scaling. Review actual existing companion artwork at both compact and enlarged display sizes before creating assets.

Golden art must preserve the same pose, silhouette, expression and accessories as its base art. Recolour the main body to gold while retaining enough dark separation and pet-specific accent colour to remain readable. If a pet has layered animation, supply matching golden layers; respect reduced-motion settings. This plan does not request image generation or asset creation now.

### Rarity, persistence and duplicate safety

- Give the shared passive pet a separate market-scoped acquisition rule. Do not use the existing global activity-drop setting, which would allow acquisition outside Procurement.
- Recommended starting policy: the same rare per-paid-check chance in every district, not increased by spending more PLS. Proposed value: 0.015% per completed paid check, about 6,700 checks (roughly 56 hours of paid visiting) on average. A full 24-hour offline session at 30-second checks (2,880 checks) then has about a 35% chance. Verify against actual check cadence in T022.
- Paid Procurement checks never award the Black Slime. They are excluded from the global activity-drop roll (0.01% per completed activity); it remains available only from the other skills and combat, unchanged.
- The passive pet award resolves at check completion and is recorded with the fee, independent of item delivery. It needs no inventory space, so a capacity-blocked pending result holds only items; the pet is never held back, lost or rerolled by it.
- Pet rolls are independent of valuable-item bad-luck protection and do not advance or reset its drought counter. No pet-specific protection is planned.
- District pet offers specifically have no pity counter or increasing-odds mechanism. Check next-tier unlock eligibility before rolling their fixed configured chance; Citadel requires only its own unlock. This rule does not add a next-tier gate to the shared passive pet.
- Suppress new offers for owned pets, allow at most one live offer per unowned district pet, and remove redundant offers after ownership is granted. Do not charge twice if a stale card is clicked.
- Pet ownership and PLS payment must commit together. Passive acquisition is likewise recorded once, including at reload and offline boundaries, without an extra acquisition fee.
- Rare pet offers show their price and non-expiring status clearly. Only buying or explicit dismissal removes an unowned pet's offer; ordinary expiry cleanup never removes it. No forced popups, paid rerolls, instant replacement on dismissal or real-money purchase shortcut.

## Existing-system evidence

- [progressionContent.ts](../src/content/progressionContent.ts): current eight districts, level thresholds, local item chains and the three Procurement delivery actions.
- [skills.ts](../src/content/skills.ts): current Procurement identity and Automation's separate passive category.
- [quests.ts](../src/content/quests.ts): Broker Connections currently depends on `buy_ore_t0`; district contracts and equip requirements must remain coherent.
- [GearRental.ts](../src/domain/GearRental.ts): Procurement currently discounts and extends leases; rental availability intentionally serves equipment beyond the player's workbench.
- [pets.ts](../src/content/pets.ts): existing Procurement purchases at levels 10, 25, 40 and 50; Cockatiel currently improves Procurement speed.
- [ActivityModifiers.ts](../src/domain/ActivityModifiers.ts): speed modifiers, muscle memory and pet bonuses currently combine under a cap.
- [GameSimulation.ts](../src/engine/GameSimulation.ts): shared online/offline processing, 24-hour cap and Crypto-mining recovery.
- [factions.ts](../src/content/factions.ts): contract payouts require checks beyond simple fence-value arbitrage.
- [Market.ts](../src/domain/Market.ts): current supplier pricing and activity-chain arbitrage audit.
- [items.ts](../src/content/items.ts): some legacy items have no explicit district association and need a deliberate market mapping.
- [Pet.ts](../src/domain/Pet.ts), [PetCollection.ts](../src/domain/PetCollection.ts) and [PetProgression.ts](../src/domain/PetProgression.ts): shared companion definitions, feeding, active effects, level-99 golden palette unlocks and ownership validation.
- [icons.ts](../src/content/icons.ts) and [PixelIcon.tsx](../src/features/shared/PixelIcon.tsx): base/golden artwork registration and shared companion rendering.
- [ROADMAP.md](./ROADMAP.md): original Procurement batch increase, pet preservation and future haggling themes. Some roadmap faction entries lag the code; current code is the evidence for implemented factions.

## Design review todos

1. Confirm the proposed core loop and guardrails against the user's intended marketplace experience.
2. Preserve the agreed guaranteed small acquisition and gradually improving valuable-find odds; tune the protection threshold and ceiling.
3. Map every ordinary tradable item, including legacy goods, to explicit district stock.
4. Choose per-tier costs, acquisition distributions and XP rates against actual PLS income and progression.
5. Specify contact unlock thresholds and the offer-category roster without introducing another mandatory reputation system.
6. Validate passive-only, occasional-check-in and frequent-shopping scenarios.
7. Resolve the outstanding decisions before executing the dependent implementation steps below.
8. Finalize the nine proposed pet identities, boosts, feeding tables, offer prices/frequency and passive acquisition rate; keep the confirmed acquisition split unchanged.

These are design tasks, not authorization to begin implementation.

## Implementation steps

The sequence below describes future work only. Existing file links identify integration points; paths marked **new** are proposed files. Task IDs describe deliverables, not completed work.

### Step 1: Finalize the content and balance contract

**Depends on:** agreement on the remaining design decisions.

- **T001 [Plan:1]** Specify the guaranteed acquisition bundles, valuable-item classification, per-district drought threshold/curve/ceiling, contact milestones, offer categories, district purchase restrictions and treatment of Procurement speed bonuses. Keep numerical recommendations elsewhere in this document provisional until this task is complete.
- **T002 [Plan:1]** Map every eligible item to explicit district stock, including legacy goods in [items.ts](../src/content/items.ts). Use [progressionContent.ts](../src/content/progressionContent.ts) as the source for existing district names and unlock levels. Record baseline quantities, weighted valuable pools, fixed fees, XP and sale prices in **new** `src/content/procurement.ts`; do not infer district membership from display-name strings.
- **T003 [Plan:1]** Calculate expected PLS spend, acquisition value and XP for each district, including bad-luck protection. Evaluate crafting chains, faction payouts and consumable-fed income routes before approving the tables. Establish measurable acquisition windows and passive/active XP targets rather than assuming the provisional numbers are balanced.

**Exit condition:** all ordinary local tradable items are covered, excluded rewards are explicit, and the economy has a concrete tuning baseline. Implementation of affected mechanics remains blocked if its behavioural choice is unresolved.

### Step 2: Add the typed market domain and saved state

**Depends on:** Step 1.

- **T004 [Plan:2]** Introduce typed district, contact and offer definitions using the existing content-registry pattern. Extend [validateContent.ts](../src/content/validateContent.ts) to reject unknown items, invalid weights/prices, missing stock, invalid unlocks and unsupported contact references.
- Validate district-pet home and next-tier unlock references, with an explicit final-tier exception for Citadel. Keep ordinary market access requirements separate from pet-offer eligibility.
- **T005 [Plan:2]** Add optional Procurement state to [types.ts](../src/engine/types.ts): district-specific drought progress, permanent contact introductions/progress, saved offers with stable IDs and a typed lifetime policy (absolute expiry for ordinary offers; until bought/dismissed for pet offers), qualified arrival progress, and at most one pending paid acquisition. Store any visit progress needed by the chosen district-switch policy without duplicating the active-gig clock.
- **T006 [Plan:2]** Implement **new** `src/domain/ProcurementMarket.ts` as the command/query owner for market rules, reusing [Inventory.ts](../src/domain/Inventory.ts), [SkillProgression.ts](../src/domain/SkillProgression.ts), [QuestJournal.ts](../src/domain/QuestJournal.ts) and [PerformanceTracker.ts](../src/domain/PerformanceTracker.ts). Inject time and RNG; do not make reward decisions inside React rendering.

**Exit condition:** content validates and market state has a single owner with explicit successful and failed command results.

### Step 3: Implement paid district visits in the shared simulation

**Depends on:** Step 2.

- **T007 [Plan:3]** Define one visit activity per district and integrate its checks into [GameSimulation.ts](../src/engine/GameSimulation.ts). Keep Procurement in the normal active-gig slot; do not model it as an independent Automation installation. Reuse shared elapsed-time boundaries, inventory rules, journal updates and performance accounting.
- **T008 [Plan:3]** Make each completed paid check produce its baseline acquisition plus the weighted optional valuable find. Advance/reset only that district's drought progress. Ensure the fee, reward, XP and progress update occur once; a capacity-blocked paid result remains saved and cannot reroll or charge again on delivery.
- **T009 [Plan:3]** Apply the agreed modifier policy through [ActivityModifiers.ts](../src/domain/ActivityModifiers.ts) and the existing BOOST integration. Preserve Procurement-related benefits without unexpectedly increasing displayed hourly costs. Handle stop, travel, full inventory and unaffordable checks explicitly; use the existing Crypto-mining recovery only for PLS exhaustion.
- **T010 [Plan:3]** Extend [SimulationSummary](../src/engine/types.ts) and its existing presentation as needed to report paid visiting, PLS spent, acquisitions, XP and interruption. Offline resolution must use the same loot rules and drought state, stop at the existing 24-hour cap and never generate offers.
- Include the market-only passive companion hook in completed paid checks; keep its award separate from ordinary item rolls and include its identity in online/offline acquisition notices. Complete companion integration in Step 6a.

**Exit condition:** passive-only Procurement is a complete online/offline progression route, including while its page is closed.

### Step 4: Add contacts and the online flash-sale lifecycle

**Depends on:** Step 3.

- **T011 [Plan:4]** Establish contacts at the approved milestones and generate their offer categories through the market domain. Offer outcomes, price, XP and lifetime policy are fixed at creation; ordinary offers have an absolute expiry, while pet offers remain until bought/dismissed. Buying is one validated transaction with no reward on failure.
- Before generating a district pet offer, require visiting its home district and unlocking the next district (or Citadel itself for its final-tier exception). Roll the pet offer independently of item drought protection and all other increasing-odds mechanisms.
- **T012 [Plan:4]** Connect qualified market-screen time to explicit actions in [gameStore.ts](../src/app/gameStore.ts). Require a visible document, the market view being open and a running Procurement visit. Do not persist a stale visibility flag as proof of online eligibility; hydration, hidden-tab time and navigation must not create catch-up arrivals.
- **T013 [Plan:4]** Enforce the global 10-card limit, absolute expiry for ordinary cards, persistence until bought/dismissed for pet cards, one purchase per card, no free replacement on dismissal, and the agreed district purchase rule. Preserve partial eligible arrival progress without banking missed arrivals while full or away. Validate ordinary-offer expiry at purchase time, not just when the UI last refreshed.
- Model district pet offers as a typed reward variant referencing a pet definition, not an inventory-item ID. Reuse the board cap, but exempt this variant from automatic expiry; complete once-per-pet ownership/payment integration in Step 6a.

**Exit condition:** opening, closing, hiding, reloading or switching districts cannot duplicate, extend or reroll a sale.

### Step 5: Migrate saves and dependent progression

**Depends on:** Steps 3 and 4.

- **T014 [Plan:5]** Initialize and restore market state in [progression.ts](../src/engine/progression.ts). Validate item/district/contact IDs, finite timestamps, bounded counters, offer uniqueness and pending acquisitions. Preserve owned items, Procurement XP/level, pets, leases and other history. Use the existing [persistence.ts](../src/engine/persistence.ts) save path and JSON import/export flow rather than a separate market store.
- **T015 [Plan:5]** Define compatibility for legacy `buy_ore_t*`, `buy_data_t*` and `buy_culture_t*` activity IDs before removing their definitions. Recommended migration: stop an old running delivery with an explanatory notice and require the player to approve the new fixed-cost visit, rather than silently changing what their wallet funds. Preserve historical mastery and completed quest progress; explicitly map still-open objectives and old Make X limits without inventing rewards or completed checks.
- **T016 [Plan:5]** Update Broker Connections and relevant leads in [quests.ts](../src/content/quests.ts), [SkillUnlocks.ts](../src/domain/SkillUnlocks.ts) and actionable guidance. Ensure the new starting visit is reachable while the specialist contract is open. Keep existing pet offers and rental rules available; buying equipment must still enforce normal equip requirements.

**Exit condition:** both fresh and pre-rework saves can reach the market, with no reset, surprise spending, duplicated reward or broken activity reference.

### Step 6: Build the dedicated market interface

**Depends on:** Steps 3-5.

- **T017 [Plan:6]** Add **new** `src/features/procurement/ProcurementPanel.tsx` and select it specifically for Procurement in [App.tsx](../src/App.tsx), following the dedicated-panel precedent without categorizing Procurement as Automation. Include district selection, locked previews, visit controls, level/XP, per-check and hourly costs, affordable duration, recent finds and acquisition-pool details.
- **T018 [Plan:6]** Add contact progress and up to 10 offer cards with exact rewards, full price and XP. Show countdowns and expired states for ordinary cards; pet cards instead explain that they stay until bought or dismissed. Keep purchase outcomes in store/domain commands; render no forced popups. Reuse existing item links, NPC presentation, notifications, accessibility preferences and responsive styles.
- **T019 [Plan:6]** Update the sticky gig status, offline summary and relevant item source references so Procurement output is understandable outside its own panel. Show pending delivery and interruption reasons rather than appearing to continue charging.

**Exit condition:** the player can understand costs before starting, leave the page without stopping passive visiting, and distinguish page-dependent flash sales from always-running paid acquisition checks.

### Step 6a: Add the nine market companions

**Depends on:** Steps 1-5 for content, acquisition and migration; Step 6 for offer-card presentation. Finalize roster and numerical tuning in Step 1.

- **T026 [Plan:6a]** Add nine definitions to [pets.ts](../src/content/pets.ts) with distinct boost combinations, fixed feed quantities/items/intervals, base/golden palettes and accurate acquisition descriptions. Extend [Pet.ts](../src/domain/Pet.ts) and market content only as needed for district-offer and market-passive acquisition metadata. Keep new district pets out of permanent purchase listings and the passive companion out of global activity drops.
- **T027 [Plan:6a]** Route district pet purchases and the all-district passive award through [PetCollection.ts](../src/domain/PetCollection.ts). Validate ownership, district, live offer identity and funds before payment; award ownership once. Persist pet offers without an expiry and remove them only on purchase or explicit dismissal. Suppress further offers after purchase, but permit normal rare recurrence after dismissal. Preserve all existing feed, active-effect, progression and palette rules. Restore saved pet-offer references and lifetime policies through [progression.ts](../src/engine/progression.ts) without resetting existing collections.
- **T028 [Plan:6a]** Create base/golden pixel-art assets under [assets](../src/assets) and register every new pet in [icons.ts](../src/content/icons.ts). Match existing companion proportions and rendering, using distinct silhouettes and consistent paired palettes. Include matching animation layers only where needed; do not substitute a generic placeholder for a missing final pet icon.
- **T029 [Plan:6a]** Display adoption details on market offer cards and integrate new pets with [PetPage.tsx](../src/features/pets/PetPage.tsx), the shared pet module, LUMEN-8 and discovery tracking. Show fixed food, interval, boosts and acquisition route. Preserve the existing level-99 palette unlock and all existing permanent offers.
- **T030 [Plan:6a]** Add focused cases to [PetCollection.test.ts](../src/domain/PetCollection.test.ts), [icons.test.ts](../src/content/icons.test.ts) and market/store coverage for eight correctly scoped persistent offers, one market-only passive pet, offline awards, duplicate suppression, failed purchases, feeding, active/inactive modifiers and golden persistence. Verify pet offers survive ordinary expiry cleanup, travel, reload and offline time; dismissal permits later rare recurrence, while purchase prevents every subsequent offer or charge for the same pet. Review all 18 base/golden appearances at compact and enlarged sizes, and include the expanded roster in Step 7's balance checks.
- Verify each of the first seven pet offers is ineligible immediately before the next-tier unlock and eligible afterward only in its home district. Cover both Dead Grid's and Citadel's level-99 eligibility, Citadel's missing-next-tier exception, unchanged odds after long item droughts/dismissals, and the passive pet's availability without a next-tier unlock.

**Exit condition:** all nine pets have complete acquisition, artwork, boosts, upkeep, progression and golden-palette behaviour; existing pets remain unchanged.

### Step 7: Validate behaviour and tune the economy

**Depends on:** Steps 1-6 and 6a.

- **T020 [Plan:7]** Extend focused existing coverage in [progression.test.ts](../src/engine/progression.test.ts), [gameStore.test.ts](../src/app/gameStore.test.ts), [persistence.test.ts](../src/engine/persistence.test.ts) and [App.test.tsx](../src/App.test.tsx) as appropriate, with domain cases beside the new market owner. Cover guaranteed baseline goods, drought progression, pending rewards, empty wallets, exact capacity boundaries, migration and preservation of pets/leases.
- **T021 [Plan:7]** Exercise offer expiry at the purchase boundary, full-board behaviour, dismissal, duplicate commands, reloads, district switching and visible/hidden/offline transitions. Compare equivalent online/offline passive visits with controlled RNG, including the offline cap and no offline flash-sale creation.
- **T022 [Plan:7]** Measure passive-only, occasional-check-in and frequent-shopping scenarios across all districts. Check acquisition-time distributions and bad-luck tails, active/passive XP ratios, affordability and replenishing faction/crafting loops. Also measure the worst-case cumulative Procurement XP efficiency with all three Procurement pets, muscle memory and BOOST active, against the existing combined modifier cap, and confirm Procurement checks, including legacy delivery activities, can no longer award the Black Slime while other activities still can. Extend the economic checks around [Market.ts](../src/domain/Market.ts) to include market distributions and offers; do not treat the current activity-only audit as sufficient.
- **T023 [Plan:7]** Run the smallest relevant Vitest selectors first, followed by `npm run build` and `npm run lint`. Use a broader suite if changes to shared simulation or migration expose dependent failures. Manually check the market at narrow and wide layouts, including keyboard interaction and background-tab behaviour.

**Exit condition:** the acceptance scenarios below are met and the numerical targets from Step 1 are measured, not merely assumed.

### Step 8: Update player-facing documentation and release integration

**Depends on:** Step 7.

- **T024 [Plan:8]** Update [skills.ts](../src/content/skills.ts), [LumenFieldGuide.tsx](../src/features/lumenFieldGuide/LumenFieldGuide.tsx), relevant tips and item sources to explain visiting, spending, contact progression, offline goods and screen-only expiring offers. Keep recommendations in this document clearly separated from final implemented values.
- **T025 [Plan:8]** Update [ROADMAP.md](./ROADMAP.md) and [ARCHITECTURE.md](./ARCHITECTURE.md) once behaviour is implemented and verified. Add release notes in [patchNotes.ts](../src/content/patchNotes.ts) when the release version is chosen. Do not select or bump a release version as part of this planning task.

**Exit condition:** implementation and player guidance agree, and the existing delivery-batch description no longer misrepresents the live skill.

### Requirement mapping

The design uses section names rather than pre-existing requirement IDs. This table traces the planned tasks to those sections without treating recommendations as already approved.

| Design requirement | Plan steps | Task coverage |
| --- | --- | --- |
| District access and one active visit | 1, 3, 5, 6 | T001-T003, T007, T009, T015-T017 |
| Fixed spending, guaranteed acquisitions and weighted valuable finds | 1-3, 7 | T001-T010, T020-T023 |
| Persistent district-specific bad-luck protection | 1-3, 5, 7 | T001-T010, T014, T020-T022 |
| Contacts expanding access without a new currency | 1, 2, 4, 6 | T001-T006, T011, T018 |
| Visible-market-only flash sales, expiry and global 10-card cap | 2, 4-7 | T005-T006, T011-T015, T018, T021 |
| Viable passive progression and stronger active shopping XP | 1, 3, 4, 7 | T001-T003, T007-T011, T022 |
| Offline parity for passive goods, without offline offers | 3-5, 7 | T007-T010, T012-T014, T020-T021 |
| Preserve pets, lease benefits, progression and equip requirements | 1, 3, 5, 7 | T001, T009, T014-T016, T020 |
| Inventory safety, explicit failures and no repeatable funding loops | 1-5, 7 | T003-T015, T020-T023 |
| Dedicated accessible UI and accurate player guidance | 6, 8 | T017-T019, T024-T025 |
| Eight district-exclusive rare pet offers, persistent until bought/dismissed, once-per-pet purchase | 1, 2, 4-6, 6a | T001, T004-T006, T011-T018, T026-T030 |
| District pet offers require the next-tier unlock and home-district visiting, except Citadel; no bad-luck protection | 2, 4, 6a, 7 | T004, T011, T026-T027, T030 |
| One rare market-only passive pet across all districts, including offline | 2, 3, 5, 6a, 7 | T005-T010, T014, T020-T022, T026-T027, T029-T030 |
| Individual pet boosts, feeding, consistent artwork and level-99 golden variants | 1, 6a, 7, 8 | T001, T009, T022, T024, T026-T030 |

## Scenarios the settled design must satisfy

- An offline-only operator can reach every Procurement district without flash-sale purchases.
- A cash-rich operator can source any ordinary local tradable item without training its crafting skill.
- A crafter still has the more reliable route to one exact item.
- An attentive shopper receives the intended XP advantage at a visible additional PLS cost.
- Existing gear, quest history, skill XP, pets and lease benefits survive the redesign.
- Offline caps, empty wallets and full inventories cannot cause unannounced fees or item loss.
- Expired/full-board offers and reload/navigation cannot create duplicate cards or purchases.
- Low-probability gear finds are practically obtainable, not merely mathematically nonzero.
- The economy remains a net convenience sink rather than a repeatable PLS printing route.
- Each of the eight districts can generate only its own new pet's rare offer. Pet cards count within the same 10-card limit, with at most 3 pet cards live at once, and persist until bought or explicitly dismissed, including across reload, travel and offline time.
- Dismissing a pet offer allows later rare recurrence; buying the pet prevents all future offers and repeat purchases for that pet.
- The first seven district pet offers cannot appear before the next market tier unlocks and can appear afterward only while revisiting their home area. Citadel's pet is eligible on unlocking Citadel itself.
- Pet-offer chances never increase through bad-luck protection, repeated unsuccessful checks or prior dismissals. Finding or buying a pet does not reset valuable-item drought progress.
- The ninth new pet is obtainable rarely from paid passive checks in any district, including offline, but never from unrelated activities.
- Every new pet has distinct base/golden artwork, its specified boosts and feed policy, and normal level-99 golden-palette discovery/persistence.
- Failed or duplicate pet purchases never debit PLS, passive pets never displace guaranteed goods, and the original pet collection and slime merge remain intact.

## Remaining design decisions, not implementation details

- The size and composition of guaranteed small acquisitions.
- The paid-check threshold, increase curve and ceiling for valuable-find protection.
- Exact per-tier PLS/hour, XP/hour, loot distributions and offer prices.
- Exact contact milestones and whether specialist offers require local presence to purchase.
- Final treatment of existing speed effects: proposed as additive Procurement XP per paid check, with no change to fees, cadence or item income (section 7). Confirm before implementation.
- Final pet names/art concepts, upkeep values and any boost changes from the proposed roster. Proposed starting values now exist for offer chance (2% per qualifying arrival check), passive chance (0.015% per paid check), the 3-card pet sublimit and the 3% boosts; offer prices and final tuning remain open. Pet offers do not expire.

No application code changes or test execution were required for the design review that produced this record. The implementation and validation tasks above shipped in 0.2.0.

## Implemented values (0.2.0)

- **Fees and cadence:** 12 PLS x (tier + 1) per 30-second check, from 12 PLS in the Undercity to 96 PLS in the Citadel (1,440 to 11,520 PLS per hour). XP per check is half the matching ore gathering XP rate, so passive visiting reaches level 99 without any purchase.
- **Stock and break-even:** ordinary goods are Salvage, Ore, Data, Culture, Intel, Ammunition, Energy Cells and Alloy (weights fall with the square of worth). Each check delivers 1-5 units of its ordinary item at 50 / 30 / 10 / 5 / 5% (average 1.85), representing better deals found in the city. The valuable pool (circuits and breach software x2, medical supplies and stims x3, equipment x1, sharing 30% / 30% / 40%) receives exactly the value the ordinary delivery leaves, so an average check is worth its fee when fenced (break-even, enforced by content validation). Faction turn-in value may run modestly above the fee; contract quotas cap that and validation bounds it at 1.5x. Legacy goods are assigned explicitly to the first three districts.
- **Drought protection:** the valuable chance rises linearly from the base chance after 60 dry checks to a 35% ceiling after 120.
- **Contacts:** the street supplier is met on unlock. The quartermaster, technician and broker are established after 25 / 100 / 250 paid checks or 3 / 8 / 15 board purchases in that district. Introduction cards count as two purchases.
- **Cards:** a qualifying arrival every 3-5 minutes (25% chance of a second card), lifetimes of 8-15 minutes, prices of 1.35-2x fence value and Procurement XP of roughly 4-8 paid-check units. A card is only offered if its price beats the best faction turn-in payout for that item by 10%, so ammunition, energy cells, intel, breach software, workstations and a few components never appear on cards (they remain passive finds). Quartermaster offers are therefore medical supplies and stims.
- **Companions:** every new pet gives 3% to both of its skills, matching the existing fixed-feed companions. District offers roll 2% per arrival check in the home district (about 3.3 hours of screen time on average) at prices from 12,000 PLS (Gutter Rat) to 250,000 PLS (Crown Fox); at most three companion cards are live at once. The Pocket Pangolin has a 0.015% chance per completed paid check.
- **Speed bonuses:** pet and muscle-memory reductions raise XP per check by the same percentage. A BOOST window earns the extra XP that doubled speed would have produced (half a check's XP for the 15-second window), accrued as the boosted time passes. None of them change the cadence or fee. Paid checks cannot award the Black Slime.
- **Migration:** a running delivery is stopped with a notice. Muscle memory carries to the matching visit using the strongest of the three deliveries; completion counts are summed. Broker Connections now asks for a first Undercity visit.
