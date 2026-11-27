import { PixelCanvas } from '../domain/PixelCanvas'
import type { PixelPalette } from '../domain/PixelCanvas'

type Sprite = readonly string[]
type Layer = readonly [Sprite, number, number]

/** Operator palette: shares the outline/shadow/material/highlight/accent letters used by item icons. */
export const operatorPalette: PixelPalette = {
  o: '#0b1018', s: '#22374a', m: '#335d78', l: '#a9e4ef', a: '#64dbe8', k: '#c98b6b',
  x: '#2a3442', p: '#d5689c', g: '#9fb0bb', w: '#8a5a3a', y: '#ffd36e', e: '#7fe0a0', r: '#66717c', d: '#3d4751',
}

const head: Sprite = ['..ooooo.', '.ommmmlo', 'ommmmmmo', 'omsaaaao', 'omskkkko', '.oossoo.']
const blink: Sprite = ['..ooooo.', '.ommmmlo', 'ommmmmmo', 'omssssso', 'omskkkko', '.oossoo.']
const torso: Sprite = ['ossmmmmo', 'osmmpmmo', 'osmmpmmo', 'osmmpmmo', 'osmmmmmo', '.oxxxxo.']
const legs: Sprite = ['.oxo.oxo', '.oxo.oxo', '.oxo.oxo', '.ooo.oooo']
const crouchLegs: Sprite = ['oxxxxxxo', 'oxo..oxoo', 'ooo..oooo']
const crouchStride: Sprite = ['oxxxxxxo', '.oxooxo.', '.ooooooo']

const armDown: Sprite = ['ooo', 'omo', 'omo', 'omo', 'oko', '.o.']
const armForward: Sprite = ['ooo...', 'ommooo', 'ommmko', 'oooooo']
const armUp: Sprite = ['....oo', '...oko', '..omo.', '.omo..', 'omo...', 'oo....']
const armLow: Sprite = ['oo....', 'omo...', '.omo..', '..omo.', '...oko', '....o.']
const armType: Sprite = ['ooo..', 'ommoo', 'ommko', 'ooooo']

const rock: Sprite = ['.rr.', 'rlrd', 'rrdd']
const anvil: Sprite = ['lgggg', 'dgggd', '..g..', '.rrr.', 'ddddd']
const bench: Sprite = ['.eye.', 'wwwww', '.w.w.', '.w.w.']
const glowingBench: Sprite = ['.eae.', 'wwwww', '.w.w.', '.w.w.']
const debris: Sprite = ['..gw.', '.rgrw', 'drgrdd']
const flask: Sprite = ['.g.', 'glg', 'geg', 'ggg']
const shakenFlask: Sprite = ['.g.', 'geg', 'glg', 'ggg']
const terminal = (screen: readonly [string, string, string]): Sprite =>
  ['dddd', `d${screen[0]}d`, `d${screen[1]}d`, `d${screen[2]}d`, 'dddd', '.dd.', 'gggg', '.dd.', '.dd.', '.dd.', '.dd.', '.dd.', '.dd.', 'rrrr']

interface Pose { readonly crouch?: boolean; readonly bob?: number; readonly blink?: boolean; readonly stride?: boolean }

/** Builds one 16x16 operator frame from the shared body plus pose-specific layers. */
function operator(pose: Pose, ...layers: Layer[]): string[] {
  const lift = (pose.crouch ? 3 : 0) + (pose.bob ?? 0)
  const canvas = new PixelCanvas(16, 16)
  if (!pose.crouch) canvas.stamp(legs, 3, 12)
  canvas.stamp(pose.blink ? blink : head, 3, lift).stamp(torso, 3, 6 + lift)
  if (pose.crouch) canvas.stamp(pose.stride ? crouchStride : crouchLegs, 3, 13)
  layers.forEach(([sprite, x, y]) => canvas.stamp(sprite, x, y + (pose.crouch && x >= 8 && sprite !== rock && sprite !== debris ? 3 : 0)))
  return canvas.rows()
}

const props = (sprite: Sprite, x: number, y: number): Layer => [sprite, x, y]

export const operatorFrames = {
  idle: [
    operator({}, [armDown, 8, 6]), operator({}, [armDown, 8, 6]),
    operator({ bob: 1 }, [armDown, 8, 7]), operator({ bob: 1 }, [armDown, 8, 7]),
    operator({}, [armDown, 8, 6]), operator({ blink: true }, [armDown, 8, 6]),
  ],
  rummage: [
    operator({ crouch: true }, props(debris, 11, 13), [armLow, 8, 6]),
    operator({ crouch: true }, props(debris, 11, 13), [armForward, 8, 6], [['g'], 13, 8]),
    operator({ crouch: true }, props(debris, 10, 13), [armLow, 8, 6]),
  ],
  swing: [
    operator({}, props(rock, 12, 13), [armUp, 8, 2], [['.gg.', 'g.wg', '.w..'], 12, 0]),
    operator({}, props(rock, 12, 13), [armForward, 8, 6], [['..g', '..g', 'wwg', '..g'], 13, 6]),
    operator({}, props(rock, 12, 13), [armLow, 8, 6], [['.w..', '..gg', '...g'], 12, 11]),
  ],
  hammer: [
    operator({}, props(anvil, 11, 11), [armUp, 8, 2], [['.gg', '.gg', '.w.'], 12, 0]),
    operator({}, props(anvil, 11, 11), [armForward, 8, 5], [['.gg', '.gg', 'w..'], 12, 4]),
    operator({}, props(anvil, 11, 11), [armForward, 8, 6], [['.w.', '.gg'], 12, 9]),
  ],
  solder: [
    operator({}, props(bench, 11, 12), [armForward, 8, 7], [['g', 'y'], 13, 10]),
    operator({}, props(glowingBench, 11, 12), [armForward, 8, 7], [['g', 'a'], 13, 10]),
    operator({}, props(bench, 11, 12), [armForward, 8, 6], [['g', 'g'], 13, 9]),
  ],
  type: [
    operator({}, props(terminal(['ea', 'ae', 'ee']), 12, 2), [armType, 8, 6]),
    operator({}, props(terminal(['ae', 'ee', 'ea']), 12, 2), [armType, 8, 7]),
    operator({}, props(terminal(['ee', 'ea', 'ae']), 12, 2), [armType, 8, 6]),
    operator({ bob: 1 }, props(terminal(['ea', 'ee', 'ee']), 12, 2), [armType, 8, 7]),
  ],
  brew: [
    operator({}, [armForward, 8, 6], [flask, 12, 4]),
    operator({}, [armForward, 8, 5], [shakenFlask, 12, 3]),
    operator({ bob: 1 }, [armForward, 8, 6], [shakenFlask, 12, 4]),
  ],
  sneak: [
    operator({ crouch: true }, [armForward, 8, 6]),
    operator({ crouch: true, stride: true, bob: -1 }, [armForward, 8, 5]),
  ],
  trade: [
    operator({}, [armDown, 8, 6]),
    operator({}, [armForward, 8, 6], [['y'], 13, 8]),
    operator({}, [armForward, 8, 5], [['yy', 'yy'], 13, 6]),
  ],
  slash: [
    operator({}, [armUp, 8, 2], [['..l', '.l.', 'p..'], 13, 0]),
    operator({}, [armForward, 8, 6], [['p..', 'plll', 'p..'], 13, 7]),
    operator({}, [armLow, 8, 6], [['l..', '.l.', '..l'], 13, 11]),
  ],
  shoot: [
    operator({}, [armForward, 8, 6], [['.gg.', '.go.'], 12, 7]),
    operator({}, [armForward, 8, 6], [['.ggy', '.goy'], 12, 7], [['y'], 15, 6]),
    operator({}, [armForward, 8, 5], [['.gg.', '.go.'], 12, 6]),
  ],
  cast: [
    operator({}, [armForward, 8, 6], [['p.a'], 12, 8]),
    operator({}, [armForward, 8, 6], [['..a.', 'paay', '..a.'], 12, 7]),
    operator({ bob: 1 }, [armForward, 8, 6], [['pyyy'], 12, 8]),
  ],
} satisfies Record<string, string[][]>

export type OperatorMotion = keyof typeof operatorFrames
