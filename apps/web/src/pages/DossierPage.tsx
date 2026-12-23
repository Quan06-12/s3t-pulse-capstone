import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { PetitionCard } from '../components/dossier/PetitionCard';
import { useResource } from '../hooks/useResource';
import { usePageTitle } from '../hooks/usePageTitle';
import { fetchDossier } from '../lib/dossierApi';
import { DossierIdSchema } from '../lib/dossierId';
import '../styles/dossier.css';

// Dynamic dossier route (/dossier/:id). The id is validated before any request, so a bad id
// never reaches the API. The dossier comes from GET /api/dossiers/:id and is Zod-checked.
export default function DossierPage() {
  const parsed = DossierIdSchema.safeParse(useParams()['id']);
  if (!parsed.success) return <NotFound reason="That dossier link is not valid." />;
  // key={slug}: another dossier gets a fresh component, so no state leaks between cases.
  return <DossierView key={parsed.data} slug={parsed.data} />;
}

function DossierView({ slug }: { slug: string }) {
  const dossier = useResource(`dossier:${slug}`, (signal) => fetchDossier(slug, signal));

  if (dossier.status === 'ready' && dossier.data === null) {
    return <NotFound reason="No dossier exists at this link." />;
  }
  return <DossierBody slug={slug} dossier={dossier} />;
}

type DossierState = ReturnType<typeof useResource<Awaited<ReturnType<typeof fetchDossier>>>>;

function DossierBody({ slug, dossier }: { slug: string; dossier: DossierState }) {
  usePageTitle(dossier.data?.title ?? `Dossier ${slug}`);
  // Count returned by the last successful sign; wins over the loaded value until the next reload.
  const [liveCount, setLiveCount] = useState<number | null>(null);

  if (dossier.status === 'loading') {
    return (
      <section aria-busy="true" aria-labelledby="dossier-title">
        <h1 id="dossier-title" className="page-title">
          Dossier {slug}
        </h1>
        <p className="lead">Loading the dossier…</p>
      </section>
    );
  }

  if (!dossier.data) {
    return (
      <section aria-labelledby="dossier-title">
        <h1 id="dossier-title" className="page-title">
          Dossier {slug}
        </h1>
        <p role="alert">Could not load this dossier: {dossier.error}</p>
        <button type="button" className="button" onClick={dossier.reload}>
          Try again
        </button>
      </section>
    );
  }

  const { title, summary, signatureCount, createdAt } = dossier.data;
  return (
    <article aria-labelledby="dossier-title">
      <p className="eyebrow">Case dossier · {slug}</p>
      <h1 id="dossier-title" className="page-title">
        {title}
      </h1>
      <p className="lead">{summary}</p>
      <dl className="dossier-meta">
        <div>
          <dt>Petition signatures</dt>
          <dd>{(liveCount ?? signatureCount).toLocaleString('en-US')}</dd>
        </div>
        <div>
          <dt>Opened</dt>
          <dd>
            <time dateTime={createdAt}>{new Date(createdAt).toLocaleDateString('en-GB', { dateStyle: 'long' })}</time>
          </dd>
        </div>
      </dl>
      <PetitionCard slug={slug} onCountChange={setLiveCount} />
      {dossier.status === 'error' && <p role="status">Showing the last loaded version. Refresh failed: {dossier.error}</p>}
    </article>
  );
}

function NotFound({ reason }: { reason: string }) {
  usePageTitle('Dossier not found');
  return (
    <>
      <h1 className="page-title">Dossier not found</h1>
      <p role="alert">{reason}</p>
      <p>
        <Link to="/">Back to the home page</Link>
      </p>
    </>
  );
}