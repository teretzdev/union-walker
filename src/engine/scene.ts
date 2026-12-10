import {
  CRIT_DAMAGE_TABLE,
  CRIT_INJURY_TABLE,
  REACTOR_TABLE,
  REBOOT_SECONDS,
  type TableRow,
  type CritDamageKind,
  type ReactorKind,
  type OutcomeBand,
  type RangeBand,
  type Unit,
  RANGE_BANDS,
  distance,
  lookupRow,
  rangeIndex,
  rollBand,
  rollD20,
} from './core';
import { absorbWithShield, applyDamage, canReach, computeDamage, SHIELD_DOME, type DamageResult } from './combat';
import type { Pregen } from '../data/pregens';

export interface LogLine {
  id: number;
  tone: 'roll' | 'hit' | 'miss' | 'heat' | 'table' | 'system' | 'salvage' | 'turn';
  text: string;
}

export interface ScrapPile {
  tech: number;
  amount: number;
  source: string;
}

export interface PilotState {
  hp: number;
  maxHp: number;
  ap: number;
  maxAp: number;
  stress: number;
  stressCap: number;
}

export interface PendingAttack {
  targetId: string;
  weaponId: string;
  roll: number;
  pushed: boolean;
  /** Heat or stress added by the push, already applied. */
  pushCost?: number;
  overload?: { roll: number; row: TableRow<ReactorKind>; title: string };
}

/** What ends the scene in the Union's favour. */
export type Objective =
  | { kind: 'destroy' }
  | { kind: 'target'; profileId: string; label: string }
  | { kind: 'survive'; volleys: number };

export const DEFAULT_OBJECTIVE: Objective = { kind: 'destroy' };

/** One line the HUD can show for the job. */
export const objectiveLabel = (objective: Objective): string =>
  objective.kind === 'destroy'
    ? 'Clear the field'
    : objective.kind === 'target'
      ? `Break the ${objective.label}`
      : `Hold out: ${objective.volleys} enemy activations`;

export interface SceneState {
  /** Encounter name, carried so the crawler can record the job. */
  title: string;
  objective: Objective;
  /** Enemy activations resolved so far, for hold-out objectives. */
  volleys: number;
  phase: 'scene' | 'aftermath';
  seed: number;
  round: number;
  turn: 'union' | 'npc';
  npcCursor: number;
  units: Unit[];
  playerId: string;
  /** The job board offer this scene answers, if any. */
  missionId?: string;
  pilot: PilotState;
  moved: boolean;
  acted: boolean;
  pushed: boolean;
  pending: PendingAttack | null;
  log: LogLine[];
  scrap: ScrapPile[];
  /** Contract pay on top of the wrecks, collected only on a win. */
  bonus: ScrapPile | null;
  status: 'playing' | 'won' | 'lost';
}

/** The feed only ever shows the last ten lines; the state keeps a little more. */
export const LOG_LIMIT = 60;

const nextId = (log: LogLine[]) => (log.length ? log[log.length - 1].id + 1 : 1);

const push = (log: LogLine[], tone: LogLine['tone'], text: string): LogLine[] => {
  const next = [...log, { id: nextId(log), tone, text }];
  return next.length > LOG_LIMIT ? next.slice(next.length - LOG_LIMIT) : next;
};

/** Appends one line to a scene log, for adapters that only hold a state. */
export const pushLine = push;

const draw = (seed: number): [number, number] => rollD20(seed);

const unitById = (state: SceneState, id: string): Unit | undefined =>
  state.units.find((u) => u.id === id);

export const player = (state: SceneState): Unit =>
  state.units.find((u) => u.id === state.playerId)!;

/**
 * Routes damage through any active Shield Dome: the dome's own, or one covering
 * its band ("anything within Close Range of the Mirror Ball"). The dome pays EP
 * equal to the damage it stops; the overflow lands on the target.
 */
function routeShield(
  state: SceneState,
  targetId: string,
  damage: DamageResult,
): { state: SceneState; damage: DamageResult } {
  const target = unitById(state, targetId);
  if (!target || damage.misses || damage.amount <= 0) return { state, damage };

  const dome = state.units.find(
    (u) =>
      u.shieldActive &&
      u.ep > 0 &&
      !u.destroyed &&
      (u.id === target.id || distance(u.range, target.range) === 0),
  );
  if (!dome) return { state, damage };

  const { damage: dealt, absorbed, ep } = absorbWithShield(damage, dome);
  const line =
    dealt.amount > 0
      ? `${dome.name}: Shield Dome absorbs ${absorbed} damage for ${absorbed} Energy (${ep}/${dome.maxEp}) — ${dealt.amount} gets through.`
      : `${dome.name}: Shield Dome absorbs ${absorbed} damage for ${absorbed} Energy (${ep}/${dome.maxEp}) — nothing gets through.`;

  return {
    state: {
      ...state,
      units: state.units.map((u) => (u.id === dome.id ? { ...u, ep } : u)),
      log: push(state.log, 'system', line),
    },
    damage: dealt,
  };
}

/** Chassis bonuses that apply to a mech's attacks. */
export function attackBonus(attacker: Unit, target: Unit): { amount: number; label?: string } {
  if (attacker.chassisAbility?.includes('Close Range Protocols')) {
    const close = attacker.range === target.range;
    if (close) {
      const amount = attacker.chassisAbility.includes('additional 1 SP') ? 1 : 2;
      return { amount, label: 'Close Range Protocols' };
    }
  }
  return { amount: 0 };
}

/** Optional starting condition, used by the campaign layer. */
export interface SceneStart {
  /** A pre-built Unit (campaign damage and mounted gear); defaults to a fresh pregen Mech. */
  unit?: Unit;
  pilotHp?: number;
  pilotStress?: number;
  /** What counts as a win; defaults to clearing the field. */
  objective?: Objective;
  /** Job pay, banked with the salvage when the scene is won. */
  bonus?: ScrapPile | null;
  /** The job board offer this scene answers. */
  missionId?: string;
}

export function newScene(
  pregen: Pregen,
  encounterName: string,
  npcs: Unit[],
  seed = 1337,
  start: SceneStart = {},
): SceneState {
  const mech = start.unit ?? pregen.toUnit('mech');
  const pilot: PilotState = {
    hp: start.pilotHp ?? pregen.pilot.hp,
    maxHp: pregen.pilot.hp,
    ap: pregen.pilot.ap,
    maxAp: pregen.pilot.ap,
    stress: start.pilotStress ?? 0,
    stressCap: pregen.pilot.stress,
  };

  // "You Shot First" sets the opener; otherwise roll the initiative table.
  const opening: 'union' | 'npc' = pregen.id === 'scout' ? 'union' : 'union';

  return {
    title: encounterName,
    objective: start.objective ?? DEFAULT_OBJECTIVE,
    volleys: 0,
    phase: 'scene',
    seed,
    round: 1,
    turn: opening,
    npcCursor: 0,
    units: [mech, ...npcs],
    playerId: mech.id,
    missionId: start.missionId,
    pilot,
    moved: false,
    acted: false,
    pushed: false,
    pending: null,
    log: [
      { id: 1, tone: 'system', text: `Action scene: ${encounterName}. ${pregen.callsign} takes the field in the ${pregen.mech.name}.` },
      { id: 2, tone: 'turn', text: 'Group initiative — the Union acts first. Move one range band and take one Standard Action.' },
    ],
    scrap: [],
    bonus: start.bonus ?? null,
    status: 'playing',
  };
}

/** Declares an attack. The die is rolled now; Push must be decided before the outcome resolves. */
export function beginAttack(state: SceneState, targetId: string, weaponId: string): SceneState {
  if (state.pending || state.status !== 'playing' || state.turn !== 'union') return state;
  const me = player(state);
  const weapon = me.weapons.find((w) => w.id === weaponId);
  const target = unitById(state, targetId);
  if (!weapon || !target || target.destroyed) return state;

  if (!canReach(weapon, me, target)) {
    return {
      ...state,
      log: push(state.log, 'system', `${weapon.name} cannot reach a target at ${target.range} range.`),
    };
  }
  if (weapon.heat && me.heat + weapon.heat > me.heatCap) {
    return {
      ...state,
      log: push(
        state.log,
        'heat',
        `Cannot fire ${weapon.name}: ${weapon.heat} Heat would take the reactor past its cap of ${me.heatCap}.`,
      ),
    };
  }
  if (weapon.ep && me.ep < weapon.ep) {
    return {
      ...state,
      log: push(state.log, 'system', `Not enough Energy for ${weapon.name} (${weapon.ep} EP).`),
    };
  }

  const [roll, nextSeed] = draw(state.seed);
  const band = rollBand(roll);
  const bandLabel =
    band === 'nailed' ? 'Nailed It' : band === 'success' ? 'Success' : band === 'tough' ? 'Tough Choice' : band === 'failure' ? 'Failure' : 'Cascade Failure';

  let next: SceneState = { ...state, seed: nextSeed, pending: { targetId, weaponId, roll, pushed: false } };
  if (weapon.heat) next = spendHeat(next, weapon.heat, `${weapon.name} runs hot`);
  if (weapon.ep) next = { ...next, units: next.units.map((u) => (u.id === next.playerId ? { ...u, ep: u.ep - (weapon.ep ?? 0) } : u)) };

  next = { ...next, log: push(next.log, 'roll', `${weapon.name} → d20: ${roll} — ${bandLabel}.`) };
  next = checkHeatTriggers(next);
  return next;
}

function spendHeat(state: SceneState, amount: number, reason: string): SceneState {
  const me = player(state);
  const heat = Math.min(me.heatCap, me.heat + amount);
  return {
    ...state,
    units: state.units.map((u) => (u.id === me.id ? { ...u, heat } : u)),
    log: push(state.log, 'heat', `${reason}: +${amount} Heat (${heat}/${me.heatCap}).`),
  };
}

/** Pushing rerolls, costs 2 Heat, and forces a Reactor Overload Check. The attack still resolves. */
export function pushRoll(state: SceneState): SceneState {
  if (!state.pending || state.pending.pushed) return state;
  const me = player(state);
  if (state.pushed) {
    return { ...state, log: push(state.log, 'system', 'The reactor has already been pushed this turn.') };
  }
  if (me.heat + 2 > me.heatCap) {
    return {
      ...state,
      log: push(state.log, 'heat', `Cannot push: 2 more Heat would exceed the cap of ${me.heatCap}.`),
    };
  }

  const [roll, nextSeed] = draw(state.seed);
  let next: SceneState = { ...state, seed: nextSeed, pushed: true };
  next = spendHeat(next, 2, 'Push');

  // Reactor Overload Check: d20 at or under current Heat means trouble.
  const [check, seed2] = draw(next.seed);
  const heat = player(next).heat;
  const overloaded = check !== 20 && check <= heat;
  next = { ...next, seed: seed2 };

  if (!overloaded) {
    next = {
      ...next,
      log: push(next.log, 'heat', `Reactor Overload Check → d20: ${check} against ${heat} Heat — holds.`),
    };
  } else {
    const [tableRoll, seed3] = draw(next.seed);
    const row = lookupRow(REACTOR_TABLE, tableRoll);
    next = { ...next, seed: seed3 };
    next = {
      ...next,
      log: push(next.log, 'table', `Reactor Overload Check → d20: ${check} against ${heat} Heat — overload! Table: ${tableRoll} — ${row.title}. ${row.effect}`),
      pending: { ...next.pending!, pushCost: 2, overload: { roll: tableRoll, row, title: row.title } },
    };
    next = applyReactorResult(next, row.kind, me.id);
  }

  const band = rollBand(roll);
  const bandLabel =
    band === 'nailed' ? 'Nailed It' : band === 'success' ? 'Success' : band === 'tough' ? 'Tough Choice' : band === 'failure' ? 'Failure' : 'Cascade Failure';
  return {
    ...next,
    pending: { ...next.pending!, roll, pushed: true, pushCost: 2 },
    log: push(next.log, 'roll', `Pushed → d20: ${roll} — ${bandLabel}. The second result stands.`),
  };
}

function applyReactorResult(state: SceneState, kind: ReactorKind, unitId: string): SceneState {
  const unit = unitById(state, unitId);
  if (!unit) return state;

  const update = (patch: Partial<Unit>): SceneState => ({
    ...state,
    units: state.units.map((u) => (u.id === unitId ? { ...u, ...patch } : u)),
  });

  switch (kind) {
    case 'overdrive':
      return update({ extraAction: true, heat: unit.heat });
    case 'overheat':
      return update({ shutdown: true, rebootFor: REBOOT_SECONDS });
    case 'module': {
      const [lost, ...rest] = unit.modules;
      return {
        ...update({ modules: rest }),
        log: push(state.log, 'table', lost ? `${lost} is destroyed.` : 'No Modules left to destroy — the shock hits the Systems instead.'),
      };
    }
    case 'system': {
      const [lost, ...rest] = unit.systems;
      return {
        ...update({ systems: rest }),
        log: push(state.log, 'table', lost ? `${lost} is destroyed.` : 'No Systems left to destroy.'),
      };
    }
    case 'meltdown':
      return {
        ...update({ destroyed: true, sp: 0 }),
        status: 'lost',
        log: push(state.log, 'table', 'Reactor Meltdown. The Mech is gone.'),
      };
    default:
      return state;
  }
}

/** Reaching the Heat Cap, or starting a turn there, also forces an Overload Check. */
export function checkHeatTriggers(state: SceneState): SceneState {
  let next = state;
  const me = player(next);
  if (me.shutdown || me.destroyed) return next;
  if (me.heat >= me.heatCap) {
    const [check, seed] = draw(next.seed);
    next = { ...next, seed };
    if (check !== 20 && check <= me.heat) {
      const [tableRoll, seed2] = draw(next.seed);
      const row = lookupRow(REACTOR_TABLE, tableRoll);
      next = { ...next, seed: seed2, log: push(next.log, 'table', `At Heat Cap — Overload Check ${check} fails. Table: ${tableRoll} — ${row.title}.`) };
      next = applyReactorResult(next, row.kind, me.id);
    } else {
      next = { ...next, log: push(next.log, 'heat', `At Heat Cap — Overload Check ${check} holds.`) };
    }
  }
  return next;
}

/** Commits the pending roll: apply damage, consequences and any table results. */
export function acceptRoll(state: SceneState): SceneState {
  if (!state.pending) return state;
  const { targetId, weaponId, roll } = state.pending;
  const me = player(state);
  const weapon = me.weapons.find((w) => w.id === weaponId);
  let target = unitById(state, targetId);
  if (!weapon || !target) return { ...state, pending: null };

  const { amount, label } = attackBonus(me, target);
  const result = computeDamage({ roll, weapon, attacker: me, target: { ...target, traits: target.traits }, bonus: amount });

  let next: SceneState = { ...state, pending: null, acted: true };

  if (result.misses) {
    const band = result.band === 'cascade' ? 'Cascade Failure' : 'Failure';
    next = {
      ...next,
      log: push(next.log, 'miss', `${band} — ${weapon.name} misses.${result.band === 'cascade' ? ' Something goes badly wrong.' : ''}`),
    };
    // A Cascade Failure forces a Pilot Stress Check, the fiction's usual cost.
    if (result.band === 'cascade') next = pilotStressCheck(next, 'Cascade Failure');
    return next;
  }

  const bandLabel = result.band === 'nailed' ? 'Nailed It' : result.band === 'success' ? 'Success' : 'Tough Choice';
  const noteText = result.notes.length ? ` (${result.notes.join('; ')})` : '';
  const bonusText = label ? ` [${label}]` : '';
  next = {
    ...next,
    log: push(next.log, 'hit', `${bandLabel}${bonusText} — ${weapon.name} deals ${result.amount} ${result.pool}${noteText}.`),
  };

  // A Shield Dome may cancel some or all of the damage before it lands. Re-read
  // the target afterwards so the dome's spent EP is not overwritten below.
  const routed = routeShield(next, targetId, result);
  next = routed.state;
  target = applyDamage(unitById(next, targetId) ?? target, routed.damage);

  if (result.band === 'tough') {
    next = { ...next, log: push(next.log, 'table', 'Tough Choice: you connect, but something has gone wrong — take a complication or 2 Stress.') };
    next = pilotStressCheck(next, 'Tough Choice');
  }

  if (target.sp <= 0 || (target.kind !== 'mech' && target.hp <= 0)) {
    next = rollCritical(next, target);
  } else {
    next = { ...next, units: next.units.map((u) => (u.id === targetId ? target : u)) };
  }

  return checkVictory(next);
}

function pilotStressCheck(state: SceneState, reason: string): SceneState {
  const stress = Math.min(state.pilot.stressCap, state.pilot.stress + 2);
  return {
    ...state,
    pilot: { ...state.pilot, stress },
    log: push(state.log, 'heat', `${reason}: Pilot +2 Stress (${stress}/${state.pilot.stressCap}).`),
  };
}

function rollCritical(state: SceneState, target: Unit): SceneState {
  const [roll, seed] = draw(state.seed);
  const isMech = target.kind === 'mech';
  let next: SceneState = { ...state, seed };

  if (isMech && target.critTable === 'reinforced') {
    const reinforced =
      roll >= 20
        ? { title: 'Reinforced Chassis holds', text: 'intact and operational with 1 SP.' , destroy: false, sp: 1 }
        : roll >= 11
        ? { title: 'Reinforced Chassis holds', text: 'inoperational for one turn, then 1 SP and operational.', destroy: false, sp: 0 }
        : { title: 'Reinforced Chassis buckles', text: 'a System is destroyed; inoperational.', destroy: false, sp: 0 };
    next = {
      ...next,
      units: next.units.map((u) => u.id === target.id ? { ...u, sp: reinforced.sp, shutdown: true, rebootFor: REBOOT_SECONDS, destroyed: reinforced.destroy } : u),
      log: push(next.log, 'table', `Critical damage → d20: ${roll} — ${reinforced.title}: ${reinforced.text}`),
    };
    return next;
  }

  const row = lookupRow(CRIT_DAMAGE_TABLE, roll);
  const kills = row.kind === 'catastrophic' || (target.side === 'npc' && row.kind !== 'miraculous');

  next = {
    ...next,
    units: next.units.map((u) =>
      u.id === target.id
        ? {
            ...u,
            sp: row.kind === 'miraculous' ? 1 : 0,
            shutdown: row.kind !== 'miraculous',
            rebootFor: row.kind !== 'miraculous' ? REBOOT_SECONDS : 0,
            destroyed: kills,
            inoperable: row.kind !== 'miraculous' && target.side === 'union',
            systems: row.kind === 'catastrophic' ? [] : u.systems,
            modules: row.kind === 'catastrophic' ? [] : u.modules,
          }
        : u,
    ),
    log: push(next.log, 'table', `Critical damage → d20: ${roll} — ${row.title}. ${row.effect}`),
  };

  if (row.kind === 'catastrophic') {
    const [injuryRoll, seed2] = draw(next.seed);
    const injury = lookupRow(CRIT_INJURY_TABLE, injuryRoll);
    next = {
      ...next,
      seed: seed2,
      log: push(next.log, 'table', `No escape system: the Pilot rolls on Critical Injury → d20: ${injuryRoll} — ${injury.title}.`),
    };
    if (injury.kind === 'death') {
      next = {
        ...next,
        pilot: { ...next.pilot, hp: 0 },
        status: 'lost',
        log: push(next.log, 'table', 'The Pilot does not survive.'),
      };
    }
  }
  return next;
}

/** Gear that gets a Pilot out of a dying Mech. */
const ESCAPE_GEAR = ['Emergency Hatch', 'Ejection System'];

/**
 * A wrecked Mech is not automatically a dead Pilot: escape gear gets them clear,
 * and without it they roll on Critical Injury and usually come home at 0 HP.
 * Either way the HP that comes back to the crawler is the HP they actually have.
 */
function pilotAfterLoss(state: SceneState, me: Unit): SceneState {
  const escape = me.systems.find((name) => ESCAPE_GEAR.some((gear) => name.includes(gear)));
  if (escape) {
    return {
      ...state,
      log: push(state.log, 'system', `The ${escape} blows: the Pilot gets clear at ${state.pilot.hp} HP.`),
    };
  }
  const [roll, seed] = draw(state.seed);
  const injury = lookupRow(CRIT_INJURY_TABLE, roll);
  return {
    ...state,
    seed,
    pilot: { ...state.pilot, hp: injury.kind === 'miraculous' ? Math.max(1, state.pilot.hp) : 0 },
    log: push(
      state.log,
      'table',
      `No escape system: Pilot Critical Injury → d20: ${roll} — ${injury.title}. ${injury.effect}`,
    ),
  };
}

/** Whether the job is done, which is not always the same as a cleared field. */
export function objectiveMet(state: SceneState): boolean {
  const objective = state.objective ?? DEFAULT_OBJECTIVE;
  const living = state.units.filter((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);
  if (objective.kind === 'survive') return state.volleys >= objective.volleys || living.length === 0;
  if (objective.kind === 'target') {
    const marked = state.units.find((u) => u.side === 'npc' && u.id.startsWith(`npc-${objective.profileId}-`));
    return !!marked && (marked.destroyed || !!marked.inoperable);
  }
  return living.length === 0;
}

export function checkVictory(state: SceneState): SceneState {
  if (state.status !== 'playing') return state;
  const me = state.units.find((u) => u.side === 'union');
  const wrecked = !!me && (me.destroyed || !!me.inoperable);
  if (wrecked || state.pilot.hp <= 0) {
    const next = wrecked && me && state.pilot.hp > 0 ? pilotAfterLoss(state, me) : state;
    return {
      ...next,
      phase: 'aftermath',
      status: 'lost',
      log: push(
        next.log,
        'table',
        next.pilot.hp <= 0
          ? 'The Pilot is down. The crew pulls back to the crawler.'
          : 'The Mech is out of the fight. The crew pulls back to the crawler.',
      ),
    };
  }
  if (!objectiveMet(state)) return state;
  // Wrecks are what you salvage: each one is worth half its salvage value in
  // scrap of its own Tech Level, rounded up (the quickstart's "Nuts and Bolts"
  // result, taken without the extra Salvaging roll).
  const wrecks: ScrapPile[] = state.units
    .filter((u) => u.side === 'npc' && u.destroyed)
    .map((u) => ({
      tech: u.tech,
      amount: Math.ceil(u.salvage / 2),
      source: u.name,
    }))
    .filter((s) => s.amount > 0);
  const scrap = state.bonus ? [...wrecks, state.bonus] : wrecks;
  const headline =
    state.objective.kind === 'destroy' ? 'The last hostile is down.' : 'The job is done.';
  return {
    ...state,
    phase: 'aftermath',
    status: 'won',
    scrap,
    log: push(state.log, 'salvage', `${headline} Salvage on the field: ${scrap.reduce((n, s) => n + s.amount, 0)} scrap.`),
  };
}

export function moveBand(state: SceneState, direction: 'closer' | 'further'): SceneState {
  if (state.turn !== 'union' || state.status !== 'playing' || state.moved) return state;
  const me = player(state);
  if (me.shutdown) {
    return { ...state, log: push(state.log, 'system', 'The Mech is shut down and cannot move.') };
  }
  const idx = rangeIndex(me.range);
  const nextIdx = direction === 'closer' ? Math.max(0, idx - 1) : Math.min(RANGE_BANDS.length - 1, idx + 1);
  if (nextIdx === idx) return state;
  const range = RANGE_BANDS[nextIdx];
  return {
    ...state,
    moved: true,
    units: state.units.map((u) => (u.id === me.id ? { ...u, range } : u)),
    log: push(state.log, 'turn', `Moves to ${range} Range.`),
  };
}

/** Ends the Union turn; the NPC group takes one activation, then the round advances. */
export function endTurn(state: SceneState): SceneState {
  if (state.status !== 'playing') return state;
  if (state.pending) return state;
  let next = { ...state, moved: false, acted: false };

  if (next.turn === 'union') {
    next = { ...next, turn: 'npc', log: push(next.log, 'turn', 'The opposition acts.') };
    next = npcActivation(next).state;
    if (next.status !== 'playing') return next;
    return {
      ...next,
      turn: 'union',
      round: next.round + 1,
      moved: false,
      acted: false,
      pushed: false,
      log: push(next.log, 'turn', `Round ${next.round + 1} — the Union acts.`),
    };
  }
  return { ...next, turn: 'union' };
}

export interface VolleyShot {
  from: string;
  to: string;
  roll: number;
  band: OutcomeBand;
  weapon: string;
}

interface Volley {
  state: SceneState;
  shot: VolleyShot | null;
}

/** How much appetite for risk a crew needs before it pushes a missed shot. */
export const AGGRESSION_PUSH = 0.65;

/** The opposition unit due to activate next, before anything about it resolves. */
export const nextNpc = (state: SceneState): Unit | null => {
  const living = state.units.filter((u) => u.side === 'npc' && !u.destroyed);
  if (!living.length) return null;
  return living[state.npcCursor % living.length];
};

export function npcActivation(state: SceneState): Volley {
  const living = state.units.filter((u) => u.side === 'npc' && !u.destroyed);
  if (!living.length) return { state, shot: null };
  const actor = living[state.npcCursor % living.length];
  let next: SceneState = {
    ...state,
    npcCursor: (state.npcCursor + 1) % Math.max(1, living.length),
    volleys: state.volleys + 1,
  };

  if (actor.shutdown) {
    return {
      state: checkVictory({
        ...next,
        log: push(next.log, 'turn', `${actor.name} is shut down (${actor.heat}/${actor.heatCap} Heat) and vents.`),
      }),
      shot: null,
    };
  }

  // Raising the dome is a Standard Action, so that is the activation spent.
  if (actor.traits.includes(SHIELD_DOME) && !actor.shieldActive && actor.ep > 0) {
    return {
      state: checkVictory({
        ...next,
        units: next.units.map((u) => (u.id === actor.id ? { ...u, shieldActive: true } : u)),
        log: push(
          next.log,
          'turn',
          `${actor.name} spends its action raising the Advanced Shield Dome — ${actor.ep} Energy rides on it.`,
        ),
      }),
      shot: null,
    };
  }

  const me = player(next);
  const weapon = actor.weapons[0];
  if (!weapon) return { state: checkVictory(next), shot: null };

  // Close the distance if nothing can reach.
  if (!canReach(weapon, actor, me)) {
    const idx = rangeIndex(actor.range);
    const targetIdx = rangeIndex(me.range);
    const step = idx < targetIdx ? Math.min(idx + 1, 3) : Math.max(idx - 1, 0);
    const range: RangeBand = RANGE_BANDS[step];
    next = {
      ...next,
      units: next.units.map((u) => (u.id === actor.id ? { ...u, range } : u)),
      log: push(next.log, 'turn', `${actor.name} closes to ${range} Range.`),
    };
    if (!canReach(weapon, { ...actor, range }, me)) return { state: checkVictory(next), shot: null };
  }

  const current = next.units.find((u) => u.id === actor.id)!;
  let [roll, seed] = draw(next.seed);
  let attacker: Unit = current;
  next = { ...next, seed };

  // A crew with an appetite for the kill pushes a missed shot: +2 Heat, and the
  // second die stands. Cautious crews take the miss and live with it.
  if (rollBand(roll) === 'failure' || rollBand(roll) === 'cascade') {
    if ((current.aggression ?? 0) >= AGGRESSION_PUSH && current.heat + 2 <= current.heatCap) {
      const [retry, retrySeed] = draw(next.seed);
      roll = retry;
      seed = retrySeed;
      attacker = { ...current, heat: current.heat + 2 };
      next = {
        ...next,
        seed,
        units: next.units.map((u) => (u.id === current.id ? { ...u, heat: attacker.heat } : u)),
        log: push(
          next.log,
          'heat',
          `${actor.name} pushes the shot: +2 Heat (${attacker.heat}/${current.heatCap}).`,
        ),
      };
    }
  }

  const result = computeDamage({ roll, weapon, attacker, target: me });
  const bandLabel = result.band === 'nailed' ? 'Nailed It' : result.band === 'success' ? 'Success' : result.band === 'tough' ? 'Tough Choice' : result.band === 'failure' ? 'Failure' : 'Cascade Failure';
  next = { ...next, log: push(next.log, 'roll', `${actor.name} fires ${weapon.name} → d20: ${roll} — ${bandLabel}.`) };

  const shot: VolleyShot = { from: actor.id, to: me.id, roll, band: result.band, weapon: weapon.name };

  if (result.misses) {
    return { state: checkVictory({ ...next, log: push(next.log, 'miss', `The shot goes wide.`) }), shot };
  }

  next = { ...next, log: push(next.log, 'hit', `${actor.name} hits for ${result.amount} ${result.pool}.`) };
  const damaged = applyDamage(me, result);
  next = { ...next, units: next.units.map((u) => (u.id === me.id ? damaged : u)) };

  if (damaged.sp <= 0) next = rollCritical(next, damaged);
  return { state: checkVictory(next), shot };
}

