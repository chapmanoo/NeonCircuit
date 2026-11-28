import { ContentRegistry } from '../domain/ContentRegistry'
import { NpcDefinition } from '../domain/NpcDefinition'
import welcome from '../assets/lumen_8.png'
import pointing from '../assets/lumen_8_pointing.png'
import scanning from '../assets/lumen_8_scanning.png'
import handoff from '../assets/lumen_8_handoff.png'

export const lumen8 = new NpcDefinition({
  id: 'lumen_8',
  name: 'LUMEN-8',
  description: 'A hovering guidance android with headlight eyes and a precise, helpful voice.',
  role: 'GUIDANCE DRONE',
  defaultPose: 'welcome',
  portraits: {
    welcome: { src: welcome, motion: 'hover', thrusterSplitPercent: 83 },
    pointing: { src: pointing, motion: 'hover', thrusterSplitPercent: 83 },
    scanning: { src: scanning, motion: 'hover', thrusterSplitPercent: 83 },
    handoff: { src: handoff, motion: 'hover', thrusterSplitPercent: 83 },
  },
  dialogue: {
    introTitle: 'Operator detected. Guidance online.',
    intro: 'Unit designation: LUMEN-8. Guidance protocol active. I will provide one instruction at a time. Follow the highlighted controls to complete your first contracts.',
    skippedTitle: 'Guidance link available.',
    skipped: 'Tutorial bypass confirmed. My knowledge index contains recipes, activities and advice. I have the information you need to proceed. Open LUMEN-8 in your navigation for reference entries and tips. Assistance remains available.',
    completeTitle: 'Onboarding complete.',
    complete: 'Equipment check: multitool equipped. Initial guidance complete. Open LUMEN-8 in your navigation for recipes, activities and tips. I remain available for assistance.',
    navigation: 'Next action: click the highlighted contracts tab. Your contract instructions are listed there.',
    contract: 'Next action: click the highlighted contract lead. Objective: {objective}.',
    equipment: 'Equipment check: multitool not equipped. Click SLOT IN on the highlighted multitool to activate it.',
    waiting: 'Activity status: running. Current objective: {objective} ({progress}/{target}). Wait for this milestone to complete. Monitoring continues. I will resume guidance when this task is complete.',
    activity: 'Next action: click JACK IN on the highlighted gig. The activity repeats automatically. I will notify you when this milestone is complete.',
    paused: 'LUMEN-8: monitoring activity. Resume guide',
    standby: 'Minimize Guidance',
    begin: 'Begin first shift',
    connect: 'Keep LUMEN-8 on call',
    knowledgeGreeting: 'Knowledge uplink established. Recipes, activities and advice are available. Select a category or search for an entry. Request a tip for additional guidance.',
    itemLookup: 'Ask LUMEN-8 about this',
    supplyTitle: 'Restock {item}',
    skillsNavigation: 'Next action: click the highlighted skills tab. Open {skill} to reach {activity}.',
    skillSelection: 'Next action: select the highlighted {skill} skill. Then locate {activity}.',
    supplyActivity: 'Input check: more {item} required. Click JACK IN on the highlighted {activity}. Required stock: {target} {item}. I will direct you back to {goal} when supplies are ready.',
    supplyWaiting: 'Supply status: running. Stock: {progress}/{target} {item}. Wait for the required stock. Monitoring continues. I will resume guidance when supplies are ready for {goal}.',
    supplyBlocked: 'Supply check: {reason}',
    replayButton: 'Replay tutorial',
    replayDescription: 'Replay introductory guidance at any time. Practice uses normal activity costs; your save is not reset and completed contract rewards are not repeated.',
    replayTitle: 'Guidance replay online.',
    replayIntro: 'Replay request confirmed. I will track new practice milestones separately from your contract history. Follow the highlighted controls. Normal activity costs apply; completed contract rewards will not repeat.',
    replayBegin: 'Begin replay',
    replayCompleteTitle: 'Guidance replay complete.',
    replayComplete: 'Practice sequence complete. Your existing contract history has been preserved. Completed contract rewards were not repeated. I remain available for assistance.',
    equipmentNavigation: 'Next action: click the highlighted equipment tab to practice slotting your multitool.',
    equipmentRehearsal: 'Equipment check: multitool already equipped. Click the highlighted button to clear its slot, then click SLOT IN on your multitool.',
    factionUnlockTitle: 'Faction attention detected.',
    factionUnlock: 'The {faction} faction has noticed your operator. Reputation, timed offers and accepted item contracts are now available.',
    factionBegin: 'Show me',
    factionNavigationTitle: 'Faction network online.',
    factionNavigation: 'Next action: select the highlighted factions tab. I will explain the reputation board there.',
    factionGuideTitle: 'Reputation briefing.',
    factionGuide: 'Review your reputation and available offers here. Offers expire if not accepted; accepted contracts have no completion deadline. Deliver goods for PLS and reputation. Each faction has its own turn-in limit and reset; higher tiers unlock more contracts and shorter cycles.',
    factionGuideDone: 'Finish guidance',
  },
  tips: {
    pose: 'pointing',
    greeting: 'Assistance request received. Recommendation follows.',
    entries: [
      'Production advisory: recipes repeat automatically. Check the inputs per action. Stop your gig once you have enough for the next contract.',
      'Equipment advisory: stored tools provide no bonuses. Slot your tool in on the Equipment page to activate its bonuses.',
      'Material lookup: locate the item in my knowledge index. Check Sources to find it and Used in to identify its recipes.',
      'Supply advisory: depleted crafting inputs trigger a switch to Crypto-mining. Restock, then manually restart the recipe. Automatic restart is not available.',
      'Contract record: acquired materials remain counted toward your milestones. Spending an ingredient does not erase recorded progress.',
    ],
  },
})

export const npcRegistry = new ContentRegistry<NpcDefinition>([lumen8])
