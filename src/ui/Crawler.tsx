import { useRef, useState } from 'react';
import { SITES, WORLD_NPCS } from '../data/world';
import { pregenById } from '../data/pregens';
import { bankTotal, deployable, exportSave, importSave, type Campaign } from '../engine/campaign';
import type { Mission } from '../engine/missions';
import { parseRecording, type FightRecording } from '../engine/recorder';
import { QUALITY, QUALITY_ORDER, loadQuality, saveQuality, type Quality } from '../world/quality';
import type { CrawlerView } from '../world/crawler';
import { Gauge } from './Instruments';
import { World } from './World';
import Dialog from './crawler/Dialog';
import JobBoard from './crawler/JobBoard';
import MechBay from './crawler/MechBay';
import Downtime from './crawler/Downtime';
import Workshop from './crawler/Workshop';
import Sites from './crawler/Sites';
import Log from './crawler/Log';

interface Props {
  campaign: Campaign;
  onChange: (c: Campaign) => void;
  onDeploy: (encounterId: string, seed: number, mission?: Mission) => void;
  onReset: () => void;
  onReplay: (recording: FightRecording) => void;
}

type PanelId = 'board' | 'bay' | 'downtime' | 'workshop' | 'sites' | 'log' | 'files' | 'display';

// The rooms inside the crawler are part of the game: each one opens the module
// that belongs to it, so the bridge, the cantina and the bay are places you go.
const ROOMS: Record<
  Exclude<CrawlerView, 'exterior'>,
  { label: string; title: string; line: string; panel: PanelId; action: string }
> = {
  bridge: {
    label: 'Bridge',
    title: 'Command bay',
    line: 'The holomap table, the survey gear, and the crew who decide where 240 people walk next.',
    panel: 'sites',
    action: 'Open the sites',
  },
  cantina: {
    label: 'Cantina',
    title: 'Cantina',
    line: 'Food, water purifiers, and the rumours that decide where the next salvage run goes.',
    panel: 'downtime',
    action: 'Take downtime',
  },
  mechbay: {
    label: 'Mech bay',
    title: 'Mech bay',
    line: 'Your bay, your Mech, and the spares and scrap that keep it walking.',
    panel: 'bay',
    action: 'Fit out the Mech',
  },
};

const VIEWS: CrawlerView[] = ['exterior', 'bridge', 'cantina', 'mechbay'];

export default function Crawler({ campaign, onChange, onDeploy, onReset, onReplay }: Props) {
  const pregen = pregenById(campaign.pilotId);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 90000) + 10000);
  const [note, setNote] = useState<string | null>(null);
  // How much of the town the hub builds. Saved in this browser.
  const [quality, setQuality] = useState<Quality>(() => loadQuality());
  // Where the camera stands: outside the hull, or in one of its rooms.
  const [view, setView] = useState<CrawlerView>('exterior');
  // Close the popup on a choice, so the hub itself shows the new detail.
  const choose = (next: Quality) => {
    setQuality(next);
    saveQuality(next);
    setPanel(null);
  };
  const fileRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLInputElement>(null);

  if (!pregen) {
    return (
      <main className="crawler">
        <section className="panel">
          <h2>This run is unreadable</h2>
          <p className="muted">The crawler sheet references a Pilot that is not in this build.</p>
          <button className="primary" onClick={onReset}>
            Start a new run
          </button>
        </section>
      </main>
    );
  }

  const mech = pregen.mech;
  const missing = mech.maxSp - campaign.sp;
  const mounted = campaign.systems.length + campaign.modules.length;
  const canDeploy = deployable(campaign);
  const close = () => setPanel(null);

  const exportRun = () => {
    const blob = new Blob([exportSave(campaign)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `salvage-union-${campaign.pilotId}-week-${campaign.week}.json`;
    link.click();
    URL.revokeObjectURL(url);
    close();
    setNote(`Save exported for week ${campaign.week}.`);
  };

  const loadLog = async (file: File) => {
    const recording = parseRecording(await file.text());
    if (recording) onReplay(recording);
    else setNote('That file is not a Salvage Union fight log.');
  };

  const loadRun = async (file: File) => {
    const loaded = importSave(await file.text());
    if (loaded) {
      onChange(loaded);
      setNote(`Save imported: ${loaded.pilotId}, week ${loaded.week}.`);
    } else {
      setNote('That file is not a Salvage Union save.');
    }
  };

  const modules: { id: PanelId; kicker: string; title: string }[] = [
    { id: 'display', kicker: 'Display', title: QUALITY[quality].label },
    { id: 'bay', kicker: 'Mech bay', title: mech.name },
    { id: 'downtime', kicker: 'Downtime', title: campaign.upkeepPaid ? 'Crawler fed' : 'Upkeep due' },
    { id: 'workshop', kicker: 'Workshop', title: 'Craft parts' },
    { id: 'sites', kicker: 'Sites', title: `${WORLD_NPCS.length} faces` },
    { id: 'log', kicker: 'Log', title: `${campaign.log.length} ${campaign.log.length === 1 ? 'entry' : 'entries'}` },
  ];

  return (
    <main className="crawler">
      <World key={quality} mode="crawler" className="crawler-bg" quality={quality} view={view} />
      <div className="crawler-grade" aria-hidden="true" />

      <header className="crawler-hud">
        <div>
          <span className="brief-kicker">
            Crawler #279 &middot; Week {campaign.week}
          </span>
          <h2>
            {pregen.callsign} <span>in the {mech.name}</span>
          </h2>
        </div>
        <div className="crawler-hud-actions">
          <span className="saved-pip" title="This run is saved to this browser">
            saved
          </span>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              if (file) void loadRun(file);
              ev.target.value = '';
            }}
          />
          <input
            ref={logRef}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            onChange={(ev) => {
              const file = ev.target.files?.[0];
              if (file) void loadLog(file);
              ev.target.value = '';
            }}
          />
          <button className="ghost" onClick={() => setPanel('files')}>
            Files
          </button>
        </div>
      </header>

      <section className="crawler-vitals">
        <div className="gauges">
          <Gauge label="Structure" value={campaign.sp} max={mech.maxSp} tone="sp" />
          <Gauge label="Pilot HP" value={campaign.pilotHp} max={pregen.pilot.hp} tone="hp" />
          <Gauge label="Stress" value={campaign.pilotStress} max={pregen.pilot.stress} tone="stress" />
        </div>
        <div className="crawler-facts">
          <span>
            <b>{bankTotal(campaign.scrap)}</b> scrap
          </span>
          <span>{campaign.upkeepPaid ? 'Upkeep paid' : 'Upkeep due'}</span>
          <span>{campaign.board.length} jobs</span>
          <span>{mounted} mounted</span>
          <span>{canDeploy ? 'Ready to deploy' : campaign.pilotHp <= 0 ? 'Pilot in Medbay' : 'Chassis wrecked'}</span>
        </div>
      </section>

      {note && <p className="hint ok crawler-note">{note}</p>}

      {view !== 'exterior' && (
        <section className="crawler-room" aria-live="polite">
          <div>
            <span className="brief-kicker">
              Inside &middot; {ROOMS[view].title}
            </span>
            <p>{ROOMS[view].line}</p>
            <p className="crawler-room-hint">Drag to look around.</p>
          </div>
          <button className="ghost" onClick={() => setPanel(ROOMS[view].panel)}>
            {ROOMS[view].action}
          </button>
        </section>
      )}

      <nav className="crawler-walk" aria-label="Where you stand">
        {VIEWS.map((id) => (
          <button
            key={id}
            className={'walk-btn' + (id === view ? ' on' : '')}
            aria-pressed={id === view}
            onClick={() => setView(id)}
          >
            {id === 'exterior' ? 'Outside' : ROOMS[id].label}
          </button>
        ))}
      </nav>

      <nav className="crawler-dock" aria-label="Crawler modules">
        <button className="dock-btn deploy" onClick={() => setPanel('board')}>
          <span>Deploy</span>
          <strong>Take a job</strong>
        </button>
        {modules.map((module) => (
          <button key={module.id} className="dock-btn" onClick={() => setPanel(module.id)}>
            <span>{module.kicker}</span>
            <strong>{module.title}</strong>
          </button>
        ))}
      </nav>

      {panel === 'board' && (
        <Dialog kicker={`Week ${campaign.week}`} title="Job board" wide onClose={close}>
          <JobBoard campaign={campaign} seed={seed} onSeed={setSeed} canDeploy={canDeploy} onDeploy={onDeploy} />
        </Dialog>
      )}

      {panel === 'bay' && (
        <Dialog kicker={mech.pattern} title="Mech bay" wide onClose={close}>
          <MechBay campaign={campaign} pregen={pregen} onChange={onChange} />
        </Dialog>
      )}

      {panel === 'downtime' && (
        <Dialog kicker={`Week ${campaign.week}`} title="Downtime" onClose={close}>
          <Downtime campaign={campaign} pregen={pregen} onChange={onChange} />
        </Dialog>
      )}

      {panel === 'workshop' && (
        <Dialog kicker="Craft" title="Workshop" wide onClose={close}>
          <Workshop campaign={campaign} onChange={onChange} />
        </Dialog>
      )}

      {panel === 'sites' && (
        <Dialog kicker="Open world" title="Sites and faces" wide onClose={close}>
          <Sites standing={campaign.standing} />
        </Dialog>
      )}

      {panel === 'log' && (
        <Dialog kicker="This run" title="Crawler log" onClose={close}>
          <Log campaign={campaign} />
        </Dialog>
      )}

      {panel === 'display' && (
        <Dialog kicker="This browser" title="Display" onClose={close}>
          <div className="jobs">
            {QUALITY_ORDER.map((id) => (
              <button
                key={id}
                className={'job' + (id === quality ? ' on' : '')}
                aria-pressed={id === quality}
                onClick={() => choose(id)}
              >
                <span className="job-name">{QUALITY[id].label}</span>
                <span className="job-note">{QUALITY[id].note}</span>
              </button>
            ))}
          </div>
          <p className="hint">
            Lower settings build less of the crawler, so the hub opens faster. The deck town is the slow part;
            Ultra-low drops it and keeps the hull and legs. The choice is saved in this browser.
          </p>
        </Dialog>
      )}

      {panel === 'files' && (
        <Dialog kicker="This browser" title="Run files" onClose={close}>
          <div className="jobs">
            <button
              className="job"
              onClick={() => {
                close();
                fileRef.current?.click();
              }}
            >
              <span className="job-name">Import save</span>
              <span className="job-note">load a run from a file</span>
            </button>
            <button
              className="job"
              onClick={() => {
                close();
                logRef.current?.click();
              }}
            >
              <span className="job-name">Replay log</span>
              <span className="job-note">watch a saved fight</span>
            </button>
            <button className="job" onClick={exportRun}>
              <span className="job-name">Export run</span>
              <span className="job-note">write this run to a file</span>
            </button>
            <button className="job hot" onClick={onReset}>
              <span className="job-name">New run</span>
              <span className="job-note">erase this one</span>
            </button>
          </div>
          <p className="hint">One run per browser. Export it to move it to another machine, or to keep a copy.</p>
        </Dialog>
      )}
    </main>
  );
}
