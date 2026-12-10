import { describe, expect, it } from 'vitest';
import {
  BOARD_SIZE,
  generateBoard,
  missionPay,
  settleMission,
  shiftStanding,
  spokenLine,
  standingLabel,
  standingOf,
} from './missions';
import { seedFor } from './contracts';
import { ENCOUNTERS } from '../data/npcs';
import { siteById, worldNpc } from '../data/world';

const boardFor = (week: number) => generateBoard(week, seedFor('soldier'));

describe('the job board', () => {
  it('is seeded: the same week and seed post the same offers', () => {
    expect(generateBoard(3, 4242)).toEqual(generateBoard(3, 4242));
    expect(generateBoard(4, 4242)).not.toEqual(generateBoard(3, 4242));
  });

  it('posts a full board from different sites', () => {
    for (let week = 1; week <= 12; week++) {
      const board = boardFor(week);
      expect(board.length).toBe(BOARD_SIZE);
      expect(new Set(board.map((m) => m.siteId)).size).toBe(BOARD_SIZE);
      expect(new Set(board.map((m) => m.id)).size).toBe(BOARD_SIZE);
      expect(new Set(board.map((m) => m.title)).size).toBe(BOARD_SIZE);
    }
  });

  it('names a patron who works the site, and a real encounter and goal', () => {
    for (const mission of boardFor(2)) {
      const site = siteById(mission.siteId);
      const patron = worldNpc(mission.patronId);
      expect(site).toBeDefined();
      expect(patron?.siteId).toBe(mission.siteId);
      expect(ENCOUNTERS.some((e) => e.id === mission.encounterId)).toBe(true);
      expect(mission.goal.length).toBeGreaterThan(0);
      expect(mission.risk).toBeGreaterThanOrEqual(1);
      expect(mission.risk).toBeLessThanOrEqual(3);
      expect(mission.pay.amount).toBeGreaterThan(0);
    }
  });

  it('keeps the objective the encounter was built around', () => {
    for (const mission of boardFor(5)) {
      const encounter = ENCOUNTERS.find((e) => e.id === mission.encounterId)!;
      expect(mission.objective).toEqual(encounter.objective);
    }
  });
});

describe('standing', () => {
  it('starts wary, moves on a settled job and clamps at the ends', () => {
    expect(standingOf({}, 'mae')).toBe(0);
    expect(standingLabel(0)).toBe('Wary');

    const liked = shiftStanding({}, 'mae', 1);
    expect(standingOf(liked, 'mae')).toBe(1);
    expect(standingLabel(1)).toBe('Friendly');

    let many: Record<string, number> = {};
    for (let i = 0; i < 12; i++) many = shiftStanding(many, 'mae', 1);
    expect(standingOf(many, 'mae')).toBe(5);
    expect(standingLabel(5)).toBe('Ally');

    for (let i = 0; i < 20; i++) many = shiftStanding(many, 'mae', -1);
    expect(standingOf(many, 'mae')).toBe(-5);
    expect(standingLabel(-5)).toBe('Hostile');
  });

  it('pays warm patrons a crate more, and cold ones a crate less', () => {
    const mission = boardFor(1)[0];
    const base = missionPay(mission, 0);
    expect(missionPay(mission, 4).amount).toBe(base.amount + 1);
    expect(missionPay(mission, -3).amount).toBe(base.amount - 1);
    expect(missionPay({ ...mission, pay: { tech: 2, amount: 1 } }, -3).amount).toBe(1);
  });

  it('settles a job with one point either way, and says so', () => {
    const mission = boardFor(1)[0];
    const won = settleMission(mission, true);
    const lost = settleMission(mission, false);
    expect(won.delta).toBe(1);
    expect(lost.delta).toBe(-1);
    expect(won.note).toMatch(/marks the job done/);
    expect(lost.note).toMatch(/not pleased/);
  });

  it('has a line for every level of the ledger', () => {
    const warm = spokenLine('mae', 2);
    const wary = spokenLine('mae', 0);
    const cold = spokenLine('mae', -2);
    expect(warm.length).toBeGreaterThan(0);
    expect(wary.length).toBeGreaterThan(0);
    expect(cold.length).toBeGreaterThan(0);
    expect(new Set([warm, wary, cold]).size).toBe(3);
    expect(spokenLine('nobody', 0)).toBe('');
  });
});
