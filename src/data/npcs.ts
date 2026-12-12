import type { Unit, Weapon } from '../engine/core';
import type { Objective } from '../engine/scene';
import { HEAVILY_ARMOURED, SHIELD_DOME } from '../engine/combat';

const weapon = (
  id: string,
  name: string,
  damage: number,
  damageType: 'SP' | 'HP',
  range: Weapon['range'],
  traits: string[] = [],
): Weapon => ({ id, name, damage, damageType, range, traits });

export interface NpcProfile {
  id: string;
  name: string;
  kind: 'mech' | 'pilot' | 'creature';
  maxSp: number;
  maxEp: number;
  heatCap: number;
  tech: number;
  salvage: number;
  traits: string[];
  weapons: Weapon[];
  note: string;
  critTable: 'standard' | 'reinforced';
}

/** NPC profiles straight from the quickstart's Mediator section. */
export const NPC_PROFILES: NpcProfile[] = [
  {
    id: 'mule-hauler',
    name: '\u2018Hauler\u2019 Mule',
    kind: 'mech', maxSp: 12, maxEp: 6, heatCap: 6, tech: 1, salvage: 6,
    traits: [], critTable: 'standard',
    weapons: [weapon('mule-50cal', '.50 Cal Machine Gun', 2, 'SP', 'Close', ['Ballistic'])],
    note: 'Wastelander cargo Mech with rudimentary defences.',
  },
  {
    id: 'mule-leaky',
    name: '\u2018Leaky\u2019 Mule',
    kind: 'mech', maxSp: 9, maxEp: 9, heatCap: 9, tech: 1, salvage: 8,
    traits: ['Hazard Protected'], critTable: 'standard',
    weapons: [weapon('saw-arm', 'Cutting Saw Arm', 2, 'SP', 'Close', ['Melee'])],
    note: 'Protected chassis: ignores hazardous environmental effects.',
  },
  {
    id: 'thresher',
    name: '\u2018Butcher\u2019 Thresher',
    kind: 'mech', maxSp: 15, maxEp: 6, heatCap: 10, tech: 1, salvage: 8,
    traits: [HEAVILY_ARMOURED], critTable: 'standard',
    weapons: [weapon('red-laser', 'Red Laser', 3, 'SP', 'Medium', ['Energy'])],
    note: 'Heavily Armoured: a Nailed It against it counts as a normal hit and deals no bonus damage.',
  },
  {
    id: 'mirrorball',
    name: '\u2018Evantis Sentinel\u2019 Mirrorball',
    kind: 'mech', maxSp: 21, maxEp: 14, heatCap: 8, tech: 2, salvage: 10,
    traits: [SHIELD_DOME], critTable: 'standard',
    weapons: [weapon('missile-pod', 'Missile Pod', 6, 'SP', 'Long', ['Explosive', 'Area Effect (2)'])],
    note: 'Advanced Shield Dome: a Standard Action raises it. While up, damage to it or to anything at its range band burns EP instead, and only the overflow lands.',
  },
  {
    id: 'mazonas-buzzard',
    name: '\u2018Buzzard\u2019 Mazonas',
    kind: 'mech', maxSp: 6, maxEp: 10, heatCap: 6, tech: 1, salvage: 4,
    traits: ['Hover'], critTable: 'standard',
    weapons: [weapon('flamethrower', 'Flamethrower', 1, 'SP', 'Close', ['Overheat', 'Weapon Link (2x)'])],
    note: 'Hover chassis. Weapon-linked flamers: two attacks per action.',
  },
  {
    id: 'mazonas-gladiator',
    name: '\u2018Evantis Gladiator\u2019 Brawler',
    kind: 'mech', maxSp: 25, maxEp: 10, heatCap: 14, tech: 3, salvage: 4,
    traits: [], critTable: 'standard',
    weapons: [weapon('red-pulse', 'Red Pulse Laser', 5, 'SP', 'Close', ['Energy'])],
    note: 'Close Range Protocols: +1 SP at Close Range.',
  },
  {
    id: 'wastelander',
    name: 'Wastelander',
    kind: 'pilot', maxSp: 0, maxEp: 0, heatCap: 0, tech: 1, salvage: 0,
    traits: [], critTable: 'standard',
    weapons: [weapon('improvised', 'Improvised Weapons', 2, 'HP', 'Close')],
    note: 'HP 2. Common denizens of the wastes.',
  },
  {
    id: 'trooper',
    name: 'Trooper',
    kind: 'pilot', maxSp: 0, maxEp: 0, heatCap: 0, tech: 1, salvage: 0,
    traits: [], critTable: 'standard',
    weapons: [weapon('pistol', 'Pistol', 3, 'HP', 'Close', ['Ballistic'])],
    note: 'HP 4. Combat-trained wastelander.',
  },
  {
    id: 'waster-mob',
    name: 'Waster Mob',
    kind: 'pilot', maxSp: 0, maxEp: 0, heatCap: 0, tech: 1, salvage: 0,
    traits: [], critTable: 'standard',
    weapons: [weapon('mob-improvised', 'Improvised Weapons', 3, 'HP', 'Close')],
    note: 'HP 4. Half a dozen wasters treated as one squad.',
  },
  {
    id: 'missile-squad',
    name: 'Missile Squad',
    kind: 'pilot', maxSp: 0, maxEp: 0, heatCap: 0, tech: 1, salvage: 0,
    traits: [], critTable: 'standard',
    weapons: [weapon('spearhead', 'Spearhead AMGM', 3, 'SP', 'Long', ['Explosive', 'Area Effect (1)'])],
    note: 'HP 8. A squad with a mobile missile launcher.',
  },
];

export const npcById = (id: string): NpcProfile | undefined => NPC_PROFILES.find((n) => n.id === id);

export const makeNpcUnit = (id: string, suffix: string, range: Unit['range']): Unit => {
  const p = npcById(id);
  if (!p) throw new Error(`Unknown NPC profile: ${id}`);
  const hp = p.kind === 'pilot' ? (p.id === 'wastelander' ? 2 : p.id === 'trooper' ? 4 : p.id === 'waster-mob' ? 4 : p.id === 'missile-squad' ? 8 : 4) : 10;
  return {
    id: `npc-${id}-${suffix}`,
    name: suffix ? `${p.name} ${suffix}` : p.name,
    side: 'npc',
    kind: p.kind,
    range,
    sp: p.maxSp,
    maxSp: p.maxSp,
    hp,
    maxHp: hp,
    ep: p.maxEp,
    maxEp: p.maxEp,
    heat: 0,
    heatCap: p.heatCap || 0,
    stress: 0,
    stressCap: 0,
    tech: p.tech,
    salvage: p.salvage,
    cargo: 0,
    weapons: p.weapons,
    traits: p.traits,
    systems: [],
    modules: [],
    critTable: p.critTable,
    shieldActive: false,
    shutdown: false,
    destroyed: false,
    // Crews with a Mech press an advantage; people on foot take the miss.
    aggression: p.kind === 'mech' ? 0.7 : 0.45,
  };
};

export interface Encounter {
  id: string;
  name: string;
  blurb: string;
  roster: { npc: string; range: Unit['range'] }[];
  /** What counts as a win; not every job is a body count. */
  objective: Objective;
}

export const ENCOUNTERS: Encounter[] = [
  {
    id: 'raider-sweep',
    name: 'Raider Sweep',
    blurb: 'A pair of Buzzards running hit-and-run, hunting scrap.',
    roster: [
      { npc: 'mazonas-buzzard', range: 'Close' },
      { npc: 'mule-leaky', range: 'Medium' },
    ],
    objective: { kind: 'destroy' },
  },
  {
    id: 'corpo-lance',
    name: 'Corpo Lance',
    blurb: 'An Evantis Gladiator with a Thresher in support. Break the Gladiator and the lance folds.',
    roster: [
      { npc: 'mazonas-gladiator', range: 'Close' },
      { npc: 'thresher', range: 'Medium' },
    ],
    objective: { kind: 'target', profileId: 'mazonas-gladiator', label: 'Evantis Gladiator' },
  },
  {
    id: 'wreckers',
    name: 'Wreckers',
    blurb: 'A shielded missile platform and its scavenger escort. Hold the line while the crawler hauls the wreck clear.',
    roster: [
      { npc: 'mirrorball', range: 'Long' },
      { npc: 'wastelander', range: 'Close' },
    ],
    objective: { kind: 'survive', volleys: 6 },
  },
  {
    id: 'toll-road',
    name: 'Toll Road',
    blurb: 'A cargo Mule and a squad with a rifle. Someone has decided the road belongs to them.',
    roster: [
      { npc: 'mule-hauler', range: 'Medium' },
      { npc: 'trooper', range: 'Close' },
    ],
    objective: { kind: 'destroy' },
  },
];

export const encounterById = (encounterId: string): Encounter =>
  ENCOUNTERS.find((e) => e.id === encounterId) ?? ENCOUNTERS[0];

export const buildEncounter = (encounterId: string): Unit[] => {
  const enc = ENCOUNTERS.find((e) => e.id === encounterId) ?? ENCOUNTERS[0];
  return enc.roster.map((entry, i) => makeNpcUnit(entry.npc, enc.roster.length > 1 ? `${String.fromCharCode(65 + i)}` : '', entry.range));
};
