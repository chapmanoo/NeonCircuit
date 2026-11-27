import type { ActionScene } from './ActionScene'
import type { ActivityDefinition } from './Activity'
import { CombatActivityDefinition } from './CombatActivity'
import type { ContentRegistry } from './ContentRegistry'
import type { CombatStyle } from './Enemy'
import type { PlayerState } from '../engine/types'

export const idleSceneId = 'idle'
export const skillSceneId = (skillId: string) => `skill:${skillId}`
export const combatSceneId = (style: CombatStyle) => `combat:${style}`

/** Chooses the scene for whatever the operator is currently doing. */
export class ActionSceneDirector {
  private readonly scenes: ContentRegistry<ActionScene>
  private readonly combatStyle: (state: PlayerState) => CombatStyle

  constructor(scenes: ContentRegistry<ActionScene>, combatStyle: (state: PlayerState) => CombatStyle) {
    this.scenes = scenes
    this.combatStyle = combatStyle
  }

  resolve(activity: ActivityDefinition | null, state: PlayerState): ActionScene {
    const id = !activity ? idleSceneId :
      activity instanceof CombatActivityDefinition ? combatSceneId(this.combatStyle(state)) : skillSceneId(activity.skillId)
    const scene = this.scenes.get(id)
    if (!scene) throw new Error(`Missing action scene: ${id}`)
    return scene
  }
}
