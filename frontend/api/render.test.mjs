import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import handler from './render.mjs';

function createResponse() {
  return {
    statusCode: 200,
    headers: new Map(),
    body: '',
    setHeader(name, value) {
      this.headers.set(name.toLowerCase(), value);
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(body) {
      this.body = body;
      return this;
    },
  };
}

describe('public route renderer', () => {
  beforeEach(() => {
    process.env.VITE_API_BASE_URL = 'https://api.example.test';
  });

  afterEach(() => {
    delete process.env.VITE_API_BASE_URL;
    vi.unstubAllGlobals();
  });

  it('returns indexable, substantive media HTML with canonical and social metadata', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      item: {
        id: 'media-1',
        slug: 'tender-orbit',
        type: 'MOVIE',
        title: 'Tender Orbit',
        creator: 'A. Director',
        description: 'A tender sapphic story among the stars.',
        coverImageUrl: 'https://images.example.test/tender-orbit.jpg',
        releaseYear: 2026,
      },
      recommendations: [{ id: 'media-2', slug: 'second-light', type: 'TV', title: 'Second Light', creator: 'B. Creator' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query: { route: 'media', id: 'tender-orbit' } }, response);

    expect(response.statusCode).toBe(200);
    expect(response.headers.get('x-robots-tag')).toBe('index, follow');
    expect(response.body).toContain('<h1>Tender Orbit</h1>');
    expect(response.body).toContain('<link rel="canonical" href="https://sapphiclist.com/media/tender-orbit">');
    expect(response.body).toContain('<meta property="og:image" content="https://images.example.test/tender-orbit.jpg">');
    expect(response.body).toContain('<script type="application/ld+json">');
    expect(response.body).toContain('href="/media/second-light"');
  });

  it('permanently redirects a legacy media ID URL to its stable slug', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      item: { id: 'media-1', slug: 'tender-orbit', type: 'MOVIE', title: 'Tender Orbit' },
      recommendations: [],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query: { route: 'media', id: 'media-1' } }, response);

    expect(response.statusCode).toBe(308);
    expect(response.headers.get('location')).toBe('/media/tender-orbit');
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.body).toBe('');
  });

  it('renders a collection as an indexable article with item paragraphs and media links', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input) => {
      expect(new URL(String(input)).pathname).toBe('/api/discover/collections/tender-beginnings');
      return new Response(JSON.stringify({
        collection: {
          id: 'collection-1',
          slug: 'tender-beginnings',
          title: 'Tender Beginnings',
          description: 'A welcoming path into sapphic stories.',
          updatedAt: '2026-08-26T12:00:00.000Z',
          items: [{
            id: 'collection-item-1',
            note: 'This gentle novel makes an inviting first stop.',
            mediaItem: { id: 'media-1', slug: 'tender-orbit', type: 'BOOK', title: 'Tender Orbit' },
          }],
        },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }));
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query: { route: 'collection', id: 'tender-beginnings' } }, response);

    expect(response.statusCode).toBe(200);
    expect(response.headers.get('x-robots-tag')).toBe('index, follow');
    expect(response.body).toContain('<link rel="canonical" href="https://sapphiclist.com/collections/tender-beginnings">');
    expect(response.body).toContain('<h1>Tender Beginnings</h1>');
    expect(response.body).toContain('This gentle novel makes an inviting first stop.');
    expect(response.body).toContain('href="/media/tender-orbit"');
    expect(response.body).toContain('"@type":"Article"');
  });

  it('renders indexable media-type landing pages with crawlable slug links', async () => {
    const fetchMock = vi.fn(async (input) => {
      const url = new URL(String(input));
      expect(url.pathname).toBe('/api/media');
      expect(url.searchParams.get('type')).toBe('MOVIE');
      return new Response(JSON.stringify({
        items: [{ id: 'media-1', slug: 'tender-orbit', type: 'MOVIE', title: 'Tender Orbit' }],
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    });
    vi.stubGlobal('fetch', fetchMock);
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query: { route: 'movies' } }, response);

    expect(response.statusCode).toBe(200);
    expect(response.headers.get('x-robots-tag')).toBe('index, follow');
    expect(response.body).toContain('<link rel="canonical" href="https://sapphiclist.com/movies">');
    expect(response.body).toContain('<h1>Browse sapphic and lesbian movies.</h1>');
    expect(response.body).toContain('href="/media/tender-orbit"');
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('keeps legal and community routes accessible but out of search results', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input) => {
      const pathname = new URL(String(input)).pathname;
      if (pathname === '/api/forum/categories') {
        return new Response(JSON.stringify({ categories: [{ id: 'group-1', name: 'Readers', description: 'Book discussions.' }] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (pathname === '/api/users/user-1') {
        return new Response(JSON.stringify({ profile: { id: 'user-1', displayName: 'Reader', isPrivate: false, lists: [] } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
    }));

    for (const query of [
      { route: 'terms' },
      { route: 'privacy' },
      { route: 'group', id: 'group-1' },
      { route: 'profile', id: 'user-1' },
    ]) {
      const response = createResponse();
      await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query }, response);

      expect(response.statusCode).toBe(200);
      expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
      expect(response.body).toContain('<meta name="robots" content="noindex, nofollow">');
      expect(response.body).not.toContain('rel="canonical"');
    }
  });

  it('returns a real noindex 404 instead of rendering unrelated content', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'Media item not found' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' },
    })));
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'sapphiclist.com' }, query: { route: 'media', id: 'missing' } }, response);

    expect(response.statusCode).toBe(404);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.body).toContain('<h1>Page not found</h1>');
    expect(response.body).not.toContain('rel="canonical"');
  });

  it('keeps preview deployments out of search results', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [] }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })));
    const response = createResponse();

    await handler({ method: 'GET', headers: { host: 'lesola-git-staging.example.vercel.app' }, query: { route: 'home' } }, response);

    expect(response.statusCode).toBe(200);
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    expect(response.body).toContain('<meta name="robots" content="noindex, nofollow">');
  });

  it('keeps the physical homepage index substantive when Vercel serves it before rewrites', () => {
    const indexHtml = readFileSync(`${process.cwd()}/index.html`, 'utf8');

    expect(indexHtml).toContain('<link rel="canonical" href="https://sapphiclist.com/" />');
    expect(indexHtml).toContain('data-seo-snapshot');
    expect(indexHtml).toContain('<h1>Find sapphic books, ACG, music, movies, and TV.</h1>');
    expect(indexHtml).toContain('<script type="application/ld+json">');
  });
});
