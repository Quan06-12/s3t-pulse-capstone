import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { AuthDialog } from '../components/auth/AuthDialog';
import type { SignInInput, SignUpInput } from '../lib/authSchemas';
import { auth, firebaseReady } from '../lib/firebase';
import { AuthContext, type AuthUser, type AuthValue } from './authContext';

function toAuthUser(user: User, fallbackName?: string): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    username: user.displayName ?? fallbackName ?? user.email?.split('@')[0] ?? 'anonymous',
  };
}

// One auth subscription for the whole app, plus the one shared sign-in dialog.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  // Starts true only when Firebase is configured; otherwise there is nothing to wait for.
  const [loading, setLoading] = useState<boolean>(auth !== null);
  const [dialogOpen, setDialogOpen] = useState(false);

  // Subscribe ONCE on mount, unsubscribe on unmount (HW3 Ex 0.1 fix).
  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser ? toAuthUser(firebaseUser) : null);
      setLoading(false);
    });
  }, []);

  const signIn = useCallback(async ({ email, password }: SignInInput) => {
    if (!auth) throw new Error('Firebase is not configured (.env.local)');
    await signInWithEmailAndPassword(auth, email, password);
  }, []);

  const signUp = useCallback(async ({ email, password, username }: SignUpInput) => {
    if (!auth) throw new Error('Firebase is not configured (.env.local)');
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: username });
    // onAuthStateChanged fired before displayName was set, so update state once here.
    setUser(toAuthUser(cred.user, username));
  }, []);

  const signOut = useCallback(async () => {
    if (auth) await firebaseSignOut(auth);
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