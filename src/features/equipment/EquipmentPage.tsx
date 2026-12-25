import { items } from '../../content/items'
import { skills } from '../../content/skills'
import { currency } from '../../content/currency'
import { Equipment } from '../../domain/Equipment'
import { EquipmentItem, equipmentSlots } from '../../domain/EquipmentItem'
import type { EquipmentSlot } from '../../domain/EquipmentItem'
import { GearRental } from '../../domain/GearRental'
import type { PlayerState } from '../../engine/types'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { PixelIcon } from '../shared/PixelIcon'
import { petRegistry } from '../../content/pets'
import { PetCollection } from '../../domain/PetCollection'

interface EquipmentPageProps {
  state: PlayerState
  onEquip: (id: string) => void
  onUnequip: (slot: EquipmentSlot) => void
  onRent: (id: string, hours: number) => void
  onSelectPet: () => void
}

export function EquipmentPage({ state, onEquip, onUnequip, onRent, onSelectPet }: EquipmentPageProps) {
  const [showLocked, setShowLocked] = useState(false)
  const [slotFilter, setSlotFilter] = useState('all')
  const [expandedSlot, setExpandedSlot] = useState<EquipmentSlot | null>(null)
  const now = state.lastUpdatedAt
  const equipment = new Equipment(state)
  const pets = new PetCollection(state)
  const activePet = pets.activeId ? petRegistry.get(pets.activeId) : undefined
  const rental = new GearRental(state)
  const leased = GearRental.leasedItemIds(state)
  const equipmentItems = Object.values(items).filter((item): item is EquipmentItem => item instanceof EquipmentItem)
  const allGear = equipmentItems.filter((item) => slotFilter === 'all' || item.slot === slotFilter)
  const owns = (item: EquipmentItem) => (state.inventory[item.id] ?? 0) > 0 || (state.equipment?.[item.slot] === item.id && !leased.has(item.id))
  const lockerGear = allGear.filter(owns)
  const alternatives = equipmentItems.filter((item) => item.slot === expandedSlot && (state.inventory[item.id] ?? 0) > 0 &&
    (state.equipment?.[item.slot] !== item.id || GearRental.isLeased(state, item.slot)))
  const catalogueGear = allGear.filter((item) => !owns(item))
    .map((item) => ({ item, check: rental.check(item.id, GearRental.terms[0], now) }))
    .filter(({ item }) => showLocked || rental.isOffered(item.id))
  return (
    <section>
      <div className="page-heading"><div><small>OPERATOR LOADOUT // CHROME & KIT</small><h1>Equipment</h1></div></div>
      <p className="skill-description">Weapons, armour, tools, cyberdecks, drones and implants come off your own workbench, or short-term from the rental desk. Select a slot to swap in gear from your locker. Swapping moves owned gear back to your locker and returns leased gear to the desk. Only slotted gear does anything; action-time cuts top out at 50%.</p>
      <div className="inventory-category"><h2>Equipped loadout <span>Choose a slot to swap gear</span></h2></div>
      <div className="equipment-slots">
        {equipmentSlots.map((slot) => {
          const itemId = state.equipment?.[slot]
          const lease = rental.lease(slot)
          return (
            <article className="inventory-card equipment-slot" key={slot}>
              <button type="button" className={`inventory-slot equipment-slot-tile${itemId ? ` inventory-art ${items[itemId].rarity}` : ''}`}
                aria-label={`Swap ${slot} slot`} aria-expanded={expandedSlot === slot}
                aria-controls={expandedSlot === slot ? 'equipment-alternatives' : undefined}
                onClick={() => setExpandedSlot(expandedSlot === slot ? null : slot)}>
                {itemId ? <PixelIcon kind="item" id={itemId} size={72} /> : <span className="equipment-empty-icon" aria-hidden="true">+</span>}
                {lease && <span className="pet-active-badge">LEASED</span>}
              </button>
              <small>{slot.toUpperCase()} SLOT</small>
              <h3>{itemId ? items[itemId].name : 'Empty socket'}</h3>
              {lease && <small>{GearRental.formatDuration(lease.expiresAt - now)} LEFT</small>}
              <button data-tutorial-target={`unequip:${slot}`} disabled={!itemId} onClick={() => onUnequip(slot)}>{lease ? 'RETURN TO DESK' : 'MOVE TO LOCKER'}</button>
            </article>
          )
        })}
        <article className="equipment-slot equipment-pet-module" aria-label="Pet Module">
          <small>PET MODULE</small>
          <h2 className="icon-heading">{activePet && <PixelIcon kind="pet" id={activePet.id} size={48} palette={pets.palette(activePet.id)} />}
            <span>{activePet?.name ?? 'Empty socket'}</span></h2>
          <p>Select a pet in the Menagerie to make it your active companion: feed-free with twice its bonus.</p>
          {pets.ownedIds.length === 0 && <p>No companions owned yet. Earn a pet to use this module.</p>}
          <button onClick={onSelectPet}>Manage Pet</button>
        </article>
      </div>
      {expandedSlot && <section className="equipment-alternatives inventory-category" id="equipment-alternatives" aria-label={`${expandedSlot} slot alternatives`}>
        <h2>{expandedSlot} slot alternatives <span>From your locker</span></h2>
        {alternatives.length === 0
          ? <p className="empty">No alternative gear for this slot in your locker. Build some or visit the rental desk below.</p>
          : <div className="equipment-grid">
            {alternatives.map((item) => {
              const check = equipment.checkEquip(item.id)
              return <GearCard key={item.id} item={item}>
                <p>Copies in locker: {state.inventory[item.id]}</p>
                <button type="button" disabled={!check.success} onClick={() => onEquip(item.id)}>SLOT IN {item.name}</button>
                {!check.success && <p>{check.message}</p>}
              </GearCard>
            })}
          </div>}
      </section>}
      <div className="progression-controls">
        <label>Slot<select aria-label="Filter equipment slot" value={slotFilter} onChange={(event) => setSlotFilter(event.target.value)}>
          <option value="all">All slots</option>
          {equipmentSlots.map((slot) => <option key={slot} value={slot}>{slot}</option>)}
        </select></label>
      </div>
      <h2>Gear locker</h2>
      <div className="equipment-grid">
        {lockerGear.length === 0 && <p className="empty">No gear for this socket in your locker. Build some on your workbench, or lease it from the catalogue below.</p>}
        {lockerGear.map((item) => {
          const check = equipment.checkEquip(item.id)
          const equipped = state.equipment?.[item.slot] === item.id
          return (
            <GearCard key={item.id} item={item}>
              <p>Copies in locker: {state.inventory[item.id] ?? 0}</p>
              <button data-tutorial-target={`equip:${item.id}`} disabled={!check.success} onClick={() => onEquip(item.id)}>{equipped ? 'SLOTTED' : 'SLOT IN'}</button>
              {!check.success && !equipped && <p>{check.message}</p>}
            </GearCard>
          )
        })}
      </div>
      <h2>Gear catalogue</h2>
      <p className="skill-description">The rental desk leases gear you are cleared to wield but cannot build yet. Base rates are {GearRental.feeMultiplierPerHour}x the gear's value per hour (minimum {GearRental.minimumFeePerHour} {currency.symbol}), paid up front. Your Procurement contacts cut the rate by {rental.discountPercent()}%: 1% per {GearRental.levelsPerDiscountPercent} levels after level 1, up to {GearRental.maximumDiscountPercent}%. The discounted hourly rate rounds up to whole {currency.symbol}. They also add {rental.durationBonusPercent()}% lease time: {GearRental.durationBonusPerMilestone}% at Procurement levels {GearRental.durationMilestones.join(', ')}. Terms are priced by their base hours and extensions cap at {GearRental.maximumLeaseMs / GearRental.hourMs} hours remaining. Leased gear never enters your stash, cannot be fenced, does not count toward contracts and goes back to the desk when the lease runs out, even while you are offline.</p>
      <div className="progression-controls">
        <label className="checkbox-control"><input type="checkbox" checked={showLocked} onChange={(event) => setShowLocked(event.target.checked)} />Show gear the desk will not lease you yet</label>
      </div>
      <div className="equipment-grid">
        {catalogueGear.length === 0 && <p className="empty">Nothing on the desk for this socket right now. Level your combat and support skills to unlock better leases.</p>}
        {catalogueGear.map(({ item, check }) => {
          const slotLease = rental.lease(item.slot)
          const lease = slotLease?.itemId === item.id ? slotLease : null
          return (
            <GearCard key={item.id} item={item}>
              <p>Lease: {rental.fee(item.id, 1).toLocaleString()} {currency.symbol} per base hour{lease && ` · ${GearRental.formatDuration(lease.expiresAt - now)} left`}</p>
              <div className="lease-actions">
                {GearRental.terms.map((hours) => {
                  const term = rental.check(item.id, hours, now)
                  return <button key={hours} disabled={!term.success} onClick={() => onRent(item.id, hours)}>
                    {lease ? 'EXTEND' : 'LEASE'} {GearRental.formatDuration(rental.durationMs(hours)).toUpperCase()} ({hours}H RATE) · {rental.fee(item.id, hours).toLocaleString()} {currency.symbol}
                  </button>
                })}
              </div>
              {!check.success && <p>{check.message}</p>}
            </GearCard>
          )
        })}
      </div>
    </section>
  )
}

function GearCard({ item, children }: { item: EquipmentItem; children: ReactNode }) {
  return (
    <article className="equipment-card">
      <small>{item.rarity.toUpperCase()} / {item.slot.toUpperCase()}</small>
      <h3 className="icon-heading"><PixelIcon kind="item" id={item.id} size={48} />{item.name}</h3>
      <p>{item.description}</p>
      {item.weapon && <p>{item.weapon.role}
        {' '}Base attack interval: {(item.weapon.attackIntervalMs ?? 2500) / 1000}s.
        {' '}Positive flat armour penetration: {item.weapon.armourPenetrationPercent ?? 0}%.</p>}
      <p>Requires {item.requirements.map((requirement) => `${skills[requirement.skillId].name} level ${requirement.level}`).join(', ')}</p>
      <ul>{item.modifiers.map((modifier) => <li key={modifier.skillId}>{modifier.durationReductionPercent}% shorter {skills[modifier.skillId].name} actions</li>)}</ul>
      <ul>{Object.entries(item.combatStats).map(([stat, value]) => <li key={stat}>{stat.replace(/([A-Z])/g, ' $1')}: {stat === 'accuracy' ? `${Math.round(value * 100)}%` : value}</li>)}</ul>
      {children}
    </article>
  )
}