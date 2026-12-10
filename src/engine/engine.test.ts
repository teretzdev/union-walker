import { describe, expect, it } from 'vitest';
import {
  CRIT_DAMAGE_TABLE,
  REACTOR_TABLE,
  REACTOR_TABLE as REACTOR,
  rollBand,
  RANGE_BANDS,
} from './core';
import { absorbWithShield, canReach, computeDamage, craftCost, repairCost, scrapYield } from './combat';
import { acceptRoll, beginAttack, endTurn, moveBand, newScene, player, pushRoll } from './scene';
import { PREGENS } from '../data/pregens';
import { buildEncounter, makeNpcUnit } from '../data/npcs';

const mech = (over: Partial<Parameters<typeof computeDamage>[0]['target']> = {}) => ({
  id: 't', name: 'Target', side: 'npc' as const, kind: 'mech' as const, range: 'Medium' as const,
  sp: 10, maxSp: 12, hp: 10, maxHp: 10, ep: 5, maxEp: 5, heat: 0, heatCap: 10,
  stress: 0, stressCap: 0, tech: 1, salvage: 6, cargo: 6, weapons: [], traits: [],
  systems: [], modules: [], critTable: 'standard' as const, shutdown: false, destroyed: false, ...over,
});

const gun = { id: 'g', name: 'Gun', damage: 4, damageType: 'SP' as const, range: 'Medium' as const, traits: [] };
const pistol = { id: 'p', name: 'Pistol', damage: 4, damageType: 'HP' as const, range: 'Close' as const, traits: [] };

describe('roll bands', () => {
  it('uses the five printed bands', () => {
    expect(rollBand(20)).toBe('nailed');
    expect(rollBand(19)).toBe('success');
    expect(rollBand(11)).toBe('success');
    expect(rollBand(10)).toBe('tough');
    expect(rollBand(6)).toBe('tough');
    expect(rollBand(5)).toBe('failure');
    expect(rollBand(2)).toBe('failure');
    expect(rollBand(1)).toBe('cascade');
  });
});

describe('damage conversion', () => {
  it('doubles on a Nailed It', () => {
    const r = computeDamage({ roll: 20, weapon: gun, attacker: mech(), target: mech() });
    expect(r.hit).toBe(true);
    expect(r.amount).toBe(8);
  });

  it('misses below 6', () => {
    const r = computeDamage({ roll: 4, weapon: gun, attacker: mech(), target: mech() });
    expect(r.hit).toBe(false);
    expect(r.amount).toBe(0);
  });

  it('doubles against a pilot and switches the pool to HP', () => {
    const pilot = mech({ kind: 'pilot', hp: 10, maxHp: 10 });
    const r = computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: pilot });
    expect(r.pool).toBe('HP');
    expect(r.amount).toBe(8);
  });

  it('halves a pilot weapon against a mech, rounded down', () => {
    const r = computeDamage({ roll: 15, weapon: pistol, attacker: mech(), target: mech() });
    expect(r.pool).toBe('SP');
    expect(r.amount).toBe(2);
  });

  it('doubles against a shutdown target', () => {
    const r = computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: mech({ shutdown: true }) });
    expect(r.amount).toBe(8);
  });

  it('applies the Brawler chassis bonus before modifications', () => {
    const r = computeDamage({ roll: 20, weapon: gun, attacker: mech(), target: mech(), bonus: 2 });
    expect(r.amount).toBe(12);
  });
});

describe('range', () => {
  it('reaches its own band and closer, never further', () => {
    const shooter = mech({ range: 'Close' });
    expect(canReach(gun, shooter, mech({ range: 'Medium' }))).toBe(true);
    expect(canReach(gun, shooter, mech({ range: 'Long' }))).toBe(false);
    expect(canReach(gun, mech({ range: 'Far' }), mech({ range: 'Far' }))).toBe(true);
  });
});

describe('salvage maths', () => {
  it('scraps damaged salvage at half value, rounded up', () => {
    expect(scrapYield(7, 'damaged')).toBe(4);
    expect(scrapYield(7, 'intact')).toBe(7);
  });

  it('repairs at salvage value and crafts at double', () => {
    expect(repairCost(6)).toBe(6);
    expect(craftCost(6)).toBe(12);
  });

  it('has the printed tables, with meltdown at the bottom of the reactor table', () => {
    expect(CRIT_DAMAGE_TABLE.length).toBe(5);
    expect(REACTOR_TABLE[REACTOR_TABLE.length - 1].kind).toBe('meltdown');
    expect(REACTOR_TABLE[0].kind).toBe('overdrive');
    expect(RANGE_BANDS).toHaveLength(4);
    expect(REACTOR).toBe(REACTOR_TABLE);
  });
});

describe('Heavily Armoured (Thresher)', () => {
  const thresher = () => makeNpcUnit('thresher', '', 'Medium');

  it('turns a Nailed It into a normal hit', () => {
    const r = computeDamage({ roll: 20, weapon: gun, attacker: mech(), target: thresher() });
    expect(r.hit).toBe(true);
    expect(r.band).toBe('nailed');
    expect(r.amount).toBe(4);
    expect(r.notes.join(' ')).toContain('Heavily Armoured');
  });

  it('leaves ordinary hits and other Mechs untouched', () => {
    expect(computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: thresher() }).amount).toBe(4);
    expect(computeDamage({ roll: 20, weapon: gun, attacker: mech(), target: mech() }).amount).toBe(8);
  });
});

describe('Advanced Shield Dome (Mirrorball)', () => {
  const dome = (over: Partial<ReturnType<typeof makeNpcUnit>> = {}) => ({
    ...makeNpcUnit('mirrorball', '', 'Long'),
    shieldActive: true,
    ...over,
  });

  it('burns Energy equal to the damage and takes none of it', () => {
    const unit = dome();
    const hit = computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: unit });
    const { damage, absorbed, ep } = absorbWithShield(hit, unit);
    expect(absorbed).toBe(4);
    expect(damage.amount).toBe(0);
    expect(ep).toBe(unit.maxEp - 4);
  });

  it('lets the remainder through once the dome is emptied', () => {
    const unit = dome({ ep: 3 });
    const hit = computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: unit });
    const { damage, absorbed, ep } = absorbWithShield(hit, unit);
    expect(absorbed).toBe(3);
    expect(ep).toBe(0);
    expect(damage.amount).toBe(1);
  });

  it('absorbs nothing when it is down or has no Energy', () => {
    const hit = computeDamage({ roll: 15, weapon: gun, attacker: mech(), target: mech() });
    expect(absorbWithShield(hit, dome({ shieldActive: false })).damage.amount).toBe(4);
    expect(absorbWithShield(hit, dome({ ep: 0 })).damage.amount).toBe(4);
    expect(absorbWithShield(hit, dome({ ep: 0 })).absorbed).toBe(0);
  });

  /** A scene with the Mirrorball's dome already up and both sides at Long. */
  const sceneWithDome = (ep: number) => {
    const pregen = PREGENS.find((p) => p.id === 'scout')!;
    const base = newScene(pregen, 'Wreckers', buildEncounter('wreckers'), 3);
    const ball = base.units.find((u) => u.name.includes('Mirrorball'))!;
    const state = {
      ...base,
      units: base.units.map((u) => {
        if (u.id === ball.id) return { ...u, shieldActive: true, ep };
        if (u.side === 'union') return { ...u, range: 'Long' as const };
        return u;
      }),
    };
    return { state, ball: state.units.find((u) => u.id === ball.id)! };
  };

  // The Gopher's Long Barrelled Green Laser: 4 SP at Long Range, no chassis bonus,
  // so every number below is the printed damage with nothing else in play.
  const shoot = (state: ReturnType<typeof sceneWithDome>['state'], targetId: string) => {
    const opened = beginAttack(state, targetId, 'long-green-laser');
    expect(opened.pending).not.toBeNull();
    return acceptRoll({ ...opened, pending: { ...opened.pending!, roll: 15 } });
  };

  it('cancels the hit at scene level and charges the dome', () => {
    const { state, ball } = sceneWithDome(14);
    const after = shoot(state, ball.id);
    const mirrorball = after.units.find((u) => u.id === ball.id)!;
    expect(mirrorball.ep).toBe(10);
    expect(mirrorball.sp).toBe(ball.sp);
    expect(after.log.some((l) => l.text.includes('Shield Dome absorbs 4'))).toBe(true);
  });

  it('passes the overflow to the target when the dome empties', () => {
    const { state, ball } = sceneWithDome(1);
    const after = shoot(state, ball.id);
    const mirrorball = after.units.find((u) => u.id === ball.id)!;
    expect(mirrorball.ep).toBe(0);
    expect(mirrorball.sp).toBe(ball.sp - 3);
  });

  it('covers an ally at the dome\u2019s own range band', () => {
    const { state, ball } = sceneWithDome(14);
    const pal = state.units.find((u) => u.name.includes('Wastelander'))!;
    const together = {
      ...state,
      units: state.units.map((u) => (u.id === pal.id ? { ...u, range: 'Long' as const } : u)),
    };
    const after = shoot(together, pal.id);
    // A Pilot takes Mech damage doubled: 4 SP becomes 8 HP, all of it absorbed.
    expect(after.units.find((u) => u.id === pal.id)!.hp).toBe(pal.hp);
    expect(after.units.find((u) => u.id === ball.id)!.ep).toBe(6);
  });

  it('makes the Mirrorball spend its activation raising the dome', () => {
    const pregen = PREGENS.find((p) => p.id === 'soldier')!;
    const start = newScene(pregen, 'Wreckers', buildEncounter('wreckers'), 5);
    expect(start.units.find((u) => u.name.includes('Mirrorball'))!.shieldActive).toBe(false);
    const next = endTurn(start);
    const mirrorball = next.units.find((u) => u.name.includes('Mirrorball'))!;
    expect(mirrorball.shieldActive).toBe(true);
    expect(next.log.some((l) => l.text.includes('raising the Advanced Shield Dome'))).toBe(true);
  });
});

describe('scene flow', () => {
  const setup = (seed = 7) => {
    const pregen = PREGENS.find((p) => p.id === 'soldier')!;
    return newScene(pregen, 'Raider Sweep', buildEncounter('raider-sweep'), seed);
  };

  it('builds a scene with a player and opposition', () => {
    const s = setup();
    expect(s.units.filter((u) => u.side === 'union')).toHaveLength(1);
    expect(s.units.filter((u) => u.side === 'npc').length).toBeGreaterThan(0);
    expect(s.round).toBe(1);
    expect(s.turn).toBe('union');
  });

  it('moves one band per turn', () => {
    const s = setup();
    const moved = moveBand(s, 'further');
    expect(player(moved).range).toBe('Medium');
    expect(moveBand(moved, 'further')).toBe(moved);
  });

  it('charges exactly 2 Heat to push', () => {
    let s = setup(3);
    const target = s.units.find((u) => u.side === 'npc' && u.range === 'Close')!;
    s = beginAttack(s, target.id, 'autocannon');
    expect(s.pending).not.toBeNull();
    const before = player(s).heat;
    const pushed = pushRoll(s);
    expect(player(pushed).heat).toBe(before + 2);
    expect(pushed.pending?.pushed).toBe(true);
  });

  it('spends the standard action when an attack is taken', () => {
    let s = setup(11);
    // Walk into range first.
    s = moveBand(s, 'closer');
    const target = s.units.find((u) => u.side === 'npc' && u.range === 'Close');
    expect(target).toBeDefined();
    if (!target) return;
    s = beginAttack(s, target.id, 'autocannon');
    if (!s.pending) {
      // Autocannon is Medium range; ensure we are adjacent enough.
      expect(s.log[s.log.length - 1].text).toContain('cannot reach');
      return;
    }
    s = acceptRoll(s);
    expect(s.acted).toBe(true);
    expect(s.pending).toBeNull();
  });

  it('pays scrap for the wrecks left on the field', () => {
    const s = setup(3);
    const target = s.units.find((u) => u.side === 'npc' && u.kind === 'mech')!;
    const staged = {
      ...s,
      units: s.units.map((u) => {
        if (u.id === s.playerId) return { ...u, range: 'Close' as const };
        if (u.id === target.id) return { ...u, sp: 1, range: 'Close' as const };
        return { ...u, destroyed: true, sp: 0 };
      }),
    };
    const opened = beginAttack(staged, target.id, 'autocannon');
    const won = acceptRoll({ ...opened, pending: { ...opened.pending!, roll: 15 } });
    expect(won.status).toBe('won');
    expect(won.scrap.reduce((n, p) => n + p.amount, 0)).toBeGreaterThan(0);
    expect(won.scrap.every((p) => p.amount > 0)).toBe(true);
  });

  it('runs an NPC activation on end of turn', () => {
    const s = setup(5);
    const next = endTurn(s);
    expect(next.round).toBe(2);
    expect(next.turn).toBe('union');
    expect(next.log.some((l) => l.tone === 'roll' || l.tone === 'turn')).toBe(true);
  });

  it('keeps heat inside the cap under repeated pushes', () => {
    let s = setup(2);
    const npc = makeNpcUnit('wastelander', '', 'Close');
    s = { ...s, units: [...s.units, npc] };
    s = beginAttack(s, npc.id, 'autocannon');
    const before = player(s).heat;
    const pushed = pushRoll(s);
    expect(player(pushed).heat).toBe(Math.min(player(s).heatCap, before + 2));
    expect(player(pushed).heat).toBeLessThanOrEqual(player(s).heatCap);
  });
});
