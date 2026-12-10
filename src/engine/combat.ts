import {
  type DamageType,
  type OutcomeBand,
  type Unit,
  type Weapon,
  distance,
  rollBand,
} from './core';

/** Chassis ability on the Thresher: a Nailed It against it is a normal hit. */
export const HEAVILY_ARMOURED = 'Heavily Armoured';
/** Chassis ability on the Mirrorball: an active dome spends EP to soak damage. */
export const SHIELD_DOME = 'Shield Dome';

export interface DamageResult {
  hit: boolean;
  band: OutcomeBand;
  misses: boolean;
  /** Damage actually dealt, after all conversion. */
  amount: number;
  pool: 'SP' | 'HP';
  notes: string[];
  /** Damage a Shield Dome cancelled. */
  absorbed?: number;
}

/**
 * Damage conversion, in this order:
 *   1. flat bonuses (chassis abilities, modules) applied to the weapon's own damage
 *   2. doubling: Nailed It, target shutdown, target Vulnerable
 *   3. cross-type conversion: Mech weapon vs Pilot doubles, Pilot weapon vs Mech halves (down)
 */
export function computeDamage(args: {
  roll: number;
  weapon: Weapon;
  attacker: Unit;
  target: Unit;
  bonus?: number;
}): DamageResult {
  const { roll, weapon, attacker, target, bonus = 0 } = args;
  const band = rollBand(roll);
  const notes: string[] = [];

  const hit = band === 'nailed' || band === 'success' || band === 'tough';
  const misses = !hit;

  // A miss deals nothing at all.
  if (misses) {
    return { hit, band, misses, amount: 0, pool: weapon.damageType, notes: ['miss'] };
  }

  let amount = weapon.damage + bonus;
  if (bonus) notes.push(`+${bonus} bonus`);

  if (band === 'nailed') {
    if (target.traits.includes(HEAVILY_ARMOURED)) {
      // "Any 'Nailed It' (20) result made against this Mech counts as a normal hit
      //  and does not deal 2x damage." The hit still lands, at face value.
      notes.push('Heavily Armoured: Nailed It counts as a normal hit');
    } else {
      amount *= 2;
      notes.push('Nailed It: double damage');
    }
  }
  if (target.shutdown) {
    amount *= 2;
    notes.push('Target shutdown: double damage');
  }
  if (target.traits.includes('Vulnerable')) {
    amount *= 2;
    notes.push('Target Vulnerable: double damage');
  }

  let pool: 'SP' | 'HP' = weapon.damageType;
  if (weapon.damageType === 'SP' && target.kind !== 'mech') {
    amount *= 2;
    pool = 'HP';
    notes.push('Mech weapon vs Pilot: double damage');
  } else if (weapon.damageType === 'HP' && target.kind === 'mech') {
    amount = Math.floor(amount / 2);
    pool = 'SP';
    notes.push('Pilot weapon vs Mech: half damage');
  }

  return { hit, band, misses, amount, pool, notes };
}

/** Whether a weapon can reach a target at the given band distance. */
export const canReach = (weapon: Weapon, from: Unit, to: Unit): boolean =>
  distance(from.range, to.range) <= distance('Close', weapon.range);

/** Heat may never take a Mech above its Heat Cap. */
export const canGainHeat = (unit: Unit, amount: number): boolean =>
  unit.heat + amount <= unit.heatCap;

export const canGainStress = (unit: Unit, amount: number): boolean =>
  unit.stress + amount <= unit.stressCap;

/** Push is once per turn, and impossible if the +2 would overflow. */
export const canPush = (args: {
  pushedThisTurn: boolean;
  unit: Unit;
  piloting: boolean;
}): boolean =>
  !args.pushedThisTurn &&
  (args.piloting ? canGainHeat(args.unit, 2) : canGainStress(args.unit, 2));

export const atHeatCap = (unit: Unit): boolean => unit.heat >= unit.heatCap;
export const atStressCap = (unit: Unit): boolean => unit.stress >= unit.stressCap;

export type Spend = { pool: 'SP' | 'HP' | 'EP' | 'HEAT' | 'STRESS'; amount: number };

/**
 * Advanced Shield Dome: while active the dome burns Energy equal to the damage
 * taken, so the target takes none. If that empties the dome, the remainder of
 * the damage is dealt as normal. A dome with no Energy absorbs nothing.
 */
export function absorbWithShield(
  damage: DamageResult,
  dome: Unit,
): { damage: DamageResult; absorbed: number; ep: number } {
  if (!dome.shieldActive || dome.ep <= 0 || damage.misses || damage.amount <= 0) {
    return { damage, absorbed: 0, ep: dome.ep };
  }
  const absorbed = Math.min(dome.ep, damage.amount);
  const remainder = damage.amount - absorbed;
  return {
    damage: {
      ...damage,
      amount: remainder,
      absorbed,
      notes: [
        ...damage.notes,
        remainder > 0
          ? `Shield Dome absorbs ${absorbed}, ${remainder} gets through`
          : `Shield Dome absorbs ${absorbed}`,
      ],
    },
    absorbed,
    ep: dome.ep - absorbed,
  };
}

export function applyDamage(unit: Unit, damage: DamageResult): Unit {
  if (damage.misses) return unit;
  if (damage.pool === 'SP') {
    return { ...unit, sp: Math.max(0, unit.sp - damage.amount) };
  }
  return { ...unit, hp: Math.max(0, unit.hp - damage.amount) };
}

/** Scrap yielded by scrapping salvage. Damaged items give half (rounded up). */
export function scrapYield(salvageValue: number, condition: 'intact' | 'damaged'): number {
  return condition === 'intact' ? salvageValue : Math.ceil(salvageValue / 2);
}

/** Scrap needed to repair a damaged item: its salvage value, in scrap at or above its Tech Level. */
export const repairCost = (salvageValue: number): number => salvageValue;

/** Scrap needed to craft an item: twice its salvage value. */
export const craftCost = (salvageValue: number): number => salvageValue * 2;

export type DamageTypeName = DamageType;
