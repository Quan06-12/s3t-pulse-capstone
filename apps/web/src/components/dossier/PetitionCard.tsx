import { useRef, useState } from 'react';
import { ApiError } from '../../lib/http';
import { signDossier } from '../../lib/dossierApi';
import { getIdToken } from '../../lib/firebase';
import { useAuth } from '../../state/authContext';
import { useUiDispatch } from '../../state/uiContext';

type Status = { kind: 'idle' } | { kind: 'sending' } | { kind: 'done'; already: boolean } | { kind: 'error'; message: string };

interface PetitionCardProps {
  slug: string;
  onCountChange: (count: number) => void;
}

// Sign the petition for one dossier. The request id is created on the first click and kept until
// the server answers, so "Try again" after a network error resends the SAME id: the API then
// recognises it instead of counting a second signature.
export function PetitionCard({ slug, onCountChange }: PetitionCardProps) {
  const { ready, loading, user, signOut, openSignIn } = useAuth();
  const dispatch = useUiDispatch();
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const pendingId = useRef<string | null>(null);

  async function sign() {
    pendingId.current ??= crypto.randomUUID();
    setStatus({ kind: 'sending' });
    try {
      const token = await getIdToken();
      if (!token) {
        openSignIn();
        setStatus({ kind: 'idle' });
        return;
      }
      const result = await signDossier(slug, pendingId.current, token);
      pendingId.current = null; // answered: the next click is a new request
      onCountChange(result.signatureCount);
      setStatus({ kind: 'done', already: result.alreadySigned });
      dispatch({
        type: 'announce',
        message: result.alreadySigned ? 'You have already signed this petition' : 'Thank you, your signature was added',
      });
    } catch (err) {
      // 4xx answers are final, so forget the id; network/5xx errors keep it for the retry.
      if (err instanceof ApiError && err.status < 500) pendingId.current = null;
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : 'Could not sign' });
    }
  }

  if (!ready) {
    return (
      <section className="petition" aria-labelledby="petition-title">
        <h2 id="petition-title">Petition</h2>
        <p>Signing is unavailable: Firebase is not configured for this build.</p>
      </section>
    );
  }

  return (
    <section className="petition" aria-labelledby="petition-title">
      <h2 id="petition-title">Petition</h2>
      {loading ? (
        <p>Checking your sign-in…</p>
      ) : !user ? (
        <>
          <p>Sign in to add your name. One signature per account.</p>
          <button type="button" className="button" onClick={openSignIn}>
            Sign in to sign
          </button>
        </>
      ) : (
        <>
          <p>
            Signed in as <strong>{user.username}</strong>.{' '}
            <button type="button" className="ghost-button" onClick={() => void signOut()}>
              Sign out
            </button>
          </p>
          {status.kind === 'done' ? (
            <p role="status" className="petition__done">
              {status.already ? 'You have already signed this petition.' : 'Thank you, your signature was added.'}
            </p>
          ) : (
            <button type="button" className="button" onClick={() => void sign()} disabled={status.kind === 'sending'}>
              {status.kind === 'sending' ? 'Signing…' : status.kind === 'error' ? 'Try again' : 'Sign the petition'}
            </button>
          )}
          {status.kind === 'error' && (
            <p role="alert" className="form-error">
              Could not sign: {status.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}