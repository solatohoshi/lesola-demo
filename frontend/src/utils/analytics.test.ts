import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackAnalyticsEvent } from './analytics';

describe('trackAnalyticsEvent', () => {
  afterEach(() => {
    delete window.gtag;
  });

  it('sends defined, non-personal event parameters to gtag', () => {
    const gtag = vi.fn();
    window.gtag = gtag;

    trackAnalyticsEvent('view_item', {
      media_id: 'media-1',
      media_type: 'MOVIE',
      optional_value: undefined,
    });

    expect(gtag).toHaveBeenCalledWith('event', 'view_item', {
      media_id: 'media-1',
      media_type: 'MOVIE',
    });
  });

  it('does nothing before the analytics tag is available', () => {
    expect(() => trackAnalyticsEvent('search', { search_length: 4 })).not.toThrow();
  });
});
