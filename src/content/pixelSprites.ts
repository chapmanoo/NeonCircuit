import { PixelCanvas } from '../domain/PixelCanvas'

const cockatielTail = [
  '.......oooo..', '.....oobbbbo.', '...oobbbbmo..', '.oobbbbmoo...', 'obbbbmoo.....', 'oooooo.......',
]
const cockatielBody = [
  '...ooooooo....', '..omlllllmoo..', '.ommbbbbmmmmo.', 'ommmmbbbmmmmmo', 'ommsmbbbbmmmmo',
  'omssmbbbbmmmmo', 'omsslbbbbbmmmo', 'omsslbbbbbmmmo', '.omslbbbbmmmo.', '..osssbbbsso..',
  '...ooooooo....', '....op.op.....', '...ooooooo....',
]
const cockatielHead = [
  '....oo........', '...ollo.......', '..ollllo......', '.olllloo......', '..olllloooo...',
  '...olllllllo..', '..ollllllllmo.', '.ollleoollllmo', 'olllloolllkko.', 'ollaaalllllko.',
  '.ollaaallllmo.', '..ollllllmoo..',
]
const cockatielFolded = new PixelCanvas(24, 24)
  .stamp(cockatielTail, 0, 15)
  .stamp(cockatielBody, 6, 10)
  .stamp([
    '..oooo..', '.ombbmo.', 'ommmbbmo', 'omssmbmo', 'omssmbmo', 'omssbbmo', '.obbbmo.', '..oooo..',
  ], 5, 13)
  .stamp(cockatielHead, 8, 2).rows()

export const pixelSprites = {
  cyberCat: new PixelCanvas(32, 32)
    .stamp([
      '..oooo..', '.olmmlo.', 'olmaaamo', 'ommooomo', 'omo..omo', 'omo..ooo', 'omo.....',
      'omo.....', 'ommo....', '.ommo...', '..ommoo.', '...ommoo', '....oooo',
    ], 0, 12)
    .stamp([
      '....oooooooooooooo......', '..oolllllllmmmmmmoo.....', '.olllllmmmmmmmmmmmmmmo..',
      'olllllmmmmmaammmmmmmmmo.', 'ommmssssmmmaammmmmmmmmo.', 'ommmssssmmmmmmmcmmmmmmo.',
      '.osssssmmmmmmmmmmmmmmo..', '..ooooooooooooooooooo...',
    ], 5, 19)
    .stamp([
      'ommmmmmmo', 'ommmmmmmo', 'ommmmmmmo', 'osmmmmmmo', 'osmmssmmo',
    ], 22, 22)
    .stamp(['ommo', 'ommo', 'olmo', 'oaao', 'oooo'], 6, 26)
    .stamp(['ommo', 'ommo', 'olmo', 'oaao', 'oooo'], 10, 26)
    .stamp(['ommo', 'ommo', 'olmo', 'oaao', 'oooo'], 22, 26)
    .stamp(['ommo', 'ommo', 'olmo', 'oaao', 'oooo'], 26, 26)
    .stamp(['.aaaa.', 'aaaaaa'], 5, 20)
    .stamp([
      '...o..........o...', '...omo......omo...', '...opmo....ompo...', '...opmmo..ommpo...',
      '...opmmmoommmpo...', '..omllllllllllmo..', '.omlllllmlllllmmo.', 'olmmmvvvvvvvvmmmlo',
      'ommvvvvvvvvvvvvmmo', 'ommvvvvvvvvvvvvmmo', 'ommvvvvvvvvvvvvmmo', 'ommvvvvvvvvvvvvmmo',
      'olmmvvvvvvvvvvmmlo', '.ommmmssssssmmmmo.', '..omllllllllllmo..', '...oooooooooooo...',
    ], 13, 7)
    .stamp(['ee', '..', 'ee'], 16, 15)
    .stamp(['.e.', 'e.e', '...'], 19, 15)
    .stamp(['.', '.', 'e'], 21, 15)
    .stamp(['.e.', 'e.e', '...'], 23, 15)
    .stamp(['ee', '..', 'ee'], 27, 15)
    .stamp(['.ccc.', 'cmmmc', 'cmemc', 'cmmmc', '.ccc.'], 11, 16).rows(),
  ferret: new PixelCanvas(32, 32)
    .stamp([
      '..oooooo..', '.ollllllo.', 'olllmmmmmo', 'ollmmssmmo', '.ommssoooo', '..omso....',
      '..ommo....', '...ommo...', '...ommmo..', '....ommmo.', '....ommmo.', '...ommmso.',
      '..ommmso..', '.ommmso...', 'ommmso....', 'ommso.....', 'osso......', 'ooo.......',
    ], 22, 7)
    .stamp([
      '....ooooooooo.....', '..oolllllllmmoo...', '.olllllllllmmmmo..', 'ollllmmmmmammmmmo.',
      'omllllmmmmammmmmo.', 'osllllmmmmammmmmo.', 'osmmmllllmmmmmmmo.', '.osmmmmmmmmmmmoo..',
      '..ommooooooommo...', '..olllo....olllo..', '..ooooo....ooooo..',
    ], 10, 20)
    .stamp(['aao', 'aao', 'aao', 'apo', 'aao', 'ooo'], 15, 22)
    .stamp([
      '..oo......oo..', '.olpo....oplo.', 'olllpooooplllo', 'ollllllllllllo', 'olllssllsslllo',
      'olllsellselllo', 'ollloolloolllo', 'ollloolloolllo', 'olllllpplllllo', '.olllloollllo.',
      '..ollllllllo..', '...oooooooo...',
    ], 1, 16)
    .stamp(['ollo', 'ollo', 'oooo'], 3, 28).rows(),
  cockatiel: cockatielFolded,
  slime: [
    '................', '................', '......oooo......', '....oolllloo....',
    '...olmllllmlo...', '..olmmllllmmlo..', '.olmmmllllmmmlo.', '.ommmmmmmmmmmmo.',
    '.ommmmmmmmmmmmo.',     '.ommooammmooamm.', '.ommoolloommmmo.', '.ommmmmmmmmmmmo.',
    '..ommmmmmmmmmo..', '...osssssssso...', '....oooooooo....', '................',
  ],
  scrap: [
    '................', '.........ooo....', '........omlo....', '..oooo..omso....',
    '..omlo..ooo.....', '..omso.....oooo.', '..ooo.....omllo.', '......ooo.omsoo.',
    '...oo.omloooo...', '..omloomsso.....', '..omsooooo..oo..', '..ooo......omlo.',
    '....oooooo.omso.', '...omllllsoooo..', '..omssssssso....', '..oooooooooo....',
  ],
  salvage: [
    '................', '...oooooooooo...', '..ollllllllllo..', '.oooooooooooooo.',
    '.omssssssssssmo.', '.omsooaaaaoosmo.', '.omsoammmaosmo.', '.omsoammmaosmo.',
    '.omsooaaaaoosmo.', '.omssssssssssmo.', '.omsssoooosssmo.', '.omsssommosssmo.',
    '.omsssoooosssmo.', '.omssssssssssmo.', '.oooooooooooooo.', '................',
  ],
  wire: [
    '................', '.....oooooo.....', '...oolllllloo...', '..olmmaaaammlo..',
    '.olmaaassaaamlo.', '.omaasoooosaamo.', '.omaso....osamo.', '.omaso....osamo.',
    '.omaso....osamo.', '.omaasoooosaamo.', '.osmaaaaaaamso.', '..osmmmmmmso....',
    '...oooooooo.....', '........ommo....', '.........ommoo..', '..........oooo..',
  ],
  chip: [
    '................', '..o.o.o.o.o.o...', '..omomomomomo...', '..ooooooooooo...',
    '.oommmmmmmmmoo..', '..omlllllllmo...', '.oomlooooolmoo..', '..omlommmolmo...',
    '.oomlommmolmoo..', '..omlooooolmo...', '.oomlllllllmoo..', '..ommmmmmmmmo...',
    '..ooooooooooo...', '..omomomomomo...', '..o.o.o.o.o.o...', '................',
  ],
  data: [
    '................', '...oooooooooo...', '..omlllllllmoo..', '..omoooooomsso..',
    '..omoaaaoomsso..', '..omoooooomsso..', '..ommmmmmmmssso.', '..ooooooooooooo.',
    '..oslllllllllso.', '..osloooollllso.', '..osloaalolllso.', '..osloooollllso.',
    '..oslllllllllso.', '..ossssssssssso.', '..ooooooooooooo.', '................',
  ],
  encrypted: [
    '................', '...oooooooooo...', '...omllllllmo...', '...omssssssmo...',
    '...omssssssmo...', '...omsoooosmo...', '...omolllloso...', '..ooooo..ooooo..',
    '..oammmaammmao..', '..oalllaalllao..', '..oalloooallao..', '..oalloaolllao..',
    '..oalloaolllao..', '..oallllllllao..', '..oooooooooooo..', '................',
  ],
  ingot: [
    '................', '................', '................', '.....oooooooo...',
    '....ollllllllo..', '...olmmmmmmmmo..', '..olmmmmmmmmoo..', '.ooooooooooomso.',
    '.ommmmmmmmoomso.', '.omssssssmoomso.', '.omssssssmoomso.', '.omssssssmoooo..',
    '.ooooooooooo....', '................', '................', '................',
  ],
  tempered: [
    '................', '................', '......oooooo....', '.....ollllllo...',
    '....olmmaammoo..', '...olmmaammso...', '..olmmaammsoo...', '.oooooooooomso..',
    '.omaaammmmoomso.', '.omsaaassmoomso.', '.omssaaasmoomso.', '.omsssaaamoooo..',
    '.ooooooooooo....', '................', '................', '................',
  ],
  circuit: [
    '................', '..oooooooooooo..', '..ommmmmmmmmmo..', '..omllmammllmo..',
    '..omlomooolmmo..', '..omlomssolamo..', '..omlomssolamo..', '..omlooooolmmo..',
    '..omllmaamllmo..', '..ommmommmammo..', '..omaoommooomo..', '..omlllmmallmo..',
    '..ommmmmmmmmmo..', '..oooooooooooo..', '...o.o.o.o.o....', '................',
  ],
  processor: [
    '................', '....o.o.o.o.....', '....momomom.....', '...oooooooooo...',
    '..oommmmmmmmoo..', '...omllllllmo...', '..oomlooooolmoo.', '...omlommmolmo..',
    '..oomlommmolmoo.', '...omlooooolmo..', '..oomllllllmoo..', '...ommmmmmmmo...',
    '...oooooooooo...', '....momomom.....', '....o.o.o.o.....', '................',
  ],
  module: [
    '................', '..oooooooooooo..', '..omllllllllmo..', '..omoaoomoommo..',
    '..omollomsommo..', '..omoooossommo..', '..ommmmmmmmmmo..', '..omoooooommmo..',
    '..omollllomamo..', '..omolsssomamo..', '..omoooooommmo..', '..ommmmaaammmo..',
    '..ommmmmmmmmmo..', '..oooooooooooo..', '...ooo..ooo.....', '................',
  ],
  tool: [
    '................', '..........oo....', '........oollo...', '.......ollloo...',
    '.......olmo.....', '.......ommoo....', '......ommmllo...', '.....ommoooo....',
    '....ommo........', '...ommo.........', '..ommo..........', '.ommo...........',
    '.olmo...........', '..oo............', '................', '................',
  ],
  soldering: [
    '................', '..oooooooo......', '..omllllmo......', '..omaaaamo...oo.',
    '..omoooomo..omlo', '..oooooooo..omso', '.....oo.....omso', '.....ommo..ommo.',
    '......ommoommo..', '.......ommmmo...', '..oooooooooooo..', '..omllllllllmo..',
    '..ommasaaaasmmo.', '..omssssssssmo..', '..oooooooooooo..', '................',
  ],
  precision: [
    '................', '..oo........oo..', '..omoo....oomo..',     '..omllooooollmo.',
    '..omllmmmmllmo..', '...oooooooooo...', '......ommo......', '.....omllmo.....',
    '....omlaalmo....', '.....omllmo.....', '......ommo......', '...oooooooooo...',
    '..omllllllllmo..', '..omasssssammo..', '..oooooooooooo..', '................',
  ],
  ore: [
    '................', '........oo......', '.......ollo.....', '......olllmo....',
    '.....ollmmmmo...', '....ollmmssmo...', '...ollmmsssmmo..', '..ollmmmsssmmo..',
    '..olmmmmsssmmo..', '..olmmmsssssmo..', '...ommmsssssmo..', '...omssssssmo...',
    '....omssssmo....', '.....oooooo.....', '................', '................',
  ],
  culture: [
    '................', '.....oooooo.....', '.....omllmo.....', '.....oooooo.....',
    '.....olsslo.....', '....olsssslo....', '...olsssssslo...', '..olsssssssslo..',
    '..olmmssmmsslo..', '..olmmlmmlmmlo..', '..olmmmmmmsmlo..', '..olmsmmmmmmlo..',
    '..olmmmsmmmslo..', '..osssssssssso..', '...oooooooooo...', '................',
  ],
  ammo: [
    '................', '...oo...oo......', '..ollo.ollo.....', '..ommo.ommo.....',
    '..ommo.ommo..oo.', '..ommo.ommo.ollo', '..ommo.ommo.ommo', '..ommo.ommo.ommo',
    '..ommo.ommo.ommo', '..osso.osso.ommo', '..oooo.oooo.osso', '..ommo.ommo.oooo',
    '..ommo.ommo.ommo', '..oooo.oooo.ommo', '............oooo', '................',
  ],
  energy: [
    '................', '.....oooooo.....', '.....omllmo.....', '...oooooooooo...',
    '...omllllllmo...', '...ommaammamo...', '...omaaammamo...', '...omaaaaaamo...',
    '...ommaaaammo...', '...ommaaammmo...', '...ommaammamo...', '...omllllllmo...',
    '...omssssssmo...', '...oooooooooo...', '................', '................',
  ],
  software: [
    '................', '..oooooooooooo..', '..omllllllllmo..', '..omssssssssmo..',
    '..omsoossossmo..', '..omsoamsaosmo..', '..omoaasssaomo..', '..omsoamsaosmo..',
    '..omsoossossmo..', '..omssssssssmo..', '..ommmmmmmmmmo..', '..oooooooooooo..',
    '......ommo......', '....oooooooo....', '................', '................',
  ],
  intel: [
    '................', '..oooooooo......', '..ollllllo......', '..oloooolo......',
    '..ollllllo......', '..oloooolo......', '..ollllllo..oo..', '..olooooooolllo.',
    '..ollllomllmlmo.', '..olllomlooolmo.', '..ooooomlo.olmo.', '......omlooolmo.',
    '.......omllmmo..', '........ooommoo.', '...........ommo.', '............oo..',
  ],
  medicine: [
    '................', '.....oooooo.....', '....ossllsso....', '....ommmmmmo....',
    '..oooooooooooo..', '..ollllllllllo..', '..olllaaallllo..', '..olllaaallllo..',
    '..ollaaaaalllo..', '..olllaaallllo..', '..olllaaallllo..', '..ollllllllllo..',
    '..osssssssssso..', '..oooooooooooo..', '................', '................',
  ],
  overclock: [
    '................', '.....oooooo.....', '.....omllmo.....', '.....omssmo.....',
    '.....oooooo.....', '....ollllllo....', '...olmmmmmmlo...', '...olmmaammlo...',
    '...olmaaammlo...', '...olmaaaaalo...', '...olmmaaamlo...', '...olmmaaamlo...',
    '...olmmammmlo...', '...osssssssso...', '....oooooooo....', '................',
  ],
  aegis: [
    '................', '.....oooooo.....', '.....omllmo.....', '.....omssmo.....',
    '.....oooooo.....', '....ollllllo....', '...olmmmmmmlo...', '...olaaaaaalo...',
    '...olammmaalo...', '...olammmaalo...', '...olammmaalo...', '...olmaaaamlo...',
    '...olmmaaamlo...', '...osssssssso...', '....oooooooo....', '................',
  ],
  blade: [
    '................', '............oo..', '...........ollo.', '..........ollmo.',
    '.........ollmo..', '........ollmo...', '.......ollmo....', '......ollmo.....',
    '.....ollmo......', '...ooommo.......', '...ommooo.......', '....omso........',
    '...omso.........', '..omso..........', '..ooo...........', '................',
  ],
  gun: [
    '................', '................', '.....oo.........', '..oooooooooooo..',
    '.omllllllllllmo.', '.omssassssssssso', '.omsssssssssssoo', '..oooossoooooo..',
    '....ommmsooo....', '....ommmsoo.....', '....omssso......', '...omssso.......',
    '...omssso.......', '...oooooo.......', '................', '................',
  ],
  tech: [
    '................', '................', '....oooooo......', '...omlllmoo.....',
    '..oooooooooooo..', '.omllaalallaammo', '.omssaasassaammo', '.omssaasasssssoo',
    '..oooooooossooo.', '....ommmsoo.....', '....ommmsoo.....', '....omssso......',
    '...omssso.......', '...oooooo.......', '................', '................',
  ],
  energySword: [
    '...........ooo..', '..........oalo..', '.........oallo..', '........oallmo..',
    '.......oallmo...', '......oallmo....', '.....oallmo.....', '....oallmo......',
    '..ooooamoo......', '..oammmoo.......', '..ooooooo.......', '....omso........',
    '...omso.........', '..omso..........', '..ooo...........', '................',
  ],
  armour: [
    '................', '.....oooooo.....', '...ooollllooo...', '..ommoooooolmmo.',
    '.omlmmmmmmmlmmo.', '.omlmmmaammllmo.', '.omlmmmaammllmo.', '.omlmmmmmmmllmo.',
    '..olmmoooommlo..', '..olmmlssslmlo..', '..olmmlssslmlo..', '..ommmssssmmmo..',
    '..ommmssssmmmo..', '..oooooooooooo..', '................', '................',
  ],
  deck: [
    '................', '...oooooooooo...', '...omllllllmo...', '...omssssssmo...',
    '...omsaamsamo...', '...omssssssmo...', '...ommmmmmmmo...', '...oooooooooo...',
    '..omllllllllmo..', '.omomoamomomomo.', '.omomomomomommo.', '.omomomomomommo.',
    '.omssssssssssmo.', '.oooooooooooooo.', '................', '................',
  ],
  implant: [
    '................', '.....o....o.....', '.....mo..om.....', '...oooooooooo...',
    '..omllllllllmo..', '..ommooooommmo..', '..omoollloommo..', '..omolaaalmmmo..',
    '..omolaaalmmmo..', '..omoollloommo..', '..ommooooommmo..', '..omllllllllmo..',
    '...oooooooooo...', '.....mo..om.....', '.....o....o.....', '................',
  ],
  drone: [
    '................', '..oooo....oooo..', '.omllmo..omllmo.', '.omssmo..omssmo.',
    '..oooo....oooo..', '...omoooooomo...', '....omllllmo....', '....omaaaamo....',
    '....omssssmo....', '...omoooooomo...', '..oooo....oooo..', '.omllmo..omllmo.',
    '.omssmo..omssmo.', '..oooo....oooo..', '................', '................',
  ],
  workstation: [
    '................', '..oooooooo......', '..omllllmo......', '..omaaaamo......',
    '..omssssmo.ooo..', '..oooooooo.omlo.', '.....oo....omso.', '.oooooooooooooo.',
    '.omllllllllllmo.', '.omassssassssmo.', '.omssssssssssmo.', '.oooooooooooooo.',
    '..ommo....ommo..', '..ommo....ommo..', '..oooo....oooo..', '................',
  ],
  coin: [
    '................', '.....oooooo.....', '...oolllllloo...', '..olmmmmmmmmlo..',
    '.olmmmaaammmmlo.', '.olmmaalmaammmo.', '.olmmaalmaammmo.', '.olmmaaammmmmo.',
    '.olmmaalmmmmmo.', '.olmmaalmmmmmo.', '.olmmaalmmmmmo.', '..ommmmmmmmmo...',
    '...oommmmmoo....', '.....oooooo.....', '................', '................',
  ],
  pickaxe: [
    '................', '................', '...oooooooo.....', '..olllllllmoo...', 
    '.olmmmmmmmmmoo..', '.ooooooooomllmo.', '.......omo.oooo.', '......ommo......',
    '.....ommo.......', '....ommo........', '...ommo.........', '..ommo..........',
    '.ommo...........', '.ooo............', '................', '................',
  ],
  furnace: [
    '................', '.....oooooo.....', '.....omssmo.....', '..oooooooooooo..',
    '..omllllllllmo..', '..omssssssssmo..', '..omsooooossmo..', '..omsommoossmo..',
    '..omsoammoosmo..', '..omsoaamoosmo..', '..omsoaaaoosmo..', '..omsommaoosmo..',
    '..omsooooossmo..', '..omssssssssmo..', '..oooooooooooo..', '................',
  ],
  hood: [
    '................', '.....oooooo.....', '....ommmmmmo....', '...omllllllmo...',
    '..omlsssssslmo..', '..omsooooossmo..', '..omsolllossmo..', '..omsosssoosmo..',
    '..omsoaaaossmo..', '..omsooooossmo..', '...omssssssmo...', '..ommmoooommmo..',
    '.ommmmmmmmmmmmo.', '.omssssssssssmo.', '.oooooooooooooo.', '................',
  ],
  contact: [
    '................', '....oooooo......', '...ollllllo.....', '...olsssslmo....',
    '...olaaaallo....', '....ollllo......', '..oooooooooo....', '.omllllllllmo...',
    '.omssssssssmo...', '.omsssaaassmo...', '.omssaaaassmoo..', '.omsssaassomlo..',
    '.omsssssssomlo..', '.oooooooooooosso', '............oooo', '................',
  ],
  heart: [
    '................', '................', '..oooo....oooo..', '.olllmo..olllmo.',
    '.olmmmmoommmmmo.', '.olmmmmmmmmmmmo.', '.olmmaammammmo..', '..ommaammammo...',
    '...ommmaammo....', '....ommmmmo.....', '.....ommmo......', '......omo.......',
    '.......o........', '................', '................', '................',
  ],
  dumpster: [
    '................', '................', '..oooooooooooo..', '.omllllllllllmo.',
    '.oooooooooooooo.', '..omssssssssmo..', '..omssaaasssmo..', '..omsoamasssmo..',
    '..omsoaaasssmo..', '..omssssssssmo..', '..omssssssssmo..', '..omllllllllmo..',
    '..oooooooooooo..', '...oo......oo...', '................', '................',
  ],
  appliance: [
    '................', '..oooooooooooo..', '..omllllllllmo..', '..omoooooooamo..',
    '..omollllloamo..', '..omolsslooamo..', '..omoloossolmo..', '..omolsssssomo..',
    '..omoooooooomo..', '..ommmmmmmmmmo..', '..omssaaaassmo..', '..omssssssssmo..',
    '..oooooooooooo..', '...oo......oo...', '................', '................',
  ],
  wreck: [
    '................', '.......ooo......', '....ooomllo.....', '...omllllmmoo...',
    '..omlsssssmmmo..', '..omlsssssmmmo..', '..omllssssmmmo..', '.oooooooooooooo.',
    '.omssaaasssssmo.', '.omsssssssssamo.', '.oooooooooooooo.', '..oollo..oollo..',
    '..omsso..omsso..', '...ooo....ooo...', '................', '................',
  ],
  enemyMelee: [
    '................', '.....oooooo.....', '....ommmmmmo....', '...omssssssmo...',
    '...omlloollmo...', '...omaaoolamo...', '...omssssssmo...', '....omssmmo.....',
    '...oooooooooo...', '..omlllllllmmo..', '.omsssssssssmmo.', '.omssooossssmoo.',
    '..omso.ommo.oalo', '..oooo.oooo.oalo', '.............oo.', '................',
  ],
  enemyBallistic: [
    '................', '.....oooooo.....', '....ommmmmmo....', '...omllllllmo...',
    '..oooooooooooo..', '...omaaaaaamo...', '...omssssssmo...', '....omssmmo.....',
    '...oooooooooo...', '..omlllllllmmo..', '.omsssssooooooo.', '.omsssoomllmmmo.',
    '..omssoomsssooo.', '..oooo.ooomso...', '..........ooo...', '................',
  ],
  enemyTech: [
    '................', '...oo......oo...', '..ommo....ommo..', '..oooooooooooo..',
    '.omllllllllllmo.', '.omsssoooosssmo.', '.omssolaalossmo.', '.omsssoooosssmo.',
    '..omssssssssmo..', '..oooooooooooo..', '...ommo..ommo...', '...ommo..ommo...',
    '..oammoo.oammo..', '..oooo....oooo..', '................', '................',
  ],
  bulwark: [
    '................', '........ooooooo.', '.......omllllmo.', '..oooooomssssmo.', 
    '..omllmoooooooo.', '.oooooooooooooo.', '.omllllllllllmo.', '.omsaasssaassmo.',
    '.omssssssssssmo.', '.oooooooooooooo.', '..ommo....ommo..', '.oooooooooooooo.',
    '.omomomomomommo.', '.osssssssssssso.', '.oooooooooooooo.', '................',
  ],
  vat: [
    '................', '...oooooooooo...', '...osssssssso...', '...omllmmllmo...',
    '...omlaamlamo...', '...omaaaaaamo...', '...omlaaaalmo...', '...ommmaammmo...',
    '...omllaallmo...', '...ommmaammmo...', '...osssssssso...', '..oooooooooooo..',
    '..osaasssaasso..', '..oooooooooooo..', '...oo......oo...', '................',
  ],
  serverRack: [
    '................', '...oooooooooo...', '...osssssssso...', '...omllmmmaso...',
    '...osssssssso...', '...omllmmmaso...', '...osssssssso...', '...omllmmmlso...',
    '...osssssssso...', '...omllmmmaso...', '...osssssssso...', '...omllmmmlso...',
    '...osssssssso...', '...oooooooooo...', '...oo......oo...', '................',
  ],
  leachRig: [
    '.......oo.......', '......omlo......', '......omso......', '.....oommoo.....',
    '.....omssmo.....', '....oomlsmoo....', '....omssssmo....', '...omlssssssmo..',
    '..oooooooooooooo', '..omaaaaaaaaaamo', '..omaallaaaaamo.', '..oooooooooooooo',
    '...oo..ss..oo...', '...oo..ss..oo...', '..ooo.oooo.ooo..', '................',
  ],
} as const

export type PixelSpriteName = keyof typeof pixelSprites
