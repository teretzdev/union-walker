// The Mech itself: structure, pilot state, mounted racks and the parts shelf.
import {
  freeSlots,
  mountItem,
  scrapItem,
  scrapValueOf,
  slotsUsed,
  unmountItem,
  type Campaign,
} from '../../engine/campaign';
import { GEAR } from '../../data/catalogue';
import type { Pregen } from '../../data/pregens';
import { Gauge, SlotBay, costLabel, type BayItem } from '../Instruments';
import { GearIcon, gearIcon } from '../Glyphs';
import { walkerVariantFor } from '../Walker';
import { World } from '../World';

interface Props {
  campaign: Campaign;
  pregen: Pregen;
  onChange: (c: Campaign) => void;
}

const bayItems = (names: string[]): BayItem[] =>
  names.map((name) => ({
    name,
    tech: GEAR[name]?.tech ?? 1,
    slots: GEAR[name]?.slots ?? 1,
  }));

export default function MechBay({ campaign, pregen, onChange }: Props) {
  const mech = pregen.mech;
  const free = freeSlots(campaign, pregen);
  const mounted = [...campaign.systems, ...campaign.modules];

  return (
    <div className="dialog-stack">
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
        <p className="muted small">Racked spares land here. Craft parts in the workshop.</p>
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
    </div>
  );
}
