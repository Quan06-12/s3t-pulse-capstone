import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

// Prisma 7 reads the connection URL here, not in schema.prisma. Migrations use the direct
// (non-pooled) Neon URL; the running API uses the pooled DATABASE_URL (src/lib/prisma.ts).
// `prisma generate` needs no database, so a missing URL only fails migrate commands.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env['DIRECT_URL'] ?? process.env['DATABASE_URL'] ?? '',
  },
});
