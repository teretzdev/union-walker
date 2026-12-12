import { useEffect, useState } from 'react';
import { buildEncounter, encounterById } from './data/npcs';
import { worldNpc } from './data/world';
import { PREGENS, pregenById } from './data/pregens';
import {
  applyScene,
  campaignUnit,
  clearCampaign,
  loadCampaign,
  loadScene,
  newCampaign,
  pilotMaxHp,
  pilotStressCap,
  saveCampaign,
  saveScene,
  type Campaign,
} from './engine/campaign';
import { newScene, type SceneState } from './engine/scene';
import { missionPay, standingOf, type Mission } from './engine/missions';
import type { FightRecording } from './engine/recorder';
import Crawler from './ui/Crawler';
import Setup from './ui/Setup';
import Play from './ui/Play';
import Replay from './ui/Replay';

export default function App() {
  // One run per browser: the crawler sheet is the save file. An unfinished
  // fight is saved beside it, so reloading resumes the ambush rather than
  // walking away from it.
  const [boot] = useState(() => ({ campaign: loadCampaign(), scene: loadScene() }));
  const [campaign, setCampaign] = useState<Campaign | null>(boot.campaign);
  const [scene, setScene] = useState<SceneState | null>(boot.scene);
  const [resumed, setResumed] = useState(boot.scene !== null);
  // A loaded fight log plays on its own stage; it never touches the run.
  const [replay, setReplay] = useState<FightRecording | null>(null);

  useEffect(() => {
    if (campaign) saveCampaign(campaign);
  }, [campaign]);

  useEffect(() => {
    saveScene(scene);
  }, [scene]);

  const signOn = (pregenId: string) => {
    const pregen = PREGENS.find((p) => p.id === pregenId);
    if (pregen) setCampaign(newCampaign(pregen));
  };

  const deploy = (encounterId: string, seed: number, mission?: Mission) => {
    if (!campaign) return;
    const pregen = pregenById(campaign.pilotId);
    if (!pregen) return;
    const encounter = encounterById(encounterId);
    const patron = mission ? worldNpc(mission.patronId) : undefined;
    const pay = mission ? missionPay(mission, standingOf(campaign.standing, mission.patronId)) : null;
    const bonus =
      mission && pay
        ? { tech: pay.tech, amount: pay.amount, source: `${patron?.name ?? 'Contract'}: ${mission.title}` }
        : null;
    setScene(
      newScene(pregen, encounter.name, buildEncounter(encounter.id), seed, {
        unit: campaignUnit(campaign, pregen),
        pilotHp: campaign.pilotHp,
        pilotStress: campaign.pilotStress,
        objective: encounter.objective,
        bonus,
        missionId: mission?.id,
        pilotMaxHp: pilotMaxHp(campaign, pregen),
        pilotStressCap: pilotStressCap(campaign, pregen),
        bonusAp: campaign.bonusAp,
      }),
    );
    setResumed(false);
  };

  const returnToCrawler = () => {
    if (campaign && scene) {
      const pregen = pregenById(campaign.pilotId);
      if (pregen) setCampaign(applyScene(campaign, pregen, scene));
    }
    setScene(null);
    setResumed(false);
  };

  const resetRun = () => {
    clearCampaign();
    setScene(null);
    setCampaign(null);
  };

  return (
    <div className={`app${campaign && !scene && !replay ? ' app-hub' : ''}`}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">SU</span>
          <div>
            <h1>Play Table</h1>
            <p>Crawler, scrap and action scenes for Salvage Union</p>
          </div>
        </div>
        {scene && (
          <button className="ghost" onClick={returnToCrawler}>
            Leave scene
          </button>
        )}
      </header>

      {replay ? (
        <Replay recording={replay} onExit={() => setReplay(null)} />
      ) : scene ? (
        <Play
          state={scene}
          setState={(updater) => setScene((prev) => (prev ? updater(prev) : prev))}
          onReturn={returnToCrawler}
          resume={resumed}
        />
      ) : campaign ? (
        <Crawler
          campaign={campaign}
          onChange={setCampaign}
          onDeploy={deploy}
          onReset={resetRun}
          onReplay={setReplay}
        />
      ) : (
        <Setup onSignOn={signOn} />
      )}

      <footer className="legal">
        <p>
          Salvage Union is copyrighted by Leyline Press. Salvage Union and the &ldquo;Powered by Salvage&rdquo; logo are
          used with permission of Leyline Press, under the Salvage Union Open Game Licence 1.0b.
        </p>
        <p className="muted">
          Unofficial play aid, not a first-party product. Rules and stat lines follow the Salvage Union Beta Quickstart v1.5
          (2022) and will differ from the current 2.0 core book.
        </p>
      </footer>
    </div>
  );
}
