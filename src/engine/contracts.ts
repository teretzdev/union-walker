// Job offers for the crawler. Pure and seeded: the same week and seed always
// hand the table the same contract, so a run can be talked about by its number.
import { nextRandom } from './core';
import { ENCOUNTERS } from '../data/npcs';
import type { Objective } from './scene';

export interface ContractBonus {
  tech: number;
  amount: number;
}

export interface Contract {
  week: number;
  seed: number;
  title: string;
  patron: string;
  brief: string;
  encounterId: string;
  objective: Objective;
  /** Scrap paid on top of the salvage when the job is done. */
  bonus: ContractBonus;
}

const PATRONS = [
  'Crawler #279',
  'Mother Mae\u2019s Kitchen',
  'The Evantis Reclamation Office',
  'Salt Flats Freight',
  'The Rust Chapel',
  'Barrowtown Council',
];

export const TITLES = [
  'Escort the water run',
  'Recover the black box',
  'Clear the toll road',
  'Stand guard at the dig',
  'Repossess a chassis',
  'Sweep the dead relay',
  'Pull the survey team out',
  'Audit the scrap claim',
];

const BRIEFS = [
  'They want the route open again by dusk. Nobody said anything about who is sitting on it.',
  'A hauler went quiet three days ago. The cargo is still out there, and so is whatever stopped it.',
  'The patron pays for the field, not the story. Wreck it, and bring back what is worth carrying.',
  'The contract is short and the wording is careful. That usually means the other side has a Mech.',
  'Hold the ground long enough for the crew to rig the haul, then leave in one piece.',
  'Evantis paperwork says the licence is void. Evantis paperwork is not out there with a gun.',
];

/** Deterministic pick from a table, threading the PRNG seed through. */
function picks(seed: number) {
  let cursor = seed >>> 0;
  return <T>(list: readonly T[]): T => {
    const [value, next] = nextRandom(cursor);
    cursor = next;
    return list[Math.floor(value * list.length) % list.length];
  };
}

/**
 * The offer for a given week. The encounter is chosen from the quickstart's
 * roster, so the objective and the opposition always agree with each other.
 */
export function generateContract(week: number, seed: number): Contract {
  const pick = picks(seed + week * 7919);
  const encounter = pick(ENCOUNTERS);
  const title = pick(TITLES);
  const patron = pick(PATRONS);
  const brief = pick(BRIEFS);
  const [value] = nextRandom(seed + week * 104729);
  return {
    week,
    seed,
    title,
    patron,
    brief,
    encounterId: encounter.id,
    objective: encounter.objective,
    bonus: {
      tech: Math.min(6, 2 + (week % 3)),
      amount: 3 + Math.floor(week / 2) + Math.floor(value * 3),
    },
  };
}

/** A stable seed for a pilot, used when a save predates contracts. */
export const seedFor = (pilotId: string): number =>
  [...pilotId].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
