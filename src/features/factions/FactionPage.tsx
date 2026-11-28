import { factionRegistry } from '../../content/factions'
import { items } from '../../content/items'
import { currency } from '../../content/currency'
import { FactionNetwork } from '../../domain/FactionNetwork'
import { Inventory } from '../../domain/Inventory'
import type { FactionContractRecord, PlayerState } from '../../engine/types'

interface FactionPageProps {
  state: PlayerState
  now: number
  onAccept: (offerId: string) => void
  onAcceptAndComplete: (offerId: string) => void
  onSubmit: (offerId: string) => void
  onMulligan: (offerId: string) => void
  onCancel: (offerId: string) => void
  onTrack: (offerId: string | null) => void
}

function remainingTime(expiresAt: number, now: number): string {
  const minutes = Math.max(0, Math.ceil((expiresAt - now) / 60000))
  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60
  return hours ? `${hours}h ${remainder}m` : `${remainder}m`
}

function totalRequirements(contract: FactionContractRecord): Map<string, number> {
  const totals = new Map<string, number>()
  for (const requirement of contract.requirements) {
    totals.set(requirement.itemId, (totals.get(requirement.itemId) ?? 0) + requirement.quantity)
  }
  return totals
}

function Requirements({ contract }: { contract: FactionContractRecord }) {
  return <ul className="faction-requirements">
    {[...totalRequirements(contract)].map(([itemId, quantity]) =>
      <li key={itemId}>{quantity.toLocaleString()} {items[itemId]?.name ?? itemId}</li>)}
  </ul>
}

export function FactionTracker({ state, now, onClose }: { state: PlayerState; now: number; onClose: () => void }) {
  const factionState = state.factionState
  if (!factionState?.trackedOfferId) return null
  const contract = factionState.acceptedContracts.find((entry) => entry.offerId === factionState.trackedOfferId)
  if (!contract) return null
  const quota = new FactionNetwork(state).completionQuota(contract.factionId, now)
  const requirements = totalRequirements(contract)
  return <aside className="contract-tracker" aria-label={`Tracked faction contract: ${contract.name}`}>
    <header>
      <div>
        <small>TRACKED FACTION // {factionRegistry.get(contract.factionId)?.name ?? contract.factionId}</small>
        <h2>{contract.name}</h2>
      </div>
      <button type="button" aria-label={`Stop tracking faction contract ${contract.name}`} onClick={onClose}>CLOSE</button>
    </header>
    <p>ACCEPTED // NO DEADLINE</p>
    {quota.used >= quota.limit && <p>Turn-ins reset in {remainingTime(quota.resetsAt, now)} (UTC).</p>}
    <ul>
      {[...requirements].map(([itemId, quantity]) => {
        const available = state.inventory[itemId] ?? 0
        const count = Math.min(available, quantity)
        const name = items[itemId]?.name ?? itemId
        return <li key={itemId} className={count >= quantity ? 'objective-done' : ''}>
          <div><strong>{name}</strong><span>{count.toLocaleString()}/{quantity.toLocaleString()}</span></div>
          <progress aria-label={`${contract.name}: ${name}`} max={quantity} value={count} />
        </li>
      })}
    </ul>
  </aside>
}

export function FactionPage({ state, now, onAccept, onAcceptAndComplete, onSubmit, onMulligan, onCancel, onTrack }: FactionPageProps) {
  const network = new FactionNetwork(state)
  const factionState = network.stateRecord()
  const mulligans = network.mulliganStatus(now)
  const inventory = new Inventory(state)
  const [available, accepted] = [
    factionState.availableOffers,
    factionState.acceptedContracts,
  ]

  return <section className="faction-page">
    <div className="page-heading">
      <div><small>UNDERCITY // FACTION NETWORK</small><h1>Reputation</h1></div>
      <span className="level-chip">{available.length} OFFERS OPEN</span>
    </div>

    <div className="faction-grid">
      {factionState.unlockedFactionIds.map((factionId) => {
        const faction = factionRegistry.get(factionId)
        if (!faction) return null
        const reputation = factionState.reputation[factionId] ?? 0
        const tierIndex = network.tierIndex(factionId)
        const tier = faction.tiers[tierIndex]
        const next = faction.tiers[tierIndex + 1]
        const quota = network.completionQuota(factionId, now)
        const previousThreshold = tier.requiredReputation
        const span = next ? next.requiredReputation - previousThreshold : 1
        const progress = next ? Math.max(0, Math.min(100, ((reputation - previousThreshold) / span) * 100)) : 100
        return <article className="faction-card" key={factionId}>
          <small>FACTION // {factionId.replaceAll('_', ' ').toUpperCase()}</small>
          <h2>{faction.name}</h2>
          <p>{faction.description}</p>
          <div className="faction-tier">
            <strong>{tier.name}</strong>
            <span>{reputation.toLocaleString()} REP</span>
          </div>
          <div className="progress-track" role="progressbar" aria-label={`${faction.name} reputation`}
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
            <div style={{ width: `${progress}%` }} />
          </div>
          {next
            ? <p className="faction-progress-copy">{Math.max(0, next.requiredReputation - reputation)} reputation to {next.name}</p>
            : <p className="faction-progress-copy">Maximum reputation tier reached</p>}
          <p className="faction-progress-copy">{Math.max(0, quota.limit - quota.used)} of {quota.limit} turn-ins remaining
            {' '}per {quota.cycleHours}h cycle. Resets in {remainingTime(quota.resetsAt, now)} (UTC).</p>
        </article>
      })}
    </div>

    <div className="section-heading"><h2>Available offers</h2><span>{available.length} / {FactionNetwork.maximumAvailableOffers} slots</span></div>
    <div className="faction-mulligans" role="group" aria-label="Mulligan status">
      <div className="faction-mulligan-count">
        <small>FIXER NETWORK // MULLIGANS</small>
        <strong>{mulligans.available} / {mulligans.capacity} MULLIGANS READY</strong>
      </div>
      <div className="faction-mulligan-info">
        <span>{mulligans.nextReadyAt !== undefined
          ? `Next mulligan in ${remainingTime(mulligans.nextReadyAt, now)}.`
          : 'Contacts standing by. All mulligans ready.'}</span>
        <small>Streetwise opens more mulligans and cuts recharge time. {mulligans.rechargeHours}h per charge.</small>
      </div>
    </div>
    <div className="faction-contract-list">
      {available.map((contract) => {
        const enough = inventory.hasInputs(contract.requirements)
        const quota = network.completionQuota(contract.factionId, now)
        const limited = quota.used >= quota.limit
        const expired = (contract.expiresAt ?? 0) <= now
        return <article className="faction-contract" key={contract.offerId}>
        <div>
          <small>{factionRegistry.get(contract.factionId)?.name ?? contract.factionId} // EXPIRES {remainingTime(contract.expiresAt ?? now, now)}</small>
          <h3>{contract.name}</h3>
          <p>{contract.description}</p>
          <Requirements contract={contract} />
        </div>
        <div className="faction-contract-rewards">
          <span>+{contract.currencyReward.toLocaleString()} {currency.symbol}</span>
          <span>+{contract.reputationReward} reputation</span>
          <button className="train-button" onClick={() => onAccept(contract.offerId)}>ACCEPT CONTRACT</button>
          {enough && <>
            {limited && <span>Turn-ins reset in {remainingTime(quota.resetsAt, now)} (UTC).</span>}
            <button className="train-button" disabled={limited || expired}
              onClick={() => onAcceptAndComplete(contract.offerId)}>ACCEPT AND COMPLETE</button>
          </>}
          <button className="train-button" disabled={!mulligans.available} onClick={() => onMulligan(contract.offerId)}>MULLIGAN OFFER</button>
        </div>
      </article>})}
      {available.length === 0 && <p className="empty">No available faction offers.</p>}
    </div>

    <div className="section-heading faction-accepted-heading"><h2>Accepted contracts</h2><span>NO COMPLETION DEADLINE</span></div>
    <div className="faction-contract-list">
      {accepted.map((contract) => {
        const enough = inventory.hasInputs(contract.requirements)
        const quota = network.completionQuota(contract.factionId, now)
        const limited = quota.used >= quota.limit
        const cancellationLoss = Math.min(factionState.reputation[contract.factionId] ?? 0, contract.reputationReward / 2)
        return <article className="faction-contract accepted" key={contract.offerId}>
          <div>
            <small>{factionRegistry.get(contract.factionId)?.name ?? contract.factionId} // ACCEPTED</small>
            <h3>{contract.name}</h3>
            <p>{contract.description}</p>
            <Requirements contract={contract} />
          </div>
          <div className="faction-contract-rewards">
            <span>+{contract.currencyReward.toLocaleString()} {currency.symbol}</span>
            <span>+{contract.reputationReward} reputation</span>
            {limited && <span>Turn-ins reset in {remainingTime(quota.resetsAt, now)} (UTC).</span>}
            <button className="train-button" disabled={!enough || limited} onClick={() => onSubmit(contract.offerId)}>
              {limited ? 'FACTION LIMIT REACHED' : enough ? 'TURN IN CONTRACT' : 'MISSING GOODS'}
            </button>
            <button className="train-button" onClick={() => {
              if (window.confirm(`Cancel ${contract.name}? You will lose ${cancellationLoss} reputation.`)) onCancel(contract.offerId)
            }}>
              CANCEL (-{cancellationLoss} REP)
            </button>
            <div className="contract-track-action"><button type="button" aria-pressed={factionState.trackedOfferId === contract.offerId}
              onClick={() => onTrack(factionState.trackedOfferId === contract.offerId ? null : contract.offerId)}>
              {factionState.trackedOfferId === contract.offerId ? 'UNTRACK CONTRACT' : 'TRACK CONTRACT'}
            </button></div>
          </div>
        </article>
      })}
      {accepted.length === 0 && <p className="empty">Accepted contracts remain here with no time limit.</p>}
    </div>
  </section>
}
