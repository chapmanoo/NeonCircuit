import { ContentEntity } from './ContentEntity'

export interface NpcPortraitDefinition {
  readonly src: string
  readonly motion?: 'hover'
  readonly thrusterSplitPercent?: number
}

export interface NpcTipsDefinition {
  readonly greeting: string
  readonly entries: readonly string[]
  readonly pose?: string
}

interface NpcOptions<Dialogue extends Readonly<Record<string, string>>> {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly role: string
  readonly defaultPose: string
  readonly portraits: Readonly<Record<string, NpcPortraitDefinition>>
  readonly dialogue: Dialogue
  readonly tips?: NpcTipsDefinition
}

export class NpcDefinition<Dialogue extends Readonly<Record<string, string>> = Readonly<Record<string, string>>> extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly role: string
  readonly defaultPose: string
  readonly portraits: Readonly<Record<string, NpcPortraitDefinition>>
  readonly dialogue: Dialogue
  readonly tips?: NpcTipsDefinition

  constructor(options: NpcOptions<Dialogue>) {
    super()
    this.id = options.id
    this.name = options.name
    this.description = options.description
    this.role = options.role
    this.defaultPose = options.defaultPose
    this.portraits = options.portraits
    this.dialogue = options.dialogue
    this.tips = options.tips
  }

  portrait(pose = this.defaultPose): NpcPortraitDefinition {
    if (!Object.hasOwn(this.portraits, pose)) throw new Error(`${this.id}: unknown portrait pose ${pose}`)
    return this.portraits[pose]
  }

  line(key: keyof Dialogue & string, values: Readonly<Record<string, string | number>> = {}): string {
    if (!Object.hasOwn(this.dialogue, key)) throw new Error(`${this.id}: unknown dialogue ${key}`)
    const text = this.dialogue[key]
    return text.replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (_, variable: string) => {
      const value = Object.hasOwn(values, variable) ? values[variable] : undefined
      if (value === undefined) throw new Error(`${this.id}: missing dialogue value ${variable} for ${key}`)
      return String(value)
    })
  }

  override validate(): string[] {
    const errors = super.validate()
    if (!this.role.trim()) errors.push(`${this.id}: NPC role is required`)
    if (!Object.hasOwn(this.portraits, this.defaultPose)) errors.push(`${this.id}: missing default portrait ${this.defaultPose}`)
    for (const [pose, portrait] of Object.entries(this.portraits)) {
      if (!portrait.src.trim()) errors.push(`${this.id}: missing artwork for pose ${pose}`)
      if (portrait.motion !== undefined && portrait.motion !== 'hover') errors.push(`${this.id}: invalid portrait motion for ${pose}`)
      const split = portrait.thrusterSplitPercent
      if (split !== undefined && (portrait.motion !== 'hover' || !Number.isFinite(split) || split <= 0 || split >= 100)) {
        errors.push(`${this.id}: invalid thruster split for pose ${pose}`)
      }
    }
    for (const [key, text] of Object.entries(this.dialogue)) {
      if (!text.trim()) errors.push(`${this.id}: empty dialogue ${key}`)
    }
    if (this.tips) {
      if (!this.tips.greeting.trim() || !this.tips.entries.length || this.tips.entries.some((tip) => !tip.trim())) {
        errors.push(`${this.id}: tips require a greeting and non-empty entries`)
      }
      if (this.tips.pose !== undefined && !Object.hasOwn(this.portraits, this.tips.pose)) errors.push(`${this.id}: unknown tips pose ${this.tips.pose}`)
    }
    return errors
  }
}
