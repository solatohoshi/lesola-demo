import { describe, expect, it } from 'vitest';
import { sanitizeRichHtml } from './rich-content';

describe('rich content sanitization', () => {
  it('preserves editor text color and font choices only', () => {
    const html = sanitizeRichHtml(
      '<p><span style="color: rgb(169, 40, 64); font-family: Georgia, serif; font-size: 72px; background-image: url(https://example.test/tracker)" onclick="alert(1)">Styled text</span></p>',
    );

    expect(html).toContain('color: rgb(169, 40, 64)');
    expect(html).toContain('font-family: Georgia, serif');
    expect(html).not.toContain('font-size');
    expect(html).not.toContain('background-image');
    expect(html).not.toContain('onclick');
  });
});
