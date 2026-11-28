import { activities } from '../../content/activities'
import { skills } from '../../content/skills'
import { experienceRequired } from '../../engine/progression'
import type { PlayerState } from '../../engine/types'

interface SkillProgressionPanelProps {
  state: PlayerState
  skillId: string
}

export function SkillProgressionPanel({ state, skillId }: SkillProgressionPanelProps) {
  const definition = skills[skillId]
  const skill = state.skills[skillId]
  const entries = Object.values(activities).filter((activity) => activity.skillId === skillId)
    .sort((left, right) => left.requiredLevel - right.requiredLevel)
  const nextLevel = entries.find((activity) => activity.requiredLevel > skill.level)?.requiredLevel
  const next = entries.filter((activity) => activity.requiredLevel === nextLevel)
  const atMaximum = skill.level >= definition.maximumLevel
  const percent = atMaximum ? 100 : Math.min(100, skill.experience / experienceRequired(skill.level) * 100)
  return (
    <section className="progression-panel" aria-label={`${definition.name} progression`}>
      <div className="section-heading">
        <h2>{definition.name} · Level {skill.level}/{definition.maximumLevel}</h2>
        <span>{entries.filter((activity) => activity.requiredLevel <= skill.level).length}/{entries.length} UNLOCKED</span>
      </div>
      <div className="progress-track"><div style={{ width: `${percent}%` }} /></div>
      <p>{atMaximum ? 'Peak calibration reached. New XP now adds to total skill mastery; fabricate endgame chrome and keep building muscle memory.' :
        `${skill.experience.toLocaleString()} / ${experienceRequired(skill.level).toLocaleString()} XP to level ${skill.level + 1}`}</p>
      {nextLevel && <p><strong>Next node opens at level {nextLevel}:</strong> {next.slice(0, 3).map((activity) => activity.name).join(', ')}
        {next.length > 3 && ` and ${next.length - 3} more`}</p>}
      <p className="skill-description">Scrounge raw goods, work them into upgrades, then slot in the new chrome.
        {' '}Muscle memory on a gig cuts its action time by 2% per 300 muscle memory XP, up to 10% (Crypto-mining excluded).</p>
    </section>
  )
}
