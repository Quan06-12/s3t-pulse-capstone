import { createApp } from './app.js';
import { startChangeStreams, stopChangeStreams } from './changeStream.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './db.js';
import { flushMonitoring, initMonitoring } from './lib/monitoring.js';
import { prisma } from './lib/prisma.js';

// Entry point: connect to MongoDB first, start the tracker Change Streams, then accept HTTP traffic.
// Startup failures log name + message only (rule W11): the raw driver error carries hostnames,
// topology and stack traces that do not belong in logs.
initMonitoring(env.SENTRY_DSN, process.env['NODE_ENV'] ?? 'development');

try {
  await connectDb();
} catch (err) {
  const e = err instanceof Error ? err : new Error(String(err));
  console.error(`[mongo] could not connect: ${e.name}: ${e.message}`);
  process.exit(1);
}
startChangeStreams();

const server = createApp().listen(env.PORT, () => {
  console.log(`S3T Pulse API listening on http://localhost:${env.PORT}`);
  console.log(`[cors] allowlist: ${env.CLIENT_ORIGIN.join(', ')}`);
});

// Graceful shutdown (Ctrl+C or host stop): stop accepting requests, close the streams, then Mongo and Postgres.
async function shutdown(signal: string) {
  console.log(`[server] ${signal} received, shutting down`);
  server.close();
  await stopChangeStreams();
  await disconnectDb();
  await prisma.$disconnect();
  await flushMonitoring();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));