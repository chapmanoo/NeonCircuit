import { CombatActivityDefinition } from '../domain/CombatActivity'
import { ContentRegistry } from '../domain/ContentRegistry'
import { EnemyDefinition } from '../domain/Enemy'
import type { CombatStyle } from '../domain/Enemy'
import { progressionLevels, progressionDistricts } from './progressionContent'
import { skills } from './skills'
import { CombatRules, combatSkillIds } from '../domain/CombatRules'

const levels = progressionLevels
const styles: CombatStyle[] = ['melee', 'ballistic', 'tech']
const opponents = {
  melee: ['Scrap Brawler', 'Foundry Enforcer', 'Neon Duelist', 'Sprawl Raider', 'Corporate Juggernaut', 'Mutant Sentinel', 'Rogue Automaton', 'Citadel Warden'],
  ballistic: ['Scavenger Lookout', 'Factory Gunner', 'Syndicate Marksman', 'Gang Sharpshooter', 'Corporate Sniper', 'Biotech Hunter', 'Grid Stalker', 'Citadel Commander'],
  tech: ['Service Drone', 'Sentry Turret', 'Security Hacker', 'Signal Disruptor', 'Corporate Firewall', 'Neural Experiment', 'Rogue Intelligence', 'Executive Defence Core'],
}
export const enemyRegistry = new ContentRegistry(levels.flatMap((level, tier) =>
  [...styles.map((style) => new EnemyDefinition(
    `enemy_${style}_t${tier}`, opponents[style][tier],
    `A ${style} fighter holding turf in the ${progressionDistricts[tier]}. Fights with ${style === 'melee' ? 'blades and fists' : style === 'ballistic' ? 'guns' : 'tech weapons'}.`,
    { maximumHealth: 18 + 16 * tier + (tier >= 3 ? tier * tier * 12 : 0),
      minimumDamage: 1 + tier + (tier >= 3 ? tier * 3 : 0), maximumDamage: 4 + 3 * tier + (tier >= 3 ? tier * tier * 2 : 0),
      accuracy: 0.7 + tier * 0.025, evasion: 0.05 + tier * 0.015, attackIntervalMs: 3000 },
    style,
    { requiredLevel: levels[tier], experienceMultiplier: 1 + tier * 0.2,
      armourPiercingPercent: tier >= 4 ? 25 : 0,
      defenceRatings: Object.fromEntries(styles.map((damageType) => [damageType,
        (12 + level * 0.8) * (damageType === style ? 1.8 : CombatRules.beats[damageType] === style ? 0.35 : 1)])),
      armour: Object.fromEntries(styles.map((damageType) => [damageType,
        damageType === style ? 3 + tier * 4 : CombatRules.beats[damageType] === style ? -(1 + tier) : 1 + tier * 2])),
      resistances: tier >= 3 ? { [style]: 0.6, [style === 'melee' ? 'tech' : style === 'ballistic' ? 'melee' : 'ballistic']: 0.05 } : {} },
  )), new EnemyDefinition(`enemy_bulwark_t${tier}`, `Ballistic Bulwark (${progressionDistricts[tier]})`,
    'A walking gun platform bolted into heavy plating. Its melee defence is weak, so heavy blade strikes land; light hits bounce off the armour.',
    { maximumHealth: 30 + 22 * tier + (tier >= 3 ? tier * tier * 12 : 0), minimumDamage: 1 + tier,
      maximumDamage: 4 + 3 * tier + (tier >= 3 ? tier * tier * 2 : 0), accuracy: 0.7 + tier * 0.025,
      evasion: 0.05 + tier * 0.015, attackIntervalMs: 3500 },
    'ballistic', { requiredLevel: level, experienceMultiplier: 1 + tier * 0.2, armourPiercingPercent: tier >= 4 ? 25 : 0,
      defenceRatings: { melee: (12 + level * 0.8) * 0.35, ballistic: (12 + level * 0.8) * 1.8, tech: (12 + level * 0.8) * 2.2 },
      armour: { melee: 8 + tier * 6, ballistic: 10 + tier * 8, tech: 10 + tier * 10 },
      resistances: tier >= 3 ? { ballistic: 0.6, melee: 0.05 } : {} })],
))

const tracks: readonly { skill: string; style: CombatStyle; opponent: CombatStyle }[] = [
  { skill: 'close_quarters', style: 'melee', opponent: 'ballistic' },
  { skill: 'ballistics', style: 'ballistic', opponent: 'tech' },
  { skill: 'tech_warfare', style: 'tech', opponent: 'melee' },
  { skill: 'defence', style: 'melee', opponent: 'melee' },
  { skill: 'vitality', style: 'melee', opponent: 'tech' },
]

export const combatActivities = tracks.flatMap(({ skill, style, opponent }) =>
  levels.map((level, tier) => new CombatActivityDefinition(
    `combat_${skill}_t${tier}`, `${skills[skill].name} - ${opponents[opponent][tier]}`,
    `Sharpen your ${skills[skill].name} against ${opponents[opponent][tier]} on ${progressionDistricts[tier]} turf.`, skill, level, 2500,
    12 + tier * 16 + tier * tier * 8, 3 + tier, [{ itemId: 'scrap_metal', quantity: 1 }, { itemId: `intel_t${tier}`, quantity: 1 }],
    `enemy_${opponent}_t${tier}`, style,
    { slots: tier > 0 || style !== 'melee' ? ['weapon'] : [],
      items: style === 'ballistic' ? [{ itemId: `ammo_t${tier}`, quantity: 1 }]
        : style === 'tech' ? [{ itemId: `energy_t${tier}`, quantity: 1 }] : [] },
  )),
)

export const encounterActivities = enemyRegistry.all().map((enemy) => new CombatActivityDefinition(
  `battle_${enemy.id}`, enemy.name, enemy.description, 'close_quarters', enemy.profile.requiredLevel ?? 1,
  2500, 0, 3, [{ itemId: 'scrap_metal', quantity: 1 },
    { itemId: `intel_t${levels.findIndex((level) => level === (enemy.profile.requiredLevel ?? 1))}`, quantity: 1 }],
  enemy.id, 'melee', {}, true, combatSkillIds[CombatRules.counterStyle(enemy.style)],
))
