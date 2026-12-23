import { OUTCOME_LABEL, scoreLine } from '../../lib/trackerText';
import type { TeamMatch } from '../../lib/trackerSchemas';

interface RecentResultsProps {
  team: string;
  matches: TeamMatch[];
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

export function RecentResults({ team, matches }: RecentResultsProps) {
  return (
    <section className="panel" aria-labelledby="recent-title">
      <h2 id="recent-title" className="section-title">
        Last {matches.length} {team} results
      </h2>
      {matches.length === 0 ? (
        <p className="muted">No matches played yet.</p>
      ) : (
        <ol className="results" data-testid="recent-results">
          {matches.map((m) => (
            <li key={m.id} className="results__item">
              <span className={`badge badge--${m.outcome}`}>{OUTCOME_LABEL[m.outcome]}</span>
              <span>{scoreLine(m, team)}</span>
              <span className="muted">
                MD {m.matchday} · <time dateTime={m.playedAt}>{dateFormat.format(new Date(m.playedAt))}</time>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
