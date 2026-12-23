import { existsSync } from 'node:fs';
import { z } from 'zod';

// Local development reads apps/api/.env; on the host (Render) the same names come from the
// dashboard, so a missing .env file is fine. Values already set in the environment win.
if (existsSync('.env')) process.loadEnvFile('.env');

const csv = (v: string) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

// Server env contract: validated once at startup so a missing or malformed value
// stops the process with a clear message instead of failing later inside a request.
const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5003),
  // Comma-separated allowlist, e.g. "http://localhost:5173,https://s3t-pulse.vercel.app"
  CLIENT_ORIGIN: z
    .string()
    .min(1)
    .transform((v) => csv(v).map((o) => o.replace(/\/+$/, '')))
    .pipe(z.array(z.url()).min(1)),
  MONGODB_URI: z
    .string()
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  GOOGLE_APPLICATION_CREDENTIALS: z
    .string()
    .min(1)
    .refine((p) => existsSync(p), 'service-account file not found at this path'),
  PUSHER_APP_ID: z.string().min(1),
  PUSHER_KEY: z.string().min(1),
  PUSHER_SECRET: z.string().min(1),
  PUSHER_CLUSTER: z.string().min(1),
  // Cloudinary: the secret only signs upload parameters here; files go browser -> Cloudinary.
  CLOUDINARY_CLOUD_NAME: z.string().regex(/^[a-z0-9_-]+$/i, 'letters, digits, - and _ only'),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  // Neon Postgres, POOLED url (host contains -pooler): users, roles and the moderation audit log.
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'must start with postgresql://'),
  // Optional: Sentry project DSN for the API (M4). Unset = no error reporting.
  SENTRY_DSN: z
    .union([z.url(), z.literal('')])
    .optional()
    .transform((v) => v || undefined),
  // Firebase uids that `npm run db:seed` grants the admin role. The API itself checks roles in Postgres.
  ADMIN_UIDS: z.string().min(1).transform(csv).pipe(z.array(z.string().min(1)).min(1)),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (parsed.success) return parsed.data;

  // Print variable names and reasons only, never the values (they may be secrets).
  console.error('[env] Invalid server configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = loadEnv();