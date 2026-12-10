import { describe, expect, it } from 'vitest';
import { parseRecording, playback, record, serialise, startRecording } from './recorder';
import { fireNow, npcVolley, vent } from './realtime';
import { newScene, type SceneState } from './scene';
import { PREGENS } from '../data/pregens';
import { buildEncounter } from '../data/npcs';

const scene = (seed = 9): SceneState => {
  const pregen = PREGENS.find((p) => p.id === 'soldier')!;
  return newScene(pregen, 'Raider Sweep', buildEncounter('raider-sweep'), seed);
};

const foes = (state: SceneState) => state.units.filter((u) => u.side === 'npc');

describe('fight recording', () => {
  it('replays a fight exactly, reactor time included', () => {
    const start = scene(9);
    const [first, second] = foes(start);
    let live = start;
    let rec = startRecording(start);

    live = vent(live, 1);
    live = fireNow(live, first.id, 'autocannon', false).state;
    rec = record(rec, 1000, { kind: 'fire', target: first.id, weapon: 'autocannon', push: false });

    live = vent(live, 2);
    live = npcVolley(live).state;
    rec = record(rec, 3000, { kind: 'volley' });

    live = vent(live, 0.6);
    live = fireNow(live, second.id, 'autocannon', false).state;
    rec = record(rec, 3600, { kind: 'fire', target: second.id, weapon: 'autocannon', push: false });

    const frames = playback(rec);
    expect(frames[frames.length - 1].state).toEqual(live);
  });

  it('returns the opening scene for an empty recording', () => {
    const start = scene();
    expect(playback(startRecording(start))).toEqual([]);
  });

  it('walks frames on the recorded clock, carrying the shot that resolved', () => {
    const start = scene(9);
    const foe = foes(start)[0];
    let rec = startRecording(start);
    rec = record(rec, 2000, { kind: 'fire', target: foe.id, weapon: 'autocannon', push: false });
    rec = record(rec, 5000, { kind: 'volley' });

    const frames = playback(rec);
    expect(frames.map((f) => f.at)).toEqual([2000, 5000]);
    expect(frames[0].shot).toMatchObject({ by: 'union', to: foe.id });
    expect(frames[1].shot).toMatchObject({ by: 'npc' });
    expect(frames[1].state.volleys).toBe(1);
  });

  it('round-trips through a file and refuses junk', () => {
    const start = scene();
    const rec = record(startRecording(start), 0, { kind: 'volley' });
    expect(parseRecording(serialise(rec))).toEqual(rec);
    expect(parseRecording('not json')).toBeNull();
    expect(parseRecording('{"version":2}')).toBeNull();
    expect(parseRecording(JSON.stringify({ version: 1, events: [] }))).toBeNull();
    expect(
      parseRecording(JSON.stringify({ version: 1, start: { title: 'x', playerId: 'a', units: [] }, events: [] })),
    ).toBeNull();
  });
});
