// The wastes around the crawler: who holds each site and what they think of you.
import { SITES, npcsAtSite } from '../../data/world';
import {
  spokenLine,
  standingLabel,
  standingOf,
  standingPct,
  standingTone,
  type Standing,
} from '../../engine/missions';

interface Props {
  standing: Standing;
}

export default function Sites({ standing }: Props) {
  return (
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
                const value = standingOf(standing, npc.id);
                return (
                  <li key={npc.id} className="face">
                    <div className="face-head">
                      <strong>{npc.name}</strong>
                      <span className="muted small">{npc.role}</span>
                      <span className={`face-stand ${standingTone(value)}`}>{standingLabel(value)}</span>
                    </div>
                    <div className="face-track" aria-hidden="true">
                      <i style={{ width: `${standingPct(value)}%` }} />
                    </div>
                    <p className="face-line">&ldquo;{spokenLine(npc, value)}&rdquo;</p>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
