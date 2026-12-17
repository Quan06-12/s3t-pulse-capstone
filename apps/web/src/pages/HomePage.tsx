import { Link } from 'react-router';
import { usePageTitle } from '../hooks/usePageTitle';

// Landing page: the two storylines of S3T Pulse (slide 40) and where to find them.
export default function HomePage() {
  usePageTitle('Home');
  return (
    <>
      <h1 className="page-title">S3T Pulse</h1>
      <p className="lead">One verified hub for two live stories: community evidence and a football crisis in real time.</p>
      <div className="cards">
        <section className="card" aria-labelledby="track-a">
          <p className="eyebrow">Track A</p>
          <h2 id="track-a">#JusticeForHimassTanVuu</h2>
          <p>Handcam POV evidence reels, verified dossiers and a live petition counter.</p>
          <p className="actions">
            <Link className="button" to="/reels">
              Watch evidence reels
            </Link>
            <Link className="button button--ghost" to="/dossier/case-001">
              Open the case dossier
            </Link>
          </p>
        </section>
        <section className="card" aria-labelledby="track-b">
          <p className="eyebrow">Track B</p>
          <h2 id="track-b">Man Dan FC crisis tracker</h2>
          <p>Live losing streak, the gap to 2nd from bottom and fan reactions after every match.</p>
          <p className="actions">
            <Link className="button" to="/tracker">
              Open the tracker
            </Link>
          </p>
        </section>
      </div>
    </>
  );
}
