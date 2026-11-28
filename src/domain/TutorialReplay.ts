import { onboardingQuestIds, questRegistry } from '../content/quests'
import { itemRegistry } from '../content/items'
import type { PlayerState, TutorialReplayState } from '../engine/types'

const objectives = onboardingQuestIds.flatMap((id) => {
  const quest = questRegistry.get(id)!
  return quest.objectives.map((objective) => ({ quest, objective }))
})

export class TutorialReplay {
  private readonly state: PlayerState

  constructor(state: PlayerState) { this.state = state }

  static restore(saved: TutorialReplayState): TutorialReplayState {
    const record = (value: unknown): value is Record<string, unknown> =>
      typeof value === 'object' && value !== null && !Array.isArray(value)
    if (!record(saved) || !Number.isSafeInteger(saved.objectiveIndex) ||
      saved.objectiveIndex < 0 || saved.objectiveIndex > objectives.length ||
      typeof saved.equipmentConfirmed !== 'boolean' || !record(saved.acquiredItems) ||
      Object.entries(saved.acquiredItems).some(([id, count]) =>
        !itemRegistry.has(id) || typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0)) {
      throw new Error('Invalid saved tutorial replay')
    }
    return { ...saved, acquiredItems: { ...saved.acquiredItems } }
  }

  start(): void {
    this.state.tutorial = {
      ...this.state.tutorial,
      stage: 0,
      fieldGuideUnlocked: true,
      replay: this.baseline(0),
    }
  }

  begin(): void {
    const tutorial = this.state.tutorial
    if (tutorial?.stage !== 0 || !tutorial.replay) return
    this.state.tutorial = { ...tutorial, replay: this.baseline(tutorial.replay.objectiveIndex) }
  }

  private baseline(objectiveIndex: number): TutorialReplayState {
    return { objectiveIndex, acquiredItems: { ...this.state.questProgress?.acquiredItems }, equipmentConfirmed: false }
  }

  current() {
    const replay = this.state.tutorial?.replay
    return replay ? objectives[replay.objectiveIndex] : undefined
  }

  progress(): number {
    const replay = this.state.tutorial?.replay
    const entry = this.current()
    if (!replay || !entry) return 0
    const objective = entry.objective
    if (objective.kind === 'equip') return replay.equipmentConfirmed ? objective.target : 0
    if (objective.kind !== 'acquire') throw new Error(`Unsupported replay objective: ${objective.id}`)
    return Math.min(objective.target, objective.itemIds.reduce((total, id) => total +
      Math.max(0, (this.state.questProgress?.acquiredItems[id] ?? 0) - (replay.acquiredItems[id] ?? 0)), 0))
  }

  advance(): boolean {
    const tutorial = this.state.tutorial
    const replay = tutorial?.replay
    const entry = this.current()
    if (!tutorial || !replay || !entry || this.progress() < entry.objective.target) return false
    this.state.tutorial = {
      ...tutorial,
      replay: this.baseline(replay.objectiveIndex + 1),
    }
    return true
  }

  confirmEquipment(itemId: string): void {
    const tutorial = this.state.tutorial
    const entry = this.current()
    if (!tutorial?.replay || entry?.objective.kind !== 'equip' ||
      entry.objective.itemId !== itemId || this.state.equipment?.[entry.objective.slot] !== itemId) return
    this.state.tutorial = { ...tutorial, replay: { ...tutorial.replay, equipmentConfirmed: true } }
  }
}
