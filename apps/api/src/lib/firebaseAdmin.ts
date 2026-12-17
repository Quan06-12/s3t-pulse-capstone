import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import '../config/env.js'; // ensures GOOGLE_APPLICATION_CREDENTIALS was validated first

// Modular firebase-admin (no namespaced admin.auth()). applicationDefault() reads the
// service-account JSON from GOOGLE_APPLICATION_CREDENTIALS; the file is gitignored.
const app = getApps()[0] ?? initializeApp({ credential: applicationDefault() });

export const adminAuth: Auth = getAuth(app);