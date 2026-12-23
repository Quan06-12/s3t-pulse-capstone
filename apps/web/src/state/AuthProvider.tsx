import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import { AuthDialog } from '../components/auth/AuthDialog';
import type { SignInInput, SignUpInput } from '../lib/authSchemas';
import { firebaseReady, loadAuth } from '../lib/firebase';
import { AuthContext, type AuthUser, type AuthValue } from './authContext';

function toAuthUser(user: User, fallbackName?: string): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    username: user.displayName ?? fallbackName ?? user.email?.split('@')[0] ?? 'anonymous',
  };
}

// Runs fn when the browser is idle (after the first paint), so restoring a session never competes
// with the page's own loading. Safari has no requestIdleCallback: a short timeout stands in.
function whenIdle(fn: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(fn, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(fn, 200);
  return () => window.clearTimeout(id);
}

async function requireAuth() {
  const fb = await loadAuth();
  if (!fb) throw new Error('Firebase is not configured (.env.local)');
  return fb;
}

// One auth subscription for the whole app, plus the one shared sign-in dialog.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Starts true only when Firebase is configured; otherwise there is nothing to wait for.
  const [loading, setLoading] = useState<boolean>(firebaseReady);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Subscribe ONCE on mount (Firebase itself is fetched on idle), unsubscribe on unmount.
  useEffect(() => {
    if (!firebaseReady) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;
    const cancelIdle = whenIdle(() => {
      void loadAuth().then((fb) => {
        if (!fb || cancelled) return;
        unsubscribe = fb.sdk.onAuthStateChanged(fb.auth, (firebaseUser) => {
          setUser(firebaseUser ? toAuthUser(firebaseUser) : null);
          setLoading(false);
        });
      });
    });
    return () => {
      cancelled = true;
      cancelIdle();
      unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async ({ email, password }: SignInInput) => {
    const { auth, sdk } = await requireAuth();
    await sdk.signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(async ({ email, password, username }: SignUpInput) => {
    const { auth, sdk } = await requireAuth();
    const cred = await sdk.createUserWithEmailAndPassword(auth, email, password);
    await sdk.updateProfile(cred.user, { displayName: username });
    // onAuthStateChanged fired before displayName was set, so update state once here.
    setUser(toAuthUser(cred.user, username));
  }, []);

  const signOut = useCallback(async () => {
    const fb = await loadAuth();
    if (fb) await fb.sdk.signOut(fb.auth);
  }, []);

  const openSignIn = useCallback(() => setDialogOpen(true), []);

  const value = useMemo<AuthValue>(
    () => ({ ready: firebaseReady, loading, user, signIn, signUp, signOut, openSignIn }),
    [loading, user, signIn, signUp, signOut, openSignIn],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <AuthDialog open={dialogOpen} onClose={() => setDialogOpen(false)} onSignIn={signIn} onSignUp={signUp} />
    </AuthContext.Provider>
  );
}
