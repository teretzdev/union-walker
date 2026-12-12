// How much of the crawler the hub builds. The deck settlement is thousands of
// meshes and takes seconds to build, so a slow machine can drop it and keep the
// hull and legs. The choice is saved in this browser beside the run.
export type Quality = 'ultra-low' | 'low' | 'high' | 'gpu';

export interface QualitySpec {
  label: string;
  note: string;
  /** The deck town: houses, streets, market. The slow part. */
  town: boolean;
  /** The scavenger layers welded on the flanks. */
  scavenger: boolean;
  /** Sway on tarps, banners, flags and awnings. */
  cloth: boolean;
  /** The pilot's Mech walking beside the crawler. */
  mech: boolean;
  /** Dust motes in the air. */
  dust: number;
  /** Top render scale, capped against the screen's own pixel ratio. */
  pixelRatio: number;
  /** Camera orbit and ground travel. */
  drift: boolean;
}

export const QUALITY: Record<Quality, QualitySpec> = {
  'ultra-low': {
    label: 'Ultra-low',
    note: 'Hull and legs only. Fastest to load.',
    town: false,
    scavenger: false,
    cloth: false,
    mech: false,
    dust: 100,
    pixelRatio: 0.7,
    drift: false,
  },
  low: {
    label: 'Low',
    note: 'Adds the scavenger layers on the flanks. No deck town.',
    town: false,
    scavenger: true,
    cloth: true,
    mech: true,
    dust: 280,
    pixelRatio: 1,
    drift: true,
  },
  high: {
    label: 'High',
    note: 'Adds the deck town. This is the whole crawler.',
    town: true,
    scavenger: true,
    cloth: true,
    mech: true,
    dust: 640,
    pixelRatio: 1,
    drift: true,
  },
  gpu: {
    label: 'GPU',
    note: 'Full detail and a sharper frame. Needs a real graphics card.',
    town: true,
    scavenger: true,
    cloth: true,
    mech: true,
    dust: 900,
    pixelRatio: 1.75,
    drift: true,
  },
};

export const QUALITY_ORDER: Quality[] = ['ultra-low', 'low', 'high', 'gpu'];

export const DEFAULT_QUALITY: Quality = 'high';

export function isQuality(value: unknown): value is Quality {
  return typeof value === 'string' && value in QUALITY;
}

/** The settings the hub uses when the browser has no choice saved. */
export function qualityOf(value: unknown): Quality {
  return isQuality(value) ? value : DEFAULT_QUALITY;
}

export const DISPLAY_KEY = 'salvage-union:display:v1';

type ReadStore = Pick<Storage, 'getItem'>;
type WriteStore = Pick<Storage, 'setItem'>;

function localStore(): (ReadStore & WriteStore) | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadQuality(store: ReadStore | null = localStore()): Quality {
  if (!store) return DEFAULT_QUALITY;
  try {
    const raw = store.getItem(DISPLAY_KEY);
    return raw ? qualityOf(raw) : DEFAULT_QUALITY;
  } catch {
    return DEFAULT_QUALITY;
  }
}

export function saveQuality(value: Quality, store: WriteStore | null = localStore()): boolean {
  if (!store) return false;
  try {
    store.setItem(DISPLAY_KEY, value);
    return true;
  } catch {
    return false;
  }
}
