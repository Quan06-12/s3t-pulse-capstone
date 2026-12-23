import { useMemo } from 'react';
import { useSearchParams } from 'react-router';
import { ReelCard } from '../components/reels/ReelCard';
import { usePageTitle } from '../hooks/usePageTitle';
import { useResource } from '../hooks/useResource';
import { PLAYERS, STAGES, fetchReels, parseReelFilters } from '../lib/reelsApi';
import '../styles/reels.css';

// Track A evidence reels: 60 fps handcam clips with the recoil telemetry HUD.
// Filters live in the URL (?player=&stage=), so a filtered view can be shared and survives a reload.
export default function ReelsPage() {
  usePageTitle('Evidence reels');
  const reels = useResource('reels', fetchReels);
  const [params, setParams] = useSearchParams();
  const { player, stage } = parseReelFilters(params);

  // Derived during render, never copied into state.
  const visible = useMemo(
    () => (reels.data ?? []).filter((r) => (!player || r.playerTag === player) && (!stage || r.stage === stage)),
    [reels.data, player, stage],
  );

  function setFilter(key: 'player' | 'stage', value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  }

  return (
    <>
      <h1 className="page-title">Evidence reels</h1>
      <p className="lead">Handcam POV clips with recoil telemetry. Scroll to play the next clip.</p>

      <form className="reel-filters" aria-label="Filter reels" onSubmit={(e) => e.preventDefault()}>
        <label>
          Player
          <select value={player ?? ''} onChange={(e) => setFilter('player', e.target.value)}>
            <option value="">All players</option>
            {PLAYERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          Stage
          <select value={stage ?? ''} onChange={(e) => setFilter('stage', e.target.value)}>
            <option value="">All stages</option>
            {STAGES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </form>

      {reels.status === 'loading' && <p aria-busy="true">Loading evidence reels…</p>}
      {reels.status === 'error' && !reels.data && (
        <>
          <p role="alert">Could not load the reels: {reels.error}</p>
          <button type="button" className="button" onClick={reels.reload}>
            Try again
          </button>
        </>
      )}
      {reels.data && (
        <>
          <p className="reel-count" role="status">
            {visible.length} of {reels.data.length} reels
          </p>
          {visible.length === 0 ? (
            <p>No reels match these filters.</p>
          ) : (
            <div className="reel-feed">
              {visible.map((reel) => (
                <ReelCard key={reel.slug} reel={reel} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}