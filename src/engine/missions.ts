// The job board and the standing ledger. Crawler #279 does not get one scripted
// contract a week; it gets several offers from different sites, each with a
// patron who remembers whether the crew came through. Pure and seeded, so the
// same week and seed always post the same board.
import { nextRandom } from './core';
import { TITLES, generateContract } from './contracts';
import { encounterById, npcById } from '../data/npcs';
import { SITES, npcsAtSite, siteById, worldNpc } from '../data/world';
import type { Objective } from './scene';

/** Offers posted each week. */
export const BOARD_SIZE = 4;

export const RISK_LABEL = ['Light', 'Contested', 'Hot'] as const;

export interface MissionPay {
  tech: number;
  amount: number;
}

export interface Mission {
  /** Stable within the week it was posted. */
  id: string;
  week: number;
  siteId: string;
  patronId: string;
  title: string;
  brief: string;
  /** What the patron actually wants, in plain words. */
  goal: string;
  encounterId: string;
  objective: Objective;
  pay: MissionPay;
  /** 1-3, from how many Mechs are on the other side. */
  risk: 1 | 2 | 3;
}

/** Reputation with a person, from -5 (hostile) to +5 (ally). */
export type Standing = Record<string, number>;

export const STANDING_MIN = -5;
export const STANDING_MAX = 5;

const clampStanding = (n: number) => Math.max(STANDING_MIN, Math.min(STANDING_MAX, n));

export const standingOf = (standing: Standing, npcId: string): number =>
  clampStanding(standing[npcId] ?? 0);

export const standingLabel = (n: number): string =>
  n >= 4 ? 'Ally' : n >= 1 ? 'Friendly' : n <= -4 ? 'Hostile' : n <= -1 ? 'Cold' : 'Wary';

export const standingTone = (n: number): 'warm' | 'cold' | 'wary' =>
  n >= 1 ? 'warm' : n <= -1 ? 'cold' : 'wary';

/** Position on the -5..+5 track, for the meter in the world panel. */
export const standingPct = (n: number): number => ((clampStanding(n) + 5) / 10) * 100;

export function shiftStanding(standing: Standing, npcId: string, delta: number): Standing {
  const next = clampStanding(standingOf(standing, npcId) + delta);
  return { ...standing, [npcId]: next };
}

/** What an NPC says to the crew right now. */
export function spokenLine(npcId: string, standing: number): string {
  const npc = worldNpc(npcId);
  if (!npc) return '';
  if (standing >= 1) return npc.warm;
  if (standing <= -1) return npc.cold;
  return npc.greeting;
}

export interface MissionResult {
  /** Change to the patron's standing. */
  delta: number;
  note: string;
}

/** A finished job is worth one point with its patron; a failed one costs one. */
export function settleMission(mission: Mission, won: boolean): MissionResult {
  const patron = worldNpc(mission.patronId);
  const site = siteById(mission.siteId);
  const delta = won ? 1 : -1;
  const name = patron?.name ?? 'The patron';
  const place = site?.name ?? 'the site';
  return {
    delta,
    note: won
      ? `${name} at ${place} marks the job done. Your name is good there.`
      : `${name} at ${place} is not pleased. The job was not finished.`,
  };
}

/** Warm patrons add a crate of scrap; cold ones shave it. Never below one. */
export function missionPay(mission: Mission, standing: number): MissionPay {
  const bonus = standing >= 3 ? 1 : standing <= -2 ? -1 : 0;
  return { tech: mission.pay.tech, amount: Math.max(1, mission.pay.amount + bonus) };
}

function goalFor(objective: Objective, place: string): string {
  if (objective.kind === 'destroy') return `Clear every hostile out of ${place}.`;
  if (objective.kind === 'target') return `Break the ${objective.label}. The rest will fold.`;
  return `Hold the ground for ${objective.volleys} enemy activations, then pull out.`;
}

/** Deterministic index from a seed and a salt. */
const indexFrom = (seed: number, salt: number, length: number): number => {
  const [value] = nextRandom((seed + salt * 2654435761) >>> 0);
  return Math.floor(value * length) % Math.max(1, length);
};

export function generateBoard(week: number, seed: number): Mission[] {
  const board: Mission[] = [];
  const taken = new Set<string>();
  const usedTitles = new Set<string>();

  for (let i = 0; i < BOARD_SIZE; i++) {
    const contract = generateContract(week, seed + i * 104729);
    let site = SITES[indexFrom(seed + week * 7919, i + 1, SITES.length)];
    if (taken.has(site.id)) {
      const free = SITES.filter((s) => !taken.has(s.id));
      if (free.length) site = free[indexFrom(seed, i + 11, free.length)];
    }
    taken.add(site.id);

    const people = npcsAtSite(site.id);
    const patron = people[indexFrom(seed + week * 104729, i + 3, people.length)];
    // Two cards with the same headline read like a copy-paste mistake.
    let title = contract.title;
    if (usedTitles.has(title)) {
      const free = TITLES.filter((t) => !usedTitles.has(t));
      if (free.length) title = free[indexFrom(seed, i + 7, free.length)];
    }
    usedTitles.add(title);
    const encounter = encounterById(contract.encounterId);
    const mechs = encounter.roster.filter((entry) => npcById(entry.npc)?.kind === 'mech').length;
    const risk: 1 | 2 | 3 = mechs >= 2 ? 3 : mechs === 1 ? 2 : 1;

    board.push({
      id: `w${week}-${i}`,
      week,
      siteId: site.id,
      patronId: patron?.id ?? 'tally',
      title,
      brief: contract.brief,
      goal: goalFor(contract.objective, site.name),
      encounterId: contract.encounterId,
      objective: contract.objective,
      pay: { tech: contract.bonus.tech, amount: contract.bonus.amount },
      risk,
    });
  }

  return board;
}
