import { useState } from 'react'
import { petRegistry } from '../../content/pets'
import { itemRegistry } from '../../content/items'
import { skills } from '../../content/skills'
import { PetCollection } from '../../domain/PetCollection'
import { PetProgression } from '../../domain/PetProgression'
import { formatDuration } from '../../domain/InstallationBays'
import type { PetDefinition } from '../../domain/Pet'
import type { PetPalette, PlayerState } from '../../engine/types'
import { PixelIcon } from '../shared/PixelIcon'

interface PetPageProps {
  state: PlayerState
  now: number
  onSetActive: (id: string | null) => void
  onPurchase: (id: string) => void
  onSetFeedItem: (id: string, itemId: string | null) => void
  onSetPalette: (id: string, palette: PetPalette) => void
  onMerge: (id: string) => void
}

export function PetPage({ state, now, onSetActive, onPurchase, onSetFeedItem, onSetPalette, onMerge }: PetPageProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const collection = new PetCollection(state)
  const owned = collection.ownedIds.flatMap((id) => {
    const pet = petRegistry.get(id)
    return pet ? [pet] : []
  })
  const offers = petRegistry.all().filter((pet) => collection.isVisible(pet.id) && !collection.isOwned(pet.id) && pet.procurementOffer)
  const merges = petRegistry.all().filter((pet) => collection.canMerge(pet.id))
  const selected = [...owned, ...offers, ...merges].find((pet) => pet.id === selectedId)
  const active = selected ? collection.activeId === selected.id : false
  const fed = selected ? collection.isFed(selected.id, now) : false
  const progress = selected ? collection.progress(selected.id) : undefined
  const experienceRequired = progress && progress.level < PetProgression.maximumLevel
    ? new PetProgression(state).experienceRequired(progress.level) : 0
  const feedItemId = selected ? collection.feedItemId(selected.id) : null
  const availableFeedItems = itemRegistry.all().filter((item) =>
    (state.inventory[item.id] ?? 0) > 0 || item.id === feedItemId)
  const offer = selected && !progress ? selected.procurementOffer : undefined
  const level = state.skills.procurement?.level ?? 1

  const tiles = (pets: PetDefinition[], kind: 'owned' | 'offer' | 'merge') => <div className="inventory-grid">
    {pets.map((pet) => {
      const petProgress = collection.progress(pet.id)
      const status = kind === 'owned' ? `LV ${petProgress!.level}` : kind === 'merge' ? 'DISCOVERED' : 'OFFER'
      return <article className="inventory-card" key={pet.id}>
        <button type="button" className="inventory-slot pet-slot" aria-label={`Inspect ${pet.name}`}
          aria-describedby={`pet-status-${pet.id}${collection.activeId === pet.id ? ` pet-active-${pet.id}` : ''}`}
          aria-pressed={selected?.id === pet.id} onClick={() => setSelectedId(pet.id)}>
          <PixelIcon kind="pet" id={pet.id} size={72} palette={kind === 'owned' ? collection.palette(pet.id) : 'base'} />
          <strong className="inventory-quantity" id={`pet-status-${pet.id}`}>{status}</strong>
          {collection.activeId === pet.id && <span className="pet-active-badge" id={`pet-active-${pet.id}`}>ACTIVE</span>}
        </button>
        <h3>{pet.name}</h3>
      </article>
    })}
  </div>

  return <section className="pet-page">
    <div className="page-heading"><div><small>COMPANION NETWORK // MENAGERIE</small><h1>Menagerie</h1></div>
      <span className="level-chip">{owned.length} OWNED</span></div>
    <p className="skill-description">Manage upkeep and the single active companion. Make a pet active here to display it in Equipment's Pet Module. Active pets are feed-free, double their own bonus, and gain {PetProgression.activeExperiencePercent}% of each XP award. Paid inactive feed grants XP based on the item's fence value. Select a companion for details.</p>

    <div className={`pet-layout${selected ? ' selecting' : ''}`}>
      {selected && <aside className="sell-panel pet-detail" aria-label={`${selected.name} details`}>
        <header>
          <div className="pet-card-art"><PixelIcon kind="pet" id={selected.id} size={48} palette={progress ? collection.palette(selected.id) : 'base'} /></div>
          <div><small>{progress ? 'COMPANION' : offer ? 'PROCUREMENT OFFER' : 'DISCOVERY'}</small><h2>{selected.name}</h2></div>
          <button className="sell-close" aria-label="Close companion details" onClick={() => setSelectedId(null)}>×</button>
        </header>
        {progress ? <>
          <div className="pet-detail-copy">
            <strong className="pet-status">{active ? 'ACTIVE // FEED-FREE' :
              selected.feedPolicy.kind === 'none' ? 'SELF-SUSTAINING' : fed ? 'FED' : 'HUNGRY'}</strong>
            <p>Level {progress.level}/{PetProgression.maximumLevel}
              {progress.level < PetProgression.maximumLevel && ` · ${progress.experience.toLocaleString()} / ${experienceRequired.toLocaleString()} XP`}</p>
            {progress.level < PetProgression.maximumLevel
              ? <div className="pet-xp-track" role="progressbar" aria-label={`${selected.name} experience`}
                aria-valuenow={progress.experience} aria-valuemin={0} aria-valuemax={experienceRequired}>
                <i style={{ width: `${Math.min(100, progress.experience / experienceRequired * 100)}%` }} />
              </div>
              : <p>MAX LEVEL</p>}
            <p>{selected.description}</p>
            <p>{selected.modifiers.map((modifier) => {
              const levelBonus = progress.level === PetProgression.maximumLevel ? PetProgression.maximumLevelBonusPercent : 0
              const percent = (modifier.durationReductionPercent + levelBonus) * (active ? 2 : 1)
              return `${skills[modifier.skillId]?.name ?? modifier.skillId}: ${percent}% faster actions`
            }).join(' · ') || 'No configured modifier.'}</p>
            {progress.level === PetProgression.maximumLevel &&
              <p>MAX LEVEL BONUS: +{PetProgression.maximumLevelBonusPercent}% action speed per bonus (doubled while active).</p>}
            {selected.feedPolicy.kind === 'none' ? <p>No upkeep required. Bonus effects remain available while inactive.</p>
              : <p>Upkeep: {selected.feedQuantity} item every {formatDuration(selected.feedIntervalMs)}.
                {active ? ' No feed is consumed while active.' : fed && state.pets?.fedUntil[selected.id]
                  ? ` Next upkeep in ${formatDuration(state.pets.fedUntil[selected.id] - now)}.` : ' Bonus paused until feed is available.'}</p>}
            {selected.feedPolicy.kind === 'player-selected' && <label className="pet-feed-choice">
              Feed item
              <select aria-label={`Feed item for ${selected.name}`} value={feedItemId ?? ''}
                onChange={(event) => onSetFeedItem(selected.id, event.target.value || null)}>
                <option value="">Choose from your stash</option>
                {availableFeedItems.map((item) => <option key={item.id} value={item.id}>
                  {item.name} · x{state.inventory[item.id] ?? 0}
                </option>)}
              </select>
            </label>}
            {selected.feedPolicy.kind === 'fixed' && <p>Feed: {itemRegistry.get(selected.feedPolicy.itemId)?.name ?? selected.feedPolicy.itemId}</p>}
            {selected.acquisitionDescription && <p>{selected.acquisitionDescription}</p>}
          </div>
          <div className="pet-card-actions">
            {selected.palettes.length > 2 && <label className="pet-feed-choice">
              Palette
              <select aria-label={`Palette for ${selected.name}`} value={collection.palette(selected.id)}
                onChange={(event) => {
                  const choice = selected.palettes.find((choice) => choice.id === event.target.value)
                  if (choice) onSetPalette(selected.id, choice.id)
                }}>
                {selected.palettes.filter((choice) => choice.id !== 'golden' || progress.level === PetProgression.maximumLevel)
                  .map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
              </select>
            </label>}
            {selected.palettes.length === 2 && progress.level === PetProgression.maximumLevel && <button className="train-button" type="button"
              onClick={() => onSetPalette(selected.id, collection.palette(selected.id) === 'golden' ? 'base' : 'golden')}>
              {collection.palette(selected.id) === 'golden' ? 'USE BASE PALETTE' : 'GOLDEN PALETTE UNLOCKED'}
            </button>}
            <button className="train-button" type="button" aria-pressed={active}
              onClick={() => onSetActive(active ? null : selected.id)}>
              {active ? 'DISMISS' : 'MAKE ACTIVE'}
            </button>
          </div>
        </> : offer ? <>
          <div className="pet-detail-copy">
            <p>{selected.description}</p>
            <p>{selected.acquisitionDescription ?? `Requires Procurement level ${offer.requiredLevel}.`}</p>
            <p>{offer.price.toLocaleString()} PLS · Procurement {level}/{offer.requiredLevel}</p>
          </div>
          <button className="train-button" type="button" disabled={level < offer.requiredLevel || state.credits < offer.price}
            onClick={() => onPurchase(selected.id)}>
            {level < offer.requiredLevel ? 'LEVEL LOCKED' : state.credits < offer.price ? 'SHORT ON PLS' : `PROCURE · ${offer.price.toLocaleString()} PLS`}
          </button>
        </> : <>
          <div className="pet-detail-copy">
            <p>{selected.acquisitionDescription}</p>
            <p>Creates a level-1 companion with no upkeep. All six colored slimes are consumed and cannot be reacquired.
              The active companion transfers to the merged pet if one of these slimes is active.</p>
          </div>
          <button className="train-button" type="button" onClick={() => onMerge(selected.id)}>MERGE SLIMES</button>
        </>}
      </aside>}
      <div className="pet-categories">
        {merges.length > 0 && <section className="inventory-category" aria-label="Discoveries">
          <h2>Discoveries</h2>{tiles(merges, 'merge')}
        </section>}
        <section className="inventory-category" aria-label="Owned companions">
          <h2>Owned companions</h2>
          {owned.length === 0 ? <p className="empty" role="status">No companions in your menagerie yet.</p> : tiles(owned, 'owned')}
        </section>
        {offers.length > 0 && <section className="inventory-category" aria-labelledby="pet-offers-heading">
          <h2 id="pet-offers-heading">Procurement Offers <span aria-hidden="true">One-time purchases</span></h2>
          {tiles(offers, 'offer')}
        </section>}
      </div>
    </div>
  </section>
}
