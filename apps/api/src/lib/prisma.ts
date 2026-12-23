import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.js';
import { PrismaClient } from '../generated/prisma/client.js';

// One Prisma client for the API process. Prisma 7 talks to Postgres through a driver adapter
// (node-postgres here) using the POOLED Neon URL; migrations use DIRECT_URL (prisma.config.ts).
// Nothing connects until the first query, so routes that never touch Postgres work without it.
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
