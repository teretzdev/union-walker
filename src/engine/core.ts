// Pure rules core: types, dice, and the five d20 tables.
// No React, no DOM, no globals — the UI only reads what this produces.

export type RangeBand = 'Close' | 'Medium' | 'Long' | 'Far';

export const RANGE_BANDS: RangeBand[] = ['Close', 'Medium', 'Long', 'Far'];

export const rangeIndex = (band: RangeBand): number => RANGE_BANDS.indexOf(band);

/** Distance in range bands between two units. */
export const distance = (a: RangeBand, b: RangeBand): number =>
  Math.abs(rangeIndex(a) - rangeIndex(b));

export type DamageType = 'SP' | 'HP';

export type OutcomeBand = 'cascade' | 'failure' | 'tough' | 'success' | 'nailed';

export interface Weapon {
  id: string;
  name: string;
  damage: number;
  damageType: DamageType;
  range: RangeBand;
  traits: string[];
  /** Heat generated when the weapon is fired. */
  heat?: number;
  /** Energy points spent to fire. */
  ep?: number;
}

export type UnitKind = 'mech' | 'pilot' | 'creature';

/** How long a reactor shutdown holds a Mech down, in seconds of real play. */
export const REBOOT_SECONDS = 3.2;

export interface Unit {
  id: string;
  name: string;
  side: 'union' | 'npc';
  kind: UnitKind;
  range: RangeBand;
  sp: number;
  maxSp: number;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  heat: number;
  heatCap: number;
  stress: number;
  stressCap: number;
  tech: number;
  salvage: number;
  cargo: number;
  weapons: Weapon[];
  traits: string[];
  /** Mounted System names, in the order they were installed. */
  systems: string[];
  /** Mounted Module names. */
  modules: string[];
  /** Overdrive / Flow grant one extra action. */
  extraAction?: boolean;
  /** Advanced Shield Dome: active until deactivated, burning EP against damage. */
  shieldActive?: boolean;
  /** Gear or an Ability has lined up the next shot: it cannot miss. */
  autoHit?: boolean;
  /** Chaff is up: the next incoming shot misses. */
  chaff?: boolean;
  /** Evasion is up: the next incoming hit is rerolled, lower result stands. */
  evasion?: boolean;
  /** Snipe is up: the next ranged attack deals double damage. */
  snipe?: boolean;
  /** Flat bonus to the next attack, from gear such as Offensive Protocols. */
  nextBonus?: number;
  /** Seconds left as a Vulnerable target: damage against it doubles. */
  vulnerableFor?: number;
  chassisAbility?: string;
  critTable: 'standard' | 'reinforced';
  shutdown: boolean;
  /** Seconds of shutdown left before the reactor reboots; absent means indefinite. */
  rebootFor?: number;
  destroyed: boolean;
  /** Chassis crippled but salvageable: no actions, still on the field. */
  inoperable?: boolean;
  /** NPC only: rough tactical aggression, 0–1. */
  aggression?: number;
}

// ---------------------------------------------------------------- dice

/** Serializable PRNG state for mulberry32. */
export const nextRandom = (seed: number): [value: number, seed: number] => {
  const s = (seed + 0x6d2b79f5) >>> 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, s];
};

/** Rolls a d20 from a seed, returning the value and the next seed. */
export const rollD20 = (seed: number): [number, number] => {
  const [value, next] = nextRandom(seed);
  return [1 + Math.floor(value * 20), next];
};

export const rollBand = (n: number): OutcomeBand => {
  if (n >= 20) return 'nailed';
  if (n >= 11) return 'success';
  if (n >= 6) return 'tough';
  if (n >= 2) return 'failure';
  return 'cascade';
};

// ---------------------------------------------------------------- tables

export interface TableRow<T extends string> {
  min: number;
  max: number;
  kind: T;
  title: string;
  effect: string;
}

export type ReactorKind = 'overdrive' | 'overheat' | 'module' | 'system' | 'meltdown';
export type StressKind = 'flow' | 'frozen' | 'fumble' | 'flounder' | 'flight';
export type CritDamageKind = 'miraculous' | 'core' | 'module' | 'system' | 'catastrophic';
export type CritInjuryKind = 'miraculous' | 'unconscious' | 'minor' | 'major' | 'death';
export type InitiativeKind = 'two-pc' | 'one-pc' | 'npc-players-choice' | 'one-npc' | 'two-npc';

export const REACTOR_TABLE: TableRow<ReactorKind>[] = [
  { min: 20, max: 20, kind: 'overdrive', title: 'Reactor Overdrive', effect: 'The reactor goes into overdrive: take an additional action this turn, or push your next roll free within 10 minutes.' },
  { min: 11, max: 19, kind: 'overheat', title: 'Reactor Overheat', effect: 'The Mech automatically shuts down. No move or actions for the rest of this turn and the next; all attacks against it deal double damage.' },
  { min: 6, max: 10, kind: 'module', title: 'Module Overload', effect: 'One of the Mech\u2019s Modules (Mediator\u2019s choice, or at random) is destroyed.' },
  { min: 2, max: 5, kind: 'system', title: 'System Overload', effect: 'One of the Mech\u2019s Systems (Mediator\u2019s choice, or at random) is destroyed.' },
  { min: 1, max: 1, kind: 'meltdown', title: 'Reactor Meltdown', effect: 'The Mech and every mounted System and Module are destroyed. Everything at Close Range takes SP damage equal to its Max SP. The Pilot dies without a means of escape.' },
];

export const STRESS_TABLE: TableRow<StressKind>[] = [
  { min: 20, max: 20, kind: 'flow', title: 'Flow', effect: 'Calm focus: take an additional action this turn, or push an action for free within 10 minutes.' },
  { min: 11, max: 19, kind: 'frozen', title: 'Frozen', effect: 'You freeze: no move or actions this turn or the next. Attacks against you deal double damage while frozen.' },
  { min: 6, max: 10, kind: 'fumble', title: 'Fumble', effect: 'A tough choice between two undesirable actions — pick one.' },
  { min: 2, max: 5, kind: 'flounder', title: 'Flounder', effect: 'A severe setback chosen by the Mediator.' },
  { min: 1, max: 1, kind: 'flight', title: 'Flight', effect: 'Spend your turn escaping the situation the most direct way. You may defend but not attack until you are at Far Range.' },
];

export const CRIT_DAMAGE_TABLE: TableRow<CritDamageKind>[] = [
  { min: 20, max: 20, kind: 'miraculous', title: 'Miraculous Survival', effect: 'The Mech is somehow intact: 1 SP and fully operational.' },
  { min: 11, max: 19, kind: 'core', title: 'Core Damage', effect: 'The chassis is damaged and inoperational.' },
  { min: 6, max: 10, kind: 'module', title: 'Module Destruction', effect: 'A Module is destroyed; the chassis is damaged and inoperational.' },
  { min: 2, max: 5, kind: 'system', title: 'System Destruction', effect: 'A System is destroyed; the chassis is damaged and inoperational.' },
  { min: 1, max: 1, kind: 'catastrophic', title: 'Catastrophic Damage', effect: 'Mech and all mounted Systems and Modules destroyed. Without an Escape trait the Pilot drops to 0 HP.' },
];

export const CRIT_INJURY_TABLE: TableRow<CritInjuryKind>[] = [
  { min: 20, max: 20, kind: 'miraculous', title: 'Miraculous Survival', effect: '1 HP and conscious.' },
  { min: 11, max: 19, kind: 'unconscious', title: 'Unconsciousness', effect: 'Stable at 0 HP, unconscious. Wakes in 1 hour with 1 HP.' },
  { min: 6, max: 10, kind: 'minor', title: 'Minor Injury', effect: 'Stress Cap \u22122 until a week in the Medbay. Unconscious as above.' },
  { min: 2, max: 5, kind: 'major', title: 'Major Injury', effect: 'Max HP \u22122 until two weeks in the Medbay. Unconscious as above.' },
  { min: 1, max: 1, kind: 'death', title: 'Death', effect: 'The Pilot dies.' },
];

export const INITIATIVE_TABLE: TableRow<InitiativeKind>[] = [
  { min: 20, max: 20, kind: 'two-pc', title: 'Two players act first', effect: 'Two player characters chosen by the players act, then the NPC group.' },
  { min: 11, max: 19, kind: 'one-pc', title: 'One player acts first', effect: 'One player character acts, then one NPC chosen by the Mediator.' },
  { min: 6, max: 10, kind: 'npc-players-choice', title: 'One NPC, chosen by the players', effect: 'One NPC acts, then one character chosen by the players.' },
  { min: 2, max: 5, kind: 'one-npc', title: 'One NPC acts first', effect: 'One NPC chosen by the Mediator, then one player character.' },
  { min: 1, max: 1, kind: 'two-npc', title: 'Two NPCs act first', effect: 'Two NPCs act, then one player character is chosen.' },
];

export function lookupRow<T extends string>(table: TableRow<T>[], roll: number): TableRow<T> {
  const row = table.find((r) => roll >= r.min && roll <= r.max);
  if (!row) throw new Error(`No table row for roll ${roll}`);
  return row;
}

/** Reactor/Stress check: d20 at or under current value means something went wrong. A 20 always succeeds. */
export const checkOverload = (roll: number, current: number): boolean =>
  roll !== 20 && roll <= current;
