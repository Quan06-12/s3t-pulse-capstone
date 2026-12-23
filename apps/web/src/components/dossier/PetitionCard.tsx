import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../../lib/http';
import { fetchSignedStatus, signDossier } from '../../lib/dossierApi';
import { getIdToken } from '../../lib/firebase';
import { useAuth, type AuthUser } from '../../state/authContext';
import { useUiDispatch } from '../../state/uiContext';

type Status =
  | { kind: 'checking' }
  | { kind: 'idle' }
  | { kind: 'sending' }
  | { kind: 'done'; already: boolean }
  | { kind: 'error'; message: string };

interface PetitionCardProps {
  slug: string;
  onCountChange: (count: number) => void;
}

// Petition box of one dossier: sign-in prompt for guests, sign controls for signed-in users.
export function PetitionCard({ slug, onCountChange }: PetitionCardProps) {
  const { ready, loading, user, signOut, openSignIn } = useAuth();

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
        // key={uid}: another account gets fresh controls, so no "already signed" state carries over.
        <SignControls key={user.uid} slug={slug} user={user} onSignOut={signOut} onCountChange={onCountChange} />
      )}
    </section>
  );
}

interface SignControlsProps {
  slug: string;
  user: AuthUser;
  onSignOut: () => Promise<void>;
  onCountChange: (count: number) => void;
}

// The request id is created on the first click and kept until the server answers, so "Try again"
// after a network error resends the SAME id: the API recognises it instead of counting twice.
function SignControls({ slug, user, onSignOut, onCountChange }: SignControlsProps) {
  const dispatch = useUiDispatch();
  const [status, setStatus] = useState<Status>({ kind: 'checking' });
  const pendingId = useRef<string | null>(null);

  // On mount, ask the API whether this user already signed, so the page says so right away.
  // A failed check just enables the button: the API still refuses a second signature.
  useEffect(() => {
    const controller = new AbortController();
    getIdToken()
      .then((token) => (token ? fetchSignedStatus(slug, token, controller.signal) : false))
      .then((signed) => {
        if (!controller.signal.aborted) setStatus(signed ? { kind: 'done', already: true } : { kind: 'idle' });
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus({ kind: 'idle' });
      });
    return () => controller.abort();
  }, [slug]);

  async function sign() {
    pendingId.current ??= crypto.randomUUID();
    setStatus({ kind: 'sending' });
    try {
      const token = await getIdToken();
      if (!token) throw new ApiError(401, 'Please sign in again');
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

  return (
    <>
      <p>
        Signed in as <strong>{user.username}</strong>.{' '}
        <button type="button" className="ghost-button" onClick={() => void onSignOut()}>
          Sign out
        </button>
      </p>
      {status.kind === 'checking' ? (
        <p>Checking your signature…</p>
      ) : status.kind === 'done' ? (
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
  );
}