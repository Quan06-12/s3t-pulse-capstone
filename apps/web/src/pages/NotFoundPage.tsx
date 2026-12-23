import { Link } from 'react-router';
import { usePageTitle } from '../hooks/usePageTitle';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <>
      <h1 className="page-title">Page not found</h1>
      <p>There is nothing at this address.</p>
      <p>
        <Link to="/" className="target">
          Back to the home page
        </Link>
      </p>
    </>
  );
}
