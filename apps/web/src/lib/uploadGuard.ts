// Client-side upload guard (first tier of the two-tier check; the API re-validates type and size).
export const MAX_BYTES = 5 * 1024 * 1024;
export const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedType = (typeof ALLOWED_TYPES)[number];

export function isAllowedType(type: string): type is AllowedType {
  return (ALLOWED_TYPES as readonly string[]).includes(type);
}

export function checkFile(file: File | null): string | null {
  if (!file || file.size === 0) return 'Choose an image to upload';
  if (!isAllowedType(file.type)) return 'Only JPEG, PNG or WebP images';
  if (file.size > MAX_BYTES) return 'Image must be 5 MB or smaller';
  return null;
}