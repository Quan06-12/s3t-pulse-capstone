import type { Auth } from 'firebase/auth';

// Modular Firebase SDK (ported from Lab 6 HW3): named imports only, no firebase/compat.
// VITE_* values are public by design; the real protection is the API's ID token check.
//
// M4 (performance): Firebase is ~120 kB of JavaScript, so it is NOT in the first bundle. It is
// downloaded on demand (dynamic import) the first time auth is needed: on idle after the first
// paint to restore a session, or at once when someone signs in or a request needs a token.
const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

// Lets the UI show a clear message instead of crashing when .env.local is empty.
export const firebaseReady = Boolean(config.apiKey && config.authDomain && config.projectId);

export type AuthSdk = typeof import('firebase/auth');
export interface FirebaseAuth {
  auth: Auth;
  sdk: AuthSdk;
}

let loading: Promise<FirebaseAuth | null> | null = null;

/** One shared Auth instance for the whole app; null when Firebase is not configured. */
export function loadAuth(): Promise<FirebaseAuth | null> {
  if (!firebaseReady) return Promise.resolve(null);
  // initializeAuth instead of getAuth: getAuth also installs the popup/redirect resolver, which
  // injects https://apis.google.com/js/api.js. This app only uses email + password, so that
  // script is dead weight and the strict CSP (script-src 'self') rightly blocks it, which logged a
  // console error and cost Lighthouse Best Practices points. Persistence order matches getAuth.
  loading ??= Promise.all([import('firebase/app'), import('firebase/auth')]).then(([appSdk, sdk]) => ({
    auth: sdk.initializeAuth(appSdk.initializeApp(config), {
      persistence: [sdk.indexedDBLocalPersistence, sdk.browserLocalPersistence, sdk.browserSessionPersistence],
    }),
    sdk,
  }));
  return loading;
}

// Fresh ID token for "Authorization: Bearer ..." (the SDK refreshes it when it is close to expiry).
export async function getIdToken(): Promise<string | null> {
  const fb = await loadAuth();
  const user = fb?.auth.currentUser;
  return user ? user.getIdToken() : null;
}
