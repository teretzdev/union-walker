import { PREGENS } from '../data/pregens';

export default function Sheets({ pregenId, mounted }: { pregenId: string; mounted?: string[] }) {
  const pregen = PREGENS.find((p) => p.id === pregenId);
  if (!pregen) return null;
  const { pilot, mech } = pregen;
  // In a campaign only what is actually bolted on is listed.
  const items = mounted ? mech.items.filter((i) => mounted.includes(i.name)) : mech.items;

  return (
    <div className="sheets">
      <div className="sheet-block">
        <h4>{pilot.motto && `\u201c${pilot.motto}\u201d`}</h4>
        <p className="muted">
          Keepsake: {pilot.keepsake} &middot; once per downtime, &minus;4 Stress or reroll a Stress Check.
        </p>
        <ul className="abilities">
          {pilot.abilities.map((a) => (
            <li key={a.name}>
              <div className="ability-head">
                <strong>{a.name}</strong>
                <span className="cost">{a.kind === 'passive' ? 'Passive' : `${a.cost} AP`}</span>
              </div>
              <span className="muted">{a.timing}</span>
              <p>{a.text}</p>
            </li>
          ))}
        </ul>
      </div>

      <div className="sheet-block">
        <h4>
          {mech.name} <span className="muted">{mech.pattern}</span>
        </h4>
        <p className="muted">{mech.chassisAbility}</p>
        <ul className="items">
          {items.map((i) => (
            <li key={i.name}>
              <div>
                <strong>{i.name}</strong>
                <span className="muted">
                  {i.kind} &middot; T{i.tech} &middot; {i.slots} slot{i.slots > 1 ? 's' : ''} &middot; {i.salvage} scrap
                </span>
              </div>
              <p>{i.detail}</p>
            </li>
          ))}
        </ul>
        <p className="muted">
          Slots: {items.filter((i) => i.kind === 'system').reduce((n, i) => n + i.slots, 0)}/{mech.sysSlots} systems
          &middot; {items.filter((i) => i.kind === 'module').reduce((n, i) => n + i.slots, 0)}/{mech.modSlots} modules
        </p>
      </div>
    </div>
  );
}
