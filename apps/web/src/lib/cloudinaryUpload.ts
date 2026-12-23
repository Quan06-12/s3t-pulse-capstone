import { z } from 'zod';

// Signed fields returned by POST /api/dossiers/:id/cover/sign. Sent back to Cloudinary unchanged.
export const SignedUploadSchema = z.object({
  uploadUrl: z.url(),
  fields: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
  expiresAt: z.iso.datetime(),
});

export type SignedUpload = z.infer<typeof SignedUploadSchema>;

const UploadResultSchema = z.object({ secure_url: z.url() });

// Direct browser -> Cloudinary upload. XMLHttpRequest instead of fetch because it reports upload
// progress; the AbortSignal cancels it. The file never passes through our API.
export function uploadToCloudinary(
  file: File,
  signed: SignedUpload,
  onProgress: (percent: number) => void,
  signal: AbortSignal,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    for (const [key, value] of Object.entries(signed.fields)) body.append(key, String(value));
    body.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', signed.uploadUrl);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Cloudinary rejected the upload (HTTP ${xhr.status})`));
        return;
      }
      const parsed = UploadResultSchema.safeParse(JSON.parse(xhr.responseText || 'null'));
      if (parsed.success) resolve(parsed.data.secure_url);
      else reject(new Error('Unexpected response from Cloudinary'));
    };
    xhr.onerror = () => reject(new Error('Network error during upload'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(body);
  });
}

// Smaller, modern-format delivery for display: Cloudinary transforms on the fly (f_auto, q_auto, width).
export function coverDisplayUrl(url: string, width = 1200): string {
  return url.replace('/image/upload/', `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
}