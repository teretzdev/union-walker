// Campaign layer: the crawler sheet, the scrap bank, mounting gear, and the
// downtime spend step. Pure functions; persistence lives at the bottom.

import type { Unit } from './core';
import type { Pregen } from '../data/pregens';
import { GEAR, RAMMING, weaponsFromItems } from '../data/catalogue';
import type { SceneState } from './scene';
import {
  generateBoard,
  settleMission,
  shiftStanding,
  type Mission,
  type Standing,
} from './missions';

export type TechLevel = 1 | 2 | 3 | 4 | 5 | 6;
export const TECH_LEVELS: TechLevel[] = [1, 2, 3, 4, 5, 6];

/** Scrap, keyed by the Tech Level it is worth. */
export type ScrapBank = Record<TechLevel, number>;

export interface CampaignLogLine {
  week: number;
  text: string;
}

export interface CampaignSceneRecord {
  name: string;
  outcome: 'won' | 'lost';
  scrap: number;
}

export interface Campaign {
  version: 1;
  pilotId: string;
  /** Downtime weeks survived. */
  week: number;
  scrap: ScrapBank;
  /** Mounted System names, resolved through the catalogue. */
  systems: string[];
  /** Mounted Module names. */
  modules: string[];
  /** Owned but not mounted: the crawler's parts shelf. */
  stores: string[];
  /** Current Structure Points, carried between scenes. */
  sp: number;
  /** True at 0 SP or worse: it cannot be deployed until repaired. */
  chassisDamaged: boolean;
  pilotHp: number;
  pilotStress: number;
  /** Crawler #279's weekly upkeep is due when false. */
  upkeepPaid: boolean;
  /** Crawler Tech Level: gates what the workshop can build. */
  crawlerTech: number;
  /** Crew aboard, for the crawler sheet. */
  crew: number;
  /** Job experience; every 6 points is +1 Pilot AP. */
  xp: number;
  /** Extra Pilot AP earned by surviving jobs. */
  bonusAp: number;
  /** Lasting injuries: Stress Cap and Max HP lost until the Medbay clears them. */
  stressCapPenalty: number;
  maxHpPenalty: number;
  /** Weeks of Medbay still owed before the penalties clear. */
  medbayWeeks: number;
  /** Several jobs are posted each week, across the sites around the crawler. */
  board: Mission[];
  /** Reputation with the people out there, keyed by NPC id. */
  standing: Standing;
  log: CampaignLogLine[];
  scenes: CampaignSceneRecord[];
}

export interface Cost {
  tech: TechLevel;
  amount: number;
}

// ------------------------------------------------------------------- costs

/** Crawler #279's upkeep, quickstart p.30. */
export const UPKEEP: Cost = { tech: 3, amount: 5 };

/**
 * House rule: the book restores Structure free over a week in the Mech Bay, but
 * this table spends instead, so repairs cost 1 scrap per 2 SP restored (rounded
 * up), at the chassis' Tech Level.
 */
export const SP_PER_SCRAP = 2;

/** A stable seed for a pilot, so a run always posts the same offers. */
export const seedFor = (pilotId: string): number =>
  [...pilotId].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);

export const emptyBank = (): ScrapBank => ({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 });

export const bankTotal = (bank: ScrapBank): number => TECH_LEVELS.reduce((n, t) => n + bank[t], 0);

/**
 * Spends `amount` scrap of `tech` or higher, preferring the lowest Tech Level
 * that will do (the book allows "equal to or higher"). Returns null if short.
 */
export function payFrom(bank: ScrapBank, tech: TechLevel, amount: number): ScrapBank | null {
  const next: ScrapBank = { ...bank };
  let left = amount;
  for (let t = tech; t <= 6 && left > 0; t++) {
    const key = t as TechLevel;
    const take = Math.min(next[key], left);
    next[key] -= take;
    left -= take;
  }
  return left === 0 ? next : null;
}

export const canPay = (bank: ScrapBank, cost: Cost): boolean => payFrom(bank, cost.tech, cost.amount) !== null;

export const chassisRepairCost = (pregen: Pregen): Cost => ({
  tech: pregen.mech.tech as TechLevel,
  amount: pregen.mech.salvage,
});

export const structureCost = (pregen: Pregen, sp: number): Cost => ({
  tech: pregen.mech.tech as TechLevel,
  amount: Math.ceil(sp / SP_PER_SCRAP),
});

/** Crafting costs salvage value x 2 (quickstart glossary, p.96). */
export const craftCostOf = (name: string): Cost => {
  const item = GEAR[name];
  return { tech: (item?.tech ?? 1) as TechLevel, amount: (item?.salvage ?? 1) * 2 };
};

/** Scrapping an item yields scrap of its own Tech Level equal to its salvage value. */
export const scrapValueOf = (name: string): Cost => {
  const item = GEAR[name];
  return { tech: (item?.tech ?? 1) as TechLevel, amount: item?.salvage ?? 1 };
};

// ---------------------------------------------------------------- lifecycle

export function newCampaign(pregen: Pregen): Campaign {
  const mech = pregen.toUnit('mech');
  return {
    version: 1,
    pilotId: pregen.id,
    week: 1,
    scrap: emptyBank(),
    systems: [...mech.systems],
    modules: [...mech.modules],
    stores: [],
    sp: mech.maxSp,
    chassisDamaged: false,
    pilotHp: pregen.pilot.hp,
    pilotStress: 0,
    upkeepPaid: false,
    crawlerTech: 3,
    crew: 240,
    xp: 0,
    bonusAp: 0,
    stressCapPenalty: 0,
    maxHpPenalty: 0,
    medbayWeeks: 0,
    board: generateBoard(1, seedFor(pregen.id)),
    standing: {},
    log: [
      {
        week: 1,
        text: `${pregen.callsign} signs on with Crawler #279 and rolls the ${pregen.mech.name} out of the Mech Bay.`,
      },
    ],
    scenes: [],
  };
}

const copy = (c: Campaign): Campaign => ({
  ...c,
  scrap: { ...c.scrap },
  systems: [...c.systems],
  modules: [...c.modules],
  stores: [...c.stores],
  board: [...c.board],
  standing: { ...c.standing },
  log: [...c.log],
  scenes: [...c.scenes],
});

const say = (c: Campaign, text: string): Campaign => ({ ...c, log: [...c.log, { week: c.week, text }] });

/** The Unit this campaign fields, carrying its damage and its mounted gear. */
export function campaignUnit(c: Campaign, pregen: Pregen): Unit {
  const base = pregen.toUnit('mech');
  return {
    ...base,
    sp: c.sp,
    ep: base.maxEp,
    heat: 0,
    systems: [...c.systems],
    modules: [...c.modules],
    weapons: [...weaponsFromItems([...c.systems, ...c.modules]), RAMMING],
    shutdown: false,
    destroyed: false,
    inoperable: false,
  };
}

export const slotsUsed = (names: string[]): number =>
  names.reduce((n, name) => n + (GEAR[name]?.slots ?? 0), 0);

/** A wrecked chassis or a Pilot in the Medbay keeps the Mech in the bay. */
export const deployable = (c: Campaign): boolean => !c.chassisDamaged && c.sp > 0 && c.pilotHp > 0;

// ------------------------------------------------------------------- downtime

export function payUpkeep(c: Campaign): Campaign {
  if (c.upkeepPaid) return c;
  const bank = payFrom(c.scrap, UPKEEP.tech, UPKEEP.amount);
  if (!bank) return c;
  return say({ ...c, scrap: bank, upkeepPaid: true }, `Crawler #279 runs on: ${UPKEEP.amount} Tech ${UPKEEP.tech} scrap paid.`);
}

/** Medbay and rack time: free, per the quickstart's downtime rules. */
export function restCrew(c: Campaign, pregen: Pregen): Campaign {
  if (c.pilotHp >= pregen.pilot.hp && c.pilotStress === 0 && c.medbayWeeks === 0) return c;
  const weeks = Math.max(0, c.medbayWeeks - 1);
  const cleared = weeks === 0;
  return say(
    {
      ...c,
      pilotHp: pregen.pilot.hp,
      pilotStress: 0,
      medbayWeeks: weeks,
      stressCapPenalty: cleared ? 0 : c.stressCapPenalty,
      maxHpPenalty: cleared ? 0 : c.maxHpPenalty,
    },
    cleared
      ? `${pregen.callsign} takes a week in the Medbay: Hit Points, Stress and old injuries restored.`
      : `${pregen.callsign} takes a week in the Medbay. ${weeks} more week${weeks === 1 ? '' : 's'} of recovery.`,
  );
}

/** The Pilot's real caps, after lasting injuries. */
export const pilotMaxHp = (c: Campaign, pregen: Pregen): number => Math.max(1, pregen.pilot.hp - c.maxHpPenalty);
export const pilotStressCap = (c: Campaign, pregen: Pregen): number => Math.max(1, pregen.pilot.stress - c.stressCapPenalty);

/** Raising the crawler's Tech Level costs scrap of its current level. */
export const crawlerUpgradeCost = (c: Campaign): Cost => ({ tech: Math.min(6, c.crawlerTech) as TechLevel, amount: c.crawlerTech * 4 });

export function upgradeCrawler(c: Campaign): Campaign {
  if (c.crawlerTech >= 6) return c;
  const cost = crawlerUpgradeCost(c);
  const bank = payFrom(c.scrap, cost.tech, cost.amount);
  if (!bank) return c;
  return say(
    { ...c, scrap: bank, crawlerTech: c.crawlerTech + 1 },
    `Crawler #279 reaches Tech Level ${c.crawlerTech + 1}. The workshop can build better gear.`,
  );
}

export function repairChassis(c: Campaign, pregen: Pregen): Campaign {
  if (!c.chassisDamaged) return c;
  const cost = chassisRepairCost(pregen);
  const bank = payFrom(c.scrap, cost.tech, cost.amount);
  if (!bank) return c;
  return say(
    { ...c, scrap: bank, sp: 1, chassisDamaged: false },
    `The ${pregen.mech.name} is patched back together for ${cost.amount} Tech ${cost.tech} scrap — operational at 1 SP.`,
  );
}

export function restoreStructure(c: Campaign, pregen: Pregen, sp: number): Campaign {
  const wanted = Math.min(sp, pregen.mech.maxSp - c.sp);
  if (wanted <= 0) return c;
  const cost = structureCost(pregen, wanted);
  const bank = payFrom(c.scrap, cost.tech, cost.amount);
  if (!bank) return c;
  return say(
    { ...c, scrap: bank, sp: c.sp + wanted },
    `${wanted} Structure restored for ${cost.amount} Tech ${cost.tech} scrap (${c.sp + wanted}/${pregen.mech.maxSp} SP).`,
  );
}

export function craftItem(c: Campaign, name: string): Campaign {
  const item = GEAR[name];
  if (!item) return c;
  const cost = craftCostOf(name);
  const bank = payFrom(c.scrap, cost.tech, cost.amount);
  if (!bank) return c;
  return say(
    { ...c, scrap: bank, stores: [...c.stores, name] },
    `${item.name} crafted for ${cost.amount} Tech ${cost.tech} scrap and racked on the parts shelf.`,
  );
}

/** Free Slots left on the chassis, per kind. */
export const freeSlots = (c: Campaign, pregen: Pregen) => ({
  systems: pregen.mech.sysSlots - slotsUsed(c.systems),
  modules: pregen.mech.modSlots - slotsUsed(c.modules),
});

export function mountItem(c: Campaign, pregen: Pregen, name: string): Campaign {
  const item = GEAR[name];
  const index = c.stores.indexOf(name);
  if (!item || index < 0) return c;
  const free = freeSlots(c, pregen);
  if (item.kind === 'system' ? item.slots > free.systems : item.slots > free.modules) return c;

  const next = copy(c);
  next.stores.splice(index, 1);
  if (item.kind === 'system') next.systems.push(name);
  else next.modules.push(name);
  return say(next, `${item.name} mounted (${item.slots} slot${item.slots === 1 ? '' : 's'}).`);
}

export function unmountItem(c: Campaign, name: string): Campaign {
  const next = copy(c);
  const sysIndex = next.systems.indexOf(name);
  if (sysIndex >= 0) {
    next.systems.splice(sysIndex, 1);
    next.stores.push(name);
    return say(next, `${GEAR[name]?.name ?? name} pulled and racked on the parts shelf.`);
  }
  const modIndex = next.modules.indexOf(name);
  if (modIndex >= 0) {
    next.modules.splice(modIndex, 1);
    next.stores.push(name);
    return say(next, `${GEAR[name]?.name ?? name} pulled and racked on the parts shelf.`);
  }
  return c;
}

export function scrapItem(c: Campaign, name: string): Campaign {
  const item = GEAR[name];
  if (!item) return c;
  const next = copy(c);
  const sysIndex = next.systems.indexOf(name);
  const modIndex = next.modules.indexOf(name);
  const storeIndex = next.stores.indexOf(name);
  if (sysIndex >= 0) next.systems.splice(sysIndex, 1);
  else if (modIndex >= 0) next.modules.splice(modIndex, 1);
  else if (storeIndex >= 0) next.stores.splice(storeIndex, 1);
  else return c;

  const value = scrapValueOf(name);
  next.scrap[value.tech] += value.amount;
  return say(next, `${item.name} broken down for ${value.amount} Tech ${value.tech} scrap.`);
}

// ------------------------------------------------------------- scene results

/**
 * Folds an action scene back into the crawler: damage carries, destroyed gear is
 * gone for good (quickstart p.27), and winnings are banked by Tech Level.
 */
export function applyScene(c: Campaign, pregen: Pregen, scene: SceneState): Campaign {
  const me = scene.units.find((u) => u.id === scene.playerId);
  if (!me) return c;

  const intact = new Set([...me.systems, ...me.modules]);
  const lost = [...c.systems, ...c.modules].filter((name) => !intact.has(name));
  // The job that was taken off the board, if this was one of the offers.
  const mission = scene.missionId ? c.board.find((m) => m.id === scene.missionId) ?? null : null;
  const settled = mission ? settleMission(mission, scene.status === 'won') : null;

  const next = copy(c);
  next.systems = c.systems.filter((name) => intact.has(name));
  next.modules = c.modules.filter((name) => intact.has(name));
  next.sp = Math.max(0, me.sp);
  next.chassisDamaged = c.chassisDamaged || next.sp === 0 || me.destroyed || Boolean(me.inoperable);
  next.pilotHp = Math.max(0, scene.pilot.hp);
  next.pilotStress = scene.pilot.stress;
  next.week = c.week + 1;
  next.upkeepPaid = false;

  // A lasting injury follows the Pilot home and costs Medbay weeks.
  if (scene.injury === 'minor') {
    next.stressCapPenalty = c.stressCapPenalty + 2;
    next.medbayWeeks = Math.max(c.medbayWeeks, 1);
  } else if (scene.injury === 'major') {
    next.maxHpPenalty = c.maxHpPenalty + 2;
    next.medbayWeeks = Math.max(c.medbayWeeks, 2);
  } else if (scene.injury === 'unconscious') {
    next.medbayWeeks = Math.max(c.medbayWeeks, 1);
  }

  // Experience: a win is worth more than a hard lesson.
  next.xp = c.xp + (scene.status === 'won' ? 2 : 1);
  if (next.xp >= 6) {
    next.xp -= 6;
    next.bonusAp = c.bonusAp + 1;
  }
  if (mission && settled) {
    next.standing = shiftStanding(next.standing, mission.patronId, settled.delta);
  }
  // A new week means a fresh board, seeded by the run so far.
  next.board = generateBoard(next.week, seedFor(pregen.id) + next.scenes.length * 31 + next.week);

  let gained = 0;
  if (scene.status === 'won') {
    for (const pile of scene.scrap) {
      const tech = Math.min(6, Math.max(1, Math.round(pile.tech))) as TechLevel;
      next.scrap[tech] += pile.amount;
      gained += pile.amount;
    }
  }

  next.scenes = [...c.scenes, { name: scene.title, outcome: scene.status === 'won' ? 'won' : 'lost', scrap: gained }];

  const summary =
    scene.status === 'won'
      ? `${scene.title}: field cleared, ${gained} scrap recovered.`
      : scene.status === 'lost'
        ? `${scene.title}: driven off, no salvage recovered.`
        : `${scene.title}: pulled out early, no salvage recovered.`;
  const gearLine = lost.length ? ` Lost for good: ${lost.join(', ')}.` : '';
  const damageLine = next.chassisDamaged
    ? ` The ${pregen.mech.name} is wrecked at 0 SP and cannot deploy until repaired.`
    : ` The ${pregen.mech.name} comes home at ${next.sp}/${pregen.mech.maxSp} SP.`;

  const jobLine = mission && settled ? ` ${settled.note}` : '';
  return say(next, `${summary}${jobLine}${gearLine}${damageLine} Back at the crawler for downtime.`);
}

// ---------------------------------------------------------------- persistence

export const STORAGE_KEY = 'salvage-union:crawler:v1';

type ReadStore = Pick<Storage, 'getItem'>;
type WriteStore = Pick<Storage, 'setItem' | 'removeItem'>;

function localStore(): (ReadStore & WriteStore) | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

const isCampaign = (value: unknown): value is Campaign => {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<Campaign>;
  if (c.version !== 1) return false;
  if (typeof c.pilotId !== 'string' || !c.pilotId) return false;
  if (typeof c.sp !== 'number' || !Number.isFinite(c.sp)) return false;
  if (typeof c.week !== 'number' || !Number.isFinite(c.week)) return false;
  if (!c.scrap || typeof c.scrap !== 'object') return false;
  for (const t of TECH_LEVELS) {
    const amount = (c.scrap as ScrapBank)[t];
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) return false;
  }
  const lists = [c.systems, c.modules, c.stores, c.log, c.scenes];
  if (lists.some((list) => !Array.isArray(list))) return false;
  return true;
};

export function saveCampaign(c: Campaign, store: WriteStore | null = localStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(c));
    return true;
  } catch {
    return false;
  }
}

/** Older or hand-edited saves may be missing fields; fill them in. */
function hydrate(parsed: Campaign): Campaign {
  return {
    ...parsed,
    chassisDamaged: Boolean(parsed.chassisDamaged),
    upkeepPaid: Boolean(parsed.upkeepPaid),
    pilotHp: typeof parsed.pilotHp === 'number' ? parsed.pilotHp : 0,
    pilotStress: typeof parsed.pilotStress === 'number' ? parsed.pilotStress : 0,
    crawlerTech: typeof parsed.crawlerTech === 'number' ? parsed.crawlerTech : 3,
    crew: typeof parsed.crew === 'number' ? parsed.crew : 240,
    xp: typeof parsed.xp === 'number' ? parsed.xp : 0,
    bonusAp: typeof parsed.bonusAp === 'number' ? parsed.bonusAp : 0,
    stressCapPenalty: typeof parsed.stressCapPenalty === 'number' ? parsed.stressCapPenalty : 0,
    maxHpPenalty: typeof parsed.maxHpPenalty === 'number' ? parsed.maxHpPenalty : 0,
    medbayWeeks: typeof parsed.medbayWeeks === 'number' ? parsed.medbayWeeks : 0,
    // A save from before the job board still gets a full week of offers.
    board:
      Array.isArray(parsed.board) && parsed.board.length
        ? parsed.board
        : generateBoard(parsed.week, seedFor(parsed.pilotId)),
    standing: parsed.standing && typeof parsed.standing === 'object' ? parsed.standing : {},
  };
}

export function loadCampaign(store: ReadStore | null = localStore()): Campaign | null {
  if (!store) return null;
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isCampaign(parsed)) return null;
    return hydrate(parsed);
  } catch {
    return null;
  }
}

export function clearCampaign(store: WriteStore | null = localStore()): void {
  try {
    store?.removeItem(STORAGE_KEY);
  } catch {
    /* nothing to do */
  }
}

// ------------------------------------------------------------ save as a file

/**
 * The save file a player can keep or move between browsers. It is the campaign,
 * wrapped in enough metadata to refuse the wrong file politely.
 */
export function exportSave(c: Campaign): string {
  return JSON.stringify({ format: 'salvage-union-save', version: 1, campaign: c }, null, 2);
}

export function importSave(text: string): Campaign | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    const wrapped = (parsed as { campaign?: unknown }).campaign ?? parsed;
    if (!isCampaign(wrapped)) return null;
    return hydrate(wrapped);
  } catch {
    return null;
  }
}

// ------------------------------------------------------- resumable live scene

/**
 * An unfinished fight is kept beside the crawler, so a reload resumes the
 * ambush instead of walking away from it scot-free.
 */
export const SCENE_KEY = 'salvage-union:scene:v1';

const isScene = (value: unknown): value is SceneState => {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<SceneState>;
  if (typeof s.title !== 'string' || typeof s.playerId !== 'string') return false;
  if (!Array.isArray(s.units) || !s.units.length) return false;
  if (!Array.isArray(s.log) || !s.log.length) return false;
  if (s.phase !== 'scene' && s.phase !== 'aftermath') return false;
  if (s.status !== 'playing' && s.status !== 'won' && s.status !== 'lost') return false;
  if (typeof s.seed !== 'number' || !Number.isFinite(s.seed)) return false;
  return true;
};

export function saveScene(scene: SceneState | null, store: WriteStore | null = localStore()): boolean {
  if (!store) return false;
  try {
    if (!scene) {
      store.removeItem(SCENE_KEY);
      return true;
    }
    store.setItem(SCENE_KEY, JSON.stringify({ version: 1, scene }));
    return true;
  } catch {
    return false;
  }
}

export function loadScene(store: ReadStore | null = localStore()): SceneState | null {
  if (!store) return null;
  try {
    const raw = store.getItem(SCENE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { version?: number; scene?: unknown };
    if (!parsed || parsed.version !== 1 || !isScene(parsed.scene)) return null;
    const scene = parsed.scene;
    return {
      ...scene,
      objective: scene.objective ?? { kind: 'destroy' },
      volleys: typeof scene.volleys === 'number' ? scene.volleys : 0,
      bonus: scene.bonus ?? null,
      pilot: {
        ...scene.pilot,
        hp: typeof scene.pilot.hp === 'number' ? scene.pilot.hp : 0,
        stress: typeof scene.pilot.stress === 'number' ? scene.pilot.stress : 0,
      },
    };
  } catch {
    return null;
  }
}
