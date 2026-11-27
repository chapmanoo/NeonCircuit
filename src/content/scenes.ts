import { ActionScene } from '../domain/ActionScene'
import type { SceneEffect, SceneSetting } from '../domain/ActionScene'
import { ActionSceneDirector, combatSceneId, idleSceneId, skillSceneId } from '../domain/ActionSceneDirector'
import { CombatSimulation } from '../domain/CombatSimulation'
import { ContentRegistry } from '../domain/ContentRegistry'
import type { CombatStyle } from '../domain/Enemy'
import { PixelAnimation } from '../domain/PixelAnimation'
import { operatorFrames, operatorPalette } from './operatorSprites'
import type { OperatorMotion } from './operatorSprites'

interface SceneArtwork { readonly motion: OperatorMotion; readonly verb: string; readonly effect: SceneEffect; readonly setting: SceneSetting }

const frameDurations: Partial<Record<OperatorMotion, number>> = { idle: 320, type: 160, sneak: 280, shoot: 180 }
export const animationRegistry = new ContentRegistry<PixelAnimation>(
  (Object.keys(operatorFrames) as OperatorMotion[]).map((motion) =>
    new PixelAnimation(`operator:${motion}`, `Operator ${motion}`, operatorFrames[motion], operatorPalette, frameDurations[motion] ?? 240)),
)

const skillScenes: Record<string, SceneArtwork> = {
  scavenging: { motion: 'rummage', verb: 'sifting through salvage', effect: 'dust', setting: 'street' },
  crypto_mining: { motion: 'type', verb: 'validating blocks', effect: 'coins', setting: 'netspace' },
  refining: { motion: 'hammer', verb: 'working the smelter', effect: 'sparks', setting: 'foundry' },
  electronics: { motion: 'solder', verb: 'soldering circuits', effect: 'sparks', setting: 'lab' },
  fabrication: { motion: 'hammer', verb: 'fabricating parts', effect: 'sparks', setting: 'foundry' },
  extraction: { motion: 'swing', verb: 'breaking ore', effect: 'dust', setting: 'foundry' },
  data_mining: { motion: 'type', verb: 'scraping data streams', effect: 'code', setting: 'netspace' },
  biocultivation: { motion: 'brew', verb: 'tending cultures', effect: 'bubbles', setting: 'lab' },
  procurement: { motion: 'trade', verb: 'haggling with suppliers', effect: 'coins', setting: 'market' },
  cybernetics: { motion: 'solder', verb: 'calibrating implants', effect: 'sparks', setting: 'lab' },
  pharmacology: { motion: 'brew', verb: 'mixing compounds', effect: 'bubbles', setting: 'lab' },
  programming: { motion: 'type', verb: 'compiling code', effect: 'code', setting: 'netspace' },
  robotics: { motion: 'solder', verb: 'assembling drones', effect: 'sparks', setting: 'foundry' },
  hacking: { motion: 'type', verb: 'breaching ICE', effect: 'code', setting: 'netspace' },
  infiltration: { motion: 'sneak', verb: 'slipping past security', effect: 'scan', setting: 'street' },
  streetwise: { motion: 'trade', verb: 'working contacts', effect: 'coins', setting: 'market' },
  operations: { motion: 'type', verb: 'running operations', effect: 'code', setting: 'market' },
  defence: { motion: 'idle', verb: 'bracing for impact', effect: 'none', setting: 'arena' },
  vitality: { motion: 'idle', verb: 'recovering stamina', effect: 'none', setting: 'arena' },
}
const combatScenes: Record<CombatStyle, SceneArtwork> = {
  melee: { motion: 'slash', verb: 'fighting up close', effect: 'slash', setting: 'arena' },
  ballistic: { motion: 'shoot', verb: 'trading fire', effect: 'tracer', setting: 'arena' },
  tech: { motion: 'cast', verb: 'unleashing tech attacks', effect: 'bolt', setting: 'arena' },
}

function create(id: string, name: string, artwork: SceneArtwork): ActionScene {
  const animation = animationRegistry.get(`operator:${artwork.motion}`)
  if (!animation) throw new Error(`Missing operator animation: ${artwork.motion}`)
  return new ActionScene(id, name, artwork.verb, animation, artwork.effect, artwork.setting)
}

export const sceneRegistry = new ContentRegistry<ActionScene>([
  create(idleSceneId, 'Idle', { motion: 'idle', verb: 'waiting for a job', effect: 'none', setting: 'street' }),
  ...Object.entries(skillScenes).map(([skillId, artwork]) => create(skillSceneId(skillId), skillId, artwork)),
  ...(Object.entries(combatScenes) as [CombatStyle, SceneArtwork][]).map(([style, artwork]) => create(combatSceneId(style), `${style} combat`, artwork)),
])

const combat = new CombatSimulation()
export const sceneDirector = new ActionSceneDirector(sceneRegistry, (state) => combat.style(state))
