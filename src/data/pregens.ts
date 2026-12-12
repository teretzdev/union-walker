import type { Unit, Weapon } from '../engine/core';

export type AbilityEffect =
  | { kind: 'repair'; amount: number }
  | { kind: 'stress'; amount: number }
  | { kind: 'move' }
  | { kind: 'snipe' }
  | { kind: 'taunt' }
  | { kind: 'vulnerable' }
  | { kind: 'scan' }
  | { kind: 'hack' }
  | { kind: 'cargo'; amount: number };

export interface Ability {
  name: string;
  cost: number;
  timing: string;
  text: string;
  kind?: 'passive';
  /** What the button does in a scene. Passive abilities have none. */
  effect?: AbilityEffect;
}

export interface MountedItem {
  name: string;
  kind: 'system' | 'module';
  tech: number;
  slots: number;
  salvage: number;
  traits: string[];
  detail: string;
}

export interface Pregen {
  id: string;
  role: string;
  callsign: string;
  pilot: {
    hp: number;
    ap: number;
    stress: number;
    background: string;
    ideal: string;
    flaw: string;
    keepsake: string;
    motto: string;
    inventory: string[];
    abilities: Ability[];
  };
  mech: {
    name: string;
    pattern: string;
    tech: number;
    salvage: number;
    cargo: number;
    maxSp: number;
    maxEp: number;
    heatCap: number;
    sysSlots: number;
    modSlots: number;
    critTable: 'standard' | 'reinforced';
    chassisAbility: string;
    items: MountedItem[];
    weapons: Weapon[];
  };
  encounter: Unit[];
  /** Builds the live Unit for the scene. */
  toUnit: (kind: 'mech') => Unit;
}

const item = (
  name: string,
  kind: 'system' | 'module',
  tech: number,
  slots: number,
  salvage: number,
  traits: string[],
  detail: string,
): MountedItem => ({ name, kind, tech, slots, salvage, traits, detail });

// ------------------------------------------------------------------ mechs

const atlasSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Armour Plating', 'system', 1, 3, 1, ['Reactive'], 'Destroy it to cancel one hit or one destruction effect.'),
  item('Loudspeakers', 'system', 1, 1, 1, [], 'Audible to Long Range.'),
  item('Emergency Hatch', 'system', 1, 1, 1, ['Reactive', 'Escape'], 'Escape the cockpit when the Mech goes down.'),
  item('Blue Mining Laser', 'system', 2, 7, 6, ['Energy', 'Hot (3)'], 'Range: Long // Damage: 6SP'),
  item('Personnel Transport Pod', 'system', 2, 3, 2, [], 'Carries 10 people, or 2 squads.'),
  item('Rigging Arm', 'system', 1, 2, 3, ['Load'], 'Manipulates the world; holds 1 scrap.'),
];

const gopherSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Long Barrelled Green Laser', 'system', 1, 3, 1, ['Energy', 'Hot (2)'], 'Range: Long // Damage: 4SP'),
  item('Tracking Node', 'system', 2, 3, 2, ['Targeter'], 'Tag a target out to Long Range and track it.'),
  item('Emergency Hatch', 'system', 1, 1, 1, ['Reactive', 'Escape'], 'Escape the cockpit.'),
  item('High Gain Antenna', 'system', 2, 1, 1, [], 'Extends Module and Hacking ranges by one band.'),
];

const brawlerSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Articulated Rigging Arm', 'system', 2, 3, 4, ['Load', 'Salvaging'], 'Two of these grant the Climber trait.'),
  item('30mm Autocannon', 'system', 2, 6, 3, ['Ballistic', 'Jamming'], 'Range: Medium // Damage: 5SP'),
  item('Needle Missile Pod', 'system', 4, 3, 3, ['Guided', 'Targeter', 'Area Effect (1)'], 'Needs no line of sight; always hits. 1 EP per attack.'),
  item('Ejection System', 'system', 3, 2, 2, ['Reactive', 'Escape'], 'Rocket-propelled extraction.'),
];

const mantisSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Green Laser', 'system', 2, 4, 2, ['Energy', 'Hot (2)'], 'Range: Medium // Damage: 4SP'),
  item('Emergency Hatch', 'system', 1, 1, 1, ['Reactive', 'Escape'], 'Escape the cockpit.'),
  item('High Gain Antenna', 'system', 2, 1, 1, [], 'Extends Module and Hacking ranges by one band.'),
  item('Floodlights', 'system', 1, 1, 2, [], 'Lights up to Medium Range.'),
];

const magpieSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Articulated Rigging Arm', 'system', 2, 3, 4, ['Load', 'Salvaging'], 'Two of these grant the Climber trait.'),
  item('Hersch Pattern Mortar', 'system', 1, 6, 4, ['Explosive', 'Area Effect (1)'], 'Range: Long // Damage: 4SP'),
  item('Welding Laser', 'system', 1, 3, 4, ['Repair'], 'Patch Up: restore 3 SP to a Mech at Close Range (2 EP).'),
  item('Emergency Hatch', 'system', 1, 1, 1, ['Reactive', 'Escape'], 'Escape the cockpit.'),
];

const jackhammerSystems = [
  item('Locomotion System', 'system', 1, 2, 2, [], 'Allows the Mech to move at all.'),
  item('Rigging Arm', 'system', 1, 2, 3, ['Load'], 'Manipulates the world; holds 1 scrap.'),
  item('Heavy Duty Mining Rig', 'system', 3, 7, 4, ['Salvaging', 'Deadly', 'Unwieldy', 'Melee'], 'Range: Close // Damage: 6SP'),
  item('Green Laser', 'system', 2, 4, 2, ['Energy', 'Hot (2)'], 'Range: Medium // Damage: 4SP'),
];

// ------------------------------------------------------------------ weapons

const weapon = (
  id: string,
  name: string,
  damage: number,
  damageType: 'SP' | 'HP',
  range: Weapon['range'],
  traits: string[],
  extra: Partial<Weapon> = {},
): Weapon => ({ id, name, damage, damageType, range, traits, ...extra });

const atlasWeapons = [
  weapon('blue-mining-laser', 'Blue Mining Laser', 6, 'SP', 'Long', ['Energy', 'Hot (3)'], { heat: 3 }),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

const gopherWeapons = [
  weapon('long-green-laser', 'Long Barrelled Green Laser', 4, 'SP', 'Long', ['Energy', 'Hot (2)'], { heat: 2 }),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

const brawlerWeapons = [
  weapon('autocannon', '30mm Autocannon', 5, 'SP', 'Medium', ['Ballistic', 'Jamming']),
  weapon('needle-missiles', 'Needle Missile Pod', 3, 'SP', 'Long', ['Guided', 'Targeter', 'Area Effect (1)'], { ep: 1 }),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

const mantisWeapons = [
  weapon('green-laser', 'Green Laser', 4, 'SP', 'Medium', ['Energy', 'Hot (2)'], { heat: 2 }),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

const magpieWeapons = [
  weapon('hersch-mortar', 'Hersch Pattern Mortar', 4, 'SP', 'Long', ['Explosive', 'Area Effect (1)']),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

const jackhammerWeapons = [
  weapon('mining-rig', 'Heavy Duty Mining Rig', 6, 'SP', 'Close', ['Salvaging', 'Deadly', 'Unwieldy', 'Melee']),
  weapon('jackhammer-green-laser', 'Green Laser', 4, 'SP', 'Medium', ['Energy', 'Hot (2)'], { heat: 2 }),
  weapon('rams', 'Ramming/Improvised', 1, 'SP', 'Close', ['Improvised']),
];

// ------------------------------------------------------------------ pregens

const base = (
  id: string,
  role: string,
  callsign: string,
  pilot: Pregen['pilot'],
  mech: Pregen['mech'],
): Pregen => {
  const build = (): Unit => ({
    id: `union-${id}`,
    name: mech.name,
    side: 'union',
    kind: 'mech',
    range: 'Close',
    sp: mech.maxSp,
    maxSp: mech.maxSp,
    hp: pilot.hp,
    maxHp: pilot.hp,
    ep: mech.maxEp,
    maxEp: mech.maxEp,
    heat: 0,
    heatCap: mech.heatCap,
    stress: 0,
    stressCap: pilot.stress,
    tech: mech.tech,
    salvage: mech.salvage,
    cargo: mech.cargo,
    weapons: mech.weapons,
    traits: [],
    systems: mech.items.filter((i) => i.kind === 'system').map((i) => i.name),
    modules: mech.items.filter((i) => i.kind === 'module').map((i) => i.name),
    chassisAbility: mech.chassisAbility,
    critTable: mech.critTable,
    shutdown: false,
    destroyed: false,
  });
  return { id, role, callsign, pilot, mech, encounter: [], toUnit: build };
};

export const PREGENS: Pregen[] = [
  base(
    'hauler',
    'Hauler',
    'Commodore',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Wastelander',
      ideal: 'Family is everything',
      flaw: 'The ends justify the means',
      keepsake: 'Bobblehead Toy',
      motto: 'No job too big',
      inventory: ['Revolver (2HP, Close)', 'Rigging Jack (Load)', 'Portable Comms Unit'],
      abilities: [
        { name: 'Let\u2019s Make a Deal', cost: 2, timing: 'Short Action', effect: { kind: 'repair', amount: 4 }, text: 'Barter with any willing group for aid, healing or facilities. You must offer something of real value.' },
        { name: 'Folk Song', cost: 2, timing: 'Short Action', effect: { kind: 'stress', amount: 4 }, text: 'Set a mood for nearby non-hostile NPCs: Bright, Somber or Proud.' },
        { name: 'No Job Too Big', cost: 0, timing: 'Passive', kind: 'passive', text: 'Any Mech you pilot gains 6 extra Cargo Slots (already included in the Atlas\u2019s 26).' },
      ],
    },
    {
      name: 'Atlas', pattern: 'Mk8 \u2018Evantis Scout\u2019', tech: 3, salvage: 10, cargo: 26,
      maxSp: 30, maxEp: 10, heatCap: 14, sysSlots: 21, modSlots: 2,
      critTable: 'standard',
      chassisAbility: 'Colossal Cargo Bay \u2014 default Cargo Capacity of 20 (26 with No Job Too Big).',
      items: [
        ...atlasSystems,
        item('Comms Module', 'module', 1, 1, 1, ['Communicator'], 'Long-range comms.'),
        item('Personal Recreation Device', 'module', 1, 1, 1, [], 'Once per downtime, drop Stress to 0.'),
      ],
      weapons: atlasWeapons,
    },
  ),
  base(
    'scout',
    'Scout',
    'Catfish',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Arco Exile',
      ideal: 'Redemption',
      flaw: 'Hedonist',
      keepsake: 'Snowglobe of home Arco',
      motto: 'Failure is the mother of success',
      inventory: ['Anti-Matter Sniper Rifle (3SP, Long)', 'Scrap Metal Katana (2HP, Close)', 'Electro Grappling Hook (Climber)'],
      abilities: [
        { name: 'You Shot First', cost: 2, timing: 'Free Action', effect: { kind: 'move' }, text: 'Act first in an altercation, as if you rolled a 20 on the Who Acts First table.' },
        { name: 'Snipe', cost: 3, timing: 'Free Action', effect: { kind: 'snipe' }, text: 'Your next ranged attack deals double damage and reaches one range band further.' },
        { name: 'Anti-Matter Rifle', cost: 0, timing: 'Passive', kind: 'passive', text: 'You own an Anti-Matter Sniper Rifle only you can use.' },
      ],
    },
    {
      name: 'Gopher', pattern: '\u2018TC40\u2019 Evantis', tech: 2, salvage: 4, cargo: 10,
      maxSp: 14, maxEp: 10, heatCap: 8, sysSlots: 12, modSlots: 3,
      critTable: 'standard',
      chassisAbility: 'Expanded Cargo Hold \u2014 default Cargo Capacity of 10.',
      items: [
        ...gopherSystems,
        item('Comms Module', 'module', 1, 1, 1, ['Communicator'], 'Long-range comms.'),
        item('Evasion Protocols', 'module', 2, 1, 2, ['Reactive'], 'Force a reroll on an attack that hits (2 EP).'),
        item('Laser Guidance', 'module', 3, 1, 2, ['Targeter'], 'Your next attack automatically hits (3 EP).'),
      ],
      weapons: gopherWeapons,
    },
  ),
  base(
    'soldier',
    'Soldier',
    'Socrates',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Colonial War Veteran',
      ideal: 'Heroism',
      flaw: 'Wrathful',
      keepsake: 'Dog-tags',
      motto: 'Be kind, for everyone you meet is fighting a hard battle',
      inventory: ['Assault Rifle (3HP, Medium)', 'First Aid Kit (2HP, Close)', 'Improvised Explosive Device (3SP, Close)'],
      abilities: [
        { name: 'Provoke', cost: 2, timing: 'Standard Action', effect: { kind: 'taunt' }, text: 'A target at Close Range focuses all hostility on you for 10 minutes.' },
        { name: 'Wastelander', cost: 2, timing: 'Short Action', effect: { kind: 'repair', amount: 2 }, text: 'Request shelter, help, food or Tier 1 scrap from wastelanders.' },
        { name: 'Overpower', cost: 2, timing: 'Standard Action', effect: { kind: 'vulnerable' }, text: 'Pin a target of similar size: they are Vulnerable until they spend a Standard Action.' },
      ],
    },
    {
      name: 'Brawler', pattern: 'GC-C21', tech: 3, salvage: 6, cargo: 6,
      maxSp: 25, maxEp: 10, heatCap: 14, sysSlots: 16, modSlots: 3,
      critTable: 'standard',
      chassisAbility: 'Close Range Protocols \u2014 +2 SP damage on attacks at Close Range, applied before modifiers.',
      items: [
        ...brawlerSystems,
        item('Comms Module', 'module', 1, 1, 1, ['Communicator'], 'Long-range comms.'),
        item('Offensive Protocols', 'module', 2, 1, 2, ['Push'], 'Push for +3 SP damage on one weapon this turn.'),
        item('Self Destruct Module', 'module', 1, 1, 1, ['Reactive'], 'Destroy the Mech and everything at Close Range.'),
      ],
      weapons: brawlerWeapons,
    },
  ),
  base(
    'hacker',
    'Hacker',
    'Blackjack',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Born Salvager',
      ideal: 'Knowledge',
      flaw: 'Vain',
      keepsake: 'Pre-war handheld games console',
      motto: 'It\u2019s not a bug, it\u2019s a feature',
      inventory: ['Modded Blue Laser Rifle (4HP, Close)', 'Servo Foot (2HP, Close)', 'Hacking Kit', 'Salvaging Tools'],
      abilities: [
        { name: 'Well, Actually...', cost: 2, timing: 'Standard Action', effect: { kind: 'scan' }, text: 'Talk confidently about any tech: roll the die to ask 2\u20134 questions.' },
        { name: 'Hacking Kit', cost: 0, timing: 'Passive', kind: 'passive', text: 'Use Hacking-trait abilities while piloting, paid with AP or EP.' },
        { name: 'System Hack', cost: 2, timing: 'Standard Action', effect: { kind: 'hack' }, text: 'Target a System or Module at Medium Range: roll — destroyed, damaged, or offline for a turn.' },
      ],
    },
    {
      name: 'Mantis', pattern: 'MCS-1337', tech: 3, salvage: 7, cargo: 6,
      maxSp: 15, maxEp: 17, heatCap: 8, sysSlots: 9, modSlots: 6,
      critTable: 'standard',
      chassisAbility: 'Modular Hot Swap \u2014 mount Modules as a Short Action (Pilot) or Standard Action (Mech).',
      items: [
        ...mantisSystems,
        item('Encrypted Comms Module', 'module', 3, 2, 3, ['Communicator'], 'Unlistenable, un-hackable channel.'),
        item('Comms Tapper', 'module', 3, 1, 2, ['Hacking'], 'Listen to a Communicator at Medium Range (2 EP).'),
        item('Firewall Module', 'module', 1, 1, 2, ['Reactive'], 'Attempt to stop an incoming hack (2 EP).'),
        item('Reactor Overload', 'module', 2, 1, 2, ['Hacking'], 'Force a Mech at Medium Range onto the Reactor Overload Table (2 EP).'),
        item('Database Hacking Chip', 'module', 1, 1, 2, ['Hacking'], 'Tap a database at Close Range.'),
      ],
      weapons: mantisWeapons,
    },
  ),
  base(
    'engineer',
    'Engineer',
    'Twitch',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Freelancer',
      ideal: 'Pragmatism',
      flaw: 'Judgemental',
      keepsake: 'Red toy car',
      motto: 'Call me, or screw it up yourself',
      inventory: ['Riveting Gun (2HP, Close)', 'Salvaging Tools', 'Portable Arc Welder (Repair)', 'High Tensile Wire (Load, Climber)'],
      abilities: [
        { name: 'Mass Field Repair', cost: 3, timing: 'Long Action', effect: { kind: 'repair', amount: 12 }, text: 'Restore up to 12 SP across any number of Mechs that have at least 1 SP.' },
        { name: 'If I Cut This Wire...', cost: 2, timing: 'Standard Action', effect: { kind: 'hack' }, text: 'Damage a System or Module on a Mech at Close Range until repaired.' },
        { name: 'Talk Shop', cost: 2, timing: 'Short Action', effect: { kind: 'scan' }, text: 'Swap a local saying, then ask up to 2 questions answered in full.' },
      ],
    },
    {
      name: 'Magpie', pattern: 'Type 43', tech: 2, salvage: 5, cargo: 6,
      maxSp: 15, maxEp: 12, heatCap: 10, sysSlots: 15, modSlots: 3,
      critTable: 'standard',
      chassisAbility: 'Hot Swap Universal Mounts \u2014 mount Systems as a Short Action (Pilot) or Standard Action (Mech).',
      items: [
        ...magpieSystems,
        item('Comms Module', 'module', 1, 1, 1, ['Communicator'], 'Long-range comms.'),
        item('Damage Assessor', 'module', 2, 1, 1, ['Scanner'], 'Full readout on a Mech at Medium Range (2 EP).'),
        item('ECM Transmitter', 'module', 3, 1, 3, [], 'Block hacking, targeting and scanning at Close Range (3 EP).'),
      ],
      weapons: magpieWeapons,
    },
  ),
  base(
    'salvager',
    'Salvager',
    'Flea',
    {
      hp: 10, ap: 10, stress: 10,
      background: 'Wastelander',
      ideal: 'Generosity',
      flaw: 'Makes assumptions',
      keepsake: 'Stuffed teddybear',
      motto: 'A Salvager knows nothing is truly lost',
      inventory: ['12 Bore Zip Gun (2HP, Close)', 'Salvaging Tools', 'Rigging Jack (Load)', 'Portable Arc Welder (Repair)'],
      abilities: [
        { name: 'Squeeze It In', cost: 1, timing: 'Standard Action', effect: { kind: 'cargo', amount: 1 }, text: '+1 Cargo Capacity to a Mech for 24 hours. Stackable.' },
        { name: 'Mass Field Repair', cost: 3, timing: 'Long Action', effect: { kind: 'repair', amount: 12 }, text: 'Restore up to 12 SP across any number of Mechs that have at least 1 SP.' },
        { name: 'Expert Salvager', cost: 0, timing: 'Passive', kind: 'passive', text: '+1 Scrap of the area\u2019s Tech Level when salvaging; +1 extra when scrapping a System or Module.' },
      ],
    },
    {
      name: 'Jackhammer', pattern: 'BG-288', tech: 2, salvage: 6, cargo: 6,
      maxSp: 18, maxEp: 7, heatCap: 13, sysSlots: 15, modSlots: 3,
      critTable: 'reinforced',
      chassisAbility: 'Reinforced Chassis \u2014 its own Critical Damage table: 11\u201319 is only inoperational for a turn.',
      items: [
        ...jackhammerSystems,
        item('Comms Module', 'module', 1, 1, 1, ['Communicator'], 'Long-range comms.'),
        item('Survey Scanner', 'module', 1, 1, 2, ['Scanner'], 'Scan a point of interest out to Long Range.'),
        item('Metal Detector', 'module', 1, 1, 1, [], 'Beeps near salvage; on a 20 when entering a new area, gain Tier 1 Scrap.'),
      ],
      weapons: jackhammerWeapons,
    },
  ),
];

export const pregenById = (id: string): Pregen | undefined => PREGENS.find((p) => p.id === id);
