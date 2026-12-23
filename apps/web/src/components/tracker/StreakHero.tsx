import { gapToSecondFromBottom, ordinal, positionChange, streakHeadline } from '../../lib/trackerText';
import type { TrackerSummary } from '../../lib/trackerSchemas';

interface StreakHeroProps {
  summary: TrackerSummary;
  announcement: string;
}

// Crisis header: the losing-streak counter and the 2nd-from-bottom position, as text first
// (screen readers and Lighthouse read it), with colour only as a secondary cue.
export function StreakHero({ summary, announcement }: StreakHeroProps) {
  const crisis = summary.currentLosingStreak >= 3;
  const delta = summary.positionDelta;

  return (
    <section className="hero" aria-labelledby="streak-title">
      <div className={`hero__card${crisis ? ' hero__card--crisis' : ''}`}>
        <h2 id="streak-title" className="hero__label">
          Current losing streak
        </h2>
        <p className="hero__value" data-testid="streak-count">
          {summary.currentLosingStreak}
        </p>
        <p className="hero__caption">{streakHeadline(summary.currentLosingStreak)}</p>
        <p className="muted">Longest this season: {summary.longestLosingStreak}</p>
      </div>

      <div className={`hero__card${summary.isSecondFromBottom ? ' hero__card--crisis' : ''}`}>
        <h2 className="hero__label">League position</h2>
        <p className="hero__value" data-testid="position">
          {ordinal(summary.position)}
        </p>
        <p className="hero__caption" data-testid="position-change">
          <span aria-hidden="true">{delta > 0 ? '▲ ' : delta < 0 ? '▼ ' : '• '}</span>
          {positionChange(delta, summary.previousPosition)}
        </p>
        <p className="muted" data-testid="relegation-gap">
          {gapToSecondFromBottom(summary)}
        </p>
      </div>

      {/* Announces live result updates (not the first load) without moving focus. */}
      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
    </section>
  );
}
