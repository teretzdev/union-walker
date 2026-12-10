import { describe, expect, it } from 'vitest';
import { generateContract, seedFor } from './contracts';
import { ENCOUNTERS } from '../data/npcs';

describe('contracts', () => {
  it('is seeded: the same week and seed give the same offer', () => {
    expect(generateContract(3, 4242)).toEqual(generateContract(3, 4242));
  });

  it('moves on when the week does', () => {
    expect(generateContract(4, 4242)).not.toEqual(generateContract(3, 4242));
  });

  it('always offers a real encounter, and carries its objective', () => {
    for (let week = 1; week <= 16; week++) {
      const contract = generateContract(week, seedFor('soldier'));
      const encounter = ENCOUNTERS.find((e) => e.id === contract.encounterId);
      expect(encounter).toBeDefined();
      expect(contract.objective).toEqual(encounter!.objective);
      expect(contract.title.length).toBeGreaterThan(0);
      expect(contract.patron.length).toBeGreaterThan(0);
      expect(contract.bonus.amount).toBeGreaterThan(0);
      expect(contract.bonus.tech).toBeGreaterThanOrEqual(2);
      expect(contract.bonus.tech).toBeLessThanOrEqual(6);
    }
  });

  it('derives a stable seed from a pilot', () => {
    expect(seedFor('soldier')).toBe(seedFor('soldier'));
    expect(seedFor('soldier')).not.toBe(seedFor('scout'));
  });
});
