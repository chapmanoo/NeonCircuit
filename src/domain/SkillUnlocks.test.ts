import { describe, expect, it } from 'vitest'
import { createInitialState } from '../engine/progression'
import { QuestJournal } from './QuestJournal'
import { SkillUnlocks, stopLockedActivity } from './SkillUnlocks'

describe('contract skill unlocks', () => {
  it('reveals the opening skills in objective order, including after skipping guidance', () => {
    const state = createInitialState(0)
    const journal = new QuestJournal(state)
    const unlocks = new SkillUnlocks(state)
    expect(SkillUnlocks.validate()).toEqual([])
    expect(unlocks.isUnlocked('scavenging')).toBe(true)
    expect(unlocks.isUnlocked('refining')).toBe(false)
    expect(unlocks.isUnlocked('electronics')).toBe(false)
    state.tutorial = { stage: 5, fieldGuideUnlocked: true }
    expect(unlocks.isUnlocked('fabrication')).toBe(false)

    journal.acquire('scrap_metal', 24)
    journal.update()
    expect(unlocks.isUnlocked('refining')).toBe(true)
    expect(unlocks.isUnlocked('crypto_mining')).toBe(true)
    expect(unlocks.isUnlocked('electronics')).toBe(false)
    journal.acquire('alloy_ingot', 3)
    journal.update()
    expect(unlocks.isUnlocked('electronics')).toBe(false)
    journal.acquire('wire_bundle', 2)
    journal.update()
    expect(unlocks.isUnlocked('electronics')).toBe(true)
    expect(unlocks.isUnlocked('fabrication')).toBe(false)
    journal.acquire('circuit', 1)
    journal.update()
    expect(unlocks.isUnlocked('fabrication')).toBe(true)
    expect(unlocks.requirement('electronics')).toContain('Recover Copper Wire')
  })

  it('stops only locked active gigs without changing accumulated skill progress', () => {
    const state = createInitialState(0)
    state.skills.hacking.level = 10
    state.activeActivityId = 'hack_network_t0'
    state.activityProgressMs = 500
    expect(stopLockedActivity(state)).toContain('Reach Open Channel on the contract board')
    expect(state.activeActivityId).toBeNull()
    expect(state.activityProgressMs).toBe(0)
    expect(state.skills.hacking.level).toBe(10)
    state.activeActivityId = 'abandoned_alleyways'
    state.activityProgressMs = 500
    expect(stopLockedActivity(state)).toBeNull()
    expect(state.activityProgressMs).toBe(500)
  })

  it('clears a locked combat encounter but preserves operator health and equipment', () => {
    const state = createInitialState(0)
    state.activeActivityId = 'battle_enemy_tech_t0'
    state.equipment!.weapon = 'weapon_ballistic_t0'
    state.activityProgressMs = 500
    state.combat!.health = 43
    state.combat!.activityId = state.activeActivityId
    state.combat!.enemyId = 'enemy_tech_t0'
    state.combat!.enemyHealth = 10
    state.combat!.enemyAttackProgressMs = 100
    expect(stopLockedActivity(state)).toContain('Ballistics')
    expect(state.combat).toMatchObject({ health: 43, enemyId: null, enemyHealth: 0, enemyAttackProgressMs: 0, activityId: null })
    expect(state.equipment!.weapon).toBe('weapon_ballistic_t0')
  })

  it('checks both target and equipped-weapon skill unlocks for saved encounters', () => {
    const state = createInitialState(0)
    state.questProgress!.completedIds.push('armour_up')
    state.equipment!.weapon = 'weapon_melee_t0'
    state.activeActivityId = 'battle_enemy_tech_t0'
    expect(stopLockedActivity(state)).toBeNull()

    state.questProgress!.completedIds = ['combat_ready']
    state.activeActivityId = 'battle_enemy_tech_t0'
    expect(stopLockedActivity(state)).toContain('Ballistics')
    expect(state.activeActivityId).toBeNull()

    state.questProgress!.completedIds = ['ballistic_blueprint']
    state.activeActivityId = 'battle_enemy_tech_t0'
    expect(stopLockedActivity(state)).toContain('Close Quarters')
    expect(state.activeActivityId).toBeNull()
  })
})
