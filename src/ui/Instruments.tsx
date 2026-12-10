// Instrument widgets: the parts of the table that should read as hardware
// rather than prose. Pure presentation, no rules.

import type { OutcomeBand } from '../engine/core';
import { TECH_LEVELS, type Cost, type ScrapBank } from '../engine/campaign';
import { GearIcon, gearIcon, type GearIconName } from './Glyphs';

export const costLabel = (c: Cost) => `${c.amount}\u00d7T${c.tech}`;

/** How a dice result reads on the roll card, live or in a replay. */
export const BAND_LABEL: Record<OutcomeBand, string> = {
  nailed: 'Nailed It',
  success: 'Success',
  tough: 'Tough Choice',
  failure: 'Failure',
  cascade: 'Cascade Failure',
};

const GAUGE_GLYPH: Record<string, GearIconName> = {
  sp: 'armour',
  heat: 'flame',
  ep: 'reactor',
  hp: 'heart',
  stress: 'eye',
};

/** Segmented gauge: one pip per point, falling back to a bar for big pools. */
export function Gauge({ label, value, max, tone }: { label: string; value: number; max: number; tone: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  const pips = max > 0 && max <= 30 ? Array.from({ length: max }, (_, i) => i) : null;
  return (
    <div className={`gauge ${tone}`}>
      <div className="gauge-head">
        <span>
          <GearIcon name={GAUGE_GLYPH[tone] ?? 'cog'} size={12} className="gauge-glyph" />
          {label}
        </span>
        <strong>
          {value}
          <i>/{max}</i>
        </strong>
      </div>
      {pips ? (
        <div className="pips" role="img" aria-label={`${label} ${value} of ${max}`}>
          {pips.map((i) => (
            <b key={i} className={i < value ? 'on' : ''} />
          ))}
        </div>
      ) : (
        <div className="track">
          <div className="fill" style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

/** The scrap bank as six ingot stacks, one per Tech Level. */
export function ScrapBank({ bank }: { bank: ScrapBank }) {
  return (
    <div className="scrapbank">
      {TECH_LEVELS.map((t) => {
        const n = bank[t];
        return (
          <div key={t} className={`tech ${n > 0 ? 'has' : ''}`} title={`${n} scrap of Tech Level ${t}`}>
            <span className="tech-label">T{t}</span>
            <div className="ingots">
              {Array.from({ length: Math.min(n, 8) }, (_, i) => (
                <b key={i}>
                  <svg viewBox="0 0 20 12" className="ingot" aria-hidden="true">
                    <polygon points="2,2 15,1 18,10 0,10" />
                    <path d="M6 2 L5 10 M11 1.5 L11 10" />
                  </svg>
                </b>
              ))}
            </div>
            <strong>{n}</strong>
          </div>
        );
      })}
    </div>
  );
}

/** A cost, as its ingot count and Tech Level. */
export function CostTag({ cost, free }: { cost?: Cost; free?: boolean }) {
  if (free) return <span className="costtag free">{'free'}</span>;
  if (!cost) return <span className="costtag">{'\u2014'}</span>;
  return (
    <span className="costtag">
      <GearIcon name="scrap" size={12} className="cost-glyph" />
      <b>{cost.amount}</b>
      <i>{'\u00d7'}T{cost.tech}</i>
    </span>
  );
}

export interface BayItem {
  name: string;
  tech: number;
  slots: number;
}

/**
 * The mount rack: filled Slots sized by how many Slots the item eats, with the
 * empty runs left as dashed bays.
 */
export function SlotBay({
  items,
  free,
  onPull,
  onScrap,
}: {
  items: BayItem[];
  free: number;
  onPull: (name: string) => void;
  onScrap: (name: string) => void;
}) {
  return (
    <div className="slotbay">
      {items.map((item) => (
        <div
          key={item.name}
          className="slot filled"
          style={{ flexGrow: item.slots }}
          title={`${item.name} \u2014 Tech ${item.tech}, ${item.slots} Slot${item.slots === 1 ? '' : 's'}`}
        >
          <GearIcon name={gearIcon(item.name)} size={30} className="slot-icon" />
          <span className="slot-top">
            <span className="slot-tech">T{item.tech}</span>
            <span className="slot-pips" aria-hidden="true">
              {Array.from({ length: item.slots }, (_, i) => (
                <i key={i} />
              ))}
            </span>
          </span>
          <span className="slot-name">{item.name}</span>
          <span className="slot-acts">
            <button className="iconbtn" title="Pull to the parts shelf" onClick={() => onPull(item.name)}>
              pull
            </button>
            <button className="iconbtn danger" title="Break down for scrap" onClick={() => onScrap(item.name)}>
              scrap
            </button>
          </span>
        </div>
      ))}
      {free > 0 && (
        <div className="slot open" style={{ flexGrow: free }} title={`${free} free Slot${free === 1 ? '' : 's'}`}>
          <span>{free} free</span>
        </div>
      )}
    </div>
  );
}
