import { describe, expect, it } from 'vitest';
import { rollD20 } from './core';
import { acceptRoll, beginAttack, newScene, player, stressCheck, useAbility, useGear, type SceneState } from './scene';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const pregen = PREGENS.find((p) => p.id === 'hauler')!;

const scene = (seed = 7): SceneState => {
  const s = newScene(pregen, 'test', buildEncounter('raider-sweep'), seed);
  return { ...s, units: s.units.map((u) => ({ ...u, range: 'Medium' as const })) };
};

/** A seed whose first d20 lands in the given band. */
const seedWhere = (test: (roll: number) => boolean): number => {
  for (let s = 1; s < 20000; s++) {
    if (test(rollD20(s)[0])) return s;
  }
  throw new Error('no seed');
};

const missSeed = seedWhere((r) => r >= 2 && r <= 5);
const hitSeed = seedWhere((r) => r >= 11 && r <= 19);

const withWeapon = (s: SceneState, traits: string[]): SceneState => ({
  ...s,
  units: s.units.map((u) => (u.id === s.playerId ? { ...u, weapons: [{ ...u.weapons[0], traits }] } : u)),
});

describe('pilot abilities', () => {
  it('spends AP and repairs Structure', () => {
    const s = scene();
    const me = player(s);
    const start = { ...s, units: s.units.map((u) => (u.id === me.id ? { ...u, sp: 10 } : u)) };
    const name = pregen.pilot.abilities[0].name;
    const next = useAbility(start, name);
    expect(player(next).sp).toBe(14);
    expect(next.pilot.ap).toBe(s.pilot.maxAp - pregen.pilot.abilities[0].cost);
    expect(next.usedAbilities).toContain(name);
  });

  it('cannot be used twice in one scene', () => {
    const s = scene();
    const name = pregen.pilot.abilities[0].name;
    const once = useAbility(s, name);
    const twice = useAbility(once, name);
    expect(twice).toBe(once);
  });

  it('refuses when AP is short', () => {
    const s = scene();
    const broke = { ...s, pilot: { ...s.pilot, ap: 0 } };
    const name = pregen.pilot.abilities[0].name;
    const next = useAbility(broke, name);
    expect(player(next).sp).toBe(player(broke).sp);
    expect(next.usedAbilities).not.toContain(name);
    expect(next.log[next.log.length - 1].text).toContain('not enough AP');
  });
});

describe('gear actions', () => {
  it('raises a shield and spends Energy', () => {
    const s = scene();
    const me = player(s);
    const armed = {
      ...s,
      units: s.units.map((u) => (u.id === me.id ? { ...u, systems: [...u.systems, 'Shield Projector'] } : u)),
    };
    const next = useGear(armed, 'Shield Projector');
    expect(player(next).shieldActive).toBe(true);
    expect(player(next).ep).toBe(me.ep - 1);
    expect(next.usedGear).toContain('Shield Projector');
  });

  it('lines up a shot that cannot miss', () => {
    const s = scene(missSeed);
    const me = player(s);
    const armed = {
      ...s,
      units: s.units.map((u) => (u.id === me.id ? { ...u, systems: [...u.systems, 'Pinpoint Targeter'] } : u)),
    };
    const lined = useGear(armed, 'Pinpoint Targeter');
    expect(player(lined).autoHit).toBe(true);

    const target = lined.units.find((u) => u.side === 'npc')!;
    const before = target.sp;
    const next = acceptRoll(beginAttack(lined, target.id, player(lined).weapons[0].id));
    expect(next.units.find((u) => u.id === target.id)!.sp).toBeLessThan(before);
  });
});

describe('weapon traits', () => {
  it('Guided still hits on a failed roll', () => {
    const s = withWeapon(scene(missSeed), ['Guided']);
    const target = s.units.find((u) => u.side === 'npc')!;
    const before = target.sp;
    const next = acceptRoll(beginAttack(s, target.id, player(s).weapons[0].id));
    expect(next.units.find((u) => u.id === target.id)!.sp).toBeLessThan(before);
  });

  it('Area Effect splashes other foes in the same band', () => {
    const s = withWeapon(scene(hitSeed), ['Area Effect (1)']);
    const foes = s.units.filter((u) => u.side === 'npc');
    const target = foes[0];
    const other = foes[1];
    const before = other.sp;
    const next = acceptRoll(beginAttack(s, target.id, player(s).weapons[0].id));
    expect(next.units.find((u) => u.id === other.id)!.sp).toBe(before - 1);
  });

  it('Overheat adds Heat after the shot', () => {
    const s = withWeapon(scene(hitSeed), ['Overheat']);
    const me = player(s);
    const target = s.units.find((u) => u.side === 'npc')!;
    const next = acceptRoll(beginAttack(s, target.id, me.weapons[0].id));
    expect(player(next).heat).toBe(me.heat + (me.weapons[0].heat ?? 0) + 2);
  });

  it('Unwieldy cannot fire after a move', () => {
    const s = { ...withWeapon(scene(), ['Unwieldy']), moved: true };
    const target = s.units.find((u) => u.side === 'npc')!;
    const next = beginAttack(s, target.id, player(s).weapons[0].id);
    expect(next.pending).toBeNull();
    expect(next.log[next.log.length - 1].text).toContain('Unwieldy');
  });
});

describe('stress check', () => {
  it('rolls the table at or under current Stress', () => {
    const seed = seedWhere((r) => r <= 10 && r !== 20);
    const result = stressCheck(seed, 10);
    expect(result.row).not.toBeNull();
    expect(['flow', 'frozen', 'fumble', 'flounder', 'flight']).toContain(result.row!.kind);
  });

  it('holds above current Stress', () => {
    const seed = seedWhere((r) => r > 10 && r !== 20);
    expect(stressCheck(seed, 10).row).toBeNull();
  });
});
