// The run's own diary: what the crew did, week by week.
import type { Campaign } from '../../engine/campaign';

interface Props {
  campaign: Campaign;
}

export default function Log({ campaign }: Props) {
  return (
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
  );
}
