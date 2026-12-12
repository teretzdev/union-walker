import {
  CRIT_DAMAGE_TABLE,
  CRIT_INJURY_TABLE,
  REACTOR_TABLE,
  STRESS_TABLE,
  type StressKind,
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
import type { Ability, Pregen } from '../data/pregens';
import { GEAR } from '../data/catalogue';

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
  /** Seconds left frozen by a Stress Check. */
  frozenFor?: number;
  /** Seconds left running for Far Range after a Flight result. */
  flightFor?: number;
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
  /** The Pilot's Abilities, copied in so the scene can use them. */
  abilities: Ability[];
  /** Abilities already spent this scene. */
  usedAbilities: string[];
  /** Mounted gear already used this scene. */
  usedGear: string[];
  /** What the Pilot carries home from a Critical Injury, if anything. */
  injury?: 'minor' | 'major' | 'unconscious' | 'death';
  /** Set while the Pilot is out of the cockpit and acting on foot. */
  foot: { range: RangeBand; hidden: boolean } | null;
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
  /** Campaign injuries and advancement, carried into the Pilot's sheet. */
  pilotMaxHp?: number;
  pilotStressCap?: number;
  bonusAp?: number;
}

export function newScene(
  pregen: Pregen,
  encounterName: string,
  npcs: Unit[],
  seed = 1337,
  start: SceneStart = {},
): SceneState {
  const mech = start.unit ?? pregen.toUnit('mech');
  const maxAp = pregen.pilot.ap + (start.bonusAp ?? 0);
  const pilot: PilotState = {
    hp: start.pilotHp ?? pregen.pilot.hp,
    maxHp: start.pilotMaxHp ?? pregen.pilot.hp,
    ap: maxAp,
    maxAp,
    stress: start.pilotStress ?? 0,
    stressCap: start.pilotStressCap ?? pregen.pilot.stress,
  };

  // The live stage has no turns: the Union always gets the first action.
  const opening: 'union' | 'npc' = 'union';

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
    abilities: [...pregen.pilot.abilities],
    usedAbilities: [],
    usedGear: [],
    foot: null,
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

  // Unwieldy gear cannot be fired on the move.
  if (weapon.traits.includes('Unwieldy') && state.moved) {
    return { ...state, log: push(state.log, 'system', `${weapon.name} is Unwieldy: it cannot fire after a move.`) };
  }

  // A lined-up shot (gear or an Ability) cannot miss.
  const [rolled, nextSeed] = draw(state.seed);
  const roll = me.autoHit ? 11 : rolled;
  const band = rollBand(roll);
  const bandLabel =
    band === 'nailed' ? 'Nailed It' : band === 'success' ? 'Success' : band === 'tough' ? 'Tough Choice' : band === 'failure' ? 'Failure' : 'Cascade Failure';

  let next: SceneState = { ...state, seed: nextSeed, pending: { targetId, weaponId, roll, pushed: false } };
  if (me.autoHit) {
    next = {
      ...next,
      units: next.units.map((u) => (u.id === me.id ? { ...u, autoHit: false } : u)),
      log: push(next.log, 'system', 'The shot is lined up: it cannot miss.'),
    };
  }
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

  const base = attackBonus(me, target);
  const traitBonus =
    (weapon.traits.includes('Targeter') ? 1 : 0) +
    (weapon.traits.includes('Deadly') ? 2 : 0) +
    (me.nextBonus ?? 0);
  const amount = base.amount + traitBonus;
  const label = [base.label, traitBonus ? `+${traitBonus} gear` : null].filter(Boolean).join(', ') || undefined;
  // Guided weapons need no line of sight and always hit.
  const guided = weapon.traits.includes('Guided') && rollBand(roll) === 'failure';
  const result = computeDamage({
    roll: guided ? 11 : roll,
    weapon,
    attacker: me,
    target: { ...target, traits: target.traits },
    bonus: amount,
  });
  if (guided) result.notes.push('Guided: the shot still lands');
  if (me.snipe && result.hit) {
    result.amount *= 2;
    result.notes.push('Snipe: double damage');
  }
  if (target.vulnerableFor && target.vulnerableFor > 0 && result.hit) {
    result.amount *= 2;
    result.notes.push('Vulnerable: double damage');
  }
  if (weapon.traits.includes('Anti-Organic') && target.kind !== 'mech' && result.hit) {
    result.amount *= 2;
    result.notes.push('Anti-Organic: double damage');
  }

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

  // The shot's own side effects: heat, jamming, and blast.
  if (weapon.traits.includes('Overheat')) {
    next = spendHeat(next, 2, `${weapon.name} overheats`);
  }
  if (weapon.traits.includes('Jamming') && target.kind === 'mech' && !target.destroyed) {
    next = {
      ...next,
      units: next.units.map((u) => (u.id === target.id ? { ...u, heat: Math.min(u.heatCap, u.heat + 1) } : u)),
      log: push(next.log, 'heat', `Jamming: ${target.name} gains 1 Heat.`),
    };
  }
  const blast = weapon.traits.find((t) => t.startsWith('Area Effect'))?.match(/\((\d+)\)/);
  if (blast && result.hit) {
    const splash = Number(blast[1]);
    const others = next.units.filter(
      (u) => u.side === 'npc' && u.id !== target.id && !u.destroyed && !u.inoperable && u.range === target.range,
    );
    if (others.length) {
      next = {
        ...next,
        units: next.units.map((u) =>
          others.some((o) => o.id === u.id) ? { ...u, sp: Math.max(0, u.sp - splash), hp: Math.max(0, u.hp - splash) } : u,
        ),
        log: push(next.log, 'hit', `Blast: ${splash} damage to ${others.map((o) => o.name).join(', ')} at ${target.range} Range.`),
      };
    }
  }
  if (me.snipe) {
    next = { ...next, units: next.units.map((u) => (u.id === me.id ? { ...u, snipe: false } : u)) };
  }
  if (me.nextBonus) {
    next = { ...next, units: next.units.map((u) => (u.id === me.id ? { ...u, nextBonus: 0 } : u)) };
  }

  return checkVictory(next);
}

/** Stress Check: d20 at or under current Stress means the Pilot cracks. */
export function stressCheck(
  seed: number,
  stress: number,
): { seed: number; check: number; row: TableRow<StressKind> | null } {
  const [check, next] = draw(seed);
  if (check === 20 || check > stress) return { seed: next, check, row: null };
  const [tableRoll, seed2] = draw(next);
  return { seed: seed2, check, row: lookupRow(STRESS_TABLE, tableRoll) };
}

function pilotStressCheck(state: SceneState, reason: string): SceneState {
  const stress = Math.min(state.pilot.stressCap, state.pilot.stress + 2);
  let next: SceneState = {
    ...state,
    pilot: { ...state.pilot, stress },
    log: push(state.log, 'heat', `${reason}: Pilot +2 Stress (${stress}/${state.pilot.stressCap}).`),
  };

  const result = stressCheck(next.seed, stress);
  next = { ...next, seed: result.seed };
  if (!result.row) return next;

  next = {
    ...next,
    log: push(next.log, 'table', `Stress Check ${result.check} against ${stress} — ${result.row.title}. ${result.row.effect}`),
  };
  return applyStressResult(next, result.row.kind);
}

function applyStressResult(state: SceneState, kind: string): SceneState {
  switch (kind) {
    case 'flow':
      return {
        ...state,
        units: state.units.map((u) => (u.id === state.playerId ? { ...u, extraAction: true } : u)),
      };
    case 'frozen':
      return { ...state, pilot: { ...state.pilot, frozenFor: 2.5 } };
    case 'fumble':
      return { ...state, pilot: { ...state.pilot, ap: Math.max(0, state.pilot.ap - 2) } };
    case 'flounder':
      return { ...state, pilot: { ...state.pilot, stress: Math.min(state.pilot.stressCap, state.pilot.stress + 2) } };
    case 'flight': {
      const moved = moveBand({ ...state, turn: 'union', moved: false }, 'further');
      return { ...moved, pilot: { ...moved.pilot, flightFor: 3 } };
    }
    default:
      return state;
  }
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
    next = {
      ...next,
      injury: injury.kind === 'death' ? 'death' : injury.kind === 'major' ? 'major' : injury.kind === 'minor' ? 'minor' : 'unconscious',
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
    injury: injury.kind === 'death' ? 'death' : injury.kind === 'major' ? 'major' : injury.kind === 'minor' ? 'minor' : 'unconscious',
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

/** Breaks one System or Module on the first live hostile, chosen by the seed. */
function hackTarget(state: SceneState, source: string, targetId?: string): SceneState {
  const target = targetId
    ? state.units.find((u) => u.id === targetId && u.side === 'npc' && !u.destroyed && !u.inoperable)
    : state.units.find((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);
  if (!target) return state;
  const [value, seed] = draw(state.seed);
  const pool = [
    ...target.systems.map((n) => ({ n, kind: 'system' as const })),
    ...target.modules.map((n) => ({ n, kind: 'module' as const })),
  ];
  if (!pool.length) {
    return { ...state, seed, log: push(state.log, 'system', `${source}: ${target.name} has nothing left to break.`) };
  }
  const pick = pool[(value - 1) % pool.length]!;
  const units = state.units.map((u) =>
    u.id === target.id
      ? {
          ...u,
          systems: pick.kind === 'system' ? u.systems.filter((n) => n !== pick.n) : u.systems,
          modules: pick.kind === 'module' ? u.modules.filter((n) => n !== pick.n) : u.modules,
        }
      : u,
  );
  return { ...state, seed, units, log: push(state.log, 'table', `${source}: ${target.name}'s ${pick.n} is destroyed.`) };
}

/** Uses one of the Pilot's Abilities. Each is once per scene and costs AP. */
export function useAbility(state: SceneState, name: string): SceneState {
  if (state.phase !== 'scene' || state.status !== 'playing') return state;
  const ability = state.abilities.find((a) => a.name === name);
  if (!ability?.effect || ability.kind === 'passive') return state;
  if (state.usedAbilities.includes(name)) return state;
  if (state.pilot.ap < ability.cost) {
    return {
      ...state,
      log: push(state.log, 'system', `${name}: not enough AP (${Math.floor(state.pilot.ap)}/${ability.cost}).`),
    };
  }

  const me = player(state);
  let next: SceneState = {
    ...state,
    pilot: { ...state.pilot, ap: state.pilot.ap - ability.cost },
    usedAbilities: [...state.usedAbilities, name],
  };
  const target = next.units.find((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);
  const effect = ability.effect;

  switch (effect.kind) {
    case 'repair': {
      const sp = Math.min(me.maxSp, me.sp + effect.amount);
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, sp } : u)),
        log: push(next.log, 'system', `${name}: ${sp - me.sp} Structure restored (${sp}/${me.maxSp} SP).`),
      };
      break;
    }
    case 'stress': {
      const stress = Math.max(0, next.pilot.stress - effect.amount);
      next = {
        ...next,
        pilot: { ...next.pilot, stress },
        log: push(next.log, 'system', `${name}: Stress down to ${stress}/${next.pilot.stressCap}.`),
      };
      break;
    }
    case 'move':
      next = moveBand({ ...next, turn: 'union', moved: false }, 'closer');
      next = { ...next, log: push(next.log, 'system', `${name}: the Pilot repositions.`) };
      break;
    case 'snipe':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, snipe: true } : u)),
        log: push(next.log, 'system', `${name}: the next ranged attack deals double damage.`),
      };
      break;
    case 'taunt':
      next = { ...next, log: push(next.log, 'system', `${name}: every hostile turns on ${me.name}.`) };
      break;
    case 'vulnerable':
      if (target) {
        next = {
          ...next,
          units: next.units.map((u) => (u.id === target.id ? { ...u, vulnerableFor: 3 } : u)),
          log: push(next.log, 'system', `${name}: ${target.name} is Vulnerable.`),
        };
      }
      break;
    case 'scan':
      if (target) {
        next = {
          ...next,
          log: push(
            next.log,
            'system',
            `${name}: ${target.name} — ${target.sp}/${target.maxSp} SP, ${target.heat}/${target.heatCap} Heat, ${target.range} Range, ${target.weapons.map((w) => w.name).join(', ') || 'unarmed'}.`,
          ),
        };
      }
      break;
    case 'hack':
      next = hackTarget(next, name);
      break;
    case 'cargo':
      next = { ...next, log: push(next.log, 'system', `${name}: +${effect.amount} Cargo Capacity for the trip.`) };
      break;
  }
  return next;
}

/** Uses one mounted System or Module in a scene. Each is once per scene. */
export function useGear(state: SceneState, name: string): SceneState {
  if (state.phase !== 'scene' || state.status !== 'playing') return state;
  const action = GEAR[name]?.action;
  if (!action) return state;
  if (state.usedGear.includes(name)) return state;
  const me = player(state);
  if (me.ep < action.ep) {
    return {
      ...state,
      log: push(state.log, 'system', `${name}: not enough Energy (${Math.floor(me.ep)}/${action.ep} EP).`),
    };
  }

  let next: SceneState = {
    ...state,
    units: state.units.map((u) => (u.id === me.id ? { ...u, ep: u.ep - action.ep } : u)),
    usedGear: [...state.usedGear, name],
  };
  const target = next.units.find((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);

  switch (action.kind) {
    case 'repair': {
      const sp = Math.min(me.maxSp, me.sp + action.amount);
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, sp } : u)),
        log: push(next.log, 'system', `${name}: ${sp - me.sp} Structure patched (${sp}/${me.maxSp} SP).`),
      };
      break;
    }
    case 'shield':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, shieldActive: true } : u)),
        log: push(next.log, 'system', `${name}: the shield is up.`),
      };
      break;
    case 'scan':
      if (target) {
        next = {
          ...next,
          log: push(
            next.log,
            'system',
            `${name}: ${target.name} — ${target.sp}/${target.maxSp} SP, ${target.heat}/${target.heatCap} Heat, ${target.range} Range, ${target.weapons.map((w) => w.name).join(', ') || 'unarmed'}.`,
          ),
        };
      }
      break;
    case 'hack':
      next = hackTarget(next, name);
      break;
    case 'targeter':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, autoHit: true } : u)),
        log: push(next.log, 'system', `${name}: the next shot is lined up.`),
      };
      break;
    case 'chaff':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, chaff: true } : u)),
        log: push(next.log, 'system', `${name}: chaff is out.`),
      };
      break;
    case 'evasion':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, evasion: true } : u)),
        log: push(next.log, 'system', `${name}: evasion protocols are live.`),
      };
      break;
    case 'flare':
      next = { ...next, log: push(next.log, 'system', `${name}: a reactor flare lights the field to Far Range.`) };
      break;
    case 'damage':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, nextBonus: (u.nextBonus ?? 0) + action.amount } : u)),
        log: push(next.log, 'system', `${name}: the next attack gains +${action.amount} damage.`),
      };
      break;
    case 'stress': {
      const stress = Math.max(0, next.pilot.stress - action.amount);
      next = {
        ...next,
        pilot: { ...next.pilot, stress },
        log: push(next.log, 'system', `${name}: Stress down to ${stress}/${next.pilot.stressCap}.`),
      };
      break;
    }
    case 'selfdestruct':
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, destroyed: true, sp: 0 } : u)),
        status: 'lost',
        log: push(next.log, 'table', `${name}: the reactor blows. The Mech is gone.`),
      };
      break;
  }
  return next;
}

export type FootAction = 'move' | 'hide' | 'hack' | 'repair';

/** AP cost of each action the Pilot can take out of the cockpit. */
export const FOOT_COST: Record<FootAction, number> = { move: 1, hide: 1, hack: 2, repair: 2 };

/** Climb out. The Mech stays where it is, parked and quiet. */
export function dismount(state: SceneState): SceneState {
  if (state.foot || state.phase !== 'scene' || state.status !== 'playing') return state;
  if (state.pilot.frozenFor || state.pilot.flightFor) {
    return { ...state, log: push(state.log, 'system', 'The Pilot cannot move: frozen or running for Far Range.') };
  }
  const me = player(state);
  if (me.destroyed || me.inoperable) return state;
  return {
    ...state,
    foot: { range: me.range, hidden: false },
    log: push(state.log, 'turn', `The Pilot climbs out at ${me.range} Range. The ${me.name} stays parked.`),
  };
}

/** Climb back in. */
export function remount(state: SceneState): SceneState {
  if (!state.foot) return state;
  if (state.pilot.frozenFor || state.pilot.flightFor) {
    return { ...state, log: push(state.log, 'system', 'The Pilot cannot climb in: frozen or running for Far Range.') };
  }
  return {
    ...state,
    foot: null,
    log: push(state.log, 'turn', 'The Pilot climbs back into the cockpit.'),
  };
}

/** One action on foot: move, hide, hack or repair. Each costs AP. */
export function footAction(state: SceneState, action: FootAction): SceneState {
  if (!state.foot || state.phase !== 'scene' || state.status !== 'playing') return state;
  if (state.pilot.frozenFor || state.pilot.flightFor) {
    return { ...state, log: push(state.log, 'system', 'The Pilot cannot act: frozen or running for Far Range.') };
  }
  if (state.pilot.ap < FOOT_COST[action]) {
    return {
      ...state,
      log: push(state.log, 'system', `Not enough AP for ${action} (${Math.floor(state.pilot.ap)}/${FOOT_COST[action]}).`),
    };
  }

  const me = player(state);
  let next: SceneState = { ...state, pilot: { ...state.pilot, ap: state.pilot.ap - FOOT_COST[action] } };
  const foot = next.foot!;

  switch (action) {
    case 'move': {
      const foe = next.units.find((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);
      const idx = rangeIndex(foot.range);
      const step = foe && rangeIndex(foe.range) < idx ? -1 : 1;
      const range = RANGE_BANDS[Math.max(0, Math.min(RANGE_BANDS.length - 1, idx + step))];
      next = {
        ...next,
        foot: { range, hidden: false },
        log: push(next.log, 'turn', `The Pilot moves on foot to ${range} Range.`),
      };
      break;
    }
    case 'hide':
      next = {
        ...next,
        foot: { ...foot, hidden: true },
        log: push(next.log, 'system', 'The Pilot takes cover: the next shot at them misses.'),
      };
      break;
    case 'hack': {
      const target = next.units.find(
        (u) => u.side === 'npc' && !u.destroyed && !u.inoperable && distance(foot.range, u.range) <= 1,
      );
      if (!target) {
        next = { ...next, log: push(next.log, 'system', 'Nothing in reach to hack: close to Medium Range first.') };
        break;
      }
      next = hackTarget(next, 'Pilot hack', target.id);
      break;
    }
    case 'repair': {
      if (foot.range !== me.range) {
        next = { ...next, log: push(next.log, 'system', `The ${me.name} is at ${me.range} Range: get back to it to repair.`) };
        break;
      }
      const sp = Math.min(me.maxSp, me.sp + 3);
      next = {
        ...next,
        units: next.units.map((u) => (u.id === me.id ? { ...u, sp } : u)),
        log: push(next.log, 'system', `The Pilot patches the ${me.name}: ${sp - me.sp} Structure restored (${sp}/${me.maxSp} SP).`),
      };
      break;
    }
  }
  return next;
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
  const foot = next.foot;
  // On foot the Pilot is the target: a soft body, not a chassis.
  const targetUnit: Unit = foot
    ? {
        ...me,
        kind: 'pilot',
        range: foot.range,
        sp: next.pilot.hp,
        maxSp: next.pilot.maxHp,
        hp: next.pilot.hp,
        maxHp: next.pilot.maxHp,
        traits: [],
        systems: [],
        modules: [],
        weapons: [],
      }
    : me;
  const weapon = actor.weapons[0];
  if (!weapon) return { state: checkVictory(next), shot: null };

  // Close the distance if nothing can reach.
  if (!canReach(weapon, actor, targetUnit)) {
    const idx = rangeIndex(actor.range);
    const targetIdx = rangeIndex(targetUnit.range);
    const step = idx < targetIdx ? Math.min(idx + 1, 3) : Math.max(idx - 1, 0);
    const range: RangeBand = RANGE_BANDS[step];
    next = {
      ...next,
      units: next.units.map((u) => (u.id === actor.id ? { ...u, range } : u)),
      log: push(next.log, 'turn', `${actor.name} closes to ${range} Range.`),
    };
    if (!canReach(weapon, { ...actor, range }, targetUnit)) return { state: checkVictory(next), shot: null };
  }

  // A hidden Pilot is not a target: the shot goes into cover.
  if (foot?.hidden) {
    next = {
      ...next,
      foot: { ...foot, hidden: false },
      log: push(next.log, 'miss', `${actor.name} fires at the Pilot's cover — the shot misses.`),
    };
    return { state: checkVictory(next), shot: { from: actor.id, to: me.id, roll: 1, band: 'failure', weapon: weapon.name } };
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

  // Chaff and Evasion answer the shot before it lands.
  if (me.chaff) {
    next = {
      ...next,
      units: next.units.map((u) => (u.id === me.id ? { ...u, chaff: false } : u)),
      log: push(next.log, 'system', 'Chaff: the shot loses its lock and misses.'),
    };
    return { state: checkVictory(next), shot: { from: actor.id, to: me.id, roll, band: 'failure', weapon: weapon.name } };
  }
  if (me.evasion && rollBand(roll) !== 'failure' && rollBand(roll) !== 'cascade') {
    const [retry, retrySeed] = draw(next.seed);
    roll = Math.min(roll, retry);
    next = {
      ...next,
      seed: retrySeed,
      units: next.units.map((u) => (u.id === me.id ? { ...u, evasion: false } : u)),
      log: push(next.log, 'system', `Evasion Protocols: the hit is rerolled — d20: ${retry}, the lower result stands.`),
    };
  }

  const result = computeDamage({ roll, weapon, attacker, target: targetUnit });
  const bandLabel = result.band === 'nailed' ? 'Nailed It' : result.band === 'success' ? 'Success' : result.band === 'tough' ? 'Tough Choice' : result.band === 'failure' ? 'Failure' : 'Cascade Failure';
  next = { ...next, log: push(next.log, 'roll', `${actor.name} fires ${weapon.name} → d20: ${roll} — ${bandLabel}.`) };

  const shot: VolleyShot = { from: actor.id, to: me.id, roll, band: result.band, weapon: weapon.name };

  if (result.misses) {
    return { state: checkVictory({ ...next, log: push(next.log, 'miss', `The shot goes wide.`) }), shot };
  }

  if (foot) {
    const hp = Math.max(0, next.pilot.hp - result.amount);
    next = {
      ...next,
      pilot: { ...next.pilot, hp },
      log: push(next.log, 'hit', `${actor.name} hits the Pilot for ${result.amount} HP (${hp}/${next.pilot.maxHp}).`),
    };
    return { state: checkVictory(next), shot };
  }

  next = { ...next, log: push(next.log, 'hit', `${actor.name} hits for ${result.amount} ${result.pool}.`) };
  const damaged = applyDamage(me, result);
  next = { ...next, units: next.units.map((u) => (u.id === me.id ? damaged : u)) };

  if (damaged.sp <= 0) next = rollCritical(next, damaged);
  return { state: checkVictory(next), shot };
}

