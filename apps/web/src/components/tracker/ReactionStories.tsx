import { MOOD_LABEL, timeAgo } from '../../lib/trackerText';
import type { Reaction, TeamMatch } from '../../lib/trackerSchemas';

interface ReactionStoriesProps {
  reactions: Reaction[];
  matches: TeamMatch[];
  team: string;
  now: number;
  status: 'loading' | 'ready' | 'error';
}

// Post-match fan reaction stories (24 h). A horizontal, keyboard-scrollable list of cards;
// mood is written out, the emoji is decoration only.
export function ReactionStories({ reactions, matches, team, now, status }: ReactionStoriesProps) {
  const label = (matchId: string) => {
    const m = matches.find((x) => x.id === matchId);
    return m ? `MD ${m.matchday} ${m.venue === 'home' ? 'vs' : 'at'} ${m.opponent}` : 'Earlier match';
  };

  return (
    <section className="panel" aria-labelledby="reactions-title">
      <h2 id="reactions-title" className="section-title">
        Fan reactions <span className="muted">(stories last 24 h)</span>
      </h2>
      {status === 'loading' && <p className="muted">Loading reactions…</p>}
      {status === 'error' && <p className="form-error">Could not load earlier reactions; new ones still appear live.</p>}
      {status === 'ready' && reactions.length === 0 && <p className="muted">No reactions yet. Be the first {team} fan to vent.</p>}
      {reactions.length > 0 && (
        <ul className="reactions" tabIndex={0} aria-label="Fan reaction stories, newest first" data-testid="reactions">
          {reactions.map((r) => {
            const mood = MOOD_LABEL[r.mood];
            return (
              <li key={r._id} className={`reaction reaction--${r.mood}`}>
                <p className="reaction__mood">
                  <span aria-hidden="true">{mood.emoji} </span>
                  {mood.label}
                </p>
                <blockquote className="reaction__text">{r.text}</blockquote>
                <p className="muted reaction__meta">
                  {r.username} · {label(r.matchId)} · <time dateTime={r.createdAt}>{timeAgo(r.createdAt, now)}</time>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
