import { items } from '../../content/items'
import { currency } from '../../content/currency'
import { skills } from '../../content/skills'
import type { ActivityDefinition } from '../../domain/Activity'
import { PixelIcon } from '../shared/PixelIcon'

interface ActivityResourcesProps {
  activity: ActivityDefinition
  inventory: Record<string, number>
  balance: number
  onItemClick?: (id: string) => void
}

export function ActivityResources({ activity, inventory, balance, onItemClick }: ActivityResourcesProps) {
  return (
    <div className="recipe-costs" aria-label={`${activity.name} resources`}>
      {activity.inputs.length > 0 && <strong>Inputs per action</strong>}
      {activity.inputs.map((input) => (
        <span key={input.itemId} className={(inventory[input.itemId] ?? 0) >= input.quantity ? 'cost-met' : 'cost-missing'}>
          <PixelIcon kind="item" id={input.itemId} />
          {onItemClick ? <button className="reference-link" onClick={() => onItemClick(input.itemId)}>{items[input.itemId].name}</button> : items[input.itemId].name}
          {' '}{inventory[input.itemId] ?? 0}/{input.quantity}
        </span>
      ))}
      {activity.guaranteedDrops.length > 0 && <>
        <strong>Outputs per action</strong>
        {activity.guaranteedDrops.map((drop) => (
          <span key={drop.itemId}>
            <PixelIcon kind="item" id={drop.itemId} />
            {onItemClick ? <button className="reference-link"
              aria-label={`${items[drop.itemId].name} · +${drop.quantity} per action · stash ${inventory[drop.itemId] ?? 0}`}
              onClick={() => onItemClick(drop.itemId)}>{items[drop.itemId].name}</button> : items[drop.itemId].name}
            {' '}+{drop.quantity} · stash: {inventory[drop.itemId] ?? 0}
          </span>
        ))}
      </>}
      {activity.currencyCost > 0 && (
        <span className={balance >= activity.currencyCost ? 'cost-met' : 'cost-missing'}>{activity.currencyCost} {currency.symbol} per action (wallet: {balance})</span>
      )}
      {activity.requiredEquipment.map((id) => <span key={id}><PixelIcon kind="item" id={id} />Must equip: {items[id].name}</span>)}
      {activity.requiredSlots.map((slot) => <span key={slot}>Must equip a {slot}</span>)}
      {activity.requiredSkills.map((requirement) => <span key={requirement.skillId}>Also requires {skills[requirement.skillId].name} level {requirement.level}</span>)}
    </div>
  )
}
