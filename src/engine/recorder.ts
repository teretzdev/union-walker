// Fight recorder: the interesting thing about a seeded, clockless engine is that
// a whole fight is just its seed plus the actions taken. Record those (with the
// wall-clock gaps the HUD played them at) and the fight can be replayed exactly,
// which makes a disputed table result a shareable file instead of an argument.
import type { SceneState } from './scene';
import { fireNow, moveNow, npcVolley, reboot, vent, type Shot } from './realtime';

export type FightAction =
  | { kind: 'fire'; target: string; weapon: string; push: boolean }
  | { kind: 'move'; direction: 'closer' | 'further' }
  | { kind: 'volley' };

export interface FightEvent {
  /** Milliseconds since the scene opened; the gap is replayed as reactor time. */
  at: number;
  action: FightAction;
}

export interface FightRecording {
  version: 1;
  /** The scene as it stood when the log opened, so the file replays anywhere. */
  start: SceneState;
  events: FightEvent[];
}

export const startRecording = (state: SceneState): FightRecording => ({
  version: 1,
  start: state,
  events: [],
});

export const record = (rec: FightRecording, at: number, action: FightAction): FightRecording => ({
  ...rec,
  events: [...rec.events, { at, action }],
});

export interface ReplayFrame {
  /** Milliseconds into the fight. */
  at: number;
  state: SceneState;
  /** The shot this event resolved, if it resolved one. */
  shot: Shot | null;
}

/**
 * Runs a recording against the scene it started from, returning the scene after
 * each event. Between events the reactors vent and reboot exactly as the live
 * tick did, so heat, Energy and shutdown timing line up shot for shot.
 */
export function playback(rec: FightRecording): ReplayFrame[] {
  let state = rec.start;
  let last = 0;
  const frames: ReplayFrame[] = [];

  for (const event of rec.events) {
    const dt = Math.max(0, (event.at - last) / 1000);
    last = Math.max(last, event.at);
    state = reboot(vent(state, dt), dt);

    let shot: Shot | null = null;
    const action = event.action;
    if (action.kind === 'fire') {
      const fired = fireNow(state, action.target, action.weapon, action.push);
      state = fired.state;
      shot = fired.shot;
    } else if (action.kind === 'move') {
      state = moveNow(state, action.direction);
    } else {
      const volley = npcVolley(state);
      state = volley.state;
      shot = volley.shot;
    }
    frames.push({ at: event.at, state, shot });
  }
  return frames;
}

/** Everything a replay needs to be rebuilt somewhere else. */
export const serialise = (rec: FightRecording): string => JSON.stringify(rec, null, 2);

const isEvent = (value: unknown): value is FightEvent => {
  if (!value || typeof value !== 'object') return false;
  const event = value as Partial<FightEvent>;
  if (typeof event.at !== 'number' || !Number.isFinite(event.at) || event.at < 0) return false;
  const action = event.action as Partial<FightAction> | undefined;
  if (!action || typeof action !== 'object') return false;
  if (action.kind === 'fire') {
    return typeof action.target === 'string' && typeof action.weapon === 'string' && typeof action.push === 'boolean';
  }
  if (action.kind === 'move') return action.direction === 'closer' || action.direction === 'further';
  return action.kind === 'volley';
};

export function parseRecording(text: string): FightRecording | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object') return null;
    const rec = parsed as Partial<FightRecording>;
    if (rec.version !== 1 || !Array.isArray(rec.events)) return null;

    const start = rec.start as Partial<SceneState> | undefined;
    if (!start || typeof start !== 'object') return null;
    if (typeof start.title !== 'string' || typeof start.playerId !== 'string') return null;
    if (!Array.isArray(start.units) || !start.units.some((u) => u?.id === start.playerId)) return null;
    if (!Array.isArray(start.log) || !start.pilot || typeof start.pilot !== 'object') return null;

    return { version: 1, start: start as SceneState, events: rec.events.filter(isEvent) };
  } catch {
    return null;
  }
}
