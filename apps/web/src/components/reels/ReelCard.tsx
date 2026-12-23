import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion';
import type { Reel } from '../../lib/reelsApi';
import { RecoilTelemetryHud } from './RecoilTelemetryHud';

// One full-height reel: plays when at least 75% visible and pauses when scrolled away.
// With "reduce motion" on, nothing autoplays: the viewer starts each clip with the Play button.
export function ReelCard({ reel }: { reel: Reel }) {
  const cardRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const reduceMotion = usePrefersReducedMotion();

  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const video = videoRef.current;
        if (!video || !entry) return;
        if (entry.isIntersecting && !reduceMotion) {
          // play() can be refused (autoplay policy, unloaded source): keep the UI in sync either way.
          video.play().then(
            () => setPlaying(true),
            () => setPlaying(false),
          );
        } else if (!entry.isIntersecting) {
          video.pause();
          setPlaying(false);
        }
      },
      { threshold: 0.75 },
    );
    observer.observe(card);
    return () => observer.disconnect();
  }, [reduceMotion]);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(
        () => setPlaying(true),
        () => setPlaying(false),
      );
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  const { fps, verticalRecoilDeg, syncOffsetMs } = reel.telemetry;
  const ticker = `${fps} FPS • Vertical recoil ${verticalRecoilDeg}° • Sync ${syncOffsetMs} ms • ${reel.stage} • #JusticeForHimassTanVuu •`;

  return (
    <article ref={cardRef} className="reel" aria-labelledby={`reel-${reel.slug}`}>
      {/* Handcam clips carry no speech; the HUD and title below give the same information as text. */}
      <video ref={videoRef} className="reel__video" src={reel.videoUrl} muted={muted} loop playsInline preload="metadata" />

      <RecoilTelemetryHud telemetry={reel.telemetry} zone={reel.zone} />

      <div className="reel__overlay">
        <div className="reel__meta">
          <p className="reel__tags">
            <span className="reel__tag">{reel.playerTag}</span> <span className="reel__tag">{reel.stage}</span>
          </p>
          <h2 id={`reel-${reel.slug}`}>{reel.title}</h2>
          <div className="ticker" aria-hidden="true">
            <div className="ticker__track">
              <span>{ticker}</span>
              <span>{ticker}</span>
            </div>
          </div>
        </div>

        <div className="reel__actions">
          <button type="button" className="reel__button" onClick={togglePlay}>
            {playing ? 'Pause' : 'Play'}
            <span className="visually-hidden"> {reel.title}</span>
          </button>
          <button type="button" className="reel__button" aria-pressed={muted} onClick={() => setMuted((m) => !m)}>
            Mute
          </button>
        </div>
      </div>
    </article>
  );
}