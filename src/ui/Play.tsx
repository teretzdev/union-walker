import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RANGE_BANDS, rangeIndex } from '../engine/core';
import {
  DEFAULT_OBJECTIVE,
  FOOT_COST,
  dismount,
  footAction,
  objectiveLabel,
  player,
  remount,
  useAbility,
  useGear,
  type FootAction,
  type SceneState,
} from '../engine/scene';
import { fireNow, moveNow, npcVolley, reboot, threatFor, vent, type Shot } from '../engine/realtime';
import { canFire, rearm, retarget, weaponCharge } from '../engine/pacing';
import { record, serialise, startRecording, type FightRecording } from '../engine/recorder';
import { PREGENS } from '../data/pregens';
import { GEAR } from '../data/catalogue';
import { BAND_LABEL, Gauge } from './Instruments';
import { World } from './World';
import Sheets from './Sheets';
import { audio, isMuted, resumeAudio, setMuted } from './sound';

interface Props {
  state: SceneState;
  setState: (updater: (s: SceneState) => SceneState) => void;
  /** Folds the scene into the crawler sheet and goes back to the workbench. */
  onReturn: () => void;
  /** True when this fight was picked up from a reload rather than just deployed. */
  resume?: boolean;
}

/** Simulation step, and how often the opposition gets to act. */
const TICK_MS = 100;
const NPC_EVERY = 2.4;
/** How long the HUD announces an incoming activation before it resolves. */
const TELEGRAPH_MS = 1200;

/** How long a roll card stays on screen, and the pace of a band move. */
const ROLL_CARD_MS = 2600;
const MOVE_COOLDOWN_MS = 1400;

/** Honour the OS motion setting: the HUD stops pulsing and the battlefield stops moving. */
function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return;
    const update = () => setReduced(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

export default function Play({ state, setState, onReturn, resume = false }: Props) {
  const [target, setTarget] = useState<string | null>(null);
  const [pushArmed, setPushArmed] = useState(false);
  const [sheetsOpen, setSheetsOpen] = useState(false);
  /** The shot most recently resolved: drives the 3D effect and the roll card. */
  const [fx, setFx] = useState<(Shot & { n: number }) | null>(null);
  /** The clock only runs once the table has rolled out, and stops when paused. */
  const [started, setStarted] = useState(resume);
  const [paused, setPaused] = useState(false);
  const [armed, setArmed] = useState(false);
  const [mute, setMute] = useState(() => isMuted());
  const [logNote, setLogNote] = useState<string | null>(null);
  const [, redraw] = useState(0);

  const reduced = useReducedMotion();
  const me = player(state);
  const engaged = state.phase === 'scene' && state.status === 'playing';
  const liveNow = engaged && started && !paused;
  const pregen = PREGENS.find((p) => p.id === state.playerId.replace('union-', ''));
  const objective = state.objective ?? DEFAULT_OBJECTIVE;
  const threat = useMemo(() => threatFor(state), [state]);

  // The loop reads and writes the newest scene through a ref, so a tick never
  // works from a stale closure.
  const live = useRef(state);
  useEffect(() => {
    live.current = state;
  }, [state]);

  const cool = useRef<Record<string, number>>({});
  const moveReady = useRef(0);
  const npcClock = useRef(0);
  const cardTimer = useRef<number>();
  const armedRef = useRef(false);

  // A fight is just a seed plus what was pressed: record both so it can be replayed.
  const recording = useRef<FightRecording>(startRecording(state));
  const elapsed = useRef(0);
  const lastTick = useRef(0);

  // The loop must not be rebuilt every time the parent re-renders, or the clock
  // stutters and fight pacing depends on render cadence.
  const setScene = useRef(setState);
  setScene.current = setState;

  const playShot = useCallback((shot: Shot) => {
    setFx((prev) => ({ ...shot, n: (prev?.n ?? 0) + 1 }));
    window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(() => setFx(null), ROLL_CARD_MS);
  }, []);

  // The clock: vent heat, reboot reactors, resolve the opposition, and keep
  // redrawing so weapon cooldowns animate. Nothing here waits on a dice result.
  useEffect(() => {
    if (!started || paused) return;
    lastTick.current = performance.now();

    const id = window.setInterval(() => {
      const current = live.current;
      // Real elapsed time, clamped so a backgrounded tab cannot teleport the fight.
      const now = performance.now();
      const dt = Math.min(0.25, Math.max(0, (now - lastTick.current) / 1000));
      lastTick.current = now;
      if (current.phase !== 'scene' || current.status !== 'playing') return;

      elapsed.current += dt * 1000;
      const beforeMe = player(current);
      let next = vent(current, dt);
      next = reboot(next, dt);

      const afterMe = player(next);
      if (beforeMe.shutdown && !afterMe.shutdown) audio.reboot();
      else if (!beforeMe.shutdown && afterMe.shutdown) audio.alarm();

      // Activation time on the opposition's clock, not one tick of simulated time.
      npcClock.current += dt;
      if (!armedRef.current && NPC_EVERY - npcClock.current <= TELEGRAPH_MS / 1000) {
        armedRef.current = true;
        setArmed(true);
      }
      if (npcClock.current >= NPC_EVERY) {
        npcClock.current = 0;
        armedRef.current = false;
        setArmed(false);
        const volley = npcVolley(next);
        next = volley.state;
        // Every activation is a frame of the recording, shot or not.
        recording.current = record(recording.current, elapsed.current, { kind: 'volley' });
        if (volley.shot) {
          playShot(volley.shot);
          if (volley.shot.band === 'failure' || volley.shot.band === 'cascade') audio.volley();
          else audio.hit();
        }
      }

      if (next !== current) {
        live.current = next;
        setScene.current(() => next);
      }
      redraw((tick) => tick + 1);
    }, TICK_MS);

    return () => window.clearInterval(id);
  }, [playShot, started, paused]);

  // A wrecked target is replaced by the next live one, so fire never stalls.
  useEffect(() => {
    const next = retarget(state.units, target);
    if (next !== target) setTarget(next);
  }, [state.units, target]);

  useEffect(() => () => window.clearTimeout(cardTimer.current), []);

  const chosen = state.units.find((u) => u.id === target) ?? null;
  const now = performance.now();
  const locked = !!state.pilot.frozenFor || !!state.pilot.flightFor;
  const gearActions = [...me.systems, ...me.modules].filter((name) => GEAR[name]?.action);

  /** One attack: roll, Push and consequence all resolve before the next tick. */
  const fire = (weaponId: string) => {
    const current = live.current;
    const meNow = player(current);
    const weapon = meNow.weapons.find((w) => w.id === weaponId);
    const targetUnit = current.units.find((u) => u.id === target) ?? null;
    const firedAt = performance.now();
    if (!liveNow || locked || !weapon || !targetUnit) return;
    if (!canFire(weapon, meNow, targetUnit, cool.current[weaponId], firedAt)) return;

    const result = fireNow(current, targetUnit.id, weaponId, pushArmed);
    live.current = result.state;
    setState(() => result.state);
    if (!result.shot) return;
    cool.current[weaponId] = rearm(weapon, firedAt);
    playShot(result.shot);
    recording.current = record(recording.current, elapsed.current, {
      kind: 'fire',
      target: targetUnit.id,
      weapon: weaponId,
      push: pushArmed,
    });
    audio.shot(weapon.heat ?? 0);
    window.setTimeout(() => {
      if (result.shot && (result.shot.band === 'failure' || result.shot.band === 'cascade')) return;
      audio.hit();
    }, 90);
  };

  const usePilotAbility = (name: string) => {
    if (!liveNow) return;
    const next = useAbility(live.current, name);
    if (next === live.current) return;
    live.current = next;
    setState(() => next);
    audio.click();
  };

  const useMountedGear = (name: string) => {
    if (!liveNow) return;
    const next = useGear(live.current, name);
    if (next === live.current) return;
    live.current = next;
    setState(() => next);
    audio.click();
  };

  const onFoot = (action: FootAction) => {
    if (!liveNow) return;
    const next = footAction(live.current, action);
    if (next === live.current) return;
    live.current = next;
    setState(() => next);
    audio.click();
  };

  const climbOut = () => {
    if (!liveNow) return;
    const next = dismount(live.current);
    if (next === live.current) return;
    live.current = next;
    setState(() => next);
    audio.click();
  };

  const climbIn = () => {
    if (!liveNow) return;
    const next = remount(live.current);
    if (next === live.current) return;
    live.current = next;
    setState(() => next);
    audio.click();
  };

  const move = (direction: 'closer' | 'further') => {
    if (!liveNow || locked || performance.now() < moveReady.current) return;
    const next = moveNow(live.current, direction);
    if (next === live.current) return;
    moveReady.current = performance.now() + MOVE_COOLDOWN_MS;
    live.current = next;
    setState(() => next);
    recording.current = record(recording.current, elapsed.current, { kind: 'move', direction });
    audio.click();
  };

  const rollOut = () => {
    resumeAudio();
    audio.click();
    setStarted(true);
  };

  const toggleMute = () => {
    const next = !mute;
    setMute(next);
    setMuted(next);
    if (!next) {
      resumeAudio();
      audio.click();
    }
  };

  const saveFightLog = () => {
    const text = serialise(recording.current);
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `salvage-union-${state.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${state.seed}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setLogNote(`Replay saved · seed ${state.seed} · ${recording.current.events.length} events`);
  };

  const bandCount = (band: string) =>
    state.units.filter((u) => u.range === band && !u.destroyed).length;

  const holdProgress =
    objective.kind === 'survive' ? `${Math.min(state.volleys, objective.volleys)}/${objective.volleys}` : null;

  return (
    <main className={`stage ${reduced ? 'calm' : ''}`}>
      <World
        mode="battle"
        className="stage-world"
        units={state.units}
        playerId={state.playerId}
        target={target}
        onPick={setTarget}
        shot={reduced ? null : fx}
      />
      <div className="stage-grade" aria-hidden="true" />

      <header className="hud-top">
        <div className="hud-chips">
          <span className={`live-dot ${liveNow ? '' : 'off'}`} />
          <b className="live-tag">{liveNow ? 'LIVE' : paused ? 'PAUSED' : engaged ? 'STANDBY' : state.status === 'won' ? 'CLEAR' : 'OFF AIR'}</b>
          <span className="hud-chip">{state.title}</span>
          <span className="hud-chip obj">
            {objectiveLabel(objective)}
            {holdProgress ? ` · ${holdProgress}` : ''}
          </span>
          <span className={`hud-chip ${chosen ? 'hot' : ''}`}>
            {chosen ? `TARGET · ${chosen.name}` : 'NO TARGET'}
          </span>
          {me.shutdown && (
            <span className="hud-chip alarm">
              REACTOR DOWN{me.rebootFor ? ` · ${me.rebootFor.toFixed(1)}s` : ''}
            </span>
          )}
          {state.pilot.frozenFor ? <span className="hud-chip alarm">FROZEN</span> : null}
          {state.pilot.flightFor ? <span className="hud-chip alarm">FALLING BACK</span> : null}
          {state.foot ? <span className="hud-chip hot">ON FOOT · {state.foot.range}</span> : null}
          {state.foot?.hidden ? <span className="hud-chip">HIDDEN</span> : null}
        </div>
        <div className="hud-top-right">
          <button
            className={`hud-btn ${pushArmed ? 'armed' : ''}`}
            onClick={() => {
              setPushArmed((v) => !v);
              audio.click();
            }}
            title="Every shot rerolls at +2 Heat and a Reactor Overload Check"
          >
            Push {pushArmed ? 'armed' : 'off'}
          </button>
          <button
            className="hud-btn"
            onClick={() => {
              setPaused((v) => !v);
              audio.click();
            }}
            disabled={!started || !engaged}
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button className="hud-btn" onClick={toggleMute} title="Sound effects, generated in the browser">
            {mute ? 'Sound off' : 'Sound on'}
          </button>
          <button className="hud-btn" onClick={() => setSheetsOpen((v) => !v)}>
            {sheetsOpen ? 'Close sheets' : 'Sheets'}
          </button>
          <button className="hud-btn" onClick={onReturn}>
            Leave
          </button>
        </div>
      </header>

      <aside className="hud-targets">
        <h2>Opposition</h2>
        {state.units
          .filter((u) => u.side === 'npc')
          .map((u) => {
            const max = u.kind === 'mech' ? u.maxSp : u.maxHp;
            const value = u.kind === 'mech' ? u.sp : u.hp;
            const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
            const down = u.destroyed || u.inoperable;
            return (
              <button
                key={u.id}
                className={`foe ${target === u.id ? 'on' : ''} ${down ? 'down' : ''}`}
                onClick={() => setTarget(u.id)}
                disabled={down}
              >
                <span className="foe-name">{u.name}</span>
                <span className="foe-band">{down ? 'down' : u.range}</span>
                <span className="foe-bar">
                  <i style={{ width: `${pct}%` }} />
                </span>
                <span className="foe-num">
                  {value}/{max} {u.kind === 'mech' ? 'SP' : 'HP'}
                </span>
              </button>
            );
          })}
        <div className="hud-bands">
          {RANGE_BANDS.map((band) => (
            <span key={band} className={me.range === band ? 'on' : ''}>
              {band.slice(0, 3).toUpperCase()}
              <em>{bandCount(band) || ''}</em>
            </span>
          ))}
        </div>
      </aside>

      <aside className="hud-feed">
        <h2>Feed</h2>
        {state.log
          .slice(-10)
          .reverse()
          .map((line) => (
            <p key={line.id} className={`line ${line.tone}`}>
              {line.text}
            </p>
          ))}
      </aside>

      {armed && threat && !paused && (
        <div className={`hud-threat ${threat.weapon ? 'hot' : ''}`} key={threat.actorId}>
          <span className="threat-tag">INCOMING</span>
          <strong>{threat.name}</strong>
          <span className="threat-note">
            {threat.weapon ? `${threat.weapon} · ${threat.note}` : threat.note}
          </span>
          <i className="threat-timer" aria-hidden="true" />
        </div>
      )}

      {fx && (
        <div className={`hud-roll ${fx.band}`} key={fx.n}>
          <span className="roll-who">{fx.by === 'npc' ? 'INCOMING' : 'YOU FIRED'}</span>
          <strong>{fx.roll}</strong>
          <span className="roll-band">{BAND_LABEL[fx.band]}</span>
          <span className="roll-weapon">{fx.weapon}</span>
        </div>
      )}

      <section className="hud-rail">
        <div className="rail-pilot">
          <h3>{me.name}</h3>
          <span className="rail-sub">
            {pregen?.callsign ?? 'Pilot'} · {pregen?.role ?? 'Wastelander'}
          </span>
          <div className="rail-gauges">
            <Gauge label="Structure" value={Math.round(me.sp)} max={me.maxSp} tone="sp" />
            <Gauge label="Heat" value={Math.round(me.heat)} max={me.heatCap} tone="heat" />
            <Gauge label="Energy" value={Math.floor(me.ep)} max={me.maxEp} tone="ep" />
            <Gauge label="Pilot HP" value={Math.round(state.pilot.hp)} max={state.pilot.maxHp} tone="hp" />
            <Gauge label="AP" value={Math.floor(state.pilot.ap)} max={state.pilot.maxAp} tone="ep" />
          </div>
        </div>

        <ul className="rail-weapons">
          {me.weapons.map((w) => {
            const ready = liveNow && canFire(w, me, chosen, cool.current[w.id], now);
            const charge = weaponCharge(w, cool.current[w.id], now);
            return (
              <li key={w.id}>
                <button
                  className={`weapon ${ready ? 'ready' : ''} ${me.extraAction ? 'surge' : ''}`}
                  onClick={() => fire(w.id)}
                  disabled={!ready || locked || !!state.foot}
                  title={me.extraAction ? 'Reactor Overdrive: the next shot skips its recycle' : w.name}
                >
                  <span className="w-dmg">{w.damage}</span>
                  <span className="w-body">
                    <strong>{w.name}</strong>
                    <span className="ladder">
                      {RANGE_BANDS.map((band) => (
                        <i
                          key={band}
                          className={band === w.range ? 'at' : rangeIndex(band) < rangeIndex(w.range) ? 'in' : ''}
                        >
                          {band[0]}
                        </i>
                      ))}
                      {w.heat ? <em>+{w.heat}H</em> : null}
                    </span>
                  </span>
                  <span className="w-charge" style={{ width: `${charge}%` }} />
                </button>
              </li>
            );
          })}
        </ul>

        <div className="rail-actions">
          {state.foot ? (
            <>
              <button className="hud-btn action" onClick={() => onFoot('move')} disabled={!liveNow || locked}>
                Move <em>{FOOT_COST.move} AP</em>
              </button>
              <button
                className="hud-btn action"
                onClick={() => onFoot('hide')}
                disabled={!liveNow || locked || state.foot.hidden}
              >
                Hide <em>{FOOT_COST.hide} AP</em>
              </button>
              <button className="hud-btn action" onClick={() => onFoot('hack')} disabled={!liveNow || locked}>
                Hack <em>{FOOT_COST.hack} AP</em>
              </button>
              <button className="hud-btn action" onClick={() => onFoot('repair')} disabled={!liveNow || locked}>
                Repair <em>{FOOT_COST.repair} AP</em>
              </button>
              <button className="hud-btn action" onClick={climbIn} disabled={!liveNow || locked}>
                Remount
              </button>
            </>
          ) : (
            <button
              className="hud-btn action"
              onClick={climbOut}
              disabled={!liveNow || locked || me.destroyed || me.inoperable}
              title="Leave the cockpit and act on foot"
            >
              Dismount <em>free</em>
            </button>
          )}
          {!state.foot &&
            state.abilities
              .filter((a) => a.effect)
              .map((a) => (
                <button
                  key={a.name}
                  className="hud-btn action"
                  onClick={() => usePilotAbility(a.name)}
                  disabled={!liveNow || state.usedAbilities.includes(a.name) || state.pilot.ap < a.cost}
                  title={a.text}
                >
                  {a.name} <em>{a.cost} AP</em>
                </button>
              ))}
          {!state.foot &&
            gearActions.map((name) => (
              <button
                key={name}
                className="hud-btn action"
                onClick={() => useMountedGear(name)}
                disabled={!liveNow || state.usedGear.includes(name) || me.ep < (GEAR[name]?.action?.ep ?? 0)}
                title={GEAR[name]?.detail}
              >
                {name} <em>{GEAR[name]?.action?.ep ?? 0} EP</em>
              </button>
            ))}
        </div>

        <div className="rail-move">
          <button className="hud-btn" onClick={() => move('closer')} disabled={!liveNow || locked || !!state.foot}>
            Advance
          </button>
          <button className="hud-btn" onClick={() => move('further')} disabled={!liveNow || locked || !!state.foot}>
            Fall back
          </button>
          <span className="rail-legal">Powered by Salvage · OGL 1.0b</span>
        </div>
      </section>

      {sheetsOpen && (
        <div className="hud-sheets">
          <Sheets pregenId={state.playerId.replace('union-', '')} mounted={[...me.systems, ...me.modules]} />
        </div>
      )}

      {paused && engaged && (
        <div className="stage-pause" role="status">
          <strong>PAUSED</strong>
          <span>The opposition is holding fire.</span>
        </div>
      )}

      {!started && engaged && (
        <div className="stage-modal">
          <div className="modal brief-card">
            <span className="brief-kicker">Action scene</span>
            <h2>{state.title}</h2>
            <p className="brief-objective">{objectiveLabel(objective)}</p>
            <ul className="brief-foes">
              {state.units
                .filter((u) => u.side === 'npc')
                .map((u) => (
                  <li key={u.id}>
                    <strong>{u.name}</strong>
                    <span>
                      {u.kind === 'mech' ? `${u.maxSp} SP` : `${u.maxHp} HP`} · {u.range}
                    </span>
                  </li>
                ))}
            </ul>
            <p className="brief-hint">
              Weapons recycle on their own and the opposition fires on a clock — nothing waits for a turn. Push arms a
              reroll at +2 Heat. You are in the {me.name}.
            </p>
            <div className="modal-actions">
              <button className="primary" onClick={rollOut}>
                Roll out
              </button>
            </div>
          </div>
        </div>
      )}

      {state.phase === 'aftermath' && (
        <div className="stage-modal">
          <div className="modal">
            <h2>{state.status === 'won' ? 'Job done' : 'Driven off'}</h2>
            <p className="muted small">{objectiveLabel(objective)}</p>
            <p className="muted small">
              {state.status === 'won'
                ? 'The wrecks are yours. Wrecked salvage scraps out at half its value, rounded up.'
                : 'The opposition holds the field. You limp home with what you carried.'}
            </p>
            {state.scrap.length > 0 && (
              <ul className="scrap">
                {state.scrap.map((s) => (
                  <li key={s.source}>
                    <strong>{s.source}</strong>
                    <span>
                      {s.amount} scrap &middot; Tech {s.tech}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {state.pilot.hp <= 0 && (
              <p className="hint">
                The Pilot is out cold. A week in the Medbay brings them back; the sheet cannot deploy until then.
              </p>
            )}
            <p className="hint">Structure damage comes home with you. Destroyed gear is gone for good.</p>
            <div className="modal-actions">
              <button className="ghost" onClick={saveFightLog}>
                Save fight log
              </button>
              <button className="primary" onClick={onReturn}>
                Return to the crawler
              </button>
            </div>
            {logNote && <p className="hint ok">{logNote}</p>}
          </div>
        </div>
      )}
    </main>
  );
}
