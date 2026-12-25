import { useMemo, useState } from 'react'
import { activities } from '../../content/activities'
import { items } from '../../content/items'
import { skills } from '../../content/skills'
import { currency } from '../../content/currency'
import { petRegistry } from '../../content/pets'
import { districtPool, districts } from '../../content/procurement'
import type { FactionState, PetCollectionState, PetPalette, PlayerState, SecretDiscoveryId, SkillState } from '../../engine/types'
import { EquipmentItem } from '../../domain/EquipmentItem'
import { GearRental } from '../../domain/GearRental'
import type { EquipmentSlot } from '../../domain/EquipmentItem'
import { ActivityResources } from '../skills/ActivityResources'
import { CombatActivityDefinition } from '../../domain/CombatActivity'
import { enemyRegistry } from '../../content/combat'
import { HealingItem } from '../../domain/HealingItem'
import { PharmaceuticalItem } from '../../domain/PharmaceuticalItem'
import { CombatSimulation } from '../../domain/CombatSimulation'
import { CombatRules, combatSkillIds } from '../../domain/CombatRules'
import { PixelIcon } from '../shared/PixelIcon'
import { Inventory } from '../../domain/Inventory'
import { InventoryExpansion } from '../../domain/InventoryExpansion'
import { installationRegistry } from '../../content/installations'
import { InstallationBays, formatDuration } from '../../domain/InstallationBays'
import { patchNotes } from '../../content/patchNotes'
import { PatchNotes } from '../shared/PatchNotes'
import { questRegistry } from '../../content/quests'
import { PetProgression } from '../../domain/PetProgression'
import { PetCollection } from '../../domain/PetCollection'
import { NpcTips } from '../npcs/NpcTips'
import { lumen8 } from '../../content/npcs'
import { SkillUnlocks } from '../../domain/SkillUnlocks'

type LumenFieldGuideCategory = 'activities' | 'items' | 'skills' | 'pets' | 'discoveries' | 'mechanics' | 'patch-notes'
type GroupedIndex = 'activities' | 'items' | 'skills'
export type FieldGuideExpandedGroups = Partial<Record<GroupedIndex, string>>

interface SecretDiscoveryEntry {
  id: SecretDiscoveryId
  petId: string
  name: string
  detail: string
  palette: PetPalette
  discovered: boolean
}

interface LumenFieldGuideProps {
  playerState?: PlayerState
  playerSkills: Record<string, SkillState>
  inventory: Record<string, number>
  activityMastery: Record<string, number>
  balance?: number
  equipment?: Partial<Record<EquipmentSlot, string>>
  pets?: PetCollectionState
  factions?: FactionState
  initialItemId?: string | null
  expandedGroups?: FieldGuideExpandedGroups
  onExpandedGroupsChange?: (groups: FieldGuideExpandedGroups) => void
  onOpenActivity: (id: string) => void
  onOpenSkill?: (id: string) => void
  onReplayTutorial?: () => void
}

const mechanicTopics = ['Idle Progression', 'Experience & Levels', 'Inventory', 'Muscle Memory', 'Offline Progress',
  'Pulsecoin & Crypto-mining', 'Crafting', 'Equipment', 'Combat', 'Progression Loop', 'Automation', 'Fixer Contracts', 'Pets']
const allIndexedActivities = Object.values(activities).filter((activity) => !(activity instanceof CombatActivityDefinition) || activity.isEncounter)

export function LumenFieldGuide({ playerState, playerSkills, inventory, activityMastery, balance = 0, equipment = {}, pets, factions, initialItemId = null, expandedGroups, onExpandedGroupsChange, onOpenActivity, onOpenSkill, onReplayTutorial }: LumenFieldGuideProps) {
  const [category, setCategory] = useState<LumenFieldGuideCategory>(initialItemId ? 'items' : 'activities')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<string>(initialItemId ?? 'abandoned_alleyways')
  const [localExpandedGroups, setLocalExpandedGroups] = useState<FieldGuideExpandedGroups>({})
  const openGroups = expandedGroups ?? localExpandedGroups
  const toggleGroup = (index: GroupedIndex, name: string) => {
    const next = { ...openGroups, [index]: openGroups[index] === name ? undefined : name }
    if (onExpandedGroupsChange) onExpandedGroupsChange(next)
    else setLocalExpandedGroups(next)
  }
  const visibleMechanicTopics = factions?.unlockedFactionIds.length
    ? [...mechanicTopics, 'Factions & Reputation']
    : mechanicTopics
  const mechanicEntries = visibleMechanicTopics.filter((topic) => topic.toLowerCase().includes(search.toLowerCase()))

  const skillUnlocks = playerState ? new SkillUnlocks(playerState) : null
  const isSkillUnlocked = (skillId: string) => skillUnlocks?.isUnlocked(skillId) ?? true
  const indexedActivities = allIndexedActivities.filter((activity) =>
    !(activity instanceof CombatActivityDefinition) || isSkillUnlocked(activity.unlockSkillId))
  const activityEntries = indexedActivities.filter((activity) =>
    `${activity.name} ${activity.description} ${activity.skillId}`.toLowerCase().includes(search.toLowerCase()))
  const activityGroups = (() => {
    const groups = new Map<string, typeof activityEntries>()
    for (const activity of activityEntries) {
      const group = activity instanceof CombatActivityDefinition ? 'Combat Encounters' : skills[activity.skillId]?.name ?? activity.skillId
      groups.set(group, [...(groups.get(group) ?? []), activity])
    }
    return [...groups].map(([name, entries]) => ({ name, entries })).sort((left, right) => left.name.localeCompare(right.name))
  })()
  const itemEntries = useMemo(
    () => Object.values(items).filter((item) =>
      `${item.name} ${item.description} ${item.category} ${item.rarity}`.toLowerCase().includes(search.toLowerCase()),
    ),
    [search],
  )
  const itemGroups = useMemo(() => {
    const groups = new Map<string, typeof itemEntries>()
    for (const item of itemEntries) {
      const group = item.category
      groups.set(group, [...(groups.get(group) ?? []), item])
    }
    return [...groups].map(([name, entries]) => ({ name, entries })).sort((left, right) => left.name.localeCompare(right.name))
  }, [itemEntries])
  const selectedMechanicTopic = visibleMechanicTopics.find((topic) => selectedId === `mechanic-${topic}`) ?? mechanicTopics[0]
  const skillEntries = useMemo(
    () => Object.values(skills).filter((skill) =>
      `${skill.name} ${skill.description} ${skill.category}`.toLowerCase().includes(search.toLowerCase()),
    ).sort((left, right) => left.category.localeCompare(right.category) || left.name.localeCompare(right.name)),
    [search],
  )
  const skillCategories = [...new Set(skillEntries.map((skill) => skill.category))]
  const visiblePets = PetCollection.visibleDefinitions(pets)
  const petEntries = visiblePets.filter((pet) =>
    `${pet.name} ${pet.description} ${pet.modifiers.map((modifier) => skills[modifier.skillId].name).join(' ')}`
      .toLowerCase().includes(search.toLowerCase()))
  const discoveredSecrets = new Set(playerState?.secretDiscoveries ?? [])
  const allSecretEntries: SecretDiscoveryEntry[] = [
    {
      id: 'prismatic_slime', petId: 'prismatic_slime', name: 'Prismatic Slime',
      detail: 'A secret companion formed by merging six max-level colored slimes.', palette: 'base',
      discovered: discoveredSecrets.has('prismatic_slime'),
    },
    ...petRegistry.all().filter(PetCollection.hasGoldenPaletteDiscovery).map((pet): SecretDiscoveryEntry => ({
      id: `golden_palette:${pet.id}`, petId: pet.id, name: `${pet.name} — Golden Palette`,
      detail: `You discovered the golden palette for ${pet.name}.`, palette: 'golden',
      discovered: discoveredSecrets.has(`golden_palette:${pet.id}`),
    })),
  ]
  const discoveredCount = allSecretEntries.filter((entry) => entry.discovered).length
  const secretEntries = allSecretEntries.filter((entry) =>
    (entry.discovered ? `${entry.name} ${entry.detail}` : '??? You have not discovered this yet.')
      .toLowerCase().includes(search.toLowerCase()))
  const patchEntries = patchNotes.filter((note) =>
    `${note.version} ${note.title} ${note.changes.join(' ')}`.toLowerCase().includes(search.toLowerCase()))
  const selectedPatch = patchNotes.find((note) => note.version === selectedId)

  const selectedActivity = indexedActivities.find((activity) => activity.id === selectedId)
  const selectedItem = selectedId ? items[selectedId] : undefined
  const selectedSkill = selectedId ? skills[selectedId] : undefined
  const selectedPet = visiblePets.find((pet) => pet.id === selectedId)
  const selectedSecret = secretEntries.find((entry) => entry.id === selectedId)
  const weapon = items[equipment.weapon ?? '']
  const combatSkillId = combatSkillIds[weapon instanceof EquipmentItem ? weapon.weapon?.style ?? 'melee' : 'melee']
  const activitySkillId = (activity: typeof indexedActivities[number]) => activity instanceof CombatActivityDefinition
    ? activity.isEncounter ? activity.unlockSkillId : combatSkillId
    : activity.skillId
  const isUnlocked = (skillId: string, level: number) => isSkillUnlocked(skillId) && (playerSkills[skillId]?.level ?? 1) >= level
  const ownedQuantity = (id: string) => (inventory[id] ?? 0) + Object.values(equipment).filter((equipped) => equipped === id).length

  const chooseCategory = (nextCategory: LumenFieldGuideCategory) => {
    setCategory(nextCategory)
    setSearch('')
    if (nextCategory === 'activities') setSelectedId('abandoned_alleyways')
    if (nextCategory === 'items') setSelectedId('scrap_metal')
    if (nextCategory === 'skills') setSelectedId('scavenging')
    if (nextCategory === 'mechanics') setSelectedId(`mechanic-${mechanicTopics[0]}`)
    if (nextCategory === 'pets') setSelectedId(visiblePets[0]?.id ?? '')
    if (nextCategory === 'discoveries') setSelectedId(allSecretEntries.find((entry) => entry.discovered)?.id ?? '')
    if (nextCategory === 'patch-notes') setSelectedId(patchNotes[0]?.version ?? '')
  }

  const installationSources = selectedItem ? installationRegistry.all().filter((entry) => entry.outputs.some((drop) => drop.itemId === selectedItem.id)) : []
  const installationUses = selectedItem ? installationRegistry.all().filter((entry) =>
    [...entry.setup.items, ...entry.upkeep.items].some((drop) => drop.itemId === selectedItem.id)) : []
  const itemSources = selectedItem
    ? indexedActivities.filter((activity) =>
        [...activity.guaranteedDrops, ...activity.rareDrops].some((drop) => drop.itemId === selectedItem.id),
      )
    : []
  const marketSources = selectedItem
    ? districts.flatMap((district) => districtPool(district).filter((entry) => entry.itemId === selectedItem.id).map((entry) => ({ district, entry })))
    : []
  const itemUses = selectedItem
    ? indexedActivities.filter((activity) =>
        activity.inputs.some((input) => input.itemId === selectedItem.id) || activity.requiredEquipment.includes(selectedItem.id) ||
        (selectedItem instanceof EquipmentItem && activity.requiredSlots.includes(selectedItem.slot)) ||
        (activity instanceof CombatActivityDefinition && (selectedItem instanceof HealingItem || selectedItem instanceof PharmaceuticalItem ||
          (selectedItem instanceof EquipmentItem && ['weapon', 'body', 'implant'].includes(selectedItem.slot)) ||
          Object.values(items).some((item) => item instanceof EquipmentItem && item.weapon?.ammunitionItemId === selectedItem.id))),
      )
    : []

  return (
    <section className="lumen-field-guide-page">
      <div className="lumen-field-guide-heading">
        <div>
          <small>{lumen8.role} // KNOWLEDGE UPLINK</small>
          <h1>{lumen8.name}</h1>
        </div>
        <div className="lumen-field-guide-version">LOCAL INDEX // V1.0</div>
      </div>

      <p className="lumen-field-guide-lead">{lumen8.line('knowledgeGreeting')}</p>

      {onReplayTutorial && <section className="tutorial-replay" aria-label="Tutorial replay">
        <p>{lumen8.line('replayDescription')}</p>
        <button className="train-button" onClick={onReplayTutorial}>{lumen8.line('replayButton')}</button>
      </section>}

      <div className="lumen-field-guide-search">
        <span aria-hidden="true">⌕</span>
        <input
          aria-label={`Search ${lumen8.name}`}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Ask about activities, items, skills, pets..."
        />
        <kbd>/</kbd>
      </div>

      <div className="lumen-field-guide-layout">
        <aside className="lumen-field-guide-sidebar">
          <div className="lumen-field-guide-categories">
            <h2>My knowledge</h2>
            {([
              ['mechanics', 'Mechanics', visibleMechanicTopics.length],
              ['skills', 'Skills', Object.keys(skills).length],
              ['activities', 'Activities', indexedActivities.length],
              ['items', 'Items', Object.keys(items).length],
              ['pets', 'Pets', visiblePets.length],
              ...(discoveredCount ? [['discoveries', 'Discoveries', discoveredCount] as const] : []),
              ['patch-notes', 'Patch Notes', patchNotes.length],
            ] as const).map(([id, label, count]) => (
              <button
                className={category === id ? 'lumen-field-guide-nav active' : 'lumen-field-guide-nav'}
                key={id}
                onClick={() => chooseCategory(id)}
              >
                <span>{label}</span><b>{count}</b>
              </button>
            ))}
          </div>
          <NpcTips key={lumen8.id} npc={lumen8} />
        </aside>

        <div className="lumen-field-guide-list">
          {category === 'activities' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>ACTIVITY INDEX</span><b>{activityEntries.length} RESULTS</b></div>
              {activityGroups.map(({ name, entries }) => (
                <details className="lumen-field-guide-subcategory" data-index-group={name} key={name}
                  open={openGroups.activities === name}>
                  <summary onClick={(event) => { event.preventDefault(); toggleGroup('activities', name) }}><span>{name}</span><b>{entries.length}</b></summary>
                  {entries.map((activity) => (
                    <button
                      className={selectedId === activity.id ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'}
                      key={activity.id}
                      onClick={() => setSelectedId(activity.id)}
                    >
                      <PixelIcon kind="activity" id={activity.id} />
                      <span className="lumen-field-guide-entry-copy">
                        <strong>{activity.name}</strong>
                        <small>{activity instanceof CombatActivityDefinition ? `Encounter · ${skills[activitySkillId(activity)]?.name}` : skills[activity.skillId]?.name} · Level {activity.requiredLevel}</small>
                      </span>
                      <span className={isUnlocked(activitySkillId(activity), activity.requiredLevel) ? 'unlock open' : 'unlock'}>{isUnlocked(activitySkillId(activity), activity.requiredLevel) ? 'UNLOCKED' : 'LOCKED'}</span>
                    </button>
                  ))}
                </details>
              ))}
            </>
          )}

          {category === 'items' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>ITEM INDEX</span><b>{itemEntries.length} RESULTS</b></div>
              {itemGroups.map(({ name, entries }) => (
                <details className="lumen-field-guide-subcategory" data-index-group={name} key={name}
                  open={openGroups.items === name}>
                  <summary onClick={(event) => { event.preventDefault(); toggleGroup('items', name) }}><span>{name}</span><b>{entries.length}</b></summary>
                  {entries.map((item) => (
                    <button
                      className={selectedId === item.id ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'}
                      key={item.id}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <PixelIcon kind="item" id={item.id} />
                      <span className="lumen-field-guide-entry-copy">
                        <strong>{item.name}</strong>
                        <small>{item.category} · {item.rarity}</small>
                      </span>
                      <span className="unlock open">{ownedQuantity(item.id)} OWNED</span>
                    </button>
                  ))}
                </details>
              ))}
            </>
          )}

          {category === 'skills' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>SKILL INDEX</span><b>{skillEntries.length} RESULTS</b></div>
              {skillCategories.map((skillCategory) => {
                const entries = skillEntries.filter((skill) => skill.category === skillCategory)
                return (
                  <details className="lumen-field-guide-subcategory" data-index-group={skillCategory} key={skillCategory}
                    open={openGroups.skills === skillCategory}>
                    <summary onClick={(event) => { event.preventDefault(); toggleGroup('skills', skillCategory) }}><span>{skillCategory}</span><b>{entries.length}</b></summary>
                    {entries.map((skill) => (
                      <button
                        className={selectedId === skill.id && category === 'skills' ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'}
                        key={skill.id}
                        onClick={() => setSelectedId(skill.id)}
                      >
                        <PixelIcon kind="skill" id={skill.id} />
                        <span className="lumen-field-guide-entry-copy">
                          <strong>{skill.name}</strong>
                          <small>{skill.category} · Maximum level {skill.maximumLevel}</small>
                        </span>
                        <span className={isSkillUnlocked(skill.id) ? 'unlock open' : 'unlock'}>{isSkillUnlocked(skill.id) ? 'ACTIVE' : 'LOCKED'}</span>
                      </button>
                    ))}
                  </details>
                )
              })}
            </>
          )}

          {category === 'pets' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>PET INDEX</span><b>{petEntries.length} RESULTS</b></div>
              {petEntries.map((pet) => (
                <button className={selectedId === pet.id ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'}
                  key={pet.id} onClick={() => setSelectedId(pet.id)}>
                  <PixelIcon kind="pet" id={pet.id} />
                  <span className="lumen-field-guide-entry-copy"><strong>{pet.name}</strong>
                    <small>{pet.feedPolicy.kind === 'none' ? 'No upkeep' : `${pet.feedQuantity} item per ${formatDuration(pet.feedIntervalMs)}`}</small></span>
                </button>
              ))}
            </>
          )}

          {category === 'discoveries' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>DISCOVERY INDEX</span><b>{discoveredCount} / {allSecretEntries.length} FOUND</b></div>
              {secretEntries.map((entry) => (
                <button className={selectedId === entry.id ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'}
                  key={entry.id} onClick={() => setSelectedId(entry.id)}
                  aria-label={entry.discovered ? undefined : '??? Undiscovered'}>
                  {entry.discovered ? <PixelIcon kind="pet" id={entry.petId} palette={entry.palette} />
                    : <span className="lumen-field-guide-entry-mark" aria-hidden="true">?</span>}
                  <span className="lumen-field-guide-entry-copy">
                    <strong>{entry.discovered ? entry.name : '???'}</strong>
                    <small>{entry.discovered ? 'Secret discovered' : 'Undiscovered'}</small>
                  </span>
                </button>
              ))}
            </>
          )}

          {category === 'mechanics' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>MECHANICS INDEX</span><b>{mechanicEntries.length} TOPICS</b></div>
              {mechanicEntries.map((topic) => (
                <button className={selectedMechanicTopic === topic ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'} key={topic} onClick={() => setSelectedId(`mechanic-${topic}`)}>
                  <span className="lumen-field-guide-entry-mark">M</span>
                  <span className="lumen-field-guide-entry-copy"><strong>{topic}</strong><small>Core game mechanics</small></span>
                </button>
              ))}
            </>
          )}
          {category === 'patch-notes' && (
            <>
              <div className="lumen-field-guide-list-heading"><span>RELEASE HISTORY</span><b>{patchEntries.length} RESULTS</b></div>
              {patchEntries.map((note) => (
                <button className={selectedId === note.version ? 'lumen-field-guide-entry selected' : 'lumen-field-guide-entry'} key={note.version}
                  onClick={() => setSelectedId(note.version)}>
                  <span className="lumen-field-guide-entry-mark">P</span>
                  <span className="lumen-field-guide-entry-copy"><strong>Version {note.version}</strong><small>{note.title}</small></span>
                </button>
              ))}
            </>
          )}
        </div>

        <article className="lumen-field-guide-article">
          {category === 'pets' && selectedPet && (
            <>
              <div className="lumen-field-guide-breadcrumb">Pets / {selectedPet.name}</div>
              <header className="lumen-field-guide-article-header">
                <PixelIcon kind="pet" id={selectedPet.id} size={48} />
                <div><small>COMPANION</small><h2>{selectedPet.name}</h2></div>
              </header>
              <p className="lumen-field-guide-lead">{selectedPet.description}</p>
              <h3>Bonus effects</h3>
              <ul>{selectedPet.modifiers.map((modifier) => (
                <li key={modifier.skillId}>{modifier.durationReductionPercent}% shorter {skills[modifier.skillId].name} actions when fed;
                  {' '}{modifier.durationReductionPercent * 2}% while active.</li>
              ))}</ul>
              <h3>Inactive upkeep</h3>
              {selectedPet.feedPolicy.kind === 'none' ? <p>No upkeep required. All bonus effects remain available while inactive.</p>
                : <p>{selectedPet.feedQuantity} item every {formatDuration(selectedPet.feedIntervalMs)}.
                {' '}{selectedPet.feedPolicy.kind === 'player-selected'
                  ? 'Choose any item in your stash as feed in the Menagerie. Your selection stays saved when that stack runs out.'
                  : `Consumes ${items[selectedPet.feedPolicy.itemId].name}.`}
                {' '}Active pets consume no upkeep. Without feed, an inactive pet's bonus pauses, but you keep the pet.</p>}
              <h3>Acquired from</h3>
              <ul>
                {questRegistry.all().filter((quest) => quest.rewards.pets?.includes(selectedPet.id)).map((quest) => (
                  <li key={quest.id}>Contract reward: {quest.name}.</li>
                ))}
                {indexedActivities.filter((activity) => activity.petDrops.some((drop) => drop.petId === selectedPet.id)).map((activity) => (
                  <li key={activity.id}><button className="reference-link" onClick={() => { setCategory('activities'); setSelectedId(activity.id) }}>
                    {activity.name}</button> rare find.</li>
                ))}
                {selectedPet.procurementOffer && <li>Procurement level {selectedPet.procurementOffer.requiredLevel}:
                  {' '}{selectedPet.procurementOffer.price.toLocaleString()} {currency.symbol} (one-time purchase).</li>}
                {selectedPet.activityDropChance !== undefined && <li>Any completed activity or combat victory:
                  {' '}{selectedPet.activityDropChance * 100}% chance. Drops stop after acquisition.</li>}
                {selectedPet.marketSource && <li>{selectedPet.acquisitionDescription}
                  {selectedPet.marketSource.kind === 'district-offer' && ` Offer price: ${districts.find((district) => district.petId === selectedPet.id)?.petPrice.toLocaleString()} ${currency.symbol}, one-time purchase.`}</li>}
                {selectedPet.mergeFrom.length > 0 && <li>{selectedPet.acquisitionDescription} The merged companion starts at level 1, needs no upkeep, and has a +{PetProgression.maximumLevelBonusPercent}% action-speed bonus per effect at level 99.</li>}
              </ul>
              <h3>Experience & Levels</h3>
              <p>All pets level independently from 1 to {PetProgression.maximumLevel} using the skill XP curve.
                {' '}The active pet receives {PetProgression.activeExperiencePercent}% of each individual activity or combat XP award,
                rounded down, without reducing your XP. Other fed pets receive {PetProgression.fedExperiencePercent}% of those awards,
                retaining fractional XP. Contract and installation XP do not count.</p>
              <p>Successfully paid inactive upkeep grants {PetProgression.upkeepExperiencePercentPerHour}% of the consumed item's
                fence value per hour of the feeding interval. Fractional XP is retained; unpaid upkeep grants no XP.</p>
            </>
          )}
          {category === 'discoveries' && selectedSecret && (
            <>
              <div className="lumen-field-guide-breadcrumb">Discoveries / {selectedSecret.discovered ? selectedSecret.name : '???'}</div>
              <header className="lumen-field-guide-article-header">
                {selectedSecret.discovered ? <PixelIcon kind="pet" id={selectedSecret.petId} palette={selectedSecret.palette} size={48} />
                  : <span className="lumen-field-guide-entry-mark" aria-hidden="true">?</span>}
                <div><small>SECRET DISCOVERY</small><h2>{selectedSecret.discovered ? selectedSecret.name : '???'}</h2></div>
              </header>
              <p className="lumen-field-guide-lead">{selectedSecret.discovered ? selectedSecret.detail : 'You have not discovered this yet.'}</p>
            </>
          )}
          {category === 'patch-notes' && selectedPatch && (
            <>
              <div className="lumen-field-guide-breadcrumb">Patch Notes / {selectedPatch.version}</div>
              <header className="lumen-field-guide-article-header"><div><small>RELEASE HISTORY</small><h2>Patch Notes</h2></div></header>
              <PatchNotes notes={[selectedPatch]} />
            </>
          )}
          {category === 'activities' && !selectedActivity && <p>Select an available activity from the index.</p>}
          {category === 'activities' && selectedActivity && (
            <>
              <div className="lumen-field-guide-breadcrumb">Activities / {selectedActivity instanceof CombatActivityDefinition ? 'Combat Encounters' : skills[selectedActivity.skillId]?.name ?? 'Unknown'} / {selectedActivity.name}</div>
              <header className="lumen-field-guide-article-header">
                <PixelIcon kind="activity" id={selectedActivity.id} size={48} />
                <div><small>{skills[selectedActivity.skillId]?.category.toUpperCase() ?? 'ACTIVITY'}</small><h2>{selectedActivity.name}</h2></div>
                <span className={isUnlocked(activitySkillId(selectedActivity), selectedActivity.requiredLevel) ? 'status-badge open' : 'status-badge'}>{isUnlocked(activitySkillId(selectedActivity), selectedActivity.requiredLevel) ? 'UNLOCKED' : 'LOCKED'}</span>
              </header>
              <p className="lumen-field-guide-lead">{selectedActivity.description}</p>
              <button className="train-button" title="View this activity and its requirements without changing your active process."
                disabled={!isSkillUnlocked(activitySkillId(selectedActivity))}
                onClick={() => onOpenActivity(selectedActivity.id)}>
                Open in {selectedActivity instanceof CombatActivityDefinition ? 'Combat' : skills[selectedActivity.skillId].name}
              </button>

              <dl className="lumen-field-guide-infobox">
                <div><dt>Skill</dt><dd>{selectedActivity instanceof CombatActivityDefinition ? 'Equipped weapon, Defence and Vitality' : skills[selectedActivity.skillId]?.name}</dd></div>
                <div><dt>Required level</dt><dd>{selectedActivity instanceof CombatActivityDefinition && selectedActivity.isEncounter ? `${skills[selectedActivity.unlockSkillId].name} ${selectedActivity.requiredLevel}` : selectedActivity.requiredLevel}</dd></div>
                <div><dt>{skills[selectedActivity.skillId].category === 'combat' ? 'Attack interval' : 'Base action time'}</dt><dd>{selectedActivity instanceof CombatActivityDefinition ? 'Determined by equipped weapon and muscle memory' : `${(selectedActivity.durationMs / 1000).toFixed(1)} seconds`}</dd></div>
                <div><dt>Experience</dt><dd>{selectedActivity instanceof CombatActivityDefinition ? 'Based on actual damage and defensive outcomes' : `${selectedActivity.experience} XP`}</dd></div>
                <div><dt>Muscle Memory XP</dt><dd>{selectedActivity.masteryExperience}</dd></div>
                {!(selectedActivity instanceof CombatActivityDefinition) && <div><dt>Base actions/hour</dt><dd>{Math.floor(3600000 / selectedActivity.durationMs)}</dd></div>}
                {skills[selectedActivity.skillId].category !== 'combat' && <div><dt>Base XP/hour</dt><dd>{Math.floor((3600000 / selectedActivity.durationMs) * selectedActivity.experience).toLocaleString()}</dd></div>}
                {selectedActivity.currencyReward > 0 && (
                  <>
                    <div><dt>{skills[selectedActivity.skillId].category === 'combat' ? 'Currency/victory' : 'Currency/action'}</dt><dd>{selectedActivity.currencyReward} {currency.symbol}</dd></div>
                    {skills[selectedActivity.skillId].category !== 'combat' && <div><dt>Currency/hour</dt><dd>{Math.floor(3600000 / selectedActivity.durationMs * selectedActivity.currencyReward)} {currency.symbol}{selectedActivity.skillId !== 'crypto_mining' && ' before costs'}</dd></div>}
                  </>
                )}
              </dl>
              {selectedActivity instanceof CombatActivityDefinition && (() => {
                const enemy = enemyRegistry.get(selectedActivity.enemyId)
                return enemy && <><h3>Enemy encounter</h3><p>{enemy.name} · {enemy.style} style · {enemy.statistics.maximumHealth} HP.
                  {' '}Damage {enemy.statistics.minimumDamage}-{enemy.statistics.maximumDamage} before armour.
                  {' '}Attacks every {enemy.statistics.attackIntervalMs / 1000}s. Critical player hits double power before armour.
                  {' '}Weapon damage grants immediate style XP; Defence rewards evasion and mitigation, and Vitality rewards battle damage.
                  {' '}Resistances: {Object.entries(enemy.profile.resistances ?? {}).map(([style, resistance]) => `${style} ${Math.round(resistance * 100)}%`).join(', ') || 'None'}.
                  {' '}Armour piercing: {enemy.profile.armourPiercingPercent ?? 0}%. Supply costs come from the equipped weapon, including on misses.</p>
                  <p>Type defence: {Object.entries(enemy.profile.defenceRatings ?? {}).map(([type, rating]) => `${type} ${rating.toFixed(1)}`).join(', ') || 'None'}.
                    {' '}Flat armour: {Object.entries(enemy.profile.armour ?? {}).map(([type, armour]) => `${type} ${armour >= 0 ? '+' : ''}${armour}`).join(', ') || 'None'}.
                    Positive armour reduces successful-hit damage; negative armour increases it.</p></>
              })()}

              {(selectedActivity.inputs.length > 0 || selectedActivity.currencyCost > 0 || selectedActivity.requiredEquipment.length > 0 ||
                selectedActivity.requiredSlots.length > 0 || selectedActivity.requiredSkills.length > 0) && (
                <>
                  <h3>Recipe requirements</h3>
                  <ActivityResources activity={selectedActivity} inventory={inventory} balance={balance}
                    onItemClick={(id) => { setCategory('items'); setSelectedId(id) }} />
                  <p>Non-combat inputs and currency are spent on completed actions. Combat spends weapon supplies per attack; loot and muscle memory require victory but damage XP is immediate. Depleted resources switch you to your highest available Crypto-mining blockchain. Missing equipment or output space stops without switching.</p>
                </>
              )}

              <h3>Guaranteed rewards</h3>
              <div className="lumen-field-guide-rewards">
                {selectedActivity.currencyReward > 0 && (
                  <p>+{selectedActivity.currencyReward} {currency.name} ({currency.symbol}) per {skills[selectedActivity.skillId].category === 'combat' ? 'victory' : 'completed action'}.
                    {selectedActivity.skillId === 'crypto_mining' && ' No input cost or inventory space required.'}</p>
                )}
                {selectedActivity.guaranteedDrops.map((drop) => (
                  <button key={drop.itemId} className="lumen-field-guide-reward" onClick={() => { setCategory('items'); setSelectedId(drop.itemId) }}>
                    <PixelIcon kind="item" id={drop.itemId} />
                    <span><strong>{items[drop.itemId]?.name ?? drop.itemId}</strong><small>{drop.quantity} guaranteed{skills[selectedActivity.skillId].category === 'combat' ? ' per victory' : ''}</small></span>
                  </button>
                ))}
              </div>

              {selectedActivity.masteryBonuses.length > 0 && (
                <>
                  <h3>Cross-skill muscle memory bonuses</h3>
                  <p>{activityMastery[selectedActivity.id] ?? 0} muscle memory XP earned on this blockchain.</p>
                  {selectedActivity.masteryBonuses.map((bonus, index) => (
                    <p key={index}>At {bonus.requiredExperience} muscle memory XP: {bonus.durationReductionPercent}% shorter actions in other{' '}
                      {bonus.targetCategories.join(', ')} skills. This is permanent and does not speed up Crypto-mining itself.</p>
                  ))}
                </>
              )}

              <h3>Rare rewards</h3>
              {selectedActivity.rareDrops.length > 0 ? (
                <table className="lumen-field-guide-table">
                  <thead><tr><th>Item</th><th>Quantity</th><th>Chance per action</th></tr></thead>
                  <tbody>
                    {selectedActivity.rareDrops.map((drop) => (
                      <tr key={drop.itemId}>
                        <td><button className="reference-link" onClick={() => { setCategory('items'); setSelectedId(drop.itemId) }}><PixelIcon kind="item" id={drop.itemId} />{items[drop.itemId]?.name ?? drop.itemId}</button></td>
                        <td>{drop.quantity}</td>
                        <td>{(drop.chance * 100).toFixed(drop.chance < 0.1 ? 1 : 0)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <p className="lumen-field-guide-note">No rare reward table is currently assigned to this activity.</p>}
            </>
          )}

          {category === 'items' && selectedItem && (
            <>
              <div className="lumen-field-guide-breadcrumb">Items / {selectedItem.category} / {selectedItem.name}</div>
              <header className="lumen-field-guide-article-header">
                <PixelIcon kind="item" id={selectedItem.id} size={48} />
                <div><small>{selectedItem.rarity.toUpperCase()} {selectedItem.category.toUpperCase()}</small><h2>{selectedItem.name}</h2></div>
                <span className={`status-badge ${selectedItem.rarity}`}>{selectedItem.rarity}</span>
              </header>
              <p className="lumen-field-guide-lead">{selectedItem.description}</p>
              <dl className="lumen-field-guide-infobox">
                <div><dt>Category</dt><dd>{selectedItem.category}</dd></div>
                <div><dt>Rarity</dt><dd>{selectedItem.rarity}</dd></div>
                <div><dt>Base value</dt><dd>{selectedItem.baseValue} {currency.symbol}</dd></div>
                <div><dt>Stackable</dt><dd>{selectedItem.stackable ? 'Yes' : 'No'}</dd></div>
                <div><dt>Owned</dt><dd>{ownedQuantity(selectedItem.id)}</dd></div>
              </dl>
              {selectedItem instanceof EquipmentItem && (
                <>
                  <h3>Equipment effects</h3>
                  <p>Slot: {selectedItem.slot}. Only the equipped copy grants bonuses.</p>
                  <p>Requires {selectedItem.requirements.map((requirement) => `${skills[requirement.skillId].name} level ${requirement.level}`).join(', ')}.</p>
                  <ul>{selectedItem.modifiers.map((modifier) => <li key={modifier.skillId}>{modifier.durationReductionPercent}% shorter {skills[modifier.skillId].name} actions</li>)}</ul>
                  <ul>{Object.entries(selectedItem.combatStats).map(([stat, value]) => <li key={stat}>{stat.replace(/([A-Z])/g, ' $1')}: {stat === 'accuracy' || stat === 'evasion' ? `${Math.round(value * 100)}%` : value}</li>)}</ul>
                  {selectedItem.weapon && <p>Style: {selectedItem.weapon.style}.
                    {' '}Attack interval: {(selectedItem.weapon.attackIntervalMs ?? 2500) / 1000}s before muscle memory.
                    {' '}Flat armour penetration: {selectedItem.weapon.armourPenetrationPercent ?? 0}%.
                    {selectedItem.weapon.ammunitionItemId && <> Magazine: {selectedItem.weapon.magazineCapacity}. Uses <button className="reference-link"
                      onClick={() => setSelectedId(selectedItem.weapon!.ammunitionItemId!)}>{items[selectedItem.weapon.ammunitionItemId].name}</button>;
                      automatically reloads only identical supplies from inventory. Unused loaded rounds return on unequip.</>}
                    {selectedItem.weapon.chargeCapacity && <> Charges: {selectedItem.weapon.chargeCapacity}. Exhausted weapons cycle only through usable identical copies.
                      Partial charges survive swaps, saves and sales; depleted copies cannot substitute.</>}</p>}
                  {selectedItem.weapon?.role && <p>{selectedItem.weapon.role}</p>}
                </>
              )}
              {selectedItem instanceof HealingItem && <p>Restores {selectedItem.healing} health. Select it in Combat readiness and configure a health threshold from 1-95%. Running out when healing is required triggers Crypto-mining.</p>}
              {selectedItem instanceof PharmaceuticalItem && <><h3>Timed combat effects</h3><p>Duration: {selectedItem.durationMs / 1000} seconds.</p>
                <ul>{selectedItem.effectDescriptions.map((effect) => <li key={effect}>{effect}</li>)}</ul>
                <p>Selected doses automatically renew on expiry while fighting. Doses never stack. Changing the selection takes effect after the active dose expires.
                  Empty stock removes the boost without stopping combat; dose timers continue while idle and offline.</p></>}
              <h3>Acquired from</h3>
              {itemSources.length ? (
                <div className="lumen-field-guide-rewards">
                  {itemSources.map((activity) => (
                    <button key={activity.id} className="lumen-field-guide-reward" onClick={() => { setCategory('activities'); setSelectedId(activity.id) }}>
                      <PixelIcon kind="activity" id={activity.id} />
                      <span><strong>{activity.name}</strong><small>Level {activity.requiredLevel} {skills[activity.skillId]?.name}</small></span>
                    </button>
                  ))}
                </div>
              ) : marketSources.length ? null : <p className="lumen-field-guide-note">No activities currently grant this item.</p>}
              {marketSources.length > 0 && <>
                <h3>Market visits</h3>
                <div className="lumen-field-guide-rewards">
                  {marketSources.map(({ district, entry }) => (
                    <button key={district.id} className="lumen-field-guide-reward" onClick={() => { setCategory('activities'); setSelectedId(district.activityId) }}>
                      <PixelIcon kind="activity" id={district.activityId} />
                      <span><strong>{district.name} market</strong><small>Level {district.level} Procurement · {entry.band}, about one per {Math.round(entry.checksPerFind).toLocaleString()} paid checks</small></span>
                    </button>
                  ))}
                </div>
              </>}
              <h3>Used in</h3>
              {itemUses.length ? (
                <div className="lumen-field-guide-rewards">{itemUses.map((activity) => (
                  <button key={activity.id} className="lumen-field-guide-reward" onClick={() => { setCategory('activities'); setSelectedId(activity.id) }}>
                    <PixelIcon kind="activity" id={activity.id} />
                    <span><strong>{activity.name}</strong><small>{activity.requiredEquipment.includes(selectedItem.id) ||
                      (selectedItem instanceof EquipmentItem && (activity.requiredSlots.includes(selectedItem.slot) || activity instanceof CombatActivityDefinition)) ? 'Must be equipped' :
                      activity instanceof CombatActivityDefinition ? 'Selected healing, timed dose or matching weapon supplies' : `${activity.inputs.find((input) => input.itemId === selectedItem.id)?.quantity} per action`}</small></span>
                  </button>
                ))}</div>
              ) : <p>No current recipes consume this item.</p>}
              {(installationSources.length > 0 || installationUses.length > 0) && <>
                <h3>Automation installations</h3>
                <div className="lumen-field-guide-rewards">{[...installationSources, ...installationUses].map((installation) => (
                  <button key={installation.id} className="lumen-field-guide-reward" disabled={!isSkillUnlocked(installation.skillId)} onClick={() => onOpenSkill?.(installation.skillId)}>
                    <PixelIcon kind="installation" id={installation.id} />
                    <span><strong>{installation.name}</strong><small>{installation.outputs.some((drop) => drop.itemId === selectedItem.id) ?
                      `Produces ${installation.outputs.find((drop) => drop.itemId === selectedItem.id)!.quantity} per ${formatDuration(installation.cycleMs)} cycle` :
                      installation.upkeep.items.some((drop) => drop.itemId === selectedItem.id) ? 'Upkeep feedstock' : 'Setup material'}</small></span>
                  </button>
                ))}</div>
              </>}
            </>
          )}

          {category === 'skills' && selectedSkill && (
            <>
              <div className="lumen-field-guide-breadcrumb">Skills / {selectedSkill.category} / {selectedSkill.name}</div>
              <header className="lumen-field-guide-article-header">
                <PixelIcon kind="skill" id={selectedSkill.id} size={48} />
                <div><small>{selectedSkill.category.toUpperCase()} SKILL</small><h2>{selectedSkill.name}</h2></div>
                <span className={isSkillUnlocked(selectedSkill.id) ? 'status-badge open' : 'status-badge'}>
                  {isSkillUnlocked(selectedSkill.id) ? `MAX LVL ${selectedSkill.maximumLevel}` : 'LOCKED'}
                </span>
              </header>
              <p className="lumen-field-guide-lead">{selectedSkill.description}</p>
              {skillUnlocks && <p className="requirement-message">Unlock: {skillUnlocks.requirement(selectedSkill.id)}</p>}
              <dl className="lumen-field-guide-infobox">
                <div><dt>Category</dt><dd>{selectedSkill.category}</dd></div>
                <div><dt>Maximum level</dt><dd>{selectedSkill.maximumLevel}</dd></div>
                <div><dt>{selectedSkill.category === 'combat' ? 'Encounters' : 'Activities'}</dt><dd>{indexedActivities.filter((activity) => selectedSkill.category === 'combat' ? activity instanceof CombatActivityDefinition : activity.skillId === selectedSkill.id).length}</dd></div>
              </dl>
              <h3>{selectedSkill.category === 'combat' ? 'Enemy encounters' : selectedSkill.category === 'passive' ? 'Installations' : 'Training activities'}</h3>
              {selectedSkill.category === 'combat' && <p>XP follows actual equipped weapon damage or defensive outcomes, not the selected skill page. Each encounter requires the skill that counters the target's style; any unlocked weapon skill can fight it.</p>}
              {selectedSkill.category === 'passive' && <>
                <p>Passive skills train through installations rather than the primary activity slot. Build one into a free bay, pay its upkeep, and collect when the real-time cycle ends.</p>
                <div className="lumen-field-guide-rewards">
                  {installationRegistry.all().filter((installation) => installation.skillId === selectedSkill.id).map((installation) => (
                    <button key={installation.id} className="lumen-field-guide-reward" disabled={!isSkillUnlocked(selectedSkill.id)} onClick={() => onOpenSkill?.(selectedSkill.id)}>
                      <PixelIcon kind="installation" id={installation.id} />
                      <span><strong>{installation.name}</strong><small>Level {installation.requiredLevel} · {formatDuration(installation.cycleMs)} · {installation.experience.toLocaleString()} XP · upkeep {installation.upkeep.currency} {currency.symbol}</small></span>
                    </button>
                  ))}
                </div>
              </>}
              <div className="lumen-field-guide-rewards">
                {indexedActivities.filter((activity) => selectedSkill.category === 'combat' ? activity instanceof CombatActivityDefinition : activity.skillId === selectedSkill.id).map((activity) => (
                  <button key={activity.id} className="lumen-field-guide-reward" onClick={() => { setCategory('activities'); setSelectedId(activity.id) }}>
                    <PixelIcon kind="activity" id={activity.id} />
                    <span><strong>{activity.name}</strong><small>Level {activity.requiredLevel} · {activity instanceof CombatActivityDefinition ? 'Outcome-based XP' : `${activity.experience} XP`}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}

          {category === 'mechanics' && (
            <>
              <div className="lumen-field-guide-breadcrumb">Mechanics / {selectedMechanicTopic}</div>
              <header className="lumen-field-guide-article-header"><div><small>REFERENCE</small><h2>{selectedMechanicTopic}</h2></div></header>
              <p className="lumen-field-guide-lead">A concise reference for the shared systems used by the Neon's in-game simulation.</p>
              {selectedMechanicTopic === 'Idle Progression' && <>
                <h3>Idle Progression</h3>
                <p>The player may run one primary activity at a time. Completed actions award XP and rewards automatically.</p>
                <p>When available, BOOST doubles non-combat action speed for 15 seconds. Partial action progress is preserved when the boost starts or expires.</p>
              </>}
              {selectedMechanicTopic === 'Experience & Levels' && <>
                <h3>Experience & Levels</h3>
                <p>For a skill at level n, XP to advance is <code>floor(20 × n × (1 + n × 0.08) × (1 + max(0, n − 40) × 0.05))</code>. The original curve applies through level 40; the requirement then rises by 5% per level above 40. Level 99 is the cap, and further XP adds to total mastery.</p>
                <p>Tiered non-combat activity XP follows a separate curve: gains per hour continue to rise by tier, but grow more gradually from tier 3 onward. A tier-7 base activity awards 383 XP every 8.8 seconds (about 156,682 XP/hour), before modifiers or activity-specific bonuses.</p>
              </>}
              {selectedMechanicTopic === 'Inventory' && <>
                <h3>Inventory</h3>
                <p>Inventory is measured in slots. Each different item takes one slot, and a slot holds a stack of up to {Inventory.stackLimit.toLocaleString()} units; gaining more of an item past that starts a new stack in another slot. You start with {InventoryExpansion.startingSlots} slots and can buy {InventoryExpansion.slotsPerPurchase} more at a time from Inventory with Pulsecoin, up to {InventoryExpansion.maximumSlots} slots. Each purchase costs more than the last. Gains of a new item stop when every slot is used, but existing stacks that are not full keep growing. Crypto-mining needs no inventory space. Search and category filters help you manage your materials. Select any stack to sell that item in bulk: use the 25%, 50%, 75%, All but 1 and All buttons, the slider or the amount box. A sale draws from all of the item's stacks and can never exceed what you own.</p>
              </>}
              {selectedMechanicTopic === 'Muscle Memory' && <>
                <h3>Muscle Memory</h3>
                <p>Completed actions award activity muscle memory XP (combat awards it on victories). Non-mining activities become 2% faster per 300 muscle memory XP, up to 10% at 1,500 XP. Blockchain bonuses apply to other non-combat skills, not Crypto-mining itself. All duration reductions add together but are capped at 50%. Existing skill-wide muscle memory is preserved, not redistributed.</p>
              </>}
              {selectedMechanicTopic === 'Offline Progress' && <>
                <h3>Offline Progress</h3>
                <p>Elapsed wall-clock time is capped at 24 hours and processed through the same simulation used while the browser is active.</p>
              </>}
              {selectedMechanicTopic === 'Pulsecoin & Crypto-mining' && <>
                <h3>Pulsecoin & Crypto-mining</h3>
                <p>{currency.description} Selling salvage and validating blocks both pay {currency.name} ({currency.symbol}).</p>
                <p>Crypto-mining is a recovery option, not the fastest income route: Relay Chain (level 1) pays 120 PLS/hour, Lattice Chain (level 10) about 133 PLS/hour, and Prism Chain (level 25) 150 PLS/hour. Each pays 1 PLS per block. No currency, equipment or materials are required, and a full inventory does not prevent mining.</p>
              </>}
              {selectedMechanicTopic === 'Crafting' && <>
                <h3>Crafting</h3>
                <p>Scavenging supplies scrap. Refining makes alloy ingots and recovers copper wire. Electronics turns these into circuits, processors and control modules. Fabrication makes useful equipment from those components. Every production activity lists its inputs, outputs, skill level and currency cost. Partial actions consume nothing; completed actions exchange inputs for outputs atomically. Resource shortages automatically switch you to the highest Crypto-mining tier you can currently complete. Remaining offline time continues mining within the same 24-hour cap. Restock and manually restart the original recipe; manual stops, full storage and missing equipment leave you idle.</p>
                <p>For a running non-combat activity with material or currency costs, the supply clock estimates how long current stock will last at the current action speed. It accounts for partial progress and guaranteed returns, but muscle memory changes, rare drops, contract rewards, full storage and expiring gear can change the result or interrupt the activity sooner. Combat consumption depends on the fight and cannot be reliably timed this way.</p>
              </>}
              {selectedMechanicTopic === 'Equipment' && <>
                <h3>Equipment</h3>
                <p>Equip tools, weapons, armour, cyberdecks, drones and implants through Inventory or Equipment. On Equipment, select a slot to see alternatives in your locker. Each slot holds one item; swapping returns owned gear to storage and leased gear to the desk. Only equipped copies grant bonuses. Weapons improve attacks, armour mitigates damage, implants improve health or training, and decks and drones unlock digital work and businesses. Skills and recipe cards show supporting requirements.</p>
                <h3>Gear rental</h3>
                <p>The Gear catalogue on the Equipment page leases equipment you meet the skill requirements for but cannot craft yet (no owned copy and no unlocked recipe). The base hourly rate is {GearRental.feeMultiplierPerHour}x the item's value (minimum {GearRental.minimumFeePerHour} PLS). Procurement reduces that rate by 1% for every {GearRental.levelsPerDiscountPercent} levels after level 1, up to {GearRental.maximumDiscountPercent}% at level {1 + GearRental.levelsPerDiscountPercent * GearRental.maximumDiscountPercent}. Round the discounted hourly rate up to whole PLS, then multiply by the base term. In addition, Procurement increases the time granted by {GearRental.durationBonusPerMilestone}% at each of levels {GearRental.durationMilestones.join(', ')}, up to {GearRental.durationBonusPerMilestone * GearRental.durationMilestones.length}% at level 99. The current level applies to new leases and extensions; existing expiry times do not change when the skill levels up. Leases are paid up front at 1- or 4-hour base rates; the full bonus-adjusted extension must fit within the 24-hour remaining cap. Leased gear is equipped directly: it never enters inventory, cannot be sold, and does not count toward contract objectives. Loaded ammunition is yours and returns to inventory. Leased charge weapons are refreshed by the desk when drained. When a lease ends, including during offline progress, the item is removed at that moment and any activity that needs it stops. Returning early forfeits the remaining time.</p>
              </>}
              {selectedMechanicTopic === 'Combat' && <>
                <h3>Combat</h3>
                <p><strong>{CombatRules.legend}</strong> A counter adds 15% power and multiplies hit chance by 1.1;
                a disadvantaged style has 10% less power and a 0.9 hit multiplier. Same-tier weapon families have different roles:
                precision blades are fast and sustainable, guns pressure weak ballistic defence, tech disrupts armour,
                and charged heavy swords overcome the flat armour of ballistic bulwarks.</p>
              <p>Attack rating is 20 + twice your weapon-skill level. Hit chance uses base accuracy (including buffs and target evasion)
                times attack rating / (attack rating + the target's defence for that damage type), times the counter multiplier,
                bounded from 5-95%. Higher type defence changes accuracy, not successful-hit power.</p>
              <p>On a successful hit, power is rolled, then buff/counter power multipliers and critical power are applied.
                Signed flat armour is subtracted once; positive armour can be penetrated, while negative armour adds damage.
                Resistance reduces the remainder, then damage is floored and clamped to zero. Zero-damage hits grant no damage XP.
                Predictions average all rolls and critical outcomes, so heavy armour and fast attacks are reflected in expected DPS.</p>
              <p>Select enemies in Combat. Melee damage trains Close Quarters, gun damage trains Ballistics, and tech damage trains Tech Warfare.
                Actual damage earns immediate XP; overkill is capped to remaining enemy health. Evasion and mitigation earn Defence XP; battle damage earns Vitality XP.
                Loot and muscle memory require victory. Higher enemies have style resistances and armour piercing, rewarding appropriate loadouts.</p>
              <p>During combat, a periodic BOOST prompt grants Defence and Vitality XP instead of speeding attacks.
                Each skill gains 1% of its current next-level requirement, rounded down to at least 1 XP, unless already at maximum level.
                The next prompt is scheduled 60–90 seconds after a claim or missed opportunity.</p>
              <p>Configure healing from 1-95% health and select a timed pharmaceutical. Higher tiers provide stronger boosts.
                Doses renew on expiry while fighting, never stack, and expire during other activities and offline time. Empty pharmaceutical stock does not stop combat.
                Magazines automatically reload identical inventory ammunition or energy; charged weapons use only usable identical replacement copies.
                Healing depletion when needed or exhausted weapon supplies trigger Crypto-mining. Defeat, full storage and missing gear stop without mining.
                Stop and rest for free to restore full health, at most once every {CombatSimulation.restCooldownMs / 60000} minutes of real time (resting is unavailable at full health, so it never wastes the cooldown). Between rests, medkits are the only way to heal. Predictions show risks, not a survival guarantee.</p>
              </>}
              {selectedMechanicTopic === 'Progression Loop' && <>
                <h3>Progression Loop</h3>
                <p>All 22 active skills have activities through level 99. Gather salvage, ores, data and cultures; refine them into alloys, circuits, software and medicine; build equipment and implants; then tackle stronger enemies, networks and contracts. Procurement sends you into city districts: pay a fixed fee per check and your contacts find local stock, with at least one ordinary item every check, rare valuable finds and cards on a market board for expiring offers (the board only fills while that screen is open). Fees always exceed what the goods fence for, so visiting never loops into profit. Streetwise monetises intelligence, and Operations uses drones to run businesses in the single primary activity slot. Level-99 activities remain useful for endgame gear and muscle memory.</p>
              </>}
              {selectedMechanicTopic === 'Automation' && <>
                <h3>Automation</h3>
                <p>Automation is a passive skill, like farming in other idle games. Build grow-vats, server racks and ore leach rigs into installation bays. You start with {InstallationBays.bayUnlockLevels.filter((level) => level === 1).length} bays and unlock more at Automation levels {InstallationBays.bayUnlockLevels.filter((level) => level > 1).join(', ')}.
                Building costs materials and {currency.symbol} once; every cycle then needs upkeep (feedstock plus {currency.symbol}) before it starts.
                Cycles run in real time for hours, whether you are training something else or offline (with no 24-hour cap). Finished output waits in the bay until you collect it; collecting grants XP and restarts the cycle if you can pay the upkeep.
                Output grows 2% per Automation level above the installation's requirement. Decommissioning frees the bay but refunds nothing, and the one-time commissioning XP bonus is only paid on an installation's first ever build.</p>
              </>}
              {selectedMechanicTopic === 'Fixer Contracts' && <>
                <h3>Fixer Contracts</h3>
                <p>Open the Dispatch Board for a guided path from gathering and crafting to combat preparation and district clearance through level 99.
                Skills become available when their associated contracts open; Electronics also requires the copper-wire milestone.
                The Skills index lists each unlock requirement. After First Breach, specialist contracts open the remaining disciplines.
                Leads open the relevant activity or setup screen without starting or stopping a job. Skipping guidance does not bypass skill unlocks.
                A saved active gig in a still-locked skill stops on load; earned progress remains. Existing passive installations continue running.
                Milestones retain credit after materials are spent, and the preflight checklist requires a simultaneously prepared loadout.
                Completion automatically pays one-time PLS and related-skill XP, including offline; combat reward XP follows your equipped weapon.
                Payouts grant no muscle memory and respect skill caps. Archived preparation is historical: always check current health, medicine and weapon supplies before fighting.</p>
              </>}
              {factions?.unlockedFactionIds.length ? <>
                {selectedMechanicTopic === 'Factions & Reputation' && <>
                  <h3>Factions & Reputation</h3>
                  <p>Skill thresholds attract faction attention and unlock the Reputation page. The Faction Network keeps a small queue of timed offers.
                  Offers expire after several hours if left untouched. Accepting an offer removes its deadline and keeps the contract accepted indefinitely.
                  Submit the exact requested goods to consume them once, receive PLS and reputation, and raise your tier when enough reputation is secured.
                  Each faction accepts up to eight completed contracts per UTC-aligned cycle, independently of other factions.
                  The first two factions reset every 12, 6 or 3 hours at their first, second or third reputation tier respectively.
                  A higher tier shortens the current cycle immediately. Accepted contracts can still be held while a faction is at its limit.
                  Higher reputation tiers open contracts for higher district item tiers. Replace unaccepted offers with shared mulligan charges;
                  Streetwise increases the charge capacity and reduces recharge time. Cancel an accepted contract for a loss of half its reputation reward,
                  limited to your current reputation. Falling below a tier withdraws unaccepted offers requiring that tier, but accepted contracts remain valid.
                  Track one accepted faction contract separately from your fixer contract to see current stash quantities; tracking ends when it is cancelled or completed.
                  If an unaccepted offer's goods are already in your stash, accept and complete it in one step, subject to the faction's turn-in limit.</p>
                </>}
              </> : null}
              {selectedMechanicTopic === 'Pets' && <>
                <h3>Pets</h3>
                <p>Manage companions in the Menagerie. Equipment's Pet Module shows your active companion:
                Manage Pet opens the Menagerie, where you can make a pet active or dismiss it.
                Each pet has its own bonus effects, feed items and appetite.
                One pet can be active: it consumes no upkeep and doubles its bonus. Other fed pets keep their normal bonuses;
                hungry pets stop granting bonuses but remain owned. Upkeep runs online, offline and while idle, within the shared 24-hour cap.
                Pet duration reductions share the existing 50% cap with other bonuses.</p>
                <p>Each pet levels from 1 to {PetProgression.maximumLevel} using the skill XP curve.
                The active pet gains {PetProgression.activeExperiencePercent}% of each individual activity or combat XP award,
                rounded down, without reducing player XP. Other fed pets gain {PetProgression.fedExperiencePercent}% of activity or combat XP,
                retaining fractional XP. Contract and installation XP do not count.
                Paid inactive upkeep grants {PetProgression.upkeepExperiencePercentPerHour}% of the consumed item's fence value per hour
                of the feeding interval, retaining fractional XP. Browse the Pets index for each companion's effects, upkeep and acquisition sources.</p>
              </>}
            </>
          )}
        </article>
      </div>
    </section>
  )
}
