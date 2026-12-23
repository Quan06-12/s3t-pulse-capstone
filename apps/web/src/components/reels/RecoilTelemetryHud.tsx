import { badgeState, calcZoneDelta } from '../../lib/telemetry';
import type { Reel } from '../../lib/reelsApi';

// Derived telemetry overlay: every value is computed during render, nothing is copied into state.
export function RecoilTelemetryHud({ telemetry, zone }: Pick<Reel, 'telemetry' | 'zone'>) {
  const { fps, verticalRecoilDeg, syncOffsetMs } = telemetry;
  const delta = calcZoneDelta(verticalRecoilDeg, zone);
  const state = badgeState(fps);

  return (
    <section className="hud" aria-label="Recoil telemetry">
      {/* Text label + colour, so the state is never conveyed by colour alone */}
      <span className="hud__badge" data-state={state}>
        {state}
      </span>
      <dl className="hud__metrics">
        <div>
          <dt>fps</dt>
          <dd>{fps.toFixed(1)}</dd>
        </div>
        <div>
          <dt>recoil</dt>
          <dd>{verticalRecoilDeg.toFixed(1)}°</dd>
        </div>
        <div>
          <dt>sync</dt>
          <dd>{syncOffsetMs} ms</dd>
        </div>
        <div>
          <dt>{zone} Δ</dt>
          <dd>
            {delta > 0 ? '+' : ''}
            {delta}°
          </dd>
        </div>
      </dl>
    </section>
  );
}