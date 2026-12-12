import { describe, expect, it } from 'vitest';
import {
  DEFAULT_QUALITY,
  DISPLAY_KEY,
  QUALITY,
  QUALITY_ORDER,
  loadQuality,
  qualityOf,
  saveQuality,
} from './quality';

function store(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    read: () => map,
  };
}

describe('display quality', () => {
  it('loads the full crawler when nothing is saved', () => {
    expect(DEFAULT_QUALITY).toBe('high');
    expect(loadQuality(store())).toBe('high');
    expect(loadQuality(null)).toBe('high');
  });

  it('round-trips a saved choice', () => {
    const s = store();
    expect(saveQuality('ultra-low', s)).toBe(true);
    expect(s.getItem(DISPLAY_KEY)).toBe('ultra-low');
    expect(loadQuality(s)).toBe('ultra-low');
  });

  it('falls back when the saved value is junk', () => {
    expect(loadQuality(store({ [DISPLAY_KEY]: 'potato' }))).toBe(DEFAULT_QUALITY);
    expect(loadQuality(store({ [DISPLAY_KEY]: '' }))).toBe(DEFAULT_QUALITY);
    expect(qualityOf(7)).toBe(DEFAULT_QUALITY);
  });

  it('saves nothing when there is no storage', () => {
    expect(saveQuality('low', null)).toBe(false);
  });

  it('every level has a spec, in order, with a note', () => {
    expect(QUALITY_ORDER).toHaveLength(4);
    for (const q of QUALITY_ORDER) {
      const spec = QUALITY[q];
      expect(spec.label.length).toBeGreaterThan(0);
      expect(spec.note.length).toBeGreaterThan(0);
      expect(spec.dust).toBeGreaterThan(0);
      expect(spec.pixelRatio).toBeGreaterThan(0);
    }
  });

  it('ultra-low is the cheapest: no town, no cloth, lowest pixel ratio', () => {
    const cheap = QUALITY['ultra-low'];
    expect(cheap.town).toBe(false);
    expect(cheap.scavenger).toBe(false);
    expect(cheap.cloth).toBe(false);
    expect(cheap.drift).toBe(false);
    for (const q of QUALITY_ORDER) {
      expect(cheap.pixelRatio).toBeLessThanOrEqual(QUALITY[q].pixelRatio);
    }
  });

  it('high and gpu build the town; low and ultra-low do not', () => {
    expect(QUALITY.high.town).toBe(true);
    expect(QUALITY.gpu.town).toBe(true);
    expect(QUALITY.low.town).toBe(false);
    expect(QUALITY['ultra-low'].town).toBe(false);
  });
});
