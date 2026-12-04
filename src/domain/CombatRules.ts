import type { CombatStyle } from './Enemy'

export type CombatMatchup = 'advantage' | 'neutral' | 'disadvantage'
export const combatSkillIds = { melee: 'close_quarters', ballistic: 'ballistics', tech: 'tech_warfare' } as const

export class CombatRules {
  static readonly beats = { melee: 'ballistic', ballistic: 'tech', tech: 'melee' } as const
  static readonly legend = 'Melee beats Ballistic. Ballistic beats Tech. Tech beats Melee.'
  static readonly criticalChance = 0.1

  static counterStyle(target: CombatStyle): CombatStyle {
    return this.beats[this.beats[target]]
  }

  static matchup(attacker: CombatStyle, target: CombatStyle): CombatMatchup {
    return this.beats[attacker] === target ? 'advantage' : this.beats[target] === attacker ? 'disadvantage' : 'neutral'
  }

  static powerMultiplier(matchup: CombatMatchup): number {
    return matchup === 'advantage' ? 1.15 : matchup === 'disadvantage' ? 0.9 : 1
  }

  static hitChance(baseAccuracy: number, attackRating: number, defenceRating: number, matchup: CombatMatchup): number {
    const counter = matchup === 'advantage' ? 1.1 : matchup === 'disadvantage' ? 0.9 : 1
    return Math.max(0.05, Math.min(0.95, baseAccuracy * attackRating / (attackRating + defenceRating) * counter))
  }

  static effectiveArmour(armour: number, penetrationPercent: number): number {
    return armour > 0 ? armour * (1 - penetrationPercent / 100) : armour
  }

  static damage(rawPower: number, multiplier: number, armour: number, resistance: number, critical: boolean): number {
    return Math.max(0, Math.floor((rawPower * multiplier * (critical ? 2 : 1) - armour) * (1 - resistance)))
  }

  static expectedDamage(minimum: number, maximum: number, multiplier: number, armour: number, resistance: number): number {
    let sum = 0
    for (let power = minimum; power <= maximum; power++) {
      sum += this.damage(power, multiplier, armour, resistance, false) * (1 - this.criticalChance) +
        this.damage(power, multiplier, armour, resistance, true) * this.criticalChance
    }
    return sum / (maximum - minimum + 1)
  }
}
