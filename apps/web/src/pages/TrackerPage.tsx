import { usePageTitle } from '../hooks/usePageTitle';

// Track B: the Man Dan FC crisis tracker (ported from Lab 6 HW3 in milestone M2).
export default function TrackerPage() {
  usePageTitle('Man Dan FC tracker');
  return (
    <>
      <h1 className="page-title">How bad is it for Man Dan FC?</h1>
      <p className="lead">Live losing streak and the 2nd-from-bottom gap. Coming in milestone M2.</p>
    </>
  );
}
