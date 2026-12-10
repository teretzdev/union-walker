// Fight-log replay: loads a recording, then plays its events back on the same
// stage, at the pace they happened. No rules run live here — the engine has
// already resolved every shot — so the HUD is a camera, not a control surface.
import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_OBJECTIVE, objectiveLabel, player } from '../engine/scene';
import { playback, type FightRecording } from '../engine/recorder';
import { BAND_LABEL, Gauge } from './Instruments';
import { World } from './World';

interface Props {
  recording: FightRecording;
  onExit: () => void;
}

/** Frames closer together than this still get a beat on screen. */
const MIN_GAP_MS = 160;

const clock = (ms: number): string =>
  `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

export default function Replay({ recording, onExit }: Props) {
  const frames = useMemo(() => playback(recording), [recording]);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [opened, setOpened] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  const current = index < 0 ? recording.start : frames[index].state;
  const total = frames.length ? frames[frames.length - 1].at : 0;
  const at = index < 0 ? 0 : frames[index].at;
  const done = frames.length === 0 || index >= frames.length - 1;
  const me = player(current);
  const objective = current.objective ?? DEFAULT_OBJECTIVE;
  const shot = index >= 0 ? frames[index].shot : null;
  // A steady effect handle: World replays its muzzle flash whenever this changes.
  const fx = useMemo(() => (shot ? { n: index, from: shot.from, to: shot.to } : null), [shot, index]);
  const progress = total > 0 ? Math.min(100, (at / total) * 100) : 0;

  // Advance on the recorded gaps, so a log plays back at the pace it happened.
  useEffect(() => {
    if (!playing) return;
    if (index >= frames.length - 1) {
      setPlaying(false);
      return;
    }
    const from = index < 0 ? 0 : frames[index].at;
    const gap = frames[index + 1].at - from;
    const id = window.setTimeout(() => setIndex((i) => i + 1), Math.max(MIN_GAP_MS, gap / speed));
    return () => window.clearTimeout(id);
  }, [playing, index, frames, speed]);

  const open = () => {
    setOpened(true);
    setIndex(-1);
    setPlaying(frames.length > 0);
  };

  const toggle = () => {
    if (done) {
      setIndex(-1);
      setPlaying(frames.length > 0);
      return;
    }
    setPlaying((value) => !value);
  };

  return (
    <main className="stage">
      <World
        mode="battle"
        className="stage-world"
        units={current.units}
        playerId={current.playerId}
        shot={fx}
      />
      <div className="stage-grade" aria-hidden="true" />

      <header className="hud-top">
        <div className="hud-chips">
          <span className={`live-dot ${playing ? '' : 'off'}`} />
          <b className="live-tag">{playing ? 'REPLAY' : done && opened ? 'REPLAY END' : 'REPLAY'}</b>
          <span className="hud-chip">{recording.start.title}</span>
          <span className="hud-chip obj">{objectiveLabel(objective)}</span>
          <span className="hud-chip">
            {index < 0 ? 0 : index + 1}/{frames.length} EVENTS
          </span>
        </div>
        <div className="hud-top-right">
          <button className="hud-btn" onClick={toggle} disabled={!opened || frames.length === 0}>
            {playing ? 'Pause' : done ? 'Watch again' : 'Play'}
          </button>
          <button className="hud-btn" onClick={() => setSpeed(speed === 1 ? 2 : 1)} title="Replay speed">
            {speed}&times;
          </button>
          <button className="hud-btn" onClick={open}>
            Restart
          </button>
          <button className="hud-btn" onClick={onExit}>
            Close
          </button>
        </div>
      </header>

      {shot && (
        <div className={`hud-roll ${shot.band}`} key={index}>
          <span className="roll-who">{shot.by === 'npc' ? 'INCOMING' : 'YOU FIRED'}</span>
          <strong>{shot.roll}</strong>
          <span className="roll-band">{BAND_LABEL[shot.band]}</span>
          <span className="roll-weapon">{shot.weapon}</span>
        </div>
      )}

      <section className="hud-rail replay-deck">
        <div className="rail-pilot">
          <h3>{me.name}</h3>
          <span className="rail-sub">Seed {recording.start.seed} · {clock(total)} long</span>
          <div className="rail-gauges">
            <Gauge label="Structure" value={Math.round(me.sp)} max={me.maxSp} tone="sp" />
            <Gauge label="Heat" value={Math.round(me.heat)} max={me.heatCap} tone="heat" />
            <Gauge label="Energy" value={Math.floor(me.ep)} max={me.maxEp} tone="ep" />
            <Gauge label="Pilot HP" value={Math.round(current.pilot.hp)} max={current.pilot.maxHp} tone="hp" />
          </div>
        </div>

        <div className="replay-timeline">
          <div className="replay-bar" aria-hidden="true">
            <i style={{ width: `${progress}%` }} />
          </div>
          <span className="replay-stamp">
            {clock(at)} / {clock(total)}
          </span>
          <div className="replay-foes">
            {current.units
              .filter((u) => u.side === 'npc')
              .map((u) => {
                const down = u.destroyed || u.inoperable;
                return (
                  <span key={u.id} className={`replay-foe ${down ? 'down' : ''}`}>
                    {u.name} · {u.kind === 'mech' ? `${Math.max(0, u.sp)}/${u.maxSp} SP` : `${u.hp}/${u.maxHp} HP`}
                  </span>
                );
              })}
          </div>
        </div>

        <div className="replay-feed">
          {current.log
            .slice(-6)
            .reverse()
            .map((line) => (
              <p key={line.id} className={`line ${line.tone}`}>
                {line.text}
              </p>
            ))}
        </div>
      </section>

      {!opened && (
        <div className="stage-modal">
          <div className="modal brief-card">
            <span className="brief-kicker">Fight log</span>
            <h2>{recording.start.title}</h2>
            <p className="brief-objective">{objectiveLabel(objective)}</p>
            <ul className="brief-foes">
              <li>
                <strong>{frames.length} recorded events</strong>
                <span>seed {recording.start.seed}</span>
              </li>
              <li>
                <strong>{clock(total)} of fight</strong>
                <span>replayed from the opening scene</span>
              </li>
            </ul>
            <p className="brief-hint">
              The log is the seed plus what was pressed, so the dice fall the same way here. Nothing is written back to
              the crawler.
            </p>
            <div className="modal-actions">
              <button className="ghost" onClick={onExit}>
                Close
              </button>
              <button className="primary" onClick={open} disabled={frames.length === 0}>
                {frames.length === 0 ? 'Empty log' : 'Play replay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {opened && done && (
        <div className="stage-modal">
          <div className="modal">
            <h2>{current.status === 'won' ? 'Job done' : current.status === 'lost' ? 'Driven off' : 'Recording ends'}</h2>
            <p className="muted small">
              {objectiveLabel(objective)} &middot; {frames.length} events &middot; seed {recording.start.seed}
            </p>
            {current.scrap.length > 0 && (
              <ul className="scrap">
                {current.scrap.map((pile) => (
                  <li key={pile.source}>
                    <strong>{pile.source}</strong>
                    <span>
                      {pile.amount} scrap &middot; Tech {pile.tech}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {current.pilot.hp <= 0 && <p className="hint">The Pilot is out cold at the close of the log.</p>}
            <div className="modal-actions">
              <button className="ghost" onClick={open}>
                Watch again
              </button>
              <button className="primary" onClick={onExit}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
