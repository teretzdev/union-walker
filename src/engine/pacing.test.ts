import { describe, expect, it } from 'vitest';
import type { Unit, Weapon } from './core';
import { acceptRoll, beginAttack, newScene, player, type SceneState } from './scene';
import { canFire, cooldownFor, cooldownLeft, rearm, retarget, weaponCharge } from './pacing';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const scene = (seed = 7): SceneState => {
  const pregen = PREGENS.find((p) => p.id === 'soldier')!;
  return newScene(pregen, 'Raider Sweep', buildEncounter('raider-sweep'), seed);
};

const npcs = (state: SceneState): Unit[] => state.units.filter((u) => u.side === 'npc');
const autocannon = (state: SceneState): Weapon => player(state).weapons.find((w) => w.id === 'autocannon')!;
const atRange = (state: SceneState, range: Unit['range']): SceneState => ({
  ...state,
  units: state.units.map((u) => (u.id === state.playerId ? { ...u, range } : u)),
});
const wreck = (state: SceneState, id: string, patch: Partial<Unit> = {}): SceneState => ({
  ...state,
  units: state.units.map((u) => (u.id === id ? { ...u, ...patch } : u)),
});

describe('weapon cooldowns', () => {
  it('recycles in 950 ms cold and takes 180 ms more per point of Heat', () => {
    expect(cooldownFor()).toBe(950);
    expect(cooldownFor(0)).toBe(950);
    expect(cooldownFor(1)).toBe(1130);
    expect(cooldownFor(4)).toBe(1670);
  });

  it('counts down to zero and never past it', () => {
    expect(cooldownLeft(2000, 1200)).toBe(800);
    expect(cooldownLeft(2000, 2000)).toBe(0);
    expect(cooldownLeft(2000, 9000)).toBe(0);
    expect(cooldownLeft()).toBe(0);
  });

  it('arms a weapon for its own recycle time, read off the printed Heat', () => {
    const start = scene();
    const weapon = autocannon(start);
    const firedAt = 1000;
    const readyAt = rearm(weapon, firedAt);
    expect(readyAt).toBe(firedAt + cooldownFor(weapon.heat));
    expect(cooldownLeft(readyAt, firedAt)).toBe(cooldownFor(weapon.heat));
    expect(cooldownLeft(readyAt, readyAt - 1)).toBe(1);
    expect(cooldownLeft(readyAt, readyAt)).toBe(0);
  });

  it('refills the charge bar across the recycle window', () => {
    const weapon: Weapon = { id: 'w', name: 'W', damage: 4, damageType: 'SP', range: 'Medium', traits: [], heat: 1 };
    const readyAt = rearm(weapon, 1000);
    expect(weaponCharge(weapon, readyAt, 1000)).toBe(0);
    expect(weaponCharge(weapon, readyAt, 1000 + 565)).toBeCloseTo(50, 6);
    expect(weaponCharge(weapon, readyAt, readyAt)).toBe(100);
    expect(weaponCharge(weapon, 0, 0)).toBe(100);
  });

  it('holds the bar at empty rather than negative', () => {
    // A timestamp before the shot should not overflow the bar.
    expect(weaponCharge({ heat: 0 } as Weapon, 1000, 0)).toBe(0);
  });
});

describe('canFire', () => {
  it('allows a recycled weapon at a live foe in range', () => {
    const start = scene();
    const target = npcs(start)[0];
    expect(canFire(autocannon(start), player(start), target, 0, 1000)).toBe(true);
  });

  it('refuses while the weapon is still recycling', () => {
    const start = scene();
    const weapon = autocannon(start);
    const target = npcs(start)[0];
    const readyAt = rearm(weapon, 1000);
    expect(canFire(weapon, player(start), target, readyAt, 1000)).toBe(false);
    expect(canFire(weapon, player(start), target, readyAt, readyAt - 1)).toBe(false);
    expect(canFire(weapon, player(start), target, readyAt, readyAt)).toBe(true);
  });

  it('refuses with no target or a wrecked one', () => {
    const start = scene();
    const weapon = autocannon(start);
    const target = npcs(start)[0];
    expect(canFire(weapon, player(start), null, 0, 1000)).toBe(false);
    expect(canFire(weapon, player(start), { ...target, destroyed: true }, 0, 1000)).toBe(false);
  });

  it('refuses out of range, and allows it a band closer', () => {
    const short: Weapon = { id: 'short', name: 'Short', damage: 4, damageType: 'SP', range: 'Close', traits: [] };
    const start = atRange(scene(), 'Long');
    const far = wreck(start, npcs(start)[0].id, { range: 'Far' });
    expect(canFire(short, player(far), npcs(far)[0], 0, 1000)).toBe(false);
    const together = atRange(far, 'Far');
    expect(canFire(short, player(together), npcs(together)[0], 0, 1000)).toBe(true);
  });
});

describe('retarget', () => {
  it('keeps the chosen foe while it stands, even if it is not the first', () => {
    const start = scene();
    const escort = npcs(start)[1];
    expect(retarget(start.units, escort.id)).toBe(escort.id);
  });

  it('hands the crosshair to the next live foe when the target is wrecked', () => {
    const start = scene();
    const scout = npcs(start)[0];
    const hit = wreck(start, scout.id, { destroyed: true, sp: 0 });
    expect(retarget(hit.units, scout.id)).toBe(npcs(hit)[1].id);
  });

  it('skips inoperable foes as well as wrecks', () => {
    const start = scene();
    const [scout, escort] = npcs(start);
    const messy = wreck(wreck(start, escort.id, { destroyed: true, sp: 0 }), scout.id, { inoperable: true });
    expect(retarget(messy.units, escort.id)).toBeNull();
  });

  it('picks a foe from a standing start', () => {
    const start = scene();
    expect(retarget(start.units, null)).toBe(npcs(start)[0].id);
  });

  it('clears the crosshair when the field is empty, ignoring the Union Mech', () => {
    const start = scene();
    const emptied = npcs(start).reduce((s, u) => wreck(s, u.id, { destroyed: true, sp: 0 }), start);
    expect(retarget(emptied.units, npcs(start)[0].id)).toBeNull();
    expect(emptied.units.some((u) => u.side === 'union' && !u.destroyed)).toBe(true);
  });

  it('follows a kill at scene level', () => {
    const start = atRange(scene(3), 'Close');
    const scout = npcs(start)[0];
    const fragile = wreck(start, scout.id, { sp: 1, range: 'Close' });
    const opened = beginAttack(
      { ...fragile, turn: 'union', acted: false, moved: false, pushed: false, pending: null },
      scout.id,
      'autocannon',
    );
    expect(opened.pending).not.toBeNull();
    // A Nailed It is 8 SP: more than the single point of Structure it has left.
    const killed = acceptRoll({ ...opened, pending: { ...opened.pending!, roll: 20 } });

    expect(killed.units.find((u) => u.id === scout.id)!.destroyed).toBe(true);
    expect(retarget(killed.units, scout.id)).toBe(npcs(killed)[1].id);
  });
});

describe('live gates', () => {
  it('refuses to fire while the reactor is shut down', () => {
    const start = scene();
    const weapon = autocannon(start);
    const down = { ...player(start), shutdown: true };
    expect(canFire(weapon, down, npcs(start)[0], 0, 1000)).toBe(false);
  });

  it('lets an Overdrive surge fire through a recycle, once', () => {
    const start = scene();
    const weapon = autocannon(start);
    const readyAt = rearm(weapon, 1000);
    const surged = { ...player(start), extraAction: true };
    expect(canFire(weapon, surged, npcs(start)[0], readyAt, 1001)).toBe(true);
    expect(canFire(weapon, player(start), npcs(start)[0], readyAt, 1001)).toBe(false);
  });

  it('refuses an inoperable target', () => {
    const start = scene();
    const target = { ...npcs(start)[0], inoperable: true };
    expect(canFire(autocannon(start), player(start), target, 0, 1000)).toBe(false);
  });
});
