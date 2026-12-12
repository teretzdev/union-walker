// The week between jobs: the scrap bank, upkeep, repairs and Medbay time.
import {
  UPKEEP,
  bankTotal,
  canPay,
  chassisRepairCost,
  crawlerUpgradeCost,
  payUpkeep,
  repairChassis,
  restCrew,
  restoreStructure,
  structureCost,
  upgradeCrawler,
  type Campaign,
} from '../../engine/campaign';
import type { Pregen } from '../../data/pregens';
import { CostTag, ScrapBank } from '../Instruments';

interface Props {
  campaign: Campaign;
  pregen: Pregen;
  onChange: (c: Campaign) => void;
}

export default function Downtime({ campaign, pregen, onChange }: Props) {
  const mech = pregen.mech;
  const missing = mech.maxSp - campaign.sp;
  const chassis = chassisRepairCost(pregen);
  const fullRestore = structureCost(pregen, missing);

  return (
    <div className="dialog-cols">
      <section className="dialog-block">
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

      <section className="dialog-block">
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

        <h4 className="section-title">Crawler #279</h4>
        <div className="crawler-sheet">
          <span>
            Tech Level <b>{campaign.crawlerTech}</b>
          </span>
          <span>
            Crew <b>{campaign.crew}</b>
          </span>
          <span>
            XP <b>{campaign.xp}/6</b>
          </span>
          <span>
            Pilot AP <b>+{campaign.bonusAp}</b>
          </span>
        </div>
        {campaign.crawlerTech < 6 && (
          <button
            className="job"
            disabled={!canPay(campaign.scrap, crawlerUpgradeCost(campaign))}
            onClick={() => onChange(upgradeCrawler(campaign))}
          >
            <CostTag cost={crawlerUpgradeCost(campaign)} />
            <span className="job-name">Raise Tech Level</span>
            <span className="job-note">better gear in the workshop</span>
          </button>
        )}
        {campaign.medbayWeeks > 0 && (
          <p className="hint">
            Medbay: {campaign.medbayWeeks} week{campaign.medbayWeeks === 1 ? '' : 's'} left. Stress Cap &minus;
            {campaign.stressCapPenalty}, Max HP &minus;{campaign.maxHpPenalty}.
          </p>
        )}
      </section>
    </div>
  );
}
