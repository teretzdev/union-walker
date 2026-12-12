import { describe, expect, it } from 'vitest';
import { rollD20 } from './core';
import { dismount, footAction, newScene, player, remount, type SceneState } from './scene';
import { fireNow, npcVolley } from './realtime';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const pregen = PREGENS.find((p) => p.id === 'soldier')!;

const scene = (seed = 7): SceneState => {
  const s = newScene(pregen, 'test', buildEncounter('raider-sweep'), seed);
  return { ...s, units: s.units.map((u) => ({ ...u, range: 'Medium' as const })) };
};

const seedWhere = (test: (roll: number) => boolean): number => {
  for (let s = 1; s < 20000; s++) if (test(rollD20(s)[0])) return s;
  throw new Error('no seed');
};

describe('pilot on foot', () => {
  it('dismounts at the Mech band and remounts', () => {
    const s = scene();
    const out = dismount(s);
    expect(out.foot).toEqual({ range: 'Medium', hidden: false });
    expect(remount(out).foot).toBeNull();
  });

  it('moves one band and spends AP', () => {
    const s = dismount(scene());
    const next = footAction(s, 'move');
    expect(next.foot!.range).not.toBe(s.foot!.range);
    expect(next.pilot.ap).toBe(s.pilot.ap - 1);
  });

  it('hides, and the next shot at the Pilot misses', () => {
    const s = footAction(dismount(scene()), 'hide');
    expect(s.foot!.hidden).toBe(true);
    const volley = npcVolley(s);
    expect(volley.state.pilot.hp).toBe(s.pilot.hp);
    expect(volley.state.foot!.hidden).toBe(false);
  });

  it('takes hits on Pilot HP, not Mech SP', () => {
    const s = dismount(scene(seedWhere((r) => r >= 11 && r <= 19)));
    const before = { hp: s.pilot.hp, sp: player(s).sp };
    const volley = npcVolley(s);
    expect(volley.state.pilot.hp).toBeLessThan(before.hp);
    expect(player(volley.state).sp).toBe(before.sp);
  });

  it('hacks a foe within Medium Range', () => {
    const s = dismount(scene());
    const foe = s.units.find((u) => u.side === 'npc')!;
    const armed = {
      ...s,
      units: s.units.map((u) => (u.id === foe.id ? { ...u, systems: ['Locomotion System'] } : u)),
    };
    const next = footAction(armed, 'hack');
    const after = next.units.find((u) => u.id === foe.id)!;
    expect(after.systems).toHaveLength(0);
    expect(next.pilot.ap).toBe(s.pilot.ap - 2);
  });

  it('repairs the Mech only at its band', () => {
    const s = dismount(scene());
    const hurt = { ...s, units: s.units.map((u) => (u.id === s.playerId ? { ...u, sp: 10 } : u)) };
    const fixed = footAction(hurt, 'repair');
    expect(player(fixed).sp).toBe(13);

    const apart = { ...hurt, foot: { range: 'Far' as const, hidden: false } };
    const refused = footAction(apart, 'repair');
    expect(player(refused).sp).toBe(10);
    expect(refused.log[refused.log.length - 1].text).toContain('get back to it');
  });

  it('a frozen Pilot cannot act', () => {
    const s = dismount(scene());
    const frozen = { ...s, pilot: { ...s.pilot, frozenFor: 2 } };
    const next = footAction(frozen, 'move');
    expect(next.foot).toEqual(frozen.foot);
    expect(next.pilot.ap).toBe(frozen.pilot.ap);
    expect(next.log[next.log.length - 1].text).toContain('cannot act');
  });

  it('a fleeing Pilot cannot act', () => {
    const s = dismount(scene());
    const fleeing = { ...s, pilot: { ...s.pilot, flightFor: 3 } };
    const next = footAction(fleeing, 'hide');
    expect(next.foot!.hidden).toBe(false);
    expect(next.pilot.ap).toBe(fleeing.pilot.ap);
  });

  it('a frozen Pilot cannot dismount', () => {
    const s = scene();
    const frozen = { ...s, pilot: { ...s.pilot, frozenFor: 2 } };
    expect(dismount(frozen).foot).toBeNull();
  });

  it('hacks the foe in reach, not the first live one', () => {
    const s = dismount(scene());
    const [first, second] = s.units.filter((u) => u.side === 'npc');
    const arranged = {
      ...s,
      units: s.units.map((u) =>
        u.id === first.id
          ? { ...u, range: 'Far' as const, systems: ['Locomotion System'] }
          : u.id === second.id
            ? { ...u, range: 'Close' as const, systems: ['Locomotion System'] }
            : u,
      ),
    };
    const next = footAction(arranged, 'hack');
    expect(next.units.find((u) => u.id === first.id)!.systems).toHaveLength(1);
    expect(next.units.find((u) => u.id === second.id)!.systems).toHaveLength(0);
  });

  it('cannot fire the Mech while out of the cockpit', () => {
    const s = dismount(scene());
    const target = s.units.find((u) => u.side === 'npc')!;
    const result = fireNow(s, target.id, player(s).weapons[0].id, false);
    expect(result.shot).toBeNull();
    expect(result.state).toBe(s);
  });
});
