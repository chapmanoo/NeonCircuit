import { useState } from 'react'
import { items } from '../../content/items'
import { currency } from '../../content/currency'
import type { PlayerState } from '../../engine/types'
import { Inventory } from '../../domain/Inventory'
import { ItemSale } from '../../domain/ItemSale'
import { PixelIcon } from '../shared/PixelIcon'

interface SellPanelProps {
  state: PlayerState
  itemId: string
  onSell: (itemId: string, quantity: number) => void
  onClose: () => void
  onOpenItem: (itemId: string) => void
}

/** Sells any amount of the selected item, drawing across all of its stacks. */
export function SellPanel({ state, itemId, onSell, onClose, onOpenItem }: SellPanelProps) {
  const item = items[itemId]
  const sale = new ItemSale(state, item)
  const owned = sale.owned
  const stackCount = Inventory.slotsFor(owned)
  const [requested, setRequested] = useState(1)
  const [draft, setDraft] = useState<string | null>(null)
  const quantity = sale.clamp(requested)
  const choose = (value: number) => {
    setRequested(value)
    setDraft(null)
  }

  return (
    <aside className="sell-panel" aria-label={`Sell ${item.name}`}>
      <header>
        <div className={`inventory-art ${item.rarity}`}><PixelIcon kind="item" id={itemId} size={48} /></div>
        <div>
          <small>FENCE OFFER // {item.baseValue.toLocaleString()} {currency.symbol} EACH</small>
          <h2>{item.name}</h2>
          <p>Owned: {owned.toLocaleString()}{stackCount > 1 ? ` across ${stackCount} stacks` : ''}</p>
          <button className="reference-link" onClick={() => onOpenItem(itemId)}>Sources & uses</button>
        </div>
        <button className="sell-close" aria-label="Close sell panel" onClick={onClose}>×</button>
      </header>
      <div className="sell-presets" role="group" aria-label="Quick sell amounts">
        {sale.presets().map((preset) => (
          <button key={preset.label} disabled={preset.quantity < 1} aria-pressed={preset.quantity === quantity}
            onClick={() => choose(preset.quantity)}>{preset.label}</button>
        ))}
      </div>
      <label className="sell-slider">Amount to offload
        <input type="range" aria-label="Sell amount slider" min={1} max={owned} step={1} value={quantity}
          onChange={(event) => choose(Number(event.target.value))} />
      </label>
      <div className="sell-confirm">
        <input type="number" aria-label="Sell amount" min={1} max={owned} step={1} value={draft ?? String(quantity)}
          onChange={(event) => {
            setDraft(event.target.value)
            if (event.target.value !== '') setRequested(Number(event.target.value))
          }}
          onBlur={() => setDraft(null)} />
        <button className="train-button" disabled={owned < 1} onClick={() => onSell(itemId, quantity)}>
          SELL {quantity.toLocaleString()} · {sale.value(quantity).toLocaleString()} {currency.symbol}
        </button>
      </div>
    </aside>
  )
}
