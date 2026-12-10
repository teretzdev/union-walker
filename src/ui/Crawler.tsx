import { useRef, useState } from 'react';
import { ENCOUNTERS, npcById } from '../data/npcs';
import { SITES, npcsAtSite, siteById, worldNpc } from '../data/world';
import {
  RISK_LABEL,
  missionPay,
  spokenLine,
  standingLabel,
  standingOf,
  standingPct,
  standingTone,
  type Mission,
} from '../engine/missions';
import { parseRecording, type FightRecording } from '../engine/recorder';
import { CATALOGUE, GEAR } from '../data/catalogue';
import { pregenById } from '../data/pregens';
import {
  UPKEEP,
  bankTotal,
  canPay,
  chassisRepairCost,
  craftCostOf,
  craftItem,
  deployable,
  exportSave,
  freeSlots,
  importSave,
  mountItem,
  payUpkeep,
  repairChassis,
  restCrew,
  restoreStructure,
  scrapItem,
  scrapValueOf,
  slotsUsed,
  structureCost,
  unmountItem,
  type Campaign,
} from '../engine/campaign';
import { CostTag, Gauge, ScrapBank, SlotBay, costLabel, type BayItem } from './Instruments';
import { CrawlerArt } from './Scenery';
import { GearIcon, gearIcon } from './Glyphs';
import { Pilot, Walker, walkerVariantFor } from './Walker';
import { World } from './World';

interface Props {
  campaign: Campaign;
  onChange: (c: Campaign) => void;
  onDeploy: (encounterId: string, seed: number, mission?: Mission) => void;
  onReset: () => void;
  onReplay: (recording: FightRecording) => void;
}

const bayItems = (names: string[]): BayItem[] =>
  names.map((name) => ({
    name,
    tech: GEAR[name]?.tech ?? 1,
    slots: GEAR[name]?.slots ?? 1,
  }));

export default function Crawler({ campaign, onChange, onDeploy, onReset, onReplay }: Props) {
  const pregen = pregenById(campaign.pilotId);
  const [tab, setTab] = useState<'system' | 'module'>('system');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 90000) + 10000);
  const [note, setNote] = useState<string | null>(null);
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
  const free = freeSlots(campaign, pregen);
  const missing = mech.maxSp - campaign.sp;
  const fullRestore = structureCost(pregen, missing);
  const chassis = chassisRepairCost(pregen);
  const canDeploy = deployable(campaign);
  const workshop = CATALOGUE.filter((i) => i.kind === tab);
  const mounted = [...campaign.systems, ...campaign.modules];

  const exportRun = () => {
    const blob = new Blob([exportSave(campaign)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `salvage-union-${campaign.pilotId}-week-${campaign.week}.json`;
    link.click();
    URL.revokeObjectURL(url);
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

  return (
    <main className="crawler">
      <header className="crawler-head">
        <CrawlerArt />
        <div className="head-copy">
          <h2>Crawler #279</h2>
          <p className="weekline">
            <span className="week-badge">Week {campaign.week}</span>
            <span className="muted">
              {pregen.callsign} &middot; {mech.name} &middot; T{mech.tech}
            </span>
          </p>
        </div>
        <div className="crawler-actions">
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
          <button className="ghost" onClick={() => fileRef.current?.click()} title="Load a save file">
            Import
          </button>
          <button className="ghost" onClick={() => logRef.current?.click()} title="Load a saved fight log and watch it back">
            Replay log
          </button>
          <button className="ghost" onClick={exportRun} title="Write this run to a file">
            Export
          </button>
          <button className="ghost" onClick={onReset}>
            New run
          </button>
        </div>
      </header>

      <div className="bay">
        <section className="panel">
          <div className="panel-head">
            <h3 className="section-title">Mech bay</h3>
            <span className="muted small">{mech.pattern}</span>
          </div>

          <div className="bay-hero">
            <div className="bay-figure">
              <span className="bay-scan" aria-hidden="true" />
              <World mode="bay" variant={walkerVariantFor(mech.name)} damaged={campaign.sp <= mech.maxSp / 3} />
            </div>
            <div className="bay-readout">
              <div className="gauges">
                <Gauge label="Structure" value={campaign.sp} max={mech.maxSp} tone="sp" />
                <Gauge label="Pilot HP" value={campaign.pilotHp} max={pregen.pilot.hp} tone="hp" />
                <Gauge label="Stress" value={campaign.pilotStress} max={pregen.pilot.stress} tone="stress" />
              </div>
              <div className="hardpoints">
                {mounted.length === 0 && <span className="muted small">Bare chassis</span>}
                {mounted.map((name) => (
                  <span key={name} className="hp" title={name}>
                    <GearIcon name={gearIcon(name)} size={16} />
                  </span>
                ))}
              </div>
            </div>
          </div>

          <h4 className="section-title">
            Systems <span className="count">{slotsUsed(campaign.systems)}/{mech.sysSlots}</span>
          </h4>
          <SlotBay
            items={bayItems(campaign.systems)}
            free={free.systems}
            onPull={(name) => onChange(unmountItem(campaign, name))}
            onScrap={(name) => onChange(scrapItem(campaign, name))}
          />

          <h4 className="section-title">
            Modules <span className="count">{slotsUsed(campaign.modules)}/{mech.modSlots}</span>
          </h4>
          <SlotBay
            items={bayItems(campaign.modules)}
            free={free.modules}
            onPull={(name) => onChange(unmountItem(campaign, name))}
            onScrap={(name) => onChange(scrapItem(campaign, name))}
          />

          <h4 className="section-title">
            Parts shelf <span className="count">{campaign.stores.length}</span>
          </h4>
          {campaign.stores.length === 0 ? (
            <p className="muted small">Racked spares land here. Craft below.</p>
          ) : (
            <ul className="shelf">
              {campaign.stores.map((name) => {
                const item = GEAR[name];
                const room = item ? (item.kind === 'system' ? free.systems : free.modules) >= item.slots : false;
                return (
                  <li key={name}>
                    <span className="shelf-id">
                      <b>
                        <GearIcon name={gearIcon(name)} size={14} /> {name}
                      </b>
                      <i className="muted">T{item?.tech ?? 1}</i>
                    </span>
                    <span className="shelf-acts">
                      <button
                        className="iconbtn"
                        disabled={!room}
                        title={room ? 'Bolt it on' : 'No free Slots'}
                        onClick={() => onChange(mountItem(campaign, pregen, name))}
                      >
                        mount
                      </button>
                      <button
                        className="iconbtn danger"
                        title={`Break down for ${costLabel(scrapValueOf(name))} scrap`}
                        onClick={() => onChange(scrapItem(campaign, name))}
                      >
                        scrap
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="side">
          <section className="panel">
            <div className="panel-head">
              <h3 className="section-title">Scrap bank</h3>
              <span className="bank-total">
                <b>{bankTotal(campaign.scrap)}</b> scrap
              </span>
            </div>
            <ScrapBank bank={campaign.scrap} />
            <p className="hint">Pays at the item&apos;s Tech Level or higher, cheapest first.</p>

            <h4 className="section-title">Upkeep</h4>
            {campaign.upkeepPaid ? (
              <p className="hint ok">Crawler #279 is fed this week.</p>
            ) : (
              <button
                className="job"
                disabled={!canPay(campaign.scrap, UPKEEP)}
                title="Deploying without it is allowed; the Mediator may notice"
                onClick={() => onChange(payUpkeep(campaign))}
              >
                <CostTag cost={UPKEEP} />
                <span className="job-name">Pay upkeep</span>
                <span className="job-note">due before deploy</span>
              </button>
            )}
          </section>

          <section className="panel">
            <div className="panel-head">
              <h3 className="section-title">Downtime</h3>
              <span className="muted small">{missing > 0 ? `${missing} SP down` : 'undamaged'}</span>
            </div>

            <div className="jobs">
              {campaign.chassisDamaged ? (
                <button
                  className="job hot"
                  disabled={!canPay(campaign.scrap, chassis)}
                  onClick={() => onChange(repairChassis(campaign, pregen))}
                >
                  <CostTag cost={chassis} />
                  <span className="job-name">Repair chassis</span>
                  <span className="job-note">back to 1 SP</span>
                </button>
              ) : missing > 0 ? (
                <>
                  <button
                    className="job"
                    disabled={!canPay(campaign.scrap, structureCost(pregen, 2))}
                    onClick={() => onChange(restoreStructure(campaign, pregen, 2))}
                  >
                    <CostTag cost={structureCost(pregen, 2)} />
                    <span className="job-name">Weld 2 SP</span>
                    <span className="job-note">bench patch</span>
                  </button>
                  <button
                    className="job"
                    disabled={!canPay(campaign.scrap, fullRestore)}
                    onClick={() => onChange(restoreStructure(campaign, pregen, missing))}
                  >
                    <CostTag cost={fullRestore} />
                    <span className="job-name">{`Restore all ${missing} SP`}</span>
                    <span className="job-note">2 SP per scrap</span>
                  </button>
                </>
              ) : null}
              <button
                className="job"
                disabled={campaign.pilotHp >= pregen.pilot.hp && campaign.pilotStress === 0}
                onClick={() => onChange(restCrew(campaign, pregen))}
              >
                <CostTag free />
                <span className="job-name">Medbay week</span>
                <span className="job-note">HP and Stress</span>
              </button>
            </div>
            <p className="hint">Energy and Heat are the Mech Bay&apos;s problem: full every deploy.</p>
            {missing <= 0 && !campaign.chassisDamaged && <p className="hint ok">Structure at full strength.</p>}
          </section>
        </div>

        <section className="panel wide">
          <div className="panel-head">
            <h3 className="section-title">Deploy</h3>
            <span className="muted small">
              {canDeploy ? 'pick a job' : campaign.pilotHp <= 0 ? 'Pilot in the Medbay' : 'chassis wrecked'}
            </span>
          </div>
          <div className="board">
            {campaign.board.map((mission) => {
              const patron = worldNpc(mission.patronId);
              const site = siteById(mission.siteId);
              const standing = standingOf(campaign.standing, mission.patronId);
              const pay = missionPay(mission, standing);
              return (
                <article key={mission.id} className="mission">
                  <div className="mission-head">
                    <span className="brief-kicker">
                      {site?.name ?? 'The wastes'} &middot; {RISK_LABEL[mission.risk - 1]}
                    </span>
                    <strong>{mission.title}</strong>
                    <span className="muted small">
                      {patron?.name ?? 'Patron'} &middot; {standingLabel(standing)}
                    </span>
                  </div>
                  <p>{mission.brief}</p>
                  <span className="mission-goal">{mission.goal}</span>
                  <div className="mission-foot">
                    <span className="contract-pay">
                      {pay.amount} &times;T{pay.tech} scrap on completion
                    </span>
                    <button
                      className="primary"
                      disabled={!canDeploy}
                      onClick={() => onDeploy(mission.encounterId, seed, mission)}
                    >
                      Take the job
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <h4 className="section-title">Free roam</h4>
          <div className="deploy-grid">
            <div className="encounters">
              {ENCOUNTERS.map((e) => (
                <button
                  key={e.id}
                  className="encounter"
                  disabled={!canDeploy}
                  title={e.blurb}
                  onClick={() => onDeploy(e.id, seed)}
                >
                  <strong>{e.name}</strong>
                  <ul className="roster">
                    {e.roster.map((r, i) => {
                      const npc = npcById(r.npc);
                      return (
                        <li key={`${r.npc}-${i}`}>
                          <span className="roster-mark">
                            {npc?.kind === 'mech' ? (
                              <Walker size={22} still tone="npc" />
                            ) : (
                              <Pilot size={13} tone="npc" />
                            )}
                          </span>
                          <span className="roster-name">{npc?.name ?? r.npc}</span>
                          <span className="roster-stat">
                            {npc?.kind === 'mech' ? `${npc.maxSp} SP` : 'pilot'} &middot; {r.range}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </button>
              ))}
            </div>
            <label className="seed">
              <span>Seed</span>
              <input type="number" value={seed} onChange={(ev) => setSeed(Number(ev.target.value) || 1)} />
            </label>
          </div>
          {note && <p className="hint ok">{note}</p>}
        </section>

        <section className="panel wide">
          <div className="panel-head">
            <h3 className="section-title">Sites and faces</h3>
            <span className="muted small">Standing moves when a job is settled</span>
          </div>
          <div className="sites">
            {SITES.map((site) => {
              const people = npcsAtSite(site.id);
              if (!people.length) return null;
              return (
                <div key={site.id} className="site">
                  <h4>{site.name}</h4>
                  <p className="muted small">{site.blurb}</p>
                  <ul className="faces">
                    {people.map((npc) => {
                      const standing = standingOf(campaign.standing, npc.id);
                      return (
                        <li key={npc.id} className="face" title={npc.blurb}>
                          <div className="face-head">
                            <strong>{npc.name}</strong>
                            <span className="muted small">{npc.role}</span>
                            <span className={`face-stand ${standingTone(standing)}`}>{standingLabel(standing)}</span>
                          </div>
                          <div className="face-track" aria-hidden="true">
                            <i style={{ width: `${standingPct(standing)}%` }} />
                          </div>
                          <p className="face-line">&ldquo;{spokenLine(npc.id, standing)}&rdquo;</p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel wide">
          <div className="panel-head">
            <h3 className="section-title">Workshop</h3>
            <div className="tabs">
              <button className={`chip ${tab === 'system' ? 'on' : ''}`} onClick={() => setTab('system')}>
                Systems
              </button>
              <button className={`chip ${tab === 'module' ? 'on' : ''}`} onClick={() => setTab('module')}>
                Modules
              </button>
            </div>
          </div>
          <ul className="workshop">
            {workshop.map((item) => {
              const price = craftCostOf(item.name);
              const affordable = canPay(campaign.scrap, price);
              return (
                <li key={item.name} className={affordable ? '' : 'short'}>
                  <div className="part-head">
                    <strong>
                      <GearIcon name={gearIcon(item.name)} size={16} className="part-glyph" />
                      {item.name}
                    </strong>
                    <span className="part-meta">
                      T{item.tech} &middot; {item.slots} slot{item.slots === 1 ? '' : 's'} &middot; salvage {item.salvage}
                    </span>
                    <span className="part-detail" title={item.detail}>
                      {item.detail}
                    </span>
                  </div>
                  <button
                    className="job craft"
                    disabled={!affordable}
                    title={affordable ? 'Craft it, x2 salvage' : `Needs ${costLabel(price)}`}
                    onClick={() => onChange(craftItem(campaign, item.name))}
                  >
                    <CostTag cost={price} />
                    <span className="job-name">Craft</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="panel wide">
          <div className="panel-head">
            <h3 className="section-title">Crawler log</h3>
            <span className="muted small">{mounted.length} mounted</span>
          </div>
          <ol className="crawler-log">
            {campaign.log
              .slice()
              .reverse()
              .map((line, i) => (
                <li key={`${line.week}-${i}`}>
                  <span className="week">W{line.week}</span>
                  {line.text}
                </li>
              ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
