// Pacing rules for the live stage: how long a weapon takes to recycle, what the
// charge bar shows, and which foe the crosshair falls onto next. Pure and
// clockless — each function is handed the instant it should reason about — so
// the HUD is testable without timers, like the rest of the engine.
import { canReach } from './combat';
import type { Unit, Weapon } from './core';

/** Recycle time for a weapon, longer for the ones that run hot. */
export const cooldownFor = (heat = 0): number => 950 + heat * 180;

/** How long until a weapon is ready again, never negative. */
export const cooldownLeft = (readyAt = 0, now = 0): number => Math.max(0, readyAt - now);

/** The instant a weapon becomes ready after firing at `now`. */
export const rearm = (weapon: Pick<Weapon, 'heat'> | undefined, now: number): number =>
  now + cooldownFor(weapon?.heat);

/** 0–100 for the charge bar: empty the moment it fires, full when it is ready. */
export const weaponCharge = (
  weapon: Pick<Weapon, 'heat'> | undefined,
  readyAt = 0,
  now = 0,
): number => {
  const left = cooldownLeft(readyAt, now);
  if (left === 0) return 100;
  return Math.max(0, 100 - (left / cooldownFor(weapon?.heat)) * 100);
};

/**
 * Whether pulling the trigger does anything: the reactor is up, the weapon is
 * recycled (or the Overdrive surge is burning), the target is live and in reach.
 */
export const canFire = (
  weapon: Weapon,
  me: Unit,
  target: Unit | null | undefined,
  readyAt = 0,
  now = 0,
): boolean => {
  if (me.shutdown) return false;
  // A Reactor Overdrive banks one action: the next shot skips its recycle.
  const ready = me.extraAction === true || cooldownLeft(readyAt, now) === 0;
  return ready && !!target && !target.destroyed && !target.inoperable && canReach(weapon, me, target);
};

/** The crosshair after a kill: the same foe while it stands, else the next live one. */
export const retarget = (units: readonly Unit[], targetId: string | null): string | null => {
  const current = targetId ? units.find((u) => u.id === targetId) : undefined;
  if (current && !current.destroyed && !current.inoperable) return current.id;
  const next = units.find((u) => u.side === 'npc' && !u.destroyed && !u.inoperable);
  return next?.id ?? null;
};
