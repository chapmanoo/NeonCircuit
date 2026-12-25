import { ActivityDefinition } from './Activity'

/** A paid district visit: each completed check charges a fixed fee and rolls local stock instead of fixed drops. */
export class MarketVisitActivity extends ActivityDefinition {
  readonly districtId: string

  constructor(
    id: string,
    name: string,
    description: string,
    districtId: string,
    requiredLevel: number,
    intervalMs: number,
    experience: number,
    masteryExperience: number,
    fee: number,
  ) {
    super(id, name, description, 'procurement', requiredLevel, intervalMs, experience, masteryExperience, [], [], 0, [], { currency: fee })
    this.districtId = districtId
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!this.districtId) errors.push(`${this.id}: district is required`)
    if (this.currencyCost < 1) errors.push(`${this.id}: a paid visit must charge a fee`)
    if (this.guaranteedDrops.length || this.rareDrops.length || this.inputs.length) {
      errors.push(`${this.id}: market visits roll district stock instead of fixed outputs`)
    }
    return errors
  }
}
