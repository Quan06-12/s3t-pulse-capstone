import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { reportError } from '../../lib/monitoring';

// Error boundary for every page (React Router errorElement): a render crash or a failed lazy chunk
// shows this message inside the shell instead of a blank screen, and the error goes to Sentry.
export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  useEffect(() => {
    if (!notFound) reportError(error, { boundary: 'route' });
  }, [error, notFound]);

  return (
    <section className="panel" role="alert" aria-labelledby="route-error-title">
      <h1 id="route-error-title" className="page-title">
        {notFound ? 'Page not found' : 'Something went wrong on this page'}
      </h1>
      <p className="muted">
        {notFound ? 'This address does not exist.' : 'The error has been reported. Reloading usually fixes a failed download.'}
      </p>
      <p className="actions">
        <button type="button" onClick={() => window.location.reload()}>
          Reload the page
        </button>
        <Link to="/" className="target">
          Back to the home page
        </Link>
      </p>
    </section>
  );
}
