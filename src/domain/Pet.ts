import { ContentEntity } from './ContentEntity'
import type { PetPalette } from '../engine/types'

export interface PetDurationModifier {
  readonly skillId: string
  readonly durationReductionPercent: number
}

export interface PetProcurementOffer {
  readonly requiredLevel: number
  readonly price: number
}

export type PetFeedPolicy =
  | { readonly kind: 'fixed'; readonly itemId: string }
  | { readonly kind: 'player-selected' }
  | { readonly kind: 'none' }

export type PetMarketSource =
  | { readonly kind: 'district-offer'; readonly districtId: string }
  | { readonly kind: 'passive' }

export interface PetOptions {
  readonly activityDropChance?: number
  readonly mergeFrom?: readonly string[]
  readonly palettes?: readonly { readonly id: PetPalette; readonly name: string }[]
  /** Companions found only through the Procurement market; never drops or fixed purchases. */
  readonly marketSource?: PetMarketSource
}

export class PetDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly feedPolicy: PetFeedPolicy
  readonly feedQuantity: number
  readonly feedIntervalMs: number
  readonly modifiers: readonly PetDurationModifier[]
  readonly procurementOffer?: PetProcurementOffer
  readonly acquisitionDescription?: string
  readonly activityDropChance?: number
  readonly mergeFrom: readonly string[]
  readonly marketSource?: PetMarketSource
  readonly palettes: readonly { readonly id: PetPalette; readonly name: string }[]

  constructor(
    id: string,
    name: string,
    description: string,
    feedPolicy: PetFeedPolicy,
    feedQuantity: number,
    feedIntervalMs: number,
    modifiers: readonly PetDurationModifier[],
    procurementOffer?: PetProcurementOffer,
    acquisitionDescription?: string,
    options: PetOptions = {},
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.feedPolicy = feedPolicy
    this.feedQuantity = feedQuantity
    this.feedIntervalMs = feedIntervalMs
    this.modifiers = modifiers
    this.procurementOffer = procurementOffer
    this.acquisitionDescription = acquisitionDescription
    this.activityDropChance = options.activityDropChance
    this.mergeFrom = options.mergeFrom ?? []
    this.marketSource = options.marketSource
    this.palettes = options.palettes ?? [{ id: 'base', name: 'Base' }, { id: 'golden', name: 'Golden' }]
  }

  override validate(): string[] {
    const errors = super.validate()
    if (this.feedPolicy.kind === 'fixed' && !this.feedPolicy.itemId) errors.push(`${this.id}: feed item is required`)
    if (this.feedPolicy.kind !== 'fixed' && this.feedPolicy.kind !== 'player-selected' && this.feedPolicy.kind !== 'none') {
      errors.push(`${this.id}: invalid feed policy`)
    }
    if (!Number.isSafeInteger(this.feedQuantity) || this.feedQuantity < 1) errors.push(`${this.id}: feed quantity must be positive`)
    if (!Number.isSafeInteger(this.feedIntervalMs) || this.feedIntervalMs < 1) errors.push(`${this.id}: feed interval must be positive`)
    if (this.activityDropChance !== undefined &&
      (!Number.isFinite(this.activityDropChance) || this.activityDropChance <= 0 || this.activityDropChance > 1)) {
      errors.push(`${this.id}: invalid global pet drop chance`)
    }
    if (new Set(this.mergeFrom).size !== this.mergeFrom.length || this.mergeFrom.includes(this.id)) {
      errors.push(`${this.id}: invalid merge ingredients`)
    }
    if (this.marketSource && (this.procurementOffer || this.activityDropChance !== undefined || this.mergeFrom.length)) {
      errors.push(`${this.id}: market companions cannot have other acquisition routes`)
    }
    if (this.mergeFrom.length && (this.procurementOffer || this.activityDropChance !== undefined)) {
      errors.push(`${this.id}: merged pets cannot have other acquisition offers`)
    }
    if (!this.palettes.some((palette) => palette.id === 'base') ||
      new Set(this.palettes.map((palette) => palette.id)).size !== this.palettes.length ||
      this.palettes.some((palette) => !palette.name.trim() ||
        !['base', 'golden', 'green', 'purple', 'blue', 'red', 'black', 'white'].includes(palette.id))) {
      errors.push(`${this.id}: invalid palette choices`)
    }
    for (const modifier of this.modifiers) {
      if (!modifier.skillId) errors.push(`${this.id}: modifier skill is required`)
      if (!Number.isFinite(modifier.durationReductionPercent) ||
        modifier.durationReductionPercent <= 0 || modifier.durationReductionPercent >= 100) {
        errors.push(`${this.id}: modifier duration reduction must be between 0 and 100`)
      }
    }
    if (this.procurementOffer && (
      !Number.isSafeInteger(this.procurementOffer.requiredLevel) || this.procurementOffer.requiredLevel < 1 ||
      !Number.isSafeInteger(this.procurementOffer.price) || this.procurementOffer.price < 0
    )) errors.push(`${this.id}: invalid Procurement offer`)
    if (this.acquisitionDescription !== undefined && !this.acquisitionDescription.trim()) {
      errors.push(`${this.id}: acquisition description cannot be empty`)
    }
    return errors
  }
}
