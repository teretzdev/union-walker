import { useState } from 'react';
import { PREGENS } from '../data/pregens';
import { GearIcon, gearIcon } from './Glyphs';
import { walkerVariantFor } from './Walker';
import { Walker3D } from './Walker3D';
import { World } from './World';

interface Props {
  onSignOn: (pregenId: string) => void;
}

const TERMS: [string, string][] = [
  ['Structure', 'carries between jobs, paid in scrap'],
  ['Gear', 'destroyed in the field stays destroyed'],
  ['Scrap', 'banks by Tech Level at the crawler'],
  ['Save', 'this browser, so refresh keeps the run'],
];

export default function Setup({ onSignOn }: Props) {
  const [selected, setSelected] = useState(PREGENS[0].id);
  const chosen = PREGENS.find((p) => p.id === selected)!;

  return (
    <main className="setup">
      <World mode="title" />
      <section className="setup-head">
        <h2>Sign on with Crawler #279</h2>
        <p className="lede">
          Six pilots and their Mechs, as printed in the quickstart. Ride with one: the crawler, its scrap bank and
          everything bolted to your Mech persist between jobs.
        </p>
      </section>

      <div className="cards">
        {PREGENS.map((p) => (
          <button
            key={p.id}
            className={`card ${selected === p.id ? 'selected' : ''}`}
            onClick={() => setSelected(p.id)}
          >
            <div className="card-top">
              <span className="role">{p.role}</span>
              <span className="card-art" aria-hidden="true">
                <Walker3D variant={walkerVariantFor(p.mech.name)} size={40} />
              </span>
              <span className="tech">T{p.mech.tech}</span>
            </div>
            <div className="card-main">
              <h3>{p.mech.name}</h3>
              <p className="callsign">{p.callsign}</p>
            </div>
            <dl className="mini">
              <div><dt>SP</dt><dd>{p.mech.maxSp}</dd></div>
              <div><dt>EP</dt><dd>{p.mech.maxEp}</dd></div>
              <div><dt>Heat</dt><dd>{p.mech.heatCap}</dd></div>
              <div><dt>Cargo</dt><dd>{p.mech.cargo}</dd></div>
            </dl>
            <p className="chassis">{p.mech.chassisAbility.split(' \u2014 ')[0]}</p>
          </button>
        ))}
      </div>

      <section className="briefing">
        <div className="briefing-detail">
          <h3>
            {chosen.callsign} <span className="muted">/ {chosen.role}</span>
          </h3>
          <p className="quote">&ldquo;{chosen.pilot.motto}&rdquo;</p>
          <div className="briefing-figure">
            <Walker3D variant={walkerVariantFor(chosen.mech.name)} size={236} />
          </div>
          <div className="pilot-tags">
            <span>{chosen.pilot.background}</span>
            <span>Ideal: {chosen.pilot.ideal}</span>
            <span>Flaw: {chosen.pilot.flaw}</span>
          </div>
          <ul className="weapons">
            {chosen.mech.weapons.map((w) => (
              <li key={w.id}>
                <span className="dmg">
                  <b>{w.damage}</b>
                  <i>{w.damageType}</i>
                </span>
                <strong>
                  <GearIcon name={gearIcon(w.name)} size={15} className="weapon-glyph" />
                  {w.name}
                </strong>
                <span className="weapon-meta">
                  {w.range}
                  {w.heat ? ` \u00b7 +${w.heat} Heat` : ''}
                  {w.ep ? ` \u00b7 ${w.ep} EP` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="briefing-detail">
          <div className="terms-strip">
            {TERMS.map(([head, body]) => (
              <div key={head}>
                <em>{head}</em>
                <span>{body}</span>
              </div>
            ))}
          </div>
          <button className="primary big" onClick={() => onSignOn(selected)}>
            Sign on
          </button>
        </div>
      </section>
    </main>
  );
}
