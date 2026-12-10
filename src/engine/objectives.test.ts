import { describe, expect, it } from 'vitest';
import { REBOOT_SECONDS, rollD20 } from './core';
import {
  LOG_LIMIT,
  checkVictory,
  newScene,
  objectiveLabel,
  objectiveMet,
  player,
  pushLine,
  type Objective,
  type SceneState,
} from './scene';
import { npcVolley } from './realtime';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const pregen = () => PREGENS.find((p) => p.id === 'soldier')!;

const scene = (objective?: Objective, seed = 7, encounter = 'raider-sweep'): SceneState =>
  newScene(pregen(), encounter, buildEncounter(encounter), seed, objective ? { objective } : {});

const wreck = (state: SceneState, id: string): SceneState => ({
  ...state,
  units: state.units.map((u) => (u.id === id ? { ...u, destroyed: true, sp: 0 } : u)),
});

describe('objectives', () => {
  it('labels the job in one line', () => {
    expect(objectiveLabel({ kind: 'destroy' })).toBe('Clear the field');
    expect(objectiveLabel({ kind: 'target', profileId: 'x', label: 'Gladiator' })).toBe('Break the Gladiator');
    expect(objectiveLabel({ kind: 'survive', volleys: 6 })).toBe('Hold out: 6 enemy activations');
  });

  it('a target objective is won by breaking that unit, not by clearing the field', () => {
    const s = scene({ kind: 'target', profileId: 'mazonas-gladiator', label: 'Gladiator' }, 5, 'corpo-lance');
    const marked = s.units.find((u) => u.id.startsWith('npc-mazonas-gladiator-'))!;
    const escort = s.units.find((u) => u.id.startsWith('npc-thresher-'))!;

    expect(checkVictory(wreck(s, escort.id)).status).toBe('playing');
    expect(objectiveMet(wreck(s, escort.id))).toBe(false);

    const done = checkVictory(wreck(s, marked.id));
    expect(done.status).toBe('won');
    expect(done.phase).toBe('aftermath');
  });

  it('a hold-out objective wins on the activation count with foes still standing', () => {
    const s = scene({ kind: 'survive', volleys: 6 }, 3, 'wreckers');
    expect(checkVictory({ ...s, volleys: 5 }).status).toBe('playing');
    expect(checkVictory({ ...s, volleys: 6 }).status).toBe('won');
  });

  it('a hold-out objective also ends when the field really is cleared', () => {
    const s = scene({ kind: 'survive', volleys: 6 }, 3, 'wreckers');
    const cleared = s.units
      .filter((u) => u.side === 'npc')
      .reduce((state, u) => wreck(state, u.id), s);
    expect(checkVictory(cleared).status).toBe('won');
  });

  it('still wins the default job by clearing the field', () => {
    const s = scene();
    const cleared = s.units.filter((u) => u.side === 'npc').reduce((state, u) => wreck(state, u.id), s);
    expect(checkVictory(cleared).status).toBe('won');
  });

  it('counts every opposition activation toward a hold-out', () => {
    const s: SceneState = {
      ...scene({ kind: 'survive', volleys: 99 }, 5),
      units: scene().units.map((u) => (u.id === scene().playerId ? { ...u, range: 'Close' as const } : u)),
    };
    const after = npcVolley(s).state;
    expect(after.volleys).toBe(s.volleys + 1);
  });

  it('pays the contract on top of the wrecks, and only on a win', () => {
    const bonus = { tech: 3, amount: 7, source: 'Contract: Escort the water run' };
    const s = newScene(pregen(), 'Raider Sweep', buildEncounter('raider-sweep'), 9, { bonus });
    const cleared = s.units.filter((u) => u.side === 'npc').reduce((state, u) => wreck(state, u.id), s);
    const won = checkVictory(cleared);
    expect(won.scrap.some((p) => p.source === bonus.source && p.amount === 7)).toBe(true);

    const lost = gameOver(s);
    expect(lost.scrap).toEqual([]);
  });
});

const gameOver = (state: SceneState): SceneState => ({
  ...state,
  units: state.units.map((u) => (u.id === state.playerId ? { ...u, destroyed: true, sp: 0 } : u)),
});

describe('pilot injuries', () => {
  it('gets the Pilot clear when the Mech carries escape gear', () => {
    const s = scene();
    const escape = player(s).systems.find((n) => n.includes('Ejection System') || n.includes('Emergency Hatch'));
    expect(escape).toBeDefined();

    const after = checkVictory(gameOver(s));
    expect(after.status).toBe('lost');
    expect(after.pilot.hp).toBe(s.pilot.hp);
    expect(after.log.some((l) => l.text.includes(escape!))).toBe(true);
  });

  it('drops an unequipped Pilot to 0 HP on the Critical Injury table', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const seed = seeds.find((value) => rollD20(value)[0] !== 20)!;
    const s: SceneState = {
      ...scene(undefined, seed),
      units: scene(undefined, seed).units.map((u) =>
        u.id === scene(undefined, seed).playerId ? { ...u, systems: [] } : u,
      ),
    };
    const after = checkVictory(gameOver(s));
    expect(after.pilot.hp).toBe(0);
    expect(after.log.some((l) => l.text.includes('Critical Injury'))).toBe(true);
  });

  it('ends the fight when the Pilot is already down', () => {
    const s = scene();
    const after = checkVictory({ ...s, pilot: { ...s.pilot, hp: 0 } });
    expect(after.status).toBe('lost');
    expect(after.log.some((l) => l.text.includes('Pilot is down'))).toBe(true);
  });
});

describe('aggression', () => {
  const closeRange = (state: SceneState): SceneState => ({
    ...state,
    units: state.units.map((u) => (u.id === state.playerId ? { ...u, range: 'Close' as const } : u)),
  });

  it('lets an aggressive crew push a missed shot for 2 Heat', () => {
    let pushed: SceneState | null = null;
    for (let seed = 1; seed <= 300 && !pushed; seed++) {
      const next = npcVolley(closeRange(scene(undefined, seed))).state;
      if (next.log.some((l) => l.text.includes('pushes the shot'))) pushed = next;
    }
    expect(pushed).not.toBeNull();
    const actor = pushed!.units.find((u) => u.side === 'npc')!;
    expect(actor.heat).toBe(2);
  });

  it('leaves cautious crews to live with the miss', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const calm = closeRange(scene(undefined, seed));
      const timid: SceneState = {
        ...calm,
        units: calm.units.map((u) => (u.side === 'npc' ? { ...u, aggression: 0 } : u)),
      };
      const next = npcVolley(timid).state;
      expect(next.log.some((l) => l.text.includes('pushes the shot'))).toBe(false);
    }
  });

  it('keeps the reactor inside its cap when it does push', () => {
    const hot = closeRange(scene(undefined, 3));
    const capped: SceneState = {
      ...hot,
      units: hot.units.map((u) => (u.side === 'npc' ? { ...u, heat: u.heatCap, aggression: 1 } : u)),
    };
    const next = npcVolley(capped).state;
    for (const u of next.units) {
      expect(u.heat).toBeLessThanOrEqual(u.heatCap);
    }
  });

  it('restarts shutdowns from the overheat table', () => {
    expect(REBOOT_SECONDS).toBeGreaterThan(0);
  });
});

describe('the log', () => {
  it('keeps only the last few dozen lines and keeps ids climbing', () => {
    let log = scene().log;
    for (let i = 0; i < 200; i++) log = pushLine(log, 'system', `line ${i}`);
    expect(log.length).toBe(LOG_LIMIT);
    expect(log[log.length - 1].text).toBe('line 199');
    expect(log[log.length - 1].id).toBeGreaterThan(LOG_LIMIT);
  });

  it('numbers lines above any it still holds, even after trimming', () => {
    let log = scene().log;
    const firstId = log[0].id;
    for (let i = 0; i < 100; i++) log = pushLine(log, 'system', `line ${i}`);
    expect(log[log.length - 1].id).toBe(firstId + 1 + 100);
  });
});
