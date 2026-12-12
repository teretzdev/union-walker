// The job board and the standing ledger. Crawler #279 does not get one scripted
// contract a week; it gets several offers from different sites, each with a
// patron who remembers whether the crew came through. Pure and seeded, so the
// same week and seed always post the same board.
import { nextRandom } from './core';
import { ENCOUNTERS, npcById } from '../data/npcs';
import { SITES, npcsAtSite, siteById, worldNpc, type WorldNpc } from '../data/world';
import type { Objective } from './scene';

/** Offers posted each week; one per encounter, so no two cards read alike. */
export const BOARD_SIZE = Math.min(4, ENCOUNTERS.length);

export const RISK_LABEL = ['Light', 'Contested', 'Hot'] as const;

const TITLES = [
  'Escort the water run',
  'Recover the black box',
  'Clear the toll road',
  'Stand guard at the dig',
  'Repossess a chassis',
  'Sweep the dead relay',
  'Pull the survey team out',
  'Audit the scrap claim',
];

export interface MissionPay {
  tech: number;
  amount: number;
}

export interface Mission {
  /** Stable within the week it was posted. */
  id: string;
  siteId: string;
  patronId: string;
  title: string;
  /** What the patron actually wants, in plain words. */
  goal: string;
  encounterId: string;
  pay: MissionPay;
  /** 1-3, from how many Mechs are on the other side. */
  risk: 1 | 2 | 3;
}

/** Reputation with a person, from -5 (hostile) to +5 (ally). */
export type Standing = Record<string, number>;

const STANDING_MIN = -5;
const STANDING_MAX = 5;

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
export function spokenLine(npc: WorldNpc, standing: number): string {
  if (standing >= 1) return npc.warm;
  if (standing <= -1) return npc.cold;
  return npc.greeting;
}

/** A finished job is worth one point with its patron; a failed one costs one. */
export function settleMission(mission: Mission, won: boolean): { delta: number; note: string } {
  const patronName = worldNpc(mission.patronId)?.name ?? 'The patron';
  const place = siteById(mission.siteId)?.name ?? 'the site';
  return {
    delta: won ? 1 : -1,
    note: won
      ? `${patronName} at ${place} marks the job done. Your name is good there.`
      : `${patronName} at ${place} is not pleased. The job was not finished.`,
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

/** Seeded Fisher-Yates: the same seed always deals the same order. */
function shuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  let cursor = seed >>> 0;
  for (let i = out.length - 1; i > 0; i--) {
    const [value, next] = nextRandom(cursor);
    cursor = next;
    const j = Math.floor(value * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function generateBoard(week: number, seed: number): Mission[] {
  // The crawler is home, not a job: she does not post work against herself.
  const sites = shuffle(
    SITES.filter((s) => s.id !== 'crawler'),
    seed + week * 7919,
  ).slice(0, BOARD_SIZE);
  const titles = shuffle(TITLES, seed + week * 104729);
  const encounters = shuffle(ENCOUNTERS, seed + week * 31).slice(0, BOARD_SIZE);

  return sites.map((site, i) => {
    const encounter = encounters[i];
    const people = npcsAtSite(site.id);
    const patron = people[i % people.length]!;
    const [value] = nextRandom((seed + week * 104729 + i * 7919) >>> 0);
    const mechs = encounter.roster.filter((entry) => npcById(entry.npc)?.kind === 'mech').length;

    return {
      id: `w${week}-${i}`,
      siteId: site.id,
      patronId: patron.id,
      title: titles[i],
      goal: goalFor(encounter.objective, site.name),
      encounterId: encounter.id,
      pay: {
        tech: 2 + (week % 3),
        amount: 3 + Math.floor(week / 2) + Math.floor(value * 3),
      },
      risk: mechs >= 2 ? 3 : mechs === 1 ? 2 : 1,
    };
  });
}

