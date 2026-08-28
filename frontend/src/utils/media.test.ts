import { describe, expect, it } from 'vitest';
import { mediaDetailPath } from './media';

describe('mediaDetailPath', () => {
  it('prefers the stable title slug', () => {
    expect(mediaDetailPath({ id: 'cm123', slug: 'the-price-of-salt' })).toBe('/media/the-price-of-salt');
  });

  it('keeps ID compatibility while older payloads are cached', () => {
    expect(mediaDetailPath({ id: 'cm123' })).toBe('/media/cm123');
  });
});
