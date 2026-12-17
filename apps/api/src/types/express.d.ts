import type { DecodedIdToken } from 'firebase-admin/auth';

// Adds the verified Firebase user to Express requests (set by verifyFirebaseToken).
declare global {
  namespace Express {
    interface Request {
      user?: DecodedIdToken;
    }
  }
}

export {};