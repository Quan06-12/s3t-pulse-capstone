import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

// Modular Firebase SDK (ported from Lab 6 HW3): named imports only, no firebase/compat.
// VITE_* values are public by design; the real protection is the API's ID token check.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Lets the UI show a clear message instead of crashing when .env.local is empty.
export const firebaseReady = Boolean(config.apiKey && config.authDomain && config.projectId);

const app: FirebaseApp | null = firebaseReady ? initializeApp(config) : null;

// One shared Auth instance for the whole app (null until .env.local is filled in).
export const auth: Auth | null = app ? getAuth(app) : null;

// Fresh ID token for "Authorization: Bearer ..." (the SDK refreshes it when it is close to expiry).
export async function getIdToken(): Promise<string | null> {
  const user = auth?.currentUser;
  return user ? user.getIdToken() : null;
}