import { petRegistry } from '../../content/pets'
import { itemRegistry } from '../../content/items'
import { skills } from '../../content/skills'
import { PetCollection } from '../../domain/PetCollection'
import { PetProgression } from '../../domain/PetProgression'
import { formatDuration } from '../../domain/InstallationBays'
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
  const collection = new PetCollection(state)
  const owned = collection.ownedIds.flatMap((id) => {
    const pet = petRegistry.get(id)
    return pet ? [pet] : []
  })
  const offers = petRegistry.all().filter((pet) => collection.isVisible(pet.id) && !collection.isOwned(pet.id) && pet.procurementOffer)
  const merges = petRegistry.all().filter((pet) => collection.canMerge(pet.id))

  return <section className="pet-page">
    <div className="page-heading"><div><small>COMPANION NETWORK // MENAGERIE</small><h1>Menagerie</h1></div>
      <span className="level-chip">{owned.length} OWNED</span></div>
    <p className="skill-description">Manage upkeep and the single active companion. Make a pet active here to display it in Equipment's Pet Module. Active pets are feed-free, double their own bonus, and gain half of each XP award. Paid inactive feed grants XP based on the item's fence value.</p>

    {merges.map((pet) => <article className="pet-card" key={pet.id}>
      <div className="pet-card-art"><PixelIcon kind="pet" id={pet.id} size={72} /></div>
      <div className="pet-card-copy"><h2>{pet.name} discovered</h2>
        <p>{pet.acquisitionDescription}</p>
        <p>Creates a level-99 companion with no upkeep. All six colored slimes are consumed and cannot be reacquired.
          The active companion transfers to the merged pet if one of these slimes is active.</p></div>
      <button className="train-button" type="button" onClick={() => onMerge(pet.id)}>MERGE SLIMES</button>
    </article>)}
    {owned.length === 0 && <p className="empty" role="status">No companions in your menagerie yet.</p>}
    {owned.map((pet) => {
      const active = collection.activeId === pet.id
      const fed = collection.isFed(pet.id, now)
      const progress = collection.progress(pet.id)!
      const experienceRequired = progress.level < PetProgression.maximumLevel
        ? new PetProgression(state).experienceRequired(progress.level)
        : 0
      const effects = pet.modifiers.map((modifier) => {
        const skill = skills[modifier.skillId]
        const percent = modifier.durationReductionPercent * (active ? 2 : 1)
        return `${skill?.name ?? modifier.skillId}: ${percent}% faster actions`
      })
      const fedUntil = state.pets?.fedUntil[pet.id]
      const feedItemId = collection.feedItemId(pet.id)
      const availableFeedItems = itemRegistry.all().filter((item) =>
        (state.inventory[item.id] ?? 0) > 0 || item.id === feedItemId)
      return <article className="pet-card" key={pet.id}>
        <div className="pet-card-art"><PixelIcon kind="pet" id={pet.id} size={72} palette={collection.palette(pet.id)} /></div>
        <div className="pet-card-copy">
          <div className="section-heading"><h2>{pet.name}</h2><span>{active ? 'ACTIVE // FEED-FREE' :
            pet.feedPolicy.kind === 'none' ? 'SELF-SUSTAINING' : fed ? 'FED' : 'HUNGRY'}</span></div>
          <p>Level {progress.level}/{PetProgression.maximumLevel}
            {progress.level < PetProgression.maximumLevel && ` · ${progress.experience.toLocaleString()} / ${experienceRequired.toLocaleString()} XP`}</p>
          {progress.level < PetProgression.maximumLevel
            ? <div className="pet-xp-track" role="progressbar" aria-label={`${pet.name} experience`}
              aria-valuenow={progress.experience} aria-valuemin={0} aria-valuemax={experienceRequired}>
              <i style={{ width: `${Math.min(100, progress.experience / experienceRequired * 100)}%` }} />
            </div>
            : <p>MAX LEVEL</p>}
          <p>{pet.description}</p>
          <p>{effects.join(' · ') || 'No configured modifier.'}</p>
          {pet.feedPolicy.kind === 'none' ? <p>No upkeep required. Bonus effects remain available while inactive.</p>
            : <p>Upkeep: {pet.feedQuantity} item every {formatDuration(pet.feedIntervalMs)}.
              {active ? ' No feed is consumed while active.' : fed && fedUntil ? ` Next upkeep in ${formatDuration(fedUntil - now)}.` : ' Bonus paused until feed is available.'}</p>}
          {pet.feedPolicy.kind === 'player-selected' && <label className="pet-feed-choice">
            Feed item
            <select aria-label={`Feed item for ${pet.name}`} value={feedItemId ?? ''}
              onChange={(event) => onSetFeedItem(pet.id, event.target.value || null)}>
              <option value="">Choose from your stash</option>
              {availableFeedItems.map((item) => <option key={item.id} value={item.id}>
                {item.name} · x{state.inventory[item.id] ?? 0}
              </option>)}
            </select>
          </label>}
          {pet.feedPolicy.kind === 'fixed' && <p>Feed: {itemRegistry.get(pet.feedPolicy.itemId)?.name ?? pet.feedPolicy.itemId}</p>}
          {pet.acquisitionDescription && <p>{pet.acquisitionDescription}</p>}
        </div>
        <div className="pet-card-actions">
          {pet.palettes.length > 2 && <label className="pet-feed-choice">
            Palette
            <select aria-label={`Palette for ${pet.name}`} value={collection.palette(pet.id)}
              onChange={(event) => {
                const choice = pet.palettes.find((choice) => choice.id === event.target.value)
                if (choice) onSetPalette(pet.id, choice.id)
              }}>
              {pet.palettes.filter((choice) => choice.id !== 'golden' || progress.level === PetProgression.maximumLevel)
                .map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
            </select>
          </label>}
          {pet.palettes.length === 2 && progress.level === PetProgression.maximumLevel && <button className="train-button" type="button"
            onClick={() => onSetPalette(pet.id, collection.palette(pet.id) === 'golden' ? 'base' : 'golden')}>
            {collection.palette(pet.id) === 'golden' ? 'USE BASE PALETTE' : 'GOLDEN PALETTE UNLOCKED'}
          </button>}
          <button className="train-button" type="button" aria-pressed={active}
            onClick={() => onSetActive(active ? null : pet.id)}>
            {active ? 'DISMISS' : 'MAKE ACTIVE'}
          </button>
        </div>
      </article>
    })}

    {offers.length > 0 && <section aria-labelledby="pet-offers-heading">
      <div className="section-heading"><h2 id="pet-offers-heading">Procurement Offers</h2><span>ONE-TIME PURCHASES</span></div>
      <div className="pet-offers">
        {offers.map((pet) => {
          const offer = pet.procurementOffer!
          const level = state.skills.procurement?.level ?? 1
          const canPurchase = level >= offer.requiredLevel && state.credits >= offer.price
          return <article className="pet-card" key={pet.id}>
            <div className="pet-card-art"><PixelIcon kind="pet" id={pet.id} size={72} /></div>
            <div className="pet-card-copy">
              <h2>{pet.name}</h2>
              <p>{pet.description}</p>
              <p>{pet.acquisitionDescription ?? `Requires Procurement level ${offer.requiredLevel}.`}</p>
              <p>{offer.price.toLocaleString()} PLS · Procurement {level}/{offer.requiredLevel}</p>
            </div>
            <button className="train-button" type="button" disabled={!canPurchase} onClick={() => onPurchase(pet.id)}>
              {level < offer.requiredLevel ? 'LEVEL LOCKED' : state.credits < offer.price ? 'SHORT ON PLS' : `PROCURE · ${offer.price.toLocaleString()} PLS`}
            </button>
          </article>
        })}
      </div>
    </section>}
  </section>
}
