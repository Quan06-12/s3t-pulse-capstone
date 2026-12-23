import { createContext, useContext } from 'react';
import type { SignInInput, SignUpInput } from '../lib/authSchemas';

// Plain, serialisable view of the signed-in user (no Firebase class in React state).
export interface AuthUser {
  uid: string;
  email: string | null;
  username: string;
}

export interface AuthValue {
  /** true when .env.local has the Firebase web config */
  ready: boolean;
  /** true until Firebase reports the first auth state */
  loading: boolean;
  user: AuthUser | null;
  signIn: (input: SignInInput) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signOut: () => Promise<void>;
  /** Opens the shared sign-in dialog (e.g. from the petition card). */
  openSignIn: () => void;
}

export const AuthContext = createContext<AuthValue | null>(null);

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>');
  return value;
}