import { ContentEntity } from './ContentEntity'

export type SkillCategory = 'gathering' | 'production' | 'utility' | 'combat' | 'passive'

export interface SkillRequirement {
  readonly skillId: string
  readonly level: number
}

export class SkillDefinition extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly category: SkillCategory
  readonly maximumLevel: number

  constructor(
    id: string,
    name: string,
    description: string,
    category: SkillCategory,
    maximumLevel = 99,
  ) {
    super()
    this.id = id
    this.name = name
    this.description = description
    this.category = category
    this.maximumLevel = maximumLevel
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!Number.isSafeInteger(this.maximumLevel) || this.maximumLevel < 1) errors.push(`${this.id}: maximumLevel must be a positive whole number`)
    return errors
  }
}
