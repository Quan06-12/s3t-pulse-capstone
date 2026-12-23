import { useLayoutEffect, useRef } from 'react';
import { MOOD_LABEL, timeAgo } from '../../lib/trackerText';
import type { StoryReaction } from '../../lib/reactionSync';
import type { TeamMatch } from '../../lib/trackerSchemas';

interface ReactionStoriesProps {
  reactions: StoryReaction[];
  matches: TeamMatch[];
  team: string;
  now: number;
  status: 'loading' | 'ready' | 'error';
}

// Post-match fan reaction stories (24 h). A horizontal, keyboard-scrollable list of cards;
// mood is written out, the emoji is decoration only. Cards still being sent or waiting in the
// offline queue carry a text badge (not colour alone).
export function ReactionStories({ reactions, matches, team, now, status }: ReactionStoriesProps) {
  const listRef = useRef<HTMLUListElement>(null);
  const first = reactions[0];
  const firstLocalId = first?.syncState ? first._id : null;

  // With scroll-snap, Chromium re-snaps to the card that was first before a new card is prepended,
  // which pushed the poster's own "Sending…" card off the left edge. Bring the list back to the
  // start only for the user's own new card, so live cards from others never move what they read.
  useLayoutEffect(() => {
    if (firstLocalId && listRef.current) listRef.current.scrollLeft = 0;
  }, [firstLocalId]);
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
        <ul ref={listRef} className="reactions" tabIndex={0} aria-label="Fan reaction stories, newest first" data-testid="reactions">
          {reactions.map((r) => {
            const mood = MOOD_LABEL[r.mood];
            return (
              <li key={r._id} className={`reaction reaction--${r.mood}${r.syncState ? ' reaction--local' : ''}`}>
                <p className="reaction__mood">
                  <span aria-hidden="true">{mood.emoji} </span>
                  {mood.label}
                  {r.syncState && (
                    <span className={`sync-badge sync-badge--${r.syncState}`}>{r.syncState === 'pending' ? 'Pending Sync' : 'Sending…'}</span>
                  )}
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
