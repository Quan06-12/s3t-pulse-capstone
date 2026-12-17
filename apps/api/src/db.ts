import mongoose from 'mongoose';
import { env } from './config/env.js';

// Mongoose 9: Mongoose 8 pins the MongoDB driver to 6.x, which has critical advisories
// (GHSA-qmhq-mh7j-xr7c SRV redirect, GHSA-77w5-j825-v4qm reply leak); only driver 7.9+ fixes them
// (Lab 6 AI_FAILURE_AUDIT AUD-18).
// Promise-based connect, no legacy flags, no callbacks. One shared connection for the whole app.
export async function connectDb(): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('disconnected', () => console.warn('[mongo] disconnected'));
  mongoose.connection.on('reconnected', () => console.log('[mongo] reconnected'));

  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
  console.log(`[mongo] connected to "${mongoose.connection.name}" (Mongoose ${mongoose.version})`);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}