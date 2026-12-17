import { Link, useParams } from 'react-router';
import { usePageTitle } from '../hooks/usePageTitle';
import { DossierIdSchema } from '../lib/dossierId';

// Dynamic dossier route (/dossier/:id, Lab 4). The id is validated before any request; the
// evidence list, verification and petition are loaded from the API in milestone M2.
export default function DossierPage() {
  const parsed = DossierIdSchema.safeParse(useParams()['id']);
  usePageTitle(parsed.success ? `Dossier ${parsed.data}` : 'Dossier not found');

  if (!parsed.success) {
    return (
      <>
        <h1 className="page-title">Dossier not found</h1>
        <p role="alert">That dossier link is not valid.</p>
        <p>
          <Link to="/">Back to the home page</Link>
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="page-title">Dossier {parsed.data}</h1>
      <p className="lead">Verified evidence, timeline and petition for this case. Coming in milestone M2.</p>
    </>
  );
}
