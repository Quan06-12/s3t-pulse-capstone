import { usePageTitle } from '../hooks/usePageTitle';

// Track A reels. The 60fps Handcam player and the telemetry HUD arrive in milestone M2.
export default function ReelsPage() {
  usePageTitle('Evidence reels');
  return (
    <>
      <h1 className="page-title">Evidence reels</h1>
      <p className="lead">Handcam POV clips with live recoil telemetry. Coming in milestone M2.</p>
    </>
  );
}
