// Bonus A4: magic-byte sniffing. A file's real type comes from its first bytes, never from its
// name or the client-provided MIME type, which an attacker controls.
export type SniffedImage = 'image/jpeg' | 'image/png' | 'image/webp';

const startsWith = (bytes: Uint8Array, sig: readonly number[], offset = 0) =>
  bytes.length >= offset + sig.length && sig.every((b, i) => bytes[offset + i] === b);

/** Returns the image type the bytes really are, or null for anything else (executables, HTML, SVG...). */
export function sniffImage(bytes: Uint8Array): SniffedImage | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  // RIFF....WEBP
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

// Reads at most n bytes, then cancels the stream: a CDN that ignores Range does not make us download 5 MB.
async function readHead(res: Response, n: number): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array(await res.arrayBuffer()).slice(0, n);
  const reader = res.body.getReader();
  const out = new Uint8Array(n);
  let got = 0;
  while (got < n) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    const take = value.subarray(0, n - got);
    out.set(take, got);
    got += take.length;
  }
  await reader.cancel().catch(() => {});
  return out.subarray(0, got);
}

const TYPE_BY_EXT: Record<string, SniffedImage> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

/**
 * Reads only the first 16 bytes of an uploaded cover (HTTP Range) and checks that they match the
 * extension in its URL. Cloudinary already refused other formats at upload time (signed
 * allowed_formats); this is the server-side second check before the URL is saved on a dossier.
 */
export async function verifyRemoteImage(url: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: true } | { ok: false; reason: string }> {
  const ext = /\.([a-z]+)$/i.exec(new URL(url).pathname)?.[1]?.toLowerCase() ?? '';
  const expected = TYPE_BY_EXT[ext];
  if (!expected) return { ok: false, reason: 'unsupported file extension' };

  let res: Response;
  try {
    res = await fetchImpl(url, { headers: { Range: 'bytes=0-15' }, signal: AbortSignal.timeout(5000), redirect: 'error' });
  } catch {
    return { ok: false, reason: 'the uploaded image could not be read' };
  }
  if (!res.ok) return { ok: false, reason: `the uploaded image could not be read (HTTP ${res.status})` };
  const head = await readHead(res, 16);
  const actual = sniffImage(head);
  if (actual === null) return { ok: false, reason: 'the file is not a JPEG, PNG or WebP image' };
  if (actual !== expected) return { ok: false, reason: `the file is ${actual}, not ${expected}` };
  return { ok: true };
}
