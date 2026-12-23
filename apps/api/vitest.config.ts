import { defineConfig } from 'vitest/config';

// Route tests build the real Express app, so the env contract must pass. These are fake,
// non-secret values set BEFORE src/config/env.ts loads apps/api/.env (set values win there),
// so a developer's real .env is never used by the tests. No test reaches MongoDB, Postgres,
// Firebase, Pusher or Cloudinary: every request below is rejected before any network call.
export default defineConfig({
  test: {
    env: {
      PORT: '5999', // unused: the tests listen on a random free port
      CLIENT_ORIGIN: 'http://localhost:5173',
      MONGODB_URI: 'mongodb://127.0.0.1:1/s3t_pulse_test',
      GOOGLE_APPLICATION_CREDENTIALS: './src/__tests__/fixtures/fake-firebase-credentials.json',
      PUSHER_APP_ID: 'test',
      PUSHER_KEY: 'test',
      PUSHER_SECRET: 'test',
      PUSHER_CLUSTER: 'ap1',
      CLOUDINARY_CLOUD_NAME: 'test',
      CLOUDINARY_API_KEY: 'test',
      CLOUDINARY_API_SECRET: 'test',
      // Port 1: nothing listens, so a test that reached Postgres would fail fast instead of hanging.
      // TEST_DATABASE_URL (a throwaway, migrated Postgres) turns on rbacAudit.int.test.ts.
      // No user:password in the fake URL: credentialed DB URLs are what the secret scanner (rightly) flags.
      DATABASE_URL: process.env['TEST_DATABASE_URL'] ?? 'postgresql://127.0.0.1:1/s3t_pulse_test',
      ADMIN_UIDS: 'test-admin',
    },
  },
});
