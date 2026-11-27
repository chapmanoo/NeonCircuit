import { ContentEntity } from './ContentEntity'
import type { PixelAnimation } from './PixelAnimation'

export const sceneEffects = ['none', 'dust', 'sparks', 'code', 'bubbles', 'coins', 'scan', 'slash', 'tracer', 'bolt'] as const
export const sceneSettings = ['street', 'foundry', 'lab', 'netspace', 'market', 'arena'] as const
export type SceneEffect = typeof sceneEffects[number]
export type SceneSetting = typeof sceneSettings[number]

/** Describes how the operator is visualised while performing a kind of activity. */
export class ActionScene extends ContentEntity {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly verb: string
  readonly animation: PixelAnimation
  readonly effect: SceneEffect
  readonly setting: SceneSetting

  constructor(id: string, name: string, verb: string, animation: PixelAnimation, effect: SceneEffect, setting: SceneSetting) {
    super()
    this.id = id
    this.name = name
    this.verb = verb
    this.description = `The operator is ${verb}.`
    this.animation = animation
    this.effect = effect
    this.setting = setting
  }

  describe(activityName?: string): string {
    return activityName ? `Operator ${this.verb}: ${activityName}` : `Operator ${this.verb}`
  }

  override validate(): string[] {
    const errors = [...super.validate(), ...this.animation.validate()]
    if (!this.verb.trim()) errors.push(`${this.id}: scene verb is required`)
    if (!sceneEffects.includes(this.effect)) errors.push(`${this.id}: unknown scene effect ${this.effect}`)
    if (!sceneSettings.includes(this.setting)) errors.push(`${this.id}: unknown scene setting ${this.setting}`)
    return errors
  }
}
