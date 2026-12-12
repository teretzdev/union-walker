// Crafting bench: build a System or Module from scrap, then mount it in the bay.
import { useState } from 'react';
import { CATALOGUE } from '../../data/catalogue';
import { canPay, craftCostOf, craftItem, type Campaign } from '../../engine/campaign';
import { CostTag, costLabel } from '../Instruments';
import { GearIcon, gearIcon } from '../Glyphs';

interface Props {
  campaign: Campaign;
  onChange: (c: Campaign) => void;
}

export default function Workshop({ campaign, onChange }: Props) {
  const [tab, setTab] = useState<'system' | 'module'>('system');
  const parts = CATALOGUE.filter((item) => item.kind === tab);

  return (
    <div className="dialog-stack">
      <div className="tabs">
        <button className={`chip ${tab === 'system' ? 'on' : ''}`} onClick={() => setTab('system')}>
          Systems
        </button>
        <button className={`chip ${tab === 'module' ? 'on' : ''}`} onClick={() => setTab('module')}>
          Modules
        </button>
      </div>
      <ul className="workshop">
        {parts.map((item) => {
          const price = craftCostOf(item.name);
          const affordable = canPay(campaign.scrap, price);
          const unlocked = item.tech <= campaign.crawlerTech;
          return (
            <li key={item.name} className={affordable && unlocked ? '' : 'short'}>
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
                disabled={!affordable || !unlocked}
                title={!unlocked ? `Needs crawler Tech Level ${item.tech}` : affordable ? 'Craft it, x2 salvage' : `Needs ${costLabel(price)}`}
                onClick={() => onChange(craftItem(campaign, item.name))}
              >
                <CostTag cost={price} />
                <span className="job-name">Craft</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="hint">Crafted parts land on the parts shelf in the Mech bay.</p>
    </div>
  );
}
