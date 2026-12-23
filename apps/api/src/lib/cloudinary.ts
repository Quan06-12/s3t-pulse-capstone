import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env.js';

// Server-only Cloudinary client (ported from Lab 6 HW1): the API secret never leaves this process.
cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];
export const FORMAT_BY_MIME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as const;

// Cloudinary rejects a signed upload whose timestamp is older than 1 hour.
export const SIGNATURE_TTL_SECONDS = 3600;

// One folder per dossier: s3t-pulse/dossiers/<slug>/<uuid>.<ext>
export const coverFolder = (slug: string) => `s3t-pulse/dossiers/${slug}`;

export { cloudinary };

// True only for an image delivered from OUR cloud, inside THIS dossier's folder, with a one-time
// UUID name and an allowed format. Blocks foreign URLs and covers signed for another dossier.
export function isOwnedCoverUrl(url: string, slug: string): boolean {
  const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(
    `^https://res\\.cloudinary\\.com/${escape(env.CLOUDINARY_CLOUD_NAME)}/image/upload/` +
      `(?:v\\d+/)?${escape(coverFolder(slug))}/[0-9a-f-]{36}\\.(?:jpg|png|webp)$`,
  );
  return pattern.test(url);
}