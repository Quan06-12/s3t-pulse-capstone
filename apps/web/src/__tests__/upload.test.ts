import { describe, expect, it } from 'vitest';
import { coverDisplayUrl } from '../lib/cloudinaryUpload';
import { MAX_BYTES, checkFile } from '../lib/uploadGuard';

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

describe('coverDisplayUrl', () => {
  it('adds a Cloudinary resize + auto format transformation', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/s3t-pulse/dossiers/case-001/a.jpg';
    expect(coverDisplayUrl(url)).toBe(
      'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_1200/v1/s3t-pulse/dossiers/case-001/a.jpg',
    );
  });
});