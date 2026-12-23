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
// Bonus A4: magic-byte sniffing. file.type comes from the file name and can be faked (a renamed
// .exe shows up as image/jpeg), so the first bytes decide. The API checks the stored file again.
const SIGNATURES: { type: AllowedType; bytes: readonly number[]; offset?: number; also?: { bytes: readonly number[]; offset: number } }[] = [
  { type: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: 'image/webp', bytes: [0x52, 0x49, 0x46, 0x46], also: { bytes: [0x57, 0x45, 0x42, 0x50], offset: 8 } },
];

const matches = (head: Uint8Array, sig: readonly number[], offset = 0) =>
  head.length >= offset + sig.length && sig.every((b, i) => head[offset + i] === b);

export function sniffImageBytes(head: Uint8Array): AllowedType | null {
  const hit = SIGNATURES.find((s) => matches(head, s.bytes, s.offset) && (!s.also || matches(head, s.also.bytes, s.also.offset)));
  return hit?.type ?? null;
}

/** Reads the first 12 bytes; returns an error message when they are not the image type the file claims. */
export async function checkFileContent(file: File): Promise<string | null> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const actual = sniffImageBytes(head);
  if (!actual) return 'This file is not a real JPEG, PNG or WebP image';
  if (actual !== file.type) return `This file is really ${actual.replace('image/', '').toUpperCase()}, not what its name says`;
  return null;
}
