import Pusher from 'pusher';
import { env } from '../config/env.js';

// Server-side Pusher client. PUSHER_SECRET stays in apps/api/.env; the browser only gets the key.
export const pusher = new Pusher({
  appId: env.PUSHER_APP_ID,
  key: env.PUSHER_KEY,
  secret: env.PUSHER_SECRET,
  cluster: env.PUSHER_CLUSTER,
  useTLS: true,
});
