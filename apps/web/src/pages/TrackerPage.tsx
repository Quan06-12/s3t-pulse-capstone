import { useOptimistic } from 'react';
import { AdminResultPanel } from '../components/tracker/AdminResultPanel';
import { ReactionForm } from '../components/tracker/ReactionForm';
import { ReactionStories } from '../components/tracker/ReactionStories';
import { RecentResults } from '../components/tracker/RecentResults';
import { StandingsTable } from '../components/tracker/StandingsTable';
import { StreakHero } from '../components/tracker/StreakHero';
import { usePageTitle } from '../hooks/usePageTitle';
import { useReactionOutbox } from '../hooks/useReactionOutbox';
import { useReactions } from '../hooks/useReactions';
import { useTracker } from '../hooks/useTracker';
import { toStory, type ReactionPayload, type StoryReaction } from '../lib/reactionSync';
import { useAuth } from '../state/authContext';
import '../styles/tracker.css';

// Track B: Man Dan FC crisis tracker (ported from Lab 6 HW3). Live losing streak, 2nd-from-bottom
// gap, league table, recent results and 24 h fan reaction stories. Admins record results; the API's
// Change Stream pushes the new summary to every open tracker.
export default function TrackerPage() {
  usePageTitle('Man Dan FC tracker');
  const { user, ready, openSignIn } = useAuth();
  const { summary, status, error, announcement } = useTracker();
  const reactions = useReactions();
  const outbox = useReactionOutbox(user, reactions);
  // Bonus A1: the poster's card appears at once ("Sending…") and is replaced by the server copy
  // (or a "Pending Sync" card from the offline queue) when the transition ends.
  const [optimistic, addOptimistic] = useOptimistic<StoryReaction[], StoryReaction>(reactions.reactions, (list, card) => [card, ...list]);
  const stories: StoryReaction[] = [
    ...outbox.queued
      .filter((q) => !optimistic.some((r) => r.clientRequestId === q.clientRequestId))
      .map((q) => toStory(q, 'pending', Date.parse(q.queuedAt))),
    ...optimistic,
  ];

  const sendReaction = (payload: ReactionPayload) => {
    if (user) addOptimistic(toStory({ ...payload, username: user.username }, 'sending', Date.now()));
    return outbox.submit(payload);
  };

  return (
    <div className="tracker">
      <h1 className="page-title">How bad is it for Man Dan FC?</h1>

      {status === 'loading' && <p className="muted">Loading the table…</p>}
      {error && (
        <p role="alert" className="form-error">
          {status === 'error' ? `Could not load the tracker: ${error}` : `Showing the last update (${error})`}
        </p>
      )}

      {summary && (
        <>
          <StreakHero summary={summary} announcement={announcement} />
          <div className="split">
            <StandingsTable rows={summary.standings} focusTeam={summary.team} />
            <RecentResults team={summary.team} matches={summary.recent} />
          </div>
          <div className="split">
            <ReactionStories
              reactions={stories}
              matches={summary.recent}
              team={summary.team}
              now={reactions.now}
              status={reactions.status}
            />
            <div className="stack">
              <ReactionForm signedIn={Boolean(user)} team={summary.team} matches={summary.recent} onSend={sendReaction} />
              {outbox.notice && (
                <p role="status" className="muted">
                  {outbox.notice}
                </p>
              )}
              {!user && ready && (
                <button type="button" className="button" onClick={openSignIn}>
                  Sign in to react
                </button>
              )}
            </div>
          </div>
          {user && (
            <AdminResultPanel
              teams={summary.standings.map((r) => r.team).sort((a, b) => a.localeCompare(b, 'en'))}
              focusTeam={summary.team}
              nextMatchday={(summary.recent[0]?.matchday ?? 0) + 1}
            />
          )}
        </>
      )}
    </div>
  );
}
