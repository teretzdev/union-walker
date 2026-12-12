// Systems & Modules as printed in the quickstart (pp. 84-95), plus the mortar
// mounted on the Magpie, and the pregen gear that has no table entry.
// Format is the book's: T<tech> <slots> <salvage>.

import type { RangeBand, Weapon } from '../engine/core';
import { PREGENS, type MountedItem } from './pregens';

export type GearAction =
  | { kind: 'repair'; amount: number; ep: number }
  | { kind: 'shield'; ep: number }
  | { kind: 'scan'; ep: number }
  | { kind: 'hack'; ep: number }
  | { kind: 'targeter'; ep: number }
  | { kind: 'chaff'; ep: number }
  | { kind: 'evasion'; ep: number }
  | { kind: 'flare'; ep: number }
  | { kind: 'damage'; amount: number; ep: number }
  | { kind: 'stress'; amount: number; ep: number }
  | { kind: 'selfdestruct'; ep: number };

export interface CatalogueItem extends MountedItem {
  /** Present when mounting this System gives the Mech a weapon. */
  weapon?: Omit<Weapon, 'id' | 'name'>;
  /** Present when the item can be used in a scene. */
  action?: GearAction;
}

interface WeaponSpec {
  damage: number;
  range: RangeBand;
  traits: string[];
  heat?: number;
  ep?: number;
}

const shot = (damage: number, range: RangeBand, traits: string[], extra: Partial<WeaponSpec> = {}): WeaponSpec => ({
  damage,
  range,
  traits,
  ...extra,
});

const sys = (
  name: string,
  tech: number,
  slots: number,
  salvage: number,
  detail: string,
  traits: string[] = [],
  weapon?: WeaponSpec,
): CatalogueItem => ({
  name,
  kind: 'system',
  tech,
  slots,
  salvage,
  traits,
  detail,
  ...(weapon ? { weapon: { damageType: 'SP' as const, ...weapon } } : {}),
});

const mod = (name: string, tech: number, slots: number, salvage: number, detail: string, traits: string[] = []): CatalogueItem => ({
  name,
  kind: 'module',
  tech,
  slots,
  salvage,
  traits,
  detail,
});

export const BOOK_SYSTEMS: CatalogueItem[] = [
  sys('Escape Hatch', 1, 1, 1, 'Reaction: bail out of the Mech, rolling on the Escape Hatch table.', ['Reactive', 'Escape']),
  sys('FlameThrower', 1, 3, 2, 'Damage: 1SP // Range: Close. Brutal against crews; cooks the shooter too.', ['Energy', 'Overheat', 'Anti-Organic'], shot(1, 'Close', ['Energy', 'Overheat', 'Anti-Organic'])),
  sys('.50 Caliber Heavy Machine Gun', 1, 2, 2, 'Damage: 2SP // Range: Close. Anti-personnel slugs.', ['Ballistic', 'Jamming', 'Pinning'], shot(2, 'Close', ['Ballistic', 'Jamming', 'Pinning'])),
  sys('Cutting Saw Arm', 1, 3, 3, 'Damage: 2SP // Range: Close. A lumberjacking tool that still cuts.', ['Melee', 'Salvaging'], shot(2, 'Close', ['Melee', 'Salvaging'])),
  sys('Floodlights', 1, 1, 2, 'Lights up to Medium Range in dark or foggy conditions.'),
  sys('Mini Mortar', 1, 6, 4, 'Damage: 4SP // Range: Long. Superheated shrapnel.', ['Explosive', 'Area Effect (1)'], shot(4, 'Long', ['Explosive', 'Area Effect (1)'])),
  sys('Locomotion System', 1, 2, 2, 'Allows the Mech to move at all. Without it, or damaged, the Mech cannot move.'),
  sys('Loudspeakers', 1, 1, 1, 'Audible to Long Range. Communication, or shock and awe.', [], undefined),
  sys('Red Laser', 1, 3, 3, 'Damage: 3SP // Range: Medium. Widely copied Opus blueprint.', ['Energy', 'Hot (1)'], shot(3, 'Medium', ['Energy', 'Hot (1)'], { heat: 1 })),
  sys('Rigging Arm', 1, 2, 2, 'Range: Close. Manipulates the world; holds 1 Scrap.', ['Load']),
  sys('Transport Hold', 1, 3, 2, 'Increases the Mech\u2019s Cargo Capacity by 4.'),
  sys('30mm Autocannon', 2, 3, 3, 'Damage: 5SP // Range: Medium. High calibre slugs.', ['Ballistic', 'Jamming'], shot(5, 'Medium', ['Ballistic', 'Jamming'])),
  sys('Blue Mining Laser', 2, 7, 6, 'Damage: 6SP // Range: Long. Heavy duty mining laser.', ['Energy', 'Hot (3)'], shot(6, 'Long', ['Energy', 'Hot (3)'], { heat: 3 })),
  sys('Cargo Hold', 2, 5, 2, 'Increases the Mech\u2019s Cargo Capacity by 10.'),
  sys('Chaff Launcher', 2, 2, 2, '1 EP. Reaction against Explosive or Targeter hits: roll to avoid.', ['Reactive']),
  sys('Green Laser', 2, 4, 2, 'Damage: 4SP // Range: Medium. A balance of power and draw.', ['Energy', 'Hot (2)'], shot(4, 'Medium', ['Energy', 'Hot (2)'], { heat: 2 })),
  sys('High Gain Antenna', 2, 1, 1, 'Extends the range of ranged Modules and Communicator/Hacking Pilot Abilities by one band.'),
  sys('Shield Projector', 2, 2, 4, '1 EP. Reaction: a Shielding field against an Energy hit on you or a target at Close Range.'),
  sys('120mm Cannon', 3, 7, 6, 'Damage: 5SP // Range: Long. Explodes on impact.', ['Ballistic', 'Area Effect (1)'], shot(5, 'Long', ['Ballistic', 'Area Effect (1)'])),
  sys('Contour VTU', 3, 4, 4, 'Free Action, Hot (2). Jump jets: movement ignores terrain and obstacles.', ['Hot (2)']),
  sys('Ejection System', 3, 2, 2, 'Action or reaction: rocket-propelled extraction, parachute landing.', ['Escape']),
  sys('Heavy Duty Mining Rig', 3, 7, 4, 'Damage: 6SP // Range: Close. Industrial rig turned weapon.', ['Melee', 'Salvaging', 'Deadly', 'Unwieldy'], shot(6, 'Close', ['Melee', 'Salvaging', 'Deadly', 'Unwieldy'])),
  sys('Long Barrelled Green Laser', 3, 5, 3, 'Damage: 4SP // Range: Long. A Green Laser with a focusing barrel.', ['Energy', 'Hot (2)'], shot(4, 'Long', ['Energy', 'Hot (2)'], { heat: 2 })),
  sys('Mech Melee Armament', 3, 3, 4, 'Damage: 4SP // Range: Close. Specify the shape when you craft it.', ['Melee'], shot(4, 'Close', ['Melee'])),
  sys('Missile Pod', 3, 8, 6, 'Damage: 6SP // Range: Long. A salvo of unguided rockets.', ['Explosive', 'Area Effect (2)'], shot(6, 'Long', ['Explosive', 'Area Effect (2)'])),
  sys('Rail Rifle', 3, 4, 2, 'Damage: 6SP // Range: Far. Lightweight sniping railgun.', ['Ballistic', 'Hot (1)'], shot(6, 'Far', ['Ballistic', 'Hot (1)'], { heat: 1 })),
  sys('Red Pulse Laser', 3, 5, 2, 'Damage: 5SP // Range: Close. Range traded for firepower.', ['Energy', 'Hot (1)'], shot(5, 'Close', ['Energy', 'Hot (1)'], { heat: 1 })),
  sys('Spider Locomotion System', 3, 3, 3, 'Multi-legged: difficult terrain and sheer surfaces.', ['Climber']),
  sys('Needle Missile Pod', 4, 3, 3, '1 EP. Damage: 3SP // Range: Long. Guided: needs no line of sight, always hits.', ['Guided', 'Targeter', 'Area Effect (1)'], shot(3, 'Long', ['Guided', 'Targeter', 'Area Effect (1)'], { ep: 1 })),
  // Carried by the Magpie in the quickstart; no table entry of its own.
  sys('Hersch Pattern Mortar', 1, 6, 4, 'Damage: 4SP // Range: Long. A salvaged siege mortar.', ['Explosive', 'Area Effect (1)'], shot(4, 'Long', ['Explosive', 'Area Effect (1)'])),
];

export const BOOK_MODULES: CatalogueItem[] = [
  mod('Comms Module', 1, 1, 1, 'Communicator: talk to anything with the Communicator trait at Long Range.', ['Communicator']),
  mod('Database Hacking Chip', 1, 1, 2, '1 EP. Short Action, Hacking: tap a Mech or database at Close Range.', ['Hacking']),
  mod('Firewall Module', 1, 1, 2, '2 EP. Reaction: try to stop a hack on you or an ally at Medium Range.', ['Hacking', 'Reactive']),
  mod('Personal Recreation Device', 1, 1, 1, 'Once per downtime, reduce Stress to 0 as a Short Action.'),
  mod('Reactor Flare Module', 1, 1, 2, '2 EP. Fire a reactor flare to any point at Long Range; visible to Far Range.'),
  mod('Survey Scanner', 1, 1, 2, '2 EP. Short Action, Scanner: scan a point of interest out to Long Range.', ['Scanner']),
  mod('Self Destruct Module', 1, 1, 1, 'Reaction: destroy your Mech and everything at Close Range.'),
  mod('Weapon Link Module', 1, 1, 3, 'Fire all linked identical weapons as one action, with one Reactor Overload Check.'),
  mod('Damage Assessor', 2, 1, 1, '2 EP. Full readout on a Mech at Medium Range.'),
  mod('Evasion Protocols', 2, 1, 2, '2 EP. Reaction: force a reroll on a hit and take the lower result.', ['Reactive']),
  mod('Pinpoint Targeter', 2, 1, 2, '2 EP. Free Action: name a System or Module on the target to damage on a hit.'),
  mod('Reactor Overload Module', 2, 1, 2, '2 EP. Standard Action, Hacking: force a Mech at Medium Range onto the Reactor Overload Table.', ['Hacking']),
  mod('Comms Tapper', 3, 1, 2, '2 EP. Hacking: listen to anything with Communicator at Medium Range for 10 minutes.', ['Hacking']),
  mod('Encrypted Comms Module', 3, 2, 3, 'Communicator: an unlistenable, unhackable channel.', ['Communicator']),
  mod('ECM Transmitter', 3, 1, 3, '3 EP. Block hacking, scanning, targeting and shields at Close Range for 10 minutes.'),
  mod('Laser Guidance', 3, 1, 2, '3 EP. Free Action, Targeter: your next ranged attack automatically hits.', ['Targeter']),
  mod('Multi-Targeter', 3, 2, 2, '1 EP per weapon. Attack with each weapon system as a single action, different targets.', ['Targeter']),
];

/** Everything mountable, keyed by name. The printed table wins over a pregen's shorthand. */
const pregenItems: CatalogueItem[] = PREGENS.flatMap((p) => p.mech.items as CatalogueItem[]);

export const GEAR: Record<string, CatalogueItem> = Object.fromEntries([
  ...pregenItems.map((i) => [i.name, i] as const),
  ...[...BOOK_SYSTEMS, ...BOOK_MODULES].map((i) => [i.name, i] as const),
]);

/** In-scene actions, keyed by item name. Items not listed are passive. */
const ACTIONS: Record<string, GearAction> = {
  'Welding Laser': { kind: 'repair', amount: 3, ep: 2 },
  'Shield Projector': { kind: 'shield', ep: 1 },
  'Survey Scanner': { kind: 'scan', ep: 2 },
  'Damage Assessor': { kind: 'scan', ep: 2 },
  'Comms Tapper': { kind: 'scan', ep: 2 },
  'Database Hacking Chip': { kind: 'hack', ep: 1 },
  'Reactor Overload Module': { kind: 'hack', ep: 2 },
  'Reactor Overload': { kind: 'hack', ep: 2 },
  'Pinpoint Targeter': { kind: 'targeter', ep: 2 },
  'Laser Guidance': { kind: 'targeter', ep: 3 },
  'Multi-Targeter': { kind: 'targeter', ep: 1 },
  'Chaff Launcher': { kind: 'chaff', ep: 1 },
  'ECM Transmitter': { kind: 'chaff', ep: 3 },
  'Evasion Protocols': { kind: 'evasion', ep: 2 },
  'Firewall Module': { kind: 'evasion', ep: 2 },
  'Reactor Flare Module': { kind: 'flare', ep: 2 },
  'Offensive Protocols': { kind: 'damage', amount: 3, ep: 0 },
  'Personal Recreation Device': { kind: 'stress', amount: 4, ep: 0 },
  'Self Destruct Module': { kind: 'selfdestruct', ep: 0 },
};

for (const [name, action] of Object.entries(ACTIONS)) {
  const item = GEAR[name];
  if (item) item.action = action;
}

export const GEAR_NAMES = Object.keys(GEAR).sort((a, b) => a.localeCompare(b));

export const gearByName = (name: string): CatalogueItem | undefined => GEAR[name];

/** Both tables in one list, ordered by Tech Level then name. */
export const CATALOGUE: CatalogueItem[] = [...BOOK_SYSTEMS, ...BOOK_MODULES].sort(
  (a, b) => a.tech - b.tech || a.name.localeCompare(b.name),
);

const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/** The weapons a set of mounted item names puts on the field. */
export function weaponsFromItems(names: string[]): Weapon[] {
  const seen: Record<string, number> = {};
  const out: Weapon[] = [];
  for (const name of names) {
    const item = GEAR[name];
    if (!item?.weapon) continue;
    const base = slug(name);
    seen[base] = (seen[base] ?? 0) + 1;
    out.push({
      ...item.weapon,
      name: item.name,
      id: seen[base] === 1 ? base : `${base}-${seen[base]}`,
    });
  }
  return out;
}

/** Every Mech can always ram. */
export const RAMMING: Weapon = {
  id: 'rams',
  name: 'Ramming/Improvised',
  damage: 1,
  damageType: 'SP',
  range: 'Close',
  traits: ['Improvised'],
};
