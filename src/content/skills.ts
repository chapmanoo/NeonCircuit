import { SkillDefinition } from '../domain/Skill'
import { ContentRegistry } from '../domain/ContentRegistry'

export const skillRegistry = new ContentRegistry<SkillDefinition>([
  new SkillDefinition('scavenging', 'Scavenging', 'Pick through the bones of a dead city for abandoned tech and salvage.', 'gathering'),
  new SkillDefinition('crypto_mining', 'Crypto-mining', 'Lend your deck to the mesh and validate blocks for a trickle of Pulsecoin. Free to run, even with an empty wallet. Blockchain muscle memory speeds up your other skills.', 'utility'),
  new SkillDefinition('refining', 'Refining', 'Strip copper and melt scrap down into the alloys that feed every workbench in the city.', 'production'),
  new SkillDefinition('electronics', 'Electronics', 'Solder circuits, processors and control modules out of refined salvage.', 'production'),
  new SkillDefinition('fabrication', 'Fabrication', 'Hammer alloys and electronics into weapons, armour and tools that make every other job faster.', 'production'),
  new SkillDefinition('extraction', 'Extraction', 'Crack industrial ore out of collapsed foundations and forgotten mines.', 'gathering'),
  new SkillDefinition('data_mining', 'Data Mining', 'Skim network traffic for raw data and intel worth selling.', 'gathering'),
  new SkillDefinition('biocultivation', 'Biocultivation', 'Tend vats of living cultures that end up in medkits and industry.', 'gathering'),
  new SkillDefinition('procurement', 'Procurement', 'Know where to go and who to talk to. Pay a fixed sourcing fee in a city district and your contacts find local stock, then watch the market board for expiring offers. Contacts also negotiate cheaper, longer gear leases.', 'gathering'),
  new SkillDefinition('cybernetics', 'Cybernetics', 'Build and tune the chrome that lives under your skin.', 'production'),
  new SkillDefinition('pharmacology', 'Pharmacology', 'Cook cultures into medkits and combat stims.', 'production'),
  new SkillDefinition('programming', 'Programming', 'Write the breach software your deck runs on.', 'production'),
  new SkillDefinition('robotics', 'Robotics', 'Assemble drones that run your business while you watch.', 'production'),
  new SkillDefinition('hacking', 'Hacking', 'Burn software through a cyberdeck to crack corporate networks.', 'utility'),
  new SkillDefinition('infiltration', 'Infiltration', 'Slip past security with good intel and the right implant, and walk out with restricted goods.', 'utility'),
  new SkillDefinition('streetwise', 'Streetwise', 'Run deliveries for underground contacts who pay in PLS and favours.', 'utility'),
  new SkillDefinition('operations', 'Operations', 'Keep a drone-run side business ticking over with a steady feed of supplies.', 'utility'),
  new SkillDefinition('close_quarters', 'Close Quarters', 'Blades and energy swords: get close and make it personal.', 'combat'),
  new SkillDefinition('ballistics', 'Ballistics', 'Guns and ammunition: steady, accurate fire from range.', 'combat'),
  new SkillDefinition('tech_warfare', 'Tech Warfare', 'Energy weapons that burn through armour plating.', 'combat'),
  new SkillDefinition('defence', 'Defence', 'Dodge, block and soak the hits meant to put you down.', 'combat'),
  new SkillDefinition('vitality', 'Vitality', 'Toughen your body so it can take punishment and keep going.', 'combat'),
  new SkillDefinition('automation', 'Automation', 'Wire grow-vats, server racks and leach rigs into leased installation bays. They grind for hours unattended: pay upkeep to start each cycle, then come back to collect the haul.', 'passive'),
])

export const skills = Object.fromEntries(skillRegistry.all().map((skill) => [skill.id, skill])) as Record<string, SkillDefinition>
