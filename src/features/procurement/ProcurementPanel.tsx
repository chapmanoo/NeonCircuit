import { useEffect } from 'react'
import { items } from '../../content/items'
import { currency } from '../../content/currency'
import { petRegistry } from '../../content/pets'
import { districtById, districtExpectation, districtPool, districts, marketRules, protectedValuableChance, valuableChance } from '../../content/procurement'
import type { DistrictDefinition } from '../../content/procurement'
import { skills } from '../../content/skills'
import { activities } from '../../content/activities'
import { ActivityModifiers } from '../../domain/ActivityModifiers'
import { ActivityRequirements } from '../../domain/ActivityRequirements'
import { MarketVisitActivity } from '../../domain/MarketVisitActivity'
import { ProcurementMarket } from '../../domain/ProcurementMarket'
import { SkillProgression } from '../../domain/SkillProgression'
import { readClock, useClock } from '../../app/clock'
import type { MarketOffer, PlayerState } from '../../engine/types'
import { PixelIcon } from '../shared/PixelIcon'

interface ProcurementPanelProps {
  state: PlayerState
  onTravel: (districtId: string) => void
  onStart: (activityId: string) => void
  onStop: () => void
  onBuy: (offerId: string) => void
  onDismiss: (offerId: string) => void
  onItemClick: (itemId: string) => void
  onExplainBoard: () => void
  onDismissNotice: () => void
  /** Reports whether the board is on screen; offers only arrive while it is. */
  onScreenOpen: (open: boolean) => void
}

const activityModifiers = new ActivityModifiers()
const activityRequirements = new ActivityRequirements()

function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function Countdown({ expiresAt }: { expiresAt: number }) {
  const now = useClock()
  return <span>Expires in {formatClock(expiresAt - now)}</span>
}

function describeDuration(checks: number, district: DistrictDefinition): string {
  const minutes = Math.floor(checks * district.intervalMs / 60_000)
  if (minutes < 1) return 'under a minute'
  return minutes >= 120 ? `${Math.floor(minutes / 60)} hours` : `${minutes} minutes`
}

export function ProcurementPanel(props: ProcurementPanelProps) {
  const { state, onScreenOpen } = props
  useEffect(() => {
    onScreenOpen(true)
    return () => onScreenOpen(false)
  }, [onScreenOpen])

  const market = new ProcurementMarket(state)
  const district = market.current
  const activity = activities[district.activityId]
  if (!(activity instanceof MarketVisitActivity)) throw new Error(`Missing market visit for ${district.id}`)
  const running = state.activeActivityId === activity.id
  const check = activityRequirements.check(activity, state)
  const efficiency = activityModifiers.resolveDuration(activity, state).reductionPercent
  const progress = market.progress(district.id)
  const connection = market.connectionProgress(district)
  const wallet = state.credits
  const affordable = Math.floor(wallet / district.fee)
  const perHour = Math.round(3_600_000 / district.intervalMs * district.fee)
  const expectation = districtExpectation(district)
  const board = market.data.offers.filter((offer) => offer.expiresAt === undefined || offer.expiresAt > readClock())
  const notice = market.data.migrationNotice
  const skill = state.skills.procurement
  const definition = skills.procurement
  const atMaximum = skill.level >= definition.maximumLevel
  const experienceNeeded = SkillProgression.experienceRequired(skill.level)

  return (
    <section className="market" aria-label="Procurement market">
      <section className="progression-panel" aria-label="Procurement progression">
        <div className="section-heading">
          <h2>{definition.name} · Level {skill.level}/{definition.maximumLevel}</h2>
          <span>{districts.filter((entry) => market.isUnlocked(entry)).length}/{districts.length} DISTRICTS OPEN</span>
        </div>
        <div className="progress-track"><div style={{ width: `${atMaximum ? 100 : Math.min(100, skill.experience / experienceNeeded * 100)}%` }} /></div>
        <p>{atMaximum ? 'Peak calibration reached.' : `${skill.experience.toLocaleString()} / ${experienceNeeded.toLocaleString()} XP to level ${skill.level + 1}`}</p>
        <p className="skill-description">{definition.description}</p>
      </section>

      {notice && <div className="market-note" role="status">
        <span>{notice}</span>
        <button onClick={props.onDismissNotice}>GOT IT</button>
      </div>}

      <div className="section-heading"><h2>City districts</h2></div>
      <div className="market-districts" role="group" aria-label="Choose a district">
        {districts.map((entry) => {
          const open = market.isUnlocked(entry)
          return (
            <button key={entry.id} aria-pressed={entry.id === district.id} disabled={!open}
              onClick={() => props.onTravel(entry.id)}>
              <strong>{entry.name}</strong>
              <small>{open ? `${entry.fee} ${currency.symbol}/check` : `LVL ${entry.level}`}</small>
            </button>
          )
        })}
      </div>

      <section className="market-visit" aria-label={`${district.name} visit`}>
        <div className="section-heading"><h2>{district.name}</h2><span>{running ? 'VISITING' : 'IN DISTRICT'}</span></div>
        <p className="skill-description">{district.description}</p>
        <dl className="market-costs">
          <div><dt>Fee per check</dt><dd>{district.fee.toLocaleString()} {currency.symbol} / {district.intervalMs / 1000}s</dd></div>
          <div><dt>Per hour</dt><dd>{perHour.toLocaleString()} {currency.symbol}</dd></div>
          <div><dt>Wallet</dt><dd>{wallet.toLocaleString()} {currency.symbol}</dd></div>
          <div><dt>Wallet covers</dt><dd>{affordable.toLocaleString()} checks ({describeDuration(affordable, district)})</dd></div>
          <div><dt>XP per check</dt><dd>{Math.round(district.experiencePerCheck * (1 + efficiency / 100)).toLocaleString()}{efficiency > 0 ? ` (+${efficiency}% efficiency)` : ''}</dd></div>
          <div><dt>Valuable find</dt><dd>{(protectedValuableChance(district, progress.drought) * 100).toFixed(1)}% per check</dd></div>
        </dl>
        <p className="reward-line">Pay local sourcing costs. Common stock arrives often; valuable finds take longer. No particular item is guaranteed.</p>
        <p className="supply-estimate">
          Every paid check delivers at least one ordinary item. Valuable finds improve gradually after a dry spell here ({progress.drought} checks since the last).
          Fixed fees mean pets, muscle memory and BOOST raise XP, never the bill. Visiting keeps running while you are on other screens or away.
        </p>
        {market.data.pending && <p className="requirement-message" role="status">
          A paid result is waiting for stash space. Nothing more is charged until it is delivered.
        </p>}
        {check.message && !running && <p className="requirement-message">{check.message}</p>}
        <div className="market-controls">
          {running
            ? <button className="stop-button" onClick={props.onStop}>STOP VISIT</button>
            : <button className="train-button" disabled={check.reason !== 'none'} onClick={() => props.onStart(activity.id)}>START VISIT</button>}
        </div>
        {!market.data.marketBoardExplained && <div className="market-note">
          <span>Market board offers only arrive while this screen is open and a visit is running. Passive checks and their rewards continue everywhere, including offline.</span>
          <button onClick={props.onExplainBoard}>UNDERSTOOD</button>
        </div>}
      </section>

      <section aria-label="Local contacts">
        <div className="section-heading"><h2>Local contacts</h2><span>{district.contacts.filter((contact) => market.isEstablished(contact)).length}/{district.contacts.length} KNOWN</span></div>
        <ul className="market-contacts">
          {district.contacts.map((contact) => {
            const known = market.isEstablished(contact)
            return (
              <li key={contact.id} className={known ? 'known' : 'unknown'}>
                <strong>{known ? contact.name : '???'}</strong>
                <span>{known ? contact.description : 'An undiscovered connection.'}</span>
                {!known && <small>
                  Established after {contact.checks} paid checks or {contact.purchases} board purchases here
                  ({progress.checks}/{contact.checks} checks · {progress.purchases}/{contact.purchases} purchases).
                </small>}
              </li>
            )
          })}
        </ul>
        {connection.next && <div className="progress-track" role="progressbar" aria-label="Progress to the next connection"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(connection.fraction * 100)}>
          <div style={{ width: `${connection.fraction * 100}%` }} />
        </div>}
      </section>

      <section aria-label="Market board">
        <div className="section-heading"><h2>Market board</h2><span>{board.length}/{marketRules.boardLimit} OFFERS</span></div>
        {board.length === 0
          ? <p className="empty">No offers right now. Keep this screen open during a visit and expiring offers will turn up from your contacts.</p>
          : <div className="market-board">{board.map((offer) => <OfferCard key={offer.id} offer={offer} market={market} state={state}
            onBuy={props.onBuy} onDismiss={props.onDismiss} onItemClick={props.onItemClick} />)}</div>}
      </section>

      <section aria-label="Recent finds">
        <div className="section-heading"><h2>Recent finds</h2><span>{market.data.recentFinds.length} SHOWN</span></div>
        {market.data.recentFinds.length === 0 ? <p className="empty">Nothing found yet. Start a visit and the first paid check will deliver stock.</p> :
          <ul className="market-finds">
            {market.data.recentFinds.map((find, index) => (
              <li key={`${find.at}-${index}`} className={find.valuable ? 'valuable' : undefined}>
                <PixelIcon kind="item" id={find.itemId} size={24} />
                <button className="reference-link" onClick={() => props.onItemClick(find.itemId)}>{find.quantity.toLocaleString()} {items[find.itemId].name}</button>
                <small>{districtById(find.districtId)?.name}{find.valuable ? ' · valuable find' : ''}</small>
              </li>
            ))}
          </ul>}
      </section>

      <details className="market-pool">
        <summary>What can {district.name} turn up? ({district.ordinary.length + district.valuable.length} goods)</summary>
        <p className="skill-description">
          An average check is worth about {Math.round(expectation.fenceValue / district.fee * 100)}% of its fee when fenced, so visiting breaks even on goods and the real return is access, XP and rare finds.
          A valuable find has a {(valuableChance(district) * 100).toFixed(1)}% base chance per check, rising to {(marketRules.droughtChanceCeiling * 100).toFixed(0)}% after
          {' '}{marketRules.droughtThresholdChecks + marketRules.droughtRampChecks} checks without one.
        </p>
        <table className="market-pool-table">
          <thead><tr><th scope="col">Goods</th><th scope="col">Frequency</th><th scope="col">Per find</th><th scope="col">About one every</th></tr></thead>
          <tbody>
            {districtPool(district).sort((left, right) => right.chance - left.chance).map((entry) => (
              <tr key={entry.itemId}>
                <td><PixelIcon kind="item" id={entry.itemId} size={24} />
                  <button className="reference-link" onClick={() => props.onItemClick(entry.itemId)}>{items[entry.itemId].name}</button></td>
                <td>{entry.band}</td>
                <td>{entry.category === 'ordinary' ? `×${marketRules.ordinaryQuantity.sizes[0]}–${marketRules.ordinaryQuantity.sizes[marketRules.ordinaryQuantity.sizes.length - 1]}` : `×${entry.quantity}`}</td>
                <td>{entry.checksPerFind < 10 ? entry.checksPerFind.toFixed(1) : Math.round(entry.checksPerFind).toLocaleString()} checks ({describeDuration(Math.round(entry.checksPerFind), district)})</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

function OfferCard({ offer, market, state, onBuy, onDismiss, onItemClick }:
  Pick<ProcurementPanelProps, 'state' | 'onBuy' | 'onDismiss' | 'onItemClick'> & { offer: MarketOffer; market: ProcurementMarket }) {
  const district = districtById(offer.districtId)!
  const contact = district.contacts.find((entry) => entry.id === offer.contactId)
  const reward = offer.reward
  const pet = reward.type === 'pet' ? petRegistry.get(reward.petId) : undefined
  const title = reward.type === 'pet' ? pet?.name ?? reward.petId : `${reward.quantity.toLocaleString()} × ${items[reward.itemId].name}`
  const name = reward.type === 'pet' ? pet?.name ?? reward.petId : items[reward.itemId].name
  const here = market.data.districtId === offer.districtId
  const reason = !here ? `Travel to ${district.name} to buy this.` : state.credits < offer.price ? 'Your wallet is short.' : null
  return (
    <article className={`activity-card market-offer ${offer.kind}`}>
      <div className="activity-index">
        {reward.type === 'pet' ? <PixelIcon kind="pet" id={reward.petId} size={48} /> : <PixelIcon kind="item" id={reward.itemId} size={48} />}
      </div>
      <div>
        <small>{offer.kind === 'pet' ? 'RARE COMPANION' : offer.kind.toUpperCase()} · {district.name} · {contact?.name}</small>
        <h3>{title}</h3>
        {reward.type === 'item' && <p><button className="reference-link" onClick={() => onItemClick(reward.itemId)}>View item details</button></p>}
        {pet && <>
          <p>{pet.description}</p>
          <p>Boosts: {pet.modifiers.map((entry) => `${skills[entry.skillId]?.name ?? entry.skillId} ${entry.durationReductionPercent}%`).join(', ')}.
            {pet.feedPolicy.kind === 'fixed' && ` Upkeep: ${pet.feedQuantity} ${items[pet.feedPolicy.itemId].name} every ${pet.feedIntervalMs / 3_600_000} hours while inactive.`}</p>
        </>}
        <div className="reward-line">
          {offer.price.toLocaleString()} {currency.symbol}{offer.experience > 0 ? ` · +${offer.experience.toLocaleString()} Procurement XP` : ''}
          {' · '}{offer.expiresAt === undefined ? 'Stays until bought or dismissed' : <Countdown expiresAt={offer.expiresAt} />}
        </div>
        {reason && <p className="requirement-message">{reason}</p>}
      </div>
      <div className="activity-actions">
        <button disabled={!!reason} onClick={() => onBuy(offer.id)} aria-label={`Buy ${name}`}>BUY</button>
        <button onClick={() => onDismiss(offer.id)} aria-label={`Dismiss ${name} offer`}>DISMISS</button>
      </div>
    </article>
  )
}
