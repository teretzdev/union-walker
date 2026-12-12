// Real-time adapter over the turn-based rules.
//
// The quickstart is written in rounds, but the table should not stop moving:
// here every action resolves in the frame it is triggered in — roll, Push,
// damage and consequences all land before the next animation tick — and the
// opposition acts on a clock instead of waiting its turn. The scene state is
// still the pure engine's, so the rules and their tests are untouched.
import { rollBand, type OutcomeBand } from './core';
import { canReach, SHIELD_DOME } from './combat';
import {
  acceptRoll,
  beginAttack,
  moveBand,
  nextNpc,
  npcActivation,
  player,
  pushLine,
  pushRoll,
  type SceneState,
} from './scene';

export interface Shot {
  from: string;
  to: string;
  roll: number;
  band: OutcomeBand;
  weapon: string;
  by: 'union' | 'npc';
}

/** Heat bleeds off and Energy tops up between shots, in units per second. */
const VENT_PER_SEC = 1.3;
const EP_PER_SEC = 0.55;
/** Pilot Action Points come back slowly, so Abilities are a choice. */
const AP_PER_SEC = 0.45;

/** Reactor venting, so a sustained fight is possible without a turn to cool in. */
export function vent(state: SceneState, dt: number): SceneState {
  if (state.phase !== 'scene' || state.status !== 'playing') return state;
  const me = player(state);
  if (me.destroyed) return state;

  const heat = Math.max(0, me.heat - VENT_PER_SEC * dt);
  const ep = Math.min(me.maxEp, me.ep + EP_PER_SEC * dt);

  // Stress results and Vulnerable marks run on a clock too.
  const pilot = { ...state.pilot };
  if (pilot.frozenFor) pilot.frozenFor = Math.max(0, pilot.frozenFor - dt);
  if (pilot.flightFor) pilot.flightFor = Math.max(0, pilot.flightFor - dt);
  pilot.ap = Math.min(pilot.maxAp, pilot.ap + AP_PER_SEC * dt);

  const units = state.units.map((u) => {
    if (u.vulnerableFor && u.vulnerableFor > 0) {
      return { ...u, vulnerableFor: Math.max(0, u.vulnerableFor - dt) };
    }
    return u;
  });

  const quiet =
    Math.abs(heat - me.heat) < 0.02 &&
    Math.abs(ep - me.ep) < 0.02 &&
    Math.abs(pilot.ap - state.pilot.ap) < 0.02 &&
    !pilot.frozenFor &&
    !pilot.flightFor &&
    units.every((u, i) => u.vulnerableFor === state.units[i].vulnerableFor);
  if (quiet) return state;

  return {
    ...state,
    pilot,
    units: units.map((u) => (u.id === me.id ? { ...u, heat, ep } : u)),
  };
}

/**
 * Shutdown is a real lockout, not a label: a reactor overheat takes the Mech
 * off the field for a few seconds and then reboots it. Every unit carrying a
 * reboot deadline comes back on its own; units without one stay dark.
 */
export function reboot(state: SceneState, dt: number): SceneState {
  if (state.phase !== 'scene' || state.status !== 'playing') return state;

  let changed = false;
  const units = state.units.map((u) => {
    if (!u.shutdown || u.destroyed || u.rebootFor == null) return u;
    changed = true;
    const left = Math.max(0, u.rebootFor - dt);
    return left === 0 ? { ...u, shutdown: false, rebootFor: 0 } : { ...u, rebootFor: left };
  });
  if (!changed) return state;

  const woke = state.units.filter((u, i) => u.shutdown && !units[i].shutdown);
  let log = state.log;
  for (const u of woke) log = pushLine(log, 'system', `${u.name} reboots: the reactor comes back online.`);

  return { ...state, units, log };
}

/** A shot the opposition is about to take, announced a beat before it lands. */
export interface Threat {
  actorId: string;
  name: string;
  /** Empty when the activation is not a shot. */
  weapon: string;
  note: string;
}

/**
 * What the next opposition activation is going to do, read without touching the
 * state. The HUD announces it a beat early so incoming fire is never a surprise.
 */
export function threatFor(state: SceneState): Threat | null {
  if (state.phase !== 'scene' || state.status !== 'playing') return null;
  const actor = nextNpc(state);
  if (!actor) return null;

  const base = { actorId: actor.id, name: actor.name };
  if (actor.shutdown) return { ...base, weapon: '', note: 'reactor down — venting' };
  if (actor.traits.includes(SHIELD_DOME) && !actor.shieldActive && actor.ep > 0) {
    return { ...base, weapon: '', note: 'raising the shield dome' };
  }
  const weapon = actor.weapons[0];
  if (!weapon) return { ...base, weapon: '', note: 'holding position' };

  const me = player(state);
  const target = state.foot ? { ...me, range: state.foot.range } : me;
  return {
    ...base,
    weapon: weapon.name,
    note: canReach(weapon, actor, target) ? 'lining up a shot' : 'closing the distance',
  };
}

/**
 * Fires immediately: the die, the Push reroll and the damage all resolve in one
 * pass, and the caller gets the shot back to play effects against.
 */
export function fireNow(
  state: SceneState,
  targetId: string,
  weaponId: string,
  push: boolean,
): { state: SceneState; shot: Shot | null } {
  if (state.phase !== 'scene' || state.status !== 'playing') return { state, shot: null };
  const me = player(state);
  // A shut-down reactor pulls no triggers; the HUD shows the reboot countdown.
  if (me.shutdown) return { state, shot: null };
  // Frozen or running for Far Range: no shots until it passes.
  if (state.pilot.frozenFor || state.pilot.flightFor) return { state, shot: null };
  // Out of the cockpit there is nothing to fire: the Pilot acts on foot instead.
  if (state.foot) return { state, shot: null };
  const weapon = me.weapons.find((w) => w.id === weaponId);
  if (!weapon) return { state, shot: null };

  // The turn flags are what gate the rules atoms; clear them for this action.
  let next: SceneState = { ...state, turn: 'union', acted: false, moved: false, pushed: false, pending: null };
  next = beginAttack(next, targetId, weaponId);
  if (!next.pending) return { state: next, shot: null };

  if (push) next = pushRoll(next);
  const pending = next.pending;
  if (!pending) return { state: next, shot: null };

  let resolved = acceptRoll(next);
  // The Overdrive surge is one free action: firing spends it.
  if (me.extraAction) {
    resolved = {
      ...resolved,
      units: resolved.units.map((u) => (u.id === me.id ? { ...u, extraAction: false } : u)),
    };
  }

  return {
    state: resolved,
    shot: { from: me.id, to: targetId, roll: pending.roll, band: rollBand(pending.roll), weapon: weapon.name, by: 'union' },
  };
}

/** Moves a band on demand; the cooldown that paces it lives in the HUD. */
export function moveNow(state: SceneState, direction: 'closer' | 'further'): SceneState {
  if (state.phase !== 'scene' || state.status !== 'playing') return state;
  if (player(state).shutdown || state.pilot.frozenFor || state.foot) return state;
  const before = player(state).range;
  const next = moveBand({ ...state, turn: 'union', moved: false }, direction);
  // At the end of the ladder nothing moved: hand back the same state.
  return player(next).range === before ? state : next;
}

/** One opposition activation, ready to play effects from. */
export function npcVolley(state: SceneState): { state: SceneState; shot: Shot | null } {
  if (state.phase !== 'scene' || state.status !== 'playing') return { state, shot: null };
  const { state: next, shot } = npcActivation({ ...state, turn: 'npc', pending: null });
  // The turn it borrowed to run the activation is not a change of state here.
  return { state: { ...next, turn: state.turn }, shot: shot ? { ...shot, by: 'npc' } : null };
}
