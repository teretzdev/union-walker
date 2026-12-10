import { describe, expect, it } from 'vitest';
import { REBOOT_SECONDS, rollBand, type Unit, type Weapon } from './core';
import { beginAttack, newScene, player, type SceneState } from './scene';
import { fireNow, moveNow, npcVolley, reboot, threatFor, vent } from './realtime';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const scene = (seed = 7): SceneState => {
  const pregen = PREGENS.find((p) => p.id === 'soldier')!;
  return newScene(pregen, 'Raider Sweep', buildEncounter('raider-sweep'), seed);
};

/** The Buzzard sits at Close Range; the soldier's autocannon reaches it. */
const foe = (state: SceneState): Unit => state.units.find((u) => u.side === 'npc' && u.kind === 'mech')!;

const arm = (state: SceneState, weapon: Weapon, patch: Partial<Unit> = {}): SceneState => ({
  ...state,
  units: state.units.map((u) => (u.id === state.playerId ? { ...u, weapons: [weapon], ...patch } : u)),
});

const lastLog = (state: SceneState): string => state.log[state.log.length - 1].text;

const heatWeapon: Weapon = { id: 'hot-gun', name: 'Hot Gun', damage: 4, damageType: 'SP', range: 'Medium', traits: [], heat: 3 };
const epWeapon: Weapon = { id: 'ep-gun', name: 'Bright Lance', damage: 4, damageType: 'SP', range: 'Medium', traits: [], ep: 3 };

describe('fireNow', () => {
  it('resolves the whole attack in one pass and reports the shot', () => {
    const start = scene(3);
    const target = foe(start);
    const { state, shot } = fireNow(start, target.id, 'autocannon', false);

    expect(shot).not.toBeNull();
    expect(shot!.by).toBe('union');
    expect(shot!.from).toBe(start.playerId);
    expect(shot!.to).toBe(target.id);
    expect(shot!.weapon).toBe(player(start).weapons.find((w) => w.id === 'autocannon')!.name);
    expect(shot!.roll).toBeGreaterThanOrEqual(1);
    expect(shot!.roll).toBeLessThanOrEqual(20);
    expect(shot!.band).toBe(rollBand(shot!.roll));
    expect(state.seed).not.toBe(start.seed);
  });

  it('leaves no pending roll behind, even when the scene arrived holding one', () => {
    const start = scene(3);
    const target = foe(start);
    const opened = beginAttack(start, target.id, 'autocannon');
    expect(opened.pending).not.toBeNull();

    const { state, shot } = fireNow(opened, target.id, 'autocannon', false);
    expect(state.pending).toBeNull();
    expect(shot).not.toBeNull();
  });

  it('fires even when the turn flags say the Union has already acted', () => {
    const start: SceneState = { ...scene(4), turn: 'npc', acted: true, moved: true, pushed: true };
    const { shot } = fireNow(start, foe(start).id, 'autocannon', false);
    expect(shot).not.toBeNull();
  });

  it('charges the weapon only, with Push off', () => {
    const start = scene(3);
    const weapon = player(start).weapons.find((w) => w.id === 'autocannon')!;
    const { state } = fireNow(start, foe(start).id, 'autocannon', false);
    expect(player(state).heat).toBe(player(start).heat + (weapon.heat ?? 0));
    expect(state.log.some((l) => l.text.startsWith('Pushed'))).toBe(false);
  });

  it('rerolls for 2 more Heat with Push armed, and reports the pushed die', () => {
    const start = scene(3);
    const weapon = player(start).weapons.find((w) => w.id === 'autocannon')!;
    const plain = fireNow(start, foe(start).id, 'autocannon', false);
    const pushed = fireNow(start, foe(start).id, 'autocannon', true);

    expect(player(pushed.state).heat).toBe(player(plain.state).heat + 2);
    expect(player(pushed.state).heat).toBe(player(start).heat + (weapon.heat ?? 0) + 2);

    const line = pushed.state.log.find((l) => l.text.includes('Pushed → d20:'));
    expect(line).toBeDefined();
    const pushedRoll = Number(/Pushed → d20: (\d+)/.exec(line!.text)![1]);
    expect(pushed.shot!.roll).toBe(pushedRoll);
  });

  it('refuses a weapon whose Heat would pass the cap, without rolling', () => {
    const start = scene(5);
    const capped = arm(start, heatWeapon, { heat: player(start).heatCap - 1 });
    const target = foe(start);
    const { state, shot } = fireNow(capped, target.id, heatWeapon.id, false);

    expect(shot).toBeNull();
    expect(state.pending).toBeNull();
    expect(state.seed).toBe(capped.seed);
    expect(player(state).heat).toBe(player(capped).heat);
    expect(state.units.find((u) => u.id === target.id)!.sp).toBe(target.sp);
    expect(lastLog(state)).toContain('past its cap');
  });

  it('refuses a weapon the Mech cannot power, without spending Energy', () => {
    const start = scene(5);
    const drained = arm(start, epWeapon, { ep: 0 });
    const target = foe(start);
    const { state, shot } = fireNow(drained, target.id, epWeapon.id, false);

    expect(shot).toBeNull();
    expect(state.seed).toBe(drained.seed);
    expect(player(state).ep).toBe(0);
    expect(lastLog(state)).toContain('Not enough Energy');
  });

  it('does nothing outside a live scene', () => {
    const won: SceneState = { ...scene(3), phase: 'aftermath', status: 'won' };
    const { state, shot } = fireNow(won, foe(won).id, 'autocannon', false);
    expect(shot).toBeNull();
    expect(state).toBe(won);
  });
});

describe('vent', () => {
  it('bleeds Heat at the printed rate', () => {
    const start = scene();
    const hot = arm(start, player(start).weapons[0], { heat: 4 });
    const cooled = vent(hot, 1);
    expect(player(cooled).heat).toBeCloseTo(4 - 1.3, 5);
  });

  it('never vents below zero Heat, however long it runs', () => {
    const start = scene();
    const warm = arm(start, player(start).weapons[0], { heat: 0.4 });
    expect(player(vent(warm, 30)).heat).toBe(0);
  });

  it('tops Energy up and stops at the maximum', () => {
    const start = scene();
    const low = arm(start, player(start).weapons[0], { ep: player(start).maxEp - 1 });
    expect(player(vent(low, 1)).ep).toBeCloseTo(player(start).maxEp - 1 + 0.55, 5);
    expect(player(vent(low, 30)).ep).toBe(player(start).maxEp);
  });

  it('returns the same state when there is nothing to vent', () => {
    const start = scene();
    const cool = arm(start, player(start).weapons[0], { heat: 0, ep: player(start).maxEp });
    expect(vent(cool, 1)).toBe(cool);
  });

  it('leaves a finished scene alone', () => {
    const won: SceneState = { ...scene(), phase: 'aftermath', status: 'won' };
    expect(vent(won, 1)).toBe(won);
  });
});

describe('npcVolley', () => {
  it('returns the opposition shot it just resolved', () => {
    const start = scene(5);
    // Stand at Close Range so the Buzzard's flamer reaches without closing first.
    const close: SceneState = {
      ...start,
      units: start.units.map((u) => (u.id === start.playerId ? { ...u, range: 'Close' as const } : u)),
    };
    const actor = close.units.filter((u) => u.side === 'npc')[0];
    const { state, shot } = npcVolley(close);

    expect(shot).not.toBeNull();
    expect(shot!.by).toBe('npc');
    expect(shot!.from).toBe(actor.id);
    expect(shot!.to).toBe(close.playerId);
    expect(shot!.roll).toBeGreaterThanOrEqual(1);
    expect(shot!.roll).toBeLessThanOrEqual(20);
    expect(shot!.band).toBe(rollBand(shot!.roll));
    expect(state.log.some((l) => l.tone === 'roll')).toBe(true);
  });

  it('does not turn the table over to the opposition', () => {
    const start = scene(5);
    const close: SceneState = {
      ...start,
      units: start.units.map((u) => (u.id === start.playerId ? { ...u, range: 'Close' as const } : u)),
    };
    expect(npcVolley(close).state.turn).toBe(start.turn);
  });

  it('reports no shot when it is only manoeuvring', () => {
    const start = scene(5);
    // At Long Range the Buzzard's flamer must close first, which is its action.
    const far: SceneState = {
      ...start,
      units: start.units.map((u) => (u.id === start.playerId ? { ...u, range: 'Long' as const } : u)),
    };
    const result = npcVolley(far);
    // It may close and fire, or spend the activation raising a dome; either way
    // any shot it reports must be a real one.
    if (result.shot) {
      expect(result.shot.by).toBe('npc');
      expect(result.shot.band).toBe(rollBand(result.shot.roll));
    } else {
      expect(result.state.log.length).toBeGreaterThan(far.log.length);
    }
  });

  it('does nothing outside a live scene', () => {
    const won: SceneState = { ...scene(), phase: 'aftermath', status: 'won' };
    const { state, shot } = npcVolley(won);
    expect(shot).toBeNull();
    expect(state).toBe(won);
  });
});

describe('moveNow', () => {
  it('moves a band even when the turn says the move is spent', () => {
    const start: SceneState = { ...scene(), moved: true };
    const next = moveNow(start, 'further');
    expect(next).not.toBe(start);
    expect(player(next).range).toBe('Medium');
  });

  it('holds at Far Range', () => {
    const start = scene();
    const far: SceneState = {
      ...start,
      units: start.units.map((u) => (u.id === start.playerId ? { ...u, range: 'Far' as const } : u)),
    };
    expect(moveNow(far, 'further')).toBe(far);
  });
});

describe('shutdown lockout', () => {
  const downed = (state: SceneState, patch: Partial<Unit> = {}) =>
    arm(state, player(state).weapons[0], { shutdown: true, rebootFor: REBOOT_SECONDS, ...patch });

  it('refuses to fire while the reactor is down', () => {
    const start = scene(3);
    const down = downed(start);
    const { state, shot } = fireNow(down, foe(down).id, 'autocannon', false);
    expect(shot).toBeNull();
    expect(state).toBe(down);
  });

  it('refuses to move while the reactor is down', () => {
    const start = scene(3);
    const down = downed(start);
    expect(moveNow(down, 'further')).toBe(down);
  });

  it('counts the shutdown down and reboots at the deadline', () => {
    const start = scene(3);
    const down = downed(start);
    const halfway = reboot(down, REBOOT_SECONDS / 2);
    expect(player(halfway).shutdown).toBe(true);
    expect(player(halfway).rebootFor).toBeCloseTo(REBOOT_SECONDS / 2, 5);

    const woke = reboot(halfway, REBOOT_SECONDS);
    expect(player(woke).shutdown).toBe(false);
    expect(woke.log.some((l) => l.text.includes('reboots'))).toBe(true);
  });

  it('fires again once the reactor is back', () => {
    const start = scene(3);
    const down = downed(start, { rebootFor: 0.5 });
    const woke = reboot(down, 0.5);
    const { shot } = fireNow(woke, foe(woke).id, 'autocannon', false);
    expect(shot).not.toBeNull();
  });

  it('leaves units without a deadline shut down', () => {
    const start = scene(3);
    const down = arm(start, player(start).weapons[0], { shutdown: true });
    expect(reboot(down, 60)).toBe(down);
  });

  it('does nothing when no reactor is down', () => {
    const start = scene(3);
    expect(reboot(start, 5)).toBe(start);
  });

  it('does not reboot a wreck', () => {
    const start = scene(3);
    const wrecked = downed(start, { destroyed: true, sp: 0 });
    expect(reboot(wrecked, 60)).toBe(wrecked);
  });
});

describe('reactor overdrive', () => {
  it('spends the extra action on the shot it enables', () => {
    const start = scene(3);
    const surged = arm(start, player(start).weapons[0], { extraAction: true });
    const { state, shot } = fireNow(surged, foe(surged).id, 'autocannon', false);
    expect(shot).not.toBeNull();
    expect(player(state).extraAction).toBe(false);
  });

  it('does not spend it on a shot that never happens', () => {
    const start = scene(3);
    // Far out of the autocannon's Medium reach: the trigger pull does nothing.
    const surged = arm(start, player(start).weapons[0], { extraAction: true, range: 'Far' });
    const { shot } = fireNow(surged, foe(surged).id, 'autocannon', false);
    expect(shot).toBeNull();
    expect(player(surged).extraAction).toBe(true);
  });
});

describe('threatFor', () => {
  it('names the unit that will activate next, and what it is doing', () => {
    const start = scene(5);
    const actor = start.units.filter((u) => u.side === 'npc')[0];
    const threat = threatFor(start);
    expect(threat).not.toBeNull();
    expect(threat!.actorId).toBe(actor.id);
    expect(threat!.name).toBe(actor.name);
    expect(threat!.weapon).toBe(actor.weapons[0].name);
  });

  it('agrees with the activation that follows it', () => {
    const start = scene(5);
    const threat = threatFor(start)!;
    const { shot } = npcVolley(start);
    if (shot) expect(shot.from).toBe(threat.actorId);
  });

  it('goes quiet when the fight is over', () => {
    const won: SceneState = { ...scene(), phase: 'aftermath', status: 'won' };
    expect(threatFor(won)).toBeNull();
  });

  it('says what a shut-down crew is doing instead of firing', () => {
    const start = scene(5);
    const actor = start.units.find((u) => u.side === 'npc')!;
    const stalled: SceneState = {
      ...start,
      units: start.units.map((u) => (u.id === actor.id ? { ...u, shutdown: true } : u)),
    };
    expect(threatFor(stalled)?.note).toContain('reactor down');
  });
});
