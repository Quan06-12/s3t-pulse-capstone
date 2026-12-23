import { describe, expect, it } from 'vitest';
import { coverDisplayUrl } from '../lib/cloudinaryUpload';
import { MAX_BYTES, checkFile, checkFileContent, sniffImageBytes } from '../lib/uploadGuard';

const file = (type: string, size: number) => new File([new Uint8Array(size)], 'x', { type });

describe('upload guard', () => {
  it('accepts a small JPEG', () => {
    expect(checkFile(file('image/jpeg', 10))).toBeNull();
  });

  it('rejects other types, empty files and files over 5 MB', () => {
    expect(checkFile(file('image/gif', 10))).toBe('Only JPEG, PNG or WebP images');
    expect(checkFile(file('image/png', 0))).toBe('Choose an image to upload');
    expect(checkFile(file('image/png', MAX_BYTES + 1))).toBe('Image must be 5 MB or smaller');
  });
});

describe('magic-byte sniffing (Bonus A4)', () => {
  const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0, 1];
  const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d];
  const WEBP = [0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x45, 0x42, 0x50];
  const EXE = [0x4d, 0x5a, 0x90, 0, 3, 0, 0, 0, 4, 0, 0, 0];
  const named = (bytes: number[], type: string) => new File([new Uint8Array(bytes)], 'cover', { type });

  it('detects the real type from the first bytes', () => {
    expect(sniffImageBytes(new Uint8Array(JPEG))).toBe('image/jpeg');
    expect(sniffImageBytes(new Uint8Array(PNG))).toBe('image/png');
    expect(sniffImageBytes(new Uint8Array(WEBP))).toBe('image/webp');
    expect(sniffImageBytes(new Uint8Array(EXE))).toBeNull();
  });

  it('rejects a renamed executable and a PNG that claims to be a JPEG', async () => {
    expect(await checkFileContent(named(JPEG, 'image/jpeg'))).toBeNull();
    expect(await checkFileContent(named(EXE, 'image/jpeg'))).toMatch(/not a real JPEG/);
    expect(await checkFileContent(named(PNG, 'image/jpeg'))).toMatch(/really PNG/);
  });
});

describe('coverDisplayUrl', () => {
  it('adds a Cloudinary resize + auto format transformation', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/s3t-pulse/dossiers/case-001/a.jpg';
    expect(coverDisplayUrl(url)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1200/v1/s3t-pulse/dossiers/case-001/a.jpg',
    );
  });
});