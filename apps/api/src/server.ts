import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDb, disconnectDb } from './db.js';

// Entry point: connect to MongoDB first, then accept HTTP traffic.
await connectDb();

const server = createApp().listen(env.PORT, () => {
  console.log(`S3T Pulse API listening on http://localhost:${env.PORT}`);
  console.log(`[cors] allowlist: ${env.CLIENT_ORIGIN.join(', ')}`);
});

// Graceful shutdown (Ctrl+C or host stop): stop accepting requests, then close Mongo.
async function shutdown(signal: string) {
  console.log(`[server] ${signal} received, shutting down`);
  server.close();
  await disconnectDb();
  process.exit(0);
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
