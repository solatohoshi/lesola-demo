import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { ImageCropDialog } from './features/media/ImageCropDialog';

const fetchMock = vi.fn<typeof fetch>();

const mediaItems = [
  {
    id: 'media-1',
    type: 'BOOK',
    title: 'Tender Orbit',
    creator: 'LESOLA Editorial',
    description: 'A quiet sapphic novel.',
    tags: ['sapphic', 'soft'],
    representationTags: ['lesbian', 'sapphic'],
    toneTags: ['soft'],
    sapphicRelevance: 'central',
    relationshipRole: 'main_romance',
    curationStatus: 'approved',
    curatorNote: 'Approved for central sapphic relationship focus.',
    releaseYear: 2024,
    _count: { ratings: 2, reviews: 1, bookmarks: 4 },
  },
  {
    id: 'media-2',
    type: 'MOVIE',
    title: 'Late Summer',
    creator: 'LESOLA Editorial',
    description: 'A lesbian film classic.',
    tags: ['film'],
    representationTags: ['lesbian', 'sapphic'],
    toneTags: ['historical'],
    sapphicRelevance: 'central',
    relationshipRole: 'main_romance',
    curationStatus: 'approved',
    curatorNote: 'Approved for film discovery.',
    releaseYear: 2020,
    _count: { ratings: 3, reviews: 0, bookmarks: 7 },
  },
  {
    id: 'media-tv',
    type: 'TV',
    title: 'Japanese GL Example',
    originalTitle: '日本語のGL作品',
    creator: null,
    description: 'A Japanese sapphic series.',
    coverImageUrl: 'https://example.com/japanese-gl.jpg',
    tags: ['japanese-drama'],
    representationTags: ['lesbian', 'sapphic'],
    toneTags: ['romance'],
    releaseYear: 2024,
    country: 'Japan',
    completedSeasons: 2,
    prominence: 'Main',
    _count: { ratings: 4, reviews: 1, bookmarks: 8 },
  },
  {
    id: 'media-anime',
    type: 'ANIME',
    title: 'Anime Detail Example',
    creator: 'Example Animation Studio',
    description: 'A sapphic anime example.',
    tags: ['anime', 'yuri'],
    representationTags: ['lesbian', 'sapphic'],
    toneTags: ['romance'],
    releaseYear: 2025,
    country: 'Japan',
    completedSeasons: 1,
    _count: { ratings: 2, reviews: 0, bookmarks: 3 },
  },
];

const newsPost = {
  id: 'news-1',
  slug: 'a-brief-map-of-lesbian-film-classics',
  title: 'A brief map of lesbian film classics',
  summary: 'A guide to a few essential films.',
  body: JSON.stringify({ version: 2, html: '<p>The full article body.</p>' }),
  sourceName: 'LESOLA',
  publishedAt: '2026-06-01T00:00:00.000Z',
};

beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 1024 });
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
  window.history.replaceState({}, '', '/');
  localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input);
    const pathname = new URL(url, 'http://localhost').pathname;

    if (pathname === '/api/media') {
      return jsonResponse({
        items: mediaItems,
        pagination: { page: 1, total: mediaItems.length, totalPages: 1 },
      });
    }

    if (url.endsWith('/api/media/media-1')) {
      const ownReview = {
        id: 'review-own',
        body: 'My review should disappear immediately.',
        createdAt: '2026-06-02T15:30:00.000Z',
        user: { id: 'user-1', displayName: 'Lesola Demo', avatarUrl: 'https://example.com/avatar.jpg' },
      };
      return jsonResponse({
        item: {
          ...mediaItems[0],
          ratings: [{ score: 5 }, { score: 4 }],
          reviews: [
            ownReview,
            {
              id: 'review-1',
              body: 'A small book with a huge emotional aftertaste.',
              createdAt: '2026-06-01T00:00:00.000Z',
              user: { id: 'user-2', displayName: 'Ari', avatarUrl: 'https://example.com/ari.jpg' },
            },
          ],
          ...(localStorage.getItem('lesola_token') ? { viewerRating: { score: 5 }, viewerReview: ownReview } : {}),
        },
      });
    }

    if (url.endsWith('/api/ratings/media-1/review')) {
      return jsonResponse({ ok: true });
    }

    if (url.endsWith('/api/media/media-tv')) {
      return jsonResponse({
        item: {
          ...mediaItems[2],
          whereToWatch: ['gagaoolala::https://www.gagaoolala.com/en/videos/4530/ayaka-is-in-love-with-hiroko-2024'],
          seasons: [
            { id: 'season-1', seasonNumber: 1, episodeCount: 8, episodes: [] },
            { id: 'season-2', seasonNumber: 2, episodeCount: 8, episodes: [] },
          ],
          credits: [
            {
              id: 'credit-1',
              role: 'Actor',
              character: 'Hiroko',
              billingOrder: 0,
              person: { id: 'person-1', name: 'Kanna Mori' },
            },
          ],
          includedInLists: [
            {
              id: 'list-public',
              name: 'Japanese GL Favorites',
              description: 'Community picks for a weekend watchlist.',
              isPublic: true,
              user: { id: 'user-2', displayName: 'Ari' },
              items: [{ mediaItem: mediaItems[2] }],
              _count: { items: 8 },
            },
          ],
        },
        recommendations: [mediaItems[0], mediaItems[1]],
      });
    }

    if (url.endsWith('/api/media/media-anime')) {
      return jsonResponse({
        item: {
          ...mediaItems[3],
          seasons: [{ id: 'anime-season-1', seasonNumber: 1, episodeCount: 12, episodes: [] }],
          credits: [{
            id: 'anime-credit-1',
            role: 'Voice actor',
            character: 'Aya',
            billingOrder: 0,
            person: { id: 'anime-person-1', name: 'Aoi Example', photoUrl: 'https://example.com/aoi.jpg' },
          }],
          mediaPhotos: [{
            id: 'anime-photo-1',
            url: 'https://example.com/anime-banner.jpg',
            caption: 'Anime banner',
            photoType: 'backdrop',
            sortOrder: 0,
          }],
        },
        recommendations: [],
      });
    }

    if (pathname === '/api/lists/list-public') {
      return jsonResponse({
        list: {
          id: 'list-public',
          name: 'Japanese GL Favorites',
          description: 'Community picks for a weekend watchlist.',
          isPublic: true,
          user: { id: 'user-2', displayName: 'Ari' },
          _count: { items: 1 },
          items: [{ id: 'list-item-1', mediaItemId: 'media-tv', note: 'Start here', mediaItem: mediaItems[2] }],
        },
      });
    }

    if (url.endsWith('/api/discover')) {
      return jsonResponse({
        topDiscussions: [],
        trendingReviews: [],
        newFinds: [],
        newsPosts: [newsPost],
        collections: [],
      });
    }

    if (pathname === '/api/news/news-1' || pathname === `/api/news/${newsPost.slug}`) {
      return jsonResponse({ post: newsPost });
    }

    if (url.endsWith('/api/news')) {
      return jsonResponse({ posts: [newsPost] });
    }

    if (url.endsWith('/api/forum/categories')) {
      return jsonResponse({
        categories: [
          {
            id: 'cat-1',
            name: 'Recommendations',
            description: 'Share sapphic media picks.',
            _count: { posts: 1 },
          },
        ],
      });
    }

    if (url.endsWith('/api/forum/posts')) {
      return jsonResponse({
        posts: [
          {
            id: 'post-1',
            title: 'Films where longing says more than dialogue',
            body: 'What made the longing work?',
            createdAt: '2026-06-01T00:00:00.000Z',
            author: { id: 'user-2', displayName: 'River Reader' },
            category: { id: 'cat-1', name: 'Recommendations' },
            _count: { replies: 12 },
          },
        ],
      });
    }

    if (pathname === '/api/forum/posts/post-1') {
      return jsonResponse({
        post: {
          id: 'post-1',
          title: 'Films where longing says more than dialogue',
          body: 'What made the longing work?',
          createdAt: '2026-06-01T00:00:00.000Z',
          author: { id: 'user-2', displayName: 'River Reader' },
          category: { id: 'cat-1', name: 'Recommendations' },
          replies: [],
        },
      });
    }

    if (pathname === '/api/users/user-2') {
      return jsonResponse({
        profile: {
          id: 'user-2',
          displayName: 'River Reader',
          bio: 'Loves thoughtful sapphic stories.',
          avatarUrl: null,
          interests: ['Books', 'Romance'],
          isPrivate: false,
          lists: [],
          activity: { ratings: [], reviews: [] },
          bookmarkCounts: { total: 8, completed: 3, inProgress: 2, planning: 3 },
          bookmarks: [{
            id: 'bookmark-1',
            status: 'COMPLETED',
            mediaItemId: 'media-1',
            updatedAt: '2026-08-12T00:00:00.000Z',
            mediaItem: {
              id: 'media-1',
              type: 'BOOK',
              title: 'A Shared Shelf Book',
              creator: 'Test Author',
              tags: [],
              representationTags: [],
              toneTags: [],
              whereToWatch: [],
            },
          }],
        },
      });
    }

    if (url.endsWith('/api/auth/login')) {
      return jsonResponse({
        user: {
          id: 'user-1',
          email: 'demo@lesola.local',
          displayName: 'Lesola Demo',
          avatarUrl: 'https://example.com/avatar.jpg',
          profileBackgroundUrl: 'https://example.com/profile-background.jpg',
          isProfilePrivate: false,
          showActivity: true,
          role: 'USER',
        },
        token: 'demo-token',
      });
    }

    if (url.endsWith('/api/auth/me')) {
      return jsonResponse({
        user: {
          id: 'user-1',
          email: 'demo@lesola.local',
          displayName: 'Lesola Demo',
          avatarUrl: 'https://example.com/avatar.jpg',
          profileBackgroundUrl: 'https://example.com/profile-background.jpg',
          isProfilePrivate: false,
          showActivity: true,
          role: 'USER',
        },
      });
    }

    if (url.endsWith('/api/bookmarks/me')) {
      return jsonResponse({
        bookmarks: [
          {
            id: 'bookmark-1',
            status: 'COMPLETED',
            mediaItemId: 'media-1',
            mediaItem: mediaItems[0],
            updatedAt: '2026-06-01T00:00:00.000Z',
          },
        ],
      });
    }

    if (pathname === '/api/users/me' && init?.method === 'PATCH') {
      const patch = JSON.parse(String(init.body ?? '{}')) as { isProfilePrivate?: boolean };
      return jsonResponse({
        user: {
          id: 'user-1',
          email: 'demo@lesola.local',
          displayName: 'Lesola Demo',
          avatarUrl: 'https://example.com/avatar.jpg',
          profileBackgroundUrl: 'https://example.com/profile-background.jpg',
          isProfilePrivate: patch.isProfilePrivate ?? false,
          showActivity: true,
          role: 'USER',
        },
      });
    }

    if (url.endsWith('/api/users/me/activity')) {
      return jsonResponse({ ratings: [], reviews: [] });
    }

    if (url.endsWith('/api/notifications/me')) {
      return jsonResponse({ notifications: [], unreadCount: 0 });
    }

    if (url.endsWith('/api/lists/me')) {
      return jsonResponse({ lists: [] });
    }

    if (pathname === '/api/lists' && init?.method === 'POST') {
      const input = JSON.parse(String(init.body ?? '{}')) as { name: string; isPublic: boolean };
      return jsonResponse({ list: { id: 'list-new', ...input, _count: { items: 0 } } }, 201);
    }

    if (url.endsWith('/api/users/me/submissions')) {
      return jsonResponse({ submissions: [] });
    }

    if (url.endsWith('/api/bookmarks')) {
      return jsonResponse({ bookmark: { id: 'bookmark-1' } });
    }

    if (url.endsWith('/api/ratings')) {
      return jsonResponse({ rating: { id: 'rating-1', score: 5 }, review: null });
    }

    return jsonResponse({});
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('LESOLA prototype', () => {
  it('links the site brand home and reveals a back-to-top button after scrolling', async () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    window.history.replaceState({}, '', '/discover');
    const user = userEvent.setup();
    render(<App />);

    const homeLink = screen.getByRole('link', { name: /go to sapphic lists home/i });
    expect(homeLink).toHaveAttribute('href', '/');
    expect(within(homeLink).getByRole('img', { name: 'LESOLA' })).toBeInTheDocument();
    expect(within(homeLink).getByText('Sapphic Lists')).toBeInTheDocument();
    await user.click(homeLink);
    expect(window.location.pathname).toBe('/');
    expect(screen.queryByRole('button', { name: /back to top/i })).not.toBeInTheDocument();

    Object.defineProperty(window, 'scrollY', { configurable: true, value: 700 });
    fireEvent.scroll(window);
    const backToTop = await screen.findByRole('button', { name: /back to top/i });
    await user.click(backToTop);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('uses dedicated URLs for sign in and registration', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('link', { name: /^profile$/i }));
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/login');
    await waitFor(() => {
      expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow');
      expect(document.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: /create account/i }));
    expect(await screen.findByRole('heading', { name: /create your account/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/register');

    await user.click(screen.getByRole('tab', { name: /sign in/i }));
    expect(window.location.pathname).toBe('/login');
  });

  it('accepts eight-character complex passwords while preserving the other registration requirements', async () => {
    window.history.replaceState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    await user.type(await screen.findByRole('textbox', { name: /display name/i }), 'Eight Character');
    await user.type(screen.getByRole('textbox', { name: /^email$/i }), 'eight@example.test');
    const password = screen.getByPlaceholderText('8+ characters, upper/lowercase, number, symbol');

    await user.type(password, 'Aa1aaaaa');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText('Use 8+ characters with uppercase, lowercase, a number, and a symbol.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/api/auth/register'))).toBe(false);

    await user.clear(password);
    await user.type(password, 'Aa1!aaaa');
    await user.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText(/you must agree to the terms of use/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/api/auth/register'))).toBe(false);

    const legalAgreement = screen.getByRole('checkbox', { name: /i agree to the terms of use/i });
    expect(legalAgreement).not.toBeChecked();
    await user.click(legalAgreement);
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      const registrationCall = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/auth/register'));
      expect(registrationCall).toBeDefined();
      expect(JSON.parse(String(registrationCall?.[1]?.body))).toMatchObject({
        email: 'eight@example.test',
        password: 'Aa1!aaaa',
        displayName: 'Eight Character',
        acceptedTerms: true,
      });
    });
  });

  it('offers verification recovery when an account was created but email delivery failed', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/auth/register') {
        return jsonResponse({
          ok: true,
          status: 'verification_required',
          verificationRequired: true,
          emailDeliveryFailed: true,
          message: 'Your account was created, but the verification email could not be sent. Use Resend verification email below to try again.',
        }, 202);
      }
      if (pathname === '/api/auth/resend-verification') return jsonResponse({ ok: true });
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    await user.type(await screen.findByRole('textbox', { name: /display name/i }), 'Email Recovery');
    await user.type(screen.getByRole('textbox', { name: /^email$/i }), 'recovery@example.test');
    await user.type(screen.getByPlaceholderText('8+ characters, upper/lowercase, number, symbol'), 'Register1!');
    await user.click(screen.getByRole('checkbox', { name: /i agree to the terms of use/i }));
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/account was created, but the verification email could not be sent/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /resend verification email/i }));
    expect(await screen.findByText(/a fresh link is on its way/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith('/api/auth/resend-verification'))).toBe(true);
  });

  it('provides routed Terms and Privacy documents from registration', async () => {
    window.history.replaceState({}, '', '/register');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('checkbox', {
      name: /i agree to the terms of use and confirm that i have read the privacy policy/i,
    })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Privacy Policy' }));

    expect(await screen.findByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /important privacy summary/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/privacy');
    expect(document.title).toBe('Privacy Policy | Sapphic Lists');
    await waitFor(() => {
      expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow');
      expect(document.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('link', { name: 'Terms of Use' }));
    expect(await screen.findByRole('heading', { name: 'Terms of Use' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/terms');
    expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow');
    expect(document.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
  });

  it('opens an emailed verification token on its dedicated route', async () => {
    window.history.replaceState({}, '', '/verify-email?token=test-verification-token');
    render(<App />);

    expect(await screen.findByRole('heading', { name: /email verified/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/verify-email');
    expect(window.location.search).toBe('');
  });

  it('loads Browse as the first product page', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { level: 1, name: /find sapphic books/i })).toBeInTheDocument();
    expect((await screen.findAllByText('Tender Orbit')).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /^home$/i })).toHaveClass('active');
    expect(document.title).toBe('Sapphic Books, Movies, TV & More | Sapphic Lists');
    expect(document.querySelector('meta[name="description"]')).toHaveAttribute('content', expect.stringContaining('sapphic and lesbian books'));
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('renders an explicit noindex page for an unknown application route', async () => {
    window.history.replaceState({}, '', '/this-page-does-not-exist');
    render(<App />);

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow');
      expect(document.querySelector('link[rel="canonical"]')).not.toBeInTheDocument();
    });
  });

  it('does not substitute an unrelated catalog item when a media route is missing', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/media/missing-media') return jsonResponse({ error: 'Media item not found' }, 404);
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/media/missing-media');
    render(<App />);

    expect(await screen.findByText('Media item not found')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 1, name: 'Tender Orbit' })).not.toBeInTheDocument();
    await waitFor(() => expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow'));
  });

  it('opens Discover articles on a routed page and loads the article API', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('link', { name: /^discover$/i }));
    expect(await screen.findByText(newsPost.summary)).toBeInTheDocument();
    const articleCardButton = await screen.findByRole('link', { name: /read article: a brief map of lesbian film classics/i });
    expect(articleCardButton).toHaveClass('articleCarouselOpen');
    await user.click(articleCardButton);

    await waitFor(() => expect(window.location.pathname).toBe(`/articles/${newsPost.slug}`));
    expect(await screen.findByRole('heading', { name: newsPost.title })).toBeInTheDocument();
    expect(screen.getByText('The full article body.')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).endsWith(`/api/news/${newsPost.slug}`))).toBe(true);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe(`${newsPost.title} | Sapphic Lists`));
  });

  it('includes collection articles in the latest article carousel using the first item cover', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const collection = {
      id: 'carousel-collection',
      title: 'Fresh Collection Guide',
      slug: 'fresh-collection-guide',
      description: 'A newly published collection article.',
      createdAt: '2026-07-01T00:00:00.000Z',
      updatedAt: '2026-07-02T00:00:00.000Z',
      items: [{ id: 'carousel-collection-item', mediaItem: mediaItems[2] }],
    };
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/discover') {
        return jsonResponse({ topDiscussions: [], trendingReviews: [], newFinds: [], newsPosts: [newsPost], collections: [collection] });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/discover');
    render(<App />);

    const collectionArticleLink = await screen.findByRole('link', { name: `Read article: ${collection.title}` });
    expect(collectionArticleLink).toHaveAttribute('href', `/collections/${collection.slug}`);
    const carousel = collectionArticleLink.closest<HTMLElement>('.articleCarousel')!;
    expect(carousel).toHaveStyle({ backgroundImage: `url(${mediaItems[2].coverImageUrl})` });
    expect(within(carousel).getByText('Latest article · Collection')).toBeInTheDocument();
  });

  it('shows recent community reviews on Discover and opens their media', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/discover') {
        return jsonResponse({
          topDiscussions: [],
          trendingReviews: Array.from({ length: 6 }, (_, index) => ({
            id: `discover-review-${index + 1}`,
            body: index === 0 ? 'Tender, specific, and worth finding.' : `Recent review ${index + 1}`,
            createdAt: `2026-06-0${index + 1}T00:00:00.000Z`,
            user: { id: 'user-2', displayName: 'Ari' },
            likeCount: 2,
            mediaItem: mediaItems[index % mediaItems.length],
          })),
          newFinds: [],
          newsPosts: [newsPost],
          collections: [],
        });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/discover');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Recent reviews' })).toBeInTheDocument();
    expect(document.querySelectorAll('.recentReviewRow')).toHaveLength(5);
    const reviewCard = await screen.findByRole('link', { name: /tender orbit.*tender, specific, and worth finding/i });
    await user.click(reviewCard);

    expect(window.location.pathname).toBe('/media/media-1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Tender Orbit' })).toBeInTheDocument();
  });

  it('previews one editorial collection on Discover and links to the full collection directory', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const collections = [
      {
        id: 'collection-1',
        title: 'Tender Beginnings',
        slug: 'tender-beginnings',
        description: 'Warm places to start.',
        items: [{ id: 'collection-item-1', note: 'This gentle novel makes an inviting first stop.', mediaItem: mediaItems[0] }],
      },
      {
        id: 'collection-2',
        title: 'Queer Screen Favorites',
        slug: 'queer-screen-favorites',
        description: 'Stories for a movie night.',
        items: [{ id: 'collection-item-2', mediaItem: mediaItems[2] }],
      },
    ];
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/discover') {
        return jsonResponse({ topDiscussions: [], trendingReviews: [], newFinds: [], newsPosts: [newsPost], collections });
      }
      if (pathname === '/api/discover/collections/tender-beginnings') {
        return jsonResponse({ collection: collections[0] });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/discover');
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Tender Beginnings' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Queer Screen Favorites' })).not.toBeInTheDocument();

    const directoryLink = screen.getByRole('link', { name: /view all collections/i });
    expect(directoryLink).toHaveAttribute('href', '/collections');
    await user.click(directoryLink);

    expect(window.location.pathname).toBe('/collections');
    expect(await screen.findByRole('heading', { level: 1, name: 'Curated sapphic media collections' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tender Beginnings' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Queer Screen Favorites' })).toBeInTheDocument();
    expect(document.title).toBe('Curated Sapphic Media Collections | Sapphic Lists');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

    const firstCollectionPanel = screen.getByRole('heading', { name: 'Tender Beginnings' }).closest<HTMLElement>('.panel')!;
    await user.click(within(firstCollectionPanel).getByRole('link', { name: /read collection article/i }));

    expect(window.location.pathname).toBe('/collections/tender-beginnings');
    expect(await screen.findByRole('heading', { level: 1, name: 'Tender Beginnings' })).toBeInTheDocument();
    expect(screen.getByText('This gentle novel makes an inviting first stop.')).toBeInTheDocument();
    const collectionItemLink = screen.getByRole('link', { name: 'View Tender Orbit' });
    expect(collectionItemLink).toHaveAttribute('href', '/media/media-1');
    await user.click(collectionItemLink);
    expect(window.location.pathname).toBe('/media/media-1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Tender Orbit' })).toBeInTheDocument();
  });

  it('gives groups and posts unique shareable routes', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('link', { name: /^groups$/i }));
    const groupLink = await screen.findByRole('link', { name: /recommendations/i });
    expect(groupLink).toHaveAttribute('href', '/groups/cat-1');
    await user.click(groupLink);
    expect(window.location.pathname).toBe('/groups/cat-1');
    await waitFor(() => expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow'));

    await user.click(await screen.findByRole('link', { name: /films where longing says more than dialogue/i }));
    expect(window.location.pathname).toBe('/posts/post-1');
    expect(await screen.findByRole('heading', { name: /films where longing says more than dialogue/i })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow'));
  });

  it('lets keyboard users position and resize an image crop precisely', async () => {
    const user = userEvent.setup();
    render(
      <ImageCropDialog
        source="data:image/png;base64,iVBORw0KGgo="
        aspectRatio={1}
        title="Crop test image"
        busy={false}
        onCancel={vi.fn()}
        onApply={vi.fn(async () => undefined)}
      />,
    );

    const widthInput = screen.getByRole('spinbutton', { name: /width/i });
    fireEvent.change(widthInput, { target: { value: '50' } });
    expect(widthInput).toHaveValue(50);

    const frame = screen.getByRole('group', { name: /crop frame position/i });
    frame.focus();
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(screen.getByRole('spinbutton', { name: /left/i })).toHaveValue(1);
    expect(screen.getByRole('spinbutton', { name: /top/i })).toHaveValue(1);

    const resizeHandle = screen.getByRole('slider', { name: /resize crop from bottom right/i });
    resizeHandle.focus();
    await user.keyboard('{ArrowRight}');
    expect(widthInput).toHaveValue(51);

    const scrollableBody = document.querySelector('.imageCropBody');
    expect(scrollableBody).toContainElement(frame);
    expect(scrollableBody).not.toContainElement(screen.getByRole('button', { name: /apply crop/i }));
  });

  it('shows group previews in a ten-card shelf and opens the complete group directory', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const groups = Array.from({ length: 12 }, (_, index) => ({
      id: `group-${index + 1}`,
      name: `Group ${index + 1}`,
      description: `Discussion group ${index + 1}`,
      _count: { posts: index, replies: index * 2, followers: index + 1 },
    }));
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/forum/categories') return jsonResponse({ categories: groups });
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/groups');
    const user = userEvent.setup();
    render(<App />);

    const shelf = await screen.findByRole('region', { name: /groups.*scroll horizontally/i });
    expect(shelf).toHaveClass('groupShelf');
    expect(shelf.querySelectorAll('.categoryCard')).toHaveLength(10);

    const allGroupsLink = within(shelf).getByRole('link', { name: /view all groups/i });
    expect(allGroupsLink).toHaveAttribute('href', '/group/allgroups');
    await user.click(allGroupsLink);

    expect(window.location.pathname).toBe('/group/allgroups');
    expect(await screen.findByRole('heading', { level: 1, name: 'All sapphic community groups' })).toBeInTheDocument();
    expect(document.querySelectorAll('.allGroupsGrid .categoryCard')).toHaveLength(12);
    expect(document.title).toBe('All Sapphic Community Groups | Sapphic Lists');
  });

  it('opens the followed-groups directory from the Groups you follow shelf', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const fallbackFetch = fetchMock.getMockImplementation();
    const groups = Array.from({ length: 4 }, (_, index) => ({
      id: `follow-group-${index + 1}`,
      name: `Follow group ${index + 1}`,
      description: `Discussion group ${index + 1}`,
      _count: { posts: index, replies: index, followers: index + 1 },
    }));
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/forum/categories') return jsonResponse({ categories: groups });
      if (pathname === '/api/forum/groups/follows') return jsonResponse({ groupIds: ['follow-group-1', 'follow-group-3'] });
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    window.history.replaceState({}, '', '/groups');
    const user = userEvent.setup();
    render(<App />);

    const shelf = await screen.findByRole('region', { name: /groups you follow.*scroll horizontally/i });
    const followedGroupsLink = within(shelf).getByRole('link', { name: /view all followed groups/i });
    expect(followedGroupsLink).toHaveAttribute('href', '/group/following');
    await user.click(followedGroupsLink);

    expect(window.location.pathname).toBe('/group/following');
    expect(await screen.findByRole('heading', { level: 1, name: 'Groups you follow' })).toBeInTheDocument();
    expect(document.querySelectorAll('.followedGroupsPage .categoryCard')).toHaveLength(2);
    expect(screen.queryByRole('heading', { name: 'Follow group 2' })).not.toBeInTheDocument();
  });

  it('links a forum post author to their public profile', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/groups/cat-1');
    render(<App />);

    await user.click(await screen.findByRole('link', { name: 'River Reader' }));
    expect(window.location.pathname).toBe('/users/user-2');
    expect(await screen.findByRole('heading', { name: 'River Reader' })).toBeInTheDocument();
  });

  it('shows a first-item list cover and opens the list as a routed media-card page', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/media/media-tv');
    render(<App />);

    const listLink = await screen.findByRole('link', { name: /japanese gl favorites/i });
    expect(within(listLink).getByRole('img', { name: 'Japanese GL Example cover' })).toHaveAttribute('src', 'https://example.com/japanese-gl.jpg');
    expect(listLink).toHaveAttribute('href', '/lists/list-public');
    await user.click(listLink);

    expect(window.location.pathname).toBe('/lists/list-public');
    expect(await screen.findByRole('heading', { level: 1, name: 'Japanese GL Favorites' })).toBeInTheDocument();
    expect(screen.getByText('Start here')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /japanese gl example/i })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a profile list on its routed page and paginates its items', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const listItems = Array.from({ length: 21 }, (_, index) => ({
      id: `profile-list-entry-${index + 1}`,
      mediaItemId: `profile-list-media-${index + 1}`,
      note: null,
      mediaItem: {
        ...mediaItems[0],
        id: `profile-list-media-${index + 1}`,
        title: `Profile list item ${index + 1}`,
      },
    }));
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/lists/me') {
        return jsonResponse({ lists: [{ id: 'profile-list', name: 'Private favorites', isPublic: false, _count: { items: 21 } }] });
      }
      if (pathname === '/api/lists/profile-list') {
        return jsonResponse({
          list: {
            id: 'profile-list',
            name: 'Private favorites',
            description: 'A private collection.',
            isPublic: false,
            user: { id: 'user-1', displayName: 'Lesola Demo' },
            _count: { items: 21 },
            items: listItems,
          },
        });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    localStorage.setItem('lesola_token', 'demo-token');
    window.history.replaceState({}, '', '/me');
    const user = userEvent.setup();
    render(<App />);

    const listLink = await screen.findByRole('link', { name: /private favorites/i });
    expect(listLink).toHaveAttribute('href', '/lists/profile-list');
    await user.click(listLink);

    expect(window.location.pathname).toBe('/lists/profile-list');
    expect(await screen.findByRole('heading', { level: 1, name: 'Private favorites' })).toBeInTheDocument();
    expect(document.querySelectorAll('.publicListItem')).toHaveLength(20);
    const listRequest = fetchMock.mock.calls.find(([input]) => new URL(String(input), 'http://localhost').pathname === '/api/lists/profile-list');
    expect(new Headers(listRequest?.[1]?.headers).get('Authorization')).toBe('Bearer demo-token');

    const pagination = screen.getByRole('navigation', { name: 'List pages' });
    expect(within(pagination).getByText(/page 1 of 2/i)).toBeInTheDocument();
    await user.click(within(pagination).getByRole('button', { name: 'Next' }));

    expect(within(pagination).getByText(/page 2 of 2/i)).toBeInTheDocument();
    expect(document.querySelectorAll('.publicListItem')).toHaveLength(1);
    expect(screen.getByText('Profile list item 21')).toBeInTheDocument();
    expect(screen.queryByText('Profile list item 1')).not.toBeInTheDocument();
  });

  it('fills the profile activity preview with more entries and labels the full-shelf action', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const ratings = Array.from({ length: 8 }, (_, index) => ({
      id: `profile-rating-${index + 1}`,
      score: (index % 5) + 1,
      updatedAt: new Date(Date.UTC(2026, 7, 14, 12, index)).toISOString(),
      mediaItem: {
        ...mediaItems[0],
        id: `profile-activity-media-${index + 1}`,
        title: `Profile activity item ${index + 1}`,
      },
    }));
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/users/me/activity') return jsonResponse({ ratings, reviews: [] });
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    localStorage.setItem('lesola_token', 'demo-token');
    window.history.replaceState({}, '', '/me');
    render(<App />);

    const activityHeading = await screen.findByRole('heading', { name: 'Recent ratings and reviews' });
    const activityPanel = activityHeading.closest<HTMLElement>('.panel')!;
    expect(within(activityPanel).getAllByRole('link')).toHaveLength(8);
    expect(within(activityPanel).getByText('Profile activity item 1')).toBeInTheDocument();

    const fullShelfButton = screen.getByRole('button', { name: 'View full shelf' });
    expect(fullShelfButton).toHaveTextContent('View all');
  });

  it('shows a newly added public list on the detail page without adding another history entry', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    const list = {
      id: 'list-mine',
      name: 'Weekend favorites',
      description: 'My public weekend picks.',
      isPublic: true,
      user: { id: 'user-1', displayName: 'Lesola Demo' },
      _count: { items: 1 },
    };
    let itemAdded = false;
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/lists/me') return jsonResponse({ lists: [{ ...list, _count: { items: itemAdded ? 1 : 0 } }] });
      if (pathname === '/api/lists/list-mine/items' && init?.method === 'POST') {
        itemAdded = true;
        return jsonResponse({ listItem: { id: 'new-list-item', mediaItemId: 'media-1' } }, 201);
      }
      if (pathname === '/api/media/media-1') {
        return jsonResponse({
          item: {
            ...mediaItems[0],
            includedInLists: itemAdded ? [{ ...list, items: [{ mediaItem: mediaItems[0] }] }] : [],
          },
          recommendations: [],
        });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    localStorage.setItem('lesola_token', 'demo-token');
    const pushState = vi.spyOn(window.history, 'pushState');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click((await screen.findAllByRole('link', { name: /tender orbit/i }))[0]);
    await screen.findByRole('heading', { level: 1, name: 'Tender Orbit' });
    await user.click(await screen.findByRole('button', { name: 'Add to a list…' }));
    await user.click(await screen.findByRole('option', { name: 'Weekend favorites' }));
    await user.click(screen.getByRole('button', { name: /^add$/i }));

    expect(await screen.findByRole('link', { name: /weekend favorites/i })).toHaveAttribute('href', '/lists/list-mine');
    const mediaHistoryEntries = pushState.mock.calls.filter((call) => String(call[2]).endsWith('/media/media-1'));
    expect(mediaHistoryEntries).toHaveLength(1);
  });

  it('refreshes a saved rating without requiring an extra browser Back action', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const pushState = vi.spyOn(window.history, 'pushState');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click(await screen.findByRole('link', { name: /japanese gl example/i }));
    await screen.findByRole('heading', { level: 1, name: 'Japanese GL Example' });
    await user.click(await screen.findByRole('button', { name: 'Mark as…' }));
    await user.click(await screen.findByRole('option', { name: 'Completed' }));
    await user.click(await screen.findByRole('button', { name: '5 hearts' }));
    await user.type(screen.getByRole('textbox', { name: 'Comment' }), 'A joyful weekend watch.');
    await user.click(screen.getByRole('button', { name: /save rating/i }));

    await waitFor(() => expect(fetchMock.mock.calls.some(([input, init]) => (
      new URL(String(input), 'http://localhost').pathname === '/api/ratings' && init?.method === 'PUT'
    ))).toBe(true));
    const mediaHistoryEntries = pushState.mock.calls.filter((call) => String(call[2]).endsWith('/media/media-tv'));
    expect(mediaHistoryEntries).toHaveLength(1);
  });

  it('redirects legacy thread URLs to the canonical post route', async () => {
    window.history.replaceState({}, '', '/groups/threads/post-1');
    render(<App />);

    await waitFor(() => expect(window.location.pathname).toBe('/posts/post-1'));
    expect(await screen.findByRole('heading', { name: /films where longing says more than dialogue/i })).toBeInTheDocument();
  });

  it('renders a unique public route for another user', async () => {
    window.history.replaceState({}, '', '/users/user-2');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'River Reader' })).toBeInTheDocument();
    expect(screen.getByText('Loves thoughtful sapphic stories.')).toBeInTheDocument();
    expect(screen.getByText('Total marked').previousElementSibling).toHaveTextContent('8');
    expect(screen.getByRole('link', { name: 'View A Shared Shelf Book' })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/users/user-2');
    await waitFor(() => expect(document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content).toBe('noindex, nofollow'));
  });

  it('keeps Admin Content rendered when a collection is created as published', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    let created = false;
    let addedNote = '';
    const collection = {
      id: 'collection-1',
      title: 'Published collection',
      slug: 'published-collection',
      description: null,
      status: 'published',
      sortOrder: 0,
    };
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/auth/me') {
        return jsonResponse({ user: { id: 'admin-1', email: 'admin@lesola.local', displayName: 'Admin', role: 'ADMIN' } });
      }
      if (pathname === '/api/admin/overview') {
        return jsonResponse({ overview: { totalMedia: 0, pendingSubmissions: 0, totalUsers: 2, newUsers7d: 1, visitorsToday: 3, newsPosts: 0, forumPosts: 0, forumReplies: 0, recentReviews: 0, updatedAt: '2026-08-22T12:00:00.000Z' } });
      }
      if (pathname === '/api/admin/news') return jsonResponse({ posts: [] });
      if (pathname === '/api/admin/editorial/collections' && init?.method === 'POST') {
        created = true;
        // Older create responses omitted `items`; this must never blank the screen.
        return jsonResponse({ collection }, 201);
      }
      if (pathname === `/api/admin/editorial/collections/${collection.id}/items` && init?.method === 'POST') {
        addedNote = String(JSON.parse(String(init.body)).note ?? '');
        return jsonResponse({ collectionItem: { id: 'collection-item-1', mediaItemId: mediaItems[0].id, note: addedNote, sortOrder: 0 } }, 201);
      }
      if (pathname === '/api/admin/editorial/collections') {
        return jsonResponse({
          collections: created ? [{
            ...collection,
            items: addedNote ? [{ id: 'collection-item-1', mediaItemId: mediaItems[0].id, note: addedNote, sortOrder: 0, mediaItem: mediaItems[0] }] : [],
          }] : [],
        });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    localStorage.setItem('lesola_token', 'admin-token');
    window.history.replaceState({}, '', '/admin');
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'Content' }));
    const collectionsPanel = (await screen.findByRole('heading', { name: 'Collections' })).closest<HTMLElement>('.panel')!;
    await user.type(within(collectionsPanel).getByRole('textbox', { name: 'Title' }), collection.title);
    await user.selectOptions(within(collectionsPanel).getByRole('combobox', { name: 'Status' }), 'published');
    await user.click(within(collectionsPanel).getByRole('button', { name: /create collection/i }));

    expect(await within(collectionsPanel).findByRole('heading', { name: collection.title })).toBeInTheDocument();
    expect(within(collectionsPanel).getByRole('button', { name: 'Unpublish' })).toBeInTheDocument();
    expect(within(collectionsPanel).getByText('Collection created and published.')).toBeInTheDocument();

    await user.type(within(collectionsPanel).getByRole('textbox', { name: 'Search media' }), 'Tender Orbit');
    await user.click(within(collectionsPanel).getByRole('button', { name: 'Search' }));
    const itemParagraph = 'A specific editorial paragraph for the collection article.';
    await user.type(within(collectionsPanel).getByRole('textbox', { name: 'Item paragraph' }), itemParagraph);
    await user.click(within(collectionsPanel).getByRole('button', { name: 'Add to collection' }));

    expect(addedNote).toBe(itemParagraph);
    expect(await within(collectionsPanel).findByDisplayValue(itemParagraph)).toHaveAccessibleName('Article paragraph for Tender Orbit');
  });

  it('shows user and visitor totals and refreshes stale forum dashboard counts', async () => {
    const fallbackFetch = fetchMock.getMockImplementation();
    let overviewLoads = 0;
    fetchMock.mockImplementation(async (input, init) => {
      const pathname = new URL(String(input), 'http://localhost').pathname;
      if (pathname === '/api/auth/me') {
        return jsonResponse({ user: { id: 'admin-1', email: 'admin@lesola.local', displayName: 'Admin', role: 'ADMIN' } });
      }
      if (pathname === '/api/admin/overview') {
        overviewLoads += 1;
        return jsonResponse({
          overview: {
            totalMedia: 25,
            pendingSubmissions: 2,
            totalUsers: 41,
            newUsers7d: 6,
            visitorsToday: 17,
            newsPosts: 8,
            forumPosts: overviewLoads === 1 ? 12 : 13,
            forumReplies: 34,
            recentReviews: 5,
            updatedAt: '2026-08-22T12:00:00.000Z',
          },
        });
      }
      return fallbackFetch ? fallbackFetch(input, init) : jsonResponse({});
    });
    localStorage.setItem('lesola_token', 'admin-token');
    window.history.replaceState({}, '', '/admin');
    const user = userEvent.setup();
    render(<App />);

    expect((await screen.findByText('Total users')).previousElementSibling).toHaveTextContent('41');
    expect(screen.getByText('Visitors today').previousElementSibling).toHaveTextContent('17');
    expect(screen.getByText('Forum threads').previousElementSibling).toHaveTextContent('12');

    await user.click(screen.getByRole('button', { name: /^refresh$/i }));
    await waitFor(() => expect(screen.getByText('Forum threads').previousElementSibling).toHaveTextContent('13'));
    expect(overviewLoads).toBe(2);
  });

  it('requests 18 catalog items per page on mobile', async () => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
    render(<App />);

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/media?') && String(input).includes('limit=18'))).toBe(true);
    });
  });

  it('loads a dedicated media-type landing route into the shared catalog', async () => {
    window.history.replaceState({}, '', '/movies');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Browse sapphic and lesbian movies.' })).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/media?') && String(input).includes('type=MOVIE'))).toBe(true);
    });
    expect(document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href).toBe('https://sapphiclist.com/movies');
  });

  it('clears the Browse search with the clear button', async () => {
    const user = userEvent.setup();
    render(<App />);

    const search = await screen.findByRole('textbox', { name: /search title, creator, or tag/i });
    await user.type(search, 'Tender');
    await user.click(screen.getByRole('button', { name: /clear search/i }));

    expect(search).toHaveValue('');
    expect(screen.queryByRole('button', { name: /clear search/i })).not.toBeInTheDocument();
  });

  it('requests the grouped ACG catalog from Browse', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByRole('button', { name: 'ACG' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/media?') && String(input).includes('type=ACG'))).toBe(true);
    });
  });

  it('uses the standard catalog layout when TV is selected', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await userEvent.click(screen.getByRole('button', { name: /^tv$/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input]) => String(input).includes('type=TV'))).toBe(true);
    });
    expect(screen.queryByRole('heading', { name: /recommended for you/i })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/api/media/recommendations'))).toBe(false);
  });

  it('shows marked media in Profile after login', async () => {
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: /^profile$/i }));
    await screen.findByRole('heading', { name: /welcome back/i });
    expect(window.location.pathname).toBe('/login');
    await userEvent.type(screen.getByRole('textbox', { name: /^email$/i }), 'demo@lesola.local');
    await userEvent.type(screen.getByPlaceholderText('Your password'), 'demo-password');
    const signInButtons = screen.getAllByRole('button', { name: /^sign in$/i });
    await userEvent.click(signInButtons.at(-1)!);

    await waitFor(() => expect(localStorage.getItem('lesola_token')).toBe('demo-token'));
    expect(await screen.findByText(/signed in as lesola demo/i)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: /^profile$/i }));
    expect((await screen.findAllByText(/completed/i)).length).toBeGreaterThan(0);
  });

  it('offers nine suggested interests and lets users add another', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click(screen.getByRole('link', { name: /^profile$/i }));
    await user.click(await screen.findByRole('button', { name: /open settings/i }));

    const interests = await screen.findByText(/^interests$/i);
    const interestField = interests.closest<HTMLElement>('.field')!;
    for (const label of ['Books', 'Movies', 'TV', 'Anime & Manga', 'Music', 'Games', 'Romance', 'Comedy', 'Drama']) {
      expect(within(interestField).getByRole('button', { name: label })).toBeInTheDocument();
    }

    await user.click(within(interestField).getByRole('button', { name: /add more/i }));
    await user.type(within(interestField).getByRole('textbox', { name: /add another interest/i }), 'Documentary');
    await user.click(within(interestField).getByRole('button', { name: /^add$/i }));
    expect(within(interestField).getByRole('button', { name: /documentary/i })).toBeInTheDocument();
  });

  it('links the signed-in identity to Profile and allows sign out from the sidebar', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    const profileLink = await screen.findByRole('link', { name: /open lesola demo's profile/i });
    expect(profileLink).toHaveAttribute('href', '/me');
    expect(within(profileLink).getByText(/signed in as lesola demo/i)).toBeInTheDocument();
    expect(profileLink.querySelector('img')).toHaveAttribute('src', 'https://example.com/avatar.jpg');
    await user.click(profileLink);
    expect(window.location.pathname).toBe('/me');

    const profileAvatar = document.querySelector<HTMLImageElement>('.profileHero .avatar img');
    expect(profileAvatar).toHaveAttribute('src', 'https://example.com/avatar.jpg');
    expect(document.querySelector<HTMLElement>('.profileHero')?.style.backgroundImage)
      .toContain('https://example.com/profile-background.jpg');

    const listNameInput = screen.getByRole('textbox', { name: /list name/i });
    const createListButton = screen.getByRole('button', { name: /create list/i });
    expect(listNameInput).toHaveClass('profileListNameInput');
    expect(createListButton).toHaveClass('profileListCreateButton');
    expect(createListButton).toBeDisabled();
    const privateListCheckbox = screen.getByRole('checkbox', { name: /make list private/i });
    expect(privateListCheckbox).not.toBeChecked();
    await user.type(listNameInput, 'Comfort reads');
    expect(createListButton).toBeEnabled();
    await user.click(createListButton);

    await waitFor(() => {
      const createCall = fetchMock.mock.calls.find(([input, init]) => (
        new URL(String(input), 'http://localhost').pathname === '/api/lists' && init?.method === 'POST'
      ));
      expect(createCall).toBeDefined();
      expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({ name: 'Comfort reads', isPublic: true });
    });
    expect(privateListCheckbox).not.toBeChecked();

    await user.click(screen.getByRole('button', { name: /^sign out$/i }));

    await waitFor(() => expect(localStorage.getItem('lesola_token')).toBeNull());
    expect(screen.queryByRole('button', { name: /^sign out$/i })).not.toBeInTheDocument();
    expect(within(document.querySelector<HTMLElement>('.sessionCard')!).getByRole('button', { name: /^sign in$/i })).toBeInTheDocument();
  });

  it('keeps profiles public by default and saves privacy when the user enables it', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click(within(screen.getByRole('navigation', { name: 'Primary' })).getByRole('link', { name: /^profile$/i }));
    await user.click(await screen.findByRole('button', { name: /open settings/i }));
    const settingsNavigation = screen.getByRole('navigation', { name: 'Settings sections' });
    await user.click(within(settingsNavigation).getByRole('button', { name: 'Privacy' }));

    expect(await screen.findByText(/your profile, public lists, shelf, ratings, and reviews are visible/i)).toBeInTheDocument();
    const privacySwitch = screen.getByRole('switch', { name: 'Make profile private' });
    expect(privacySwitch).toHaveAttribute('aria-checked', 'false');
    await user.click(privacySwitch);

    await waitFor(() => expect(privacySwitch).toHaveAttribute('aria-checked', 'true'));
    expect(screen.getByText('Your profile is now private.')).toBeInTheDocument();
    const privacyCall = fetchMock.mock.calls.find(([input, init]) => (
      new URL(String(input), 'http://localhost').pathname === '/api/users/me' && init?.method === 'PATCH'
    ));
    expect(privacyCall).toBeDefined();
    expect(JSON.parse(String(privacyCall?.[1]?.body))).toEqual({ isProfilePrivate: true });
  });

  it('uses the simplified shared TV detail layout', async () => {
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: /japanese gl example/i }));

    expect(await screen.findByText('日本語のGL作品')).toHaveClass('originalTitle');
    expect(await screen.findByText('2024 · Japan · 2 seasons · 16 episodes')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^episodes$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /cast & crew/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /cast and crew.*horizontally/i })).toHaveClass('castGrid');
    expect(screen.getByRole('button', { name: /kanna mori.*hiroko/i })).toHaveClass('castCard');
    expect(screen.getByText('Sapphic index')).toBeInTheDocument();
    const sapphicIndex = screen.getByLabelText('Sapphic index: Main (4 of 5)');
    expect(sapphicIndex).toHaveTextContent('♀♀♀♀♀');
    expect(sapphicIndex.querySelectorAll('.femaleSymbol.filled')).toHaveLength(4);
    expect(screen.queryByText('Queer women')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /included in lists/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /japanese gl favorites/i })).toHaveClass('includedListCard', 'mediaCard');
    expect(screen.getByText(/ari/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /similar picks.*horizontally/i })).toHaveClass('similarPicksGrid');
    expect(screen.getByRole('link', { name: /gagaoolala/i })).toHaveAttribute(
      'href',
      'https://www.gagaoolala.com/en/videos/4530/ayaka-is-in-love-with-hiroko-2024',
    );
    expect(screen.queryByText(/where to find it/i)).not.toBeInTheDocument();
  });

  it('shows reviewer avatars, usernames, and timestamps on detail reviews', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click((await screen.findAllByRole('link', { name: /tender orbit/i }))[0]);
    const reviewBody = await screen.findByText('A small book with a huge emotional aftertaste.');
    const reviewCard = reviewBody.closest<HTMLElement>('.reviewCard')!;
    const detailTags = document.querySelector<HTMLElement>('.detailCard .tagRow')!;

    expect(within(reviewCard).getByText('Ari')).toBeInTheDocument();
    expect(reviewCard.querySelector('img')).toHaveAttribute('src', 'https://example.com/ari.jpg');
    expect(reviewCard.querySelector('time')).toHaveAttribute('datetime', '2026-06-01T00:00:00.000Z');
    expect(within(detailTags).queryByText(/^sapphic$/i)).not.toBeInTheDocument();
    expect(within(detailTags).queryByText(/^lesbian$/i)).not.toBeInTheDocument();
    expect(within(detailTags).getByText('soft')).toBeInTheDocument();
  });

  it('removes a deleted review immediately from every detail review section', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click((await screen.findAllByRole('link', { name: /tender orbit/i }))[0]);
    expect((await screen.findAllByText('My review should disappear immediately.')).length).toBe(2);

    await user.click(screen.getByRole('button', { name: /delete review/i }));

    await waitFor(() => expect(screen.queryByText('My review should disappear immediately.')).not.toBeInTheDocument());
    expect(fetchMock.mock.calls.some(([input, init]) => (
      String(input).endsWith('/api/ratings/media-1/review') && (init as RequestInit | undefined)?.method === 'DELETE'
    ))).toBe(true);
  });

  it('lets signed-in users report incorrect catalog information', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click(await screen.findByRole('link', { name: /japanese gl example/i }));
    await user.click(await screen.findByRole('link', { name: /report another issue/i }));
    expect(screen.getByRole('heading', { name: /report an issue with japanese gl example/i })).toBeInTheDocument();

    await user.type(screen.getByRole('textbox', { name: /correction details/i }), 'The release country should be updated.');
    await user.click(screen.getByRole('button', { name: /send feedback/i }));

    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([input, init]) => String(input).endsWith('/api/reports')
        && init?.method === 'POST'
        && String(init.body).includes('MEDIA_ITEM'))).toBe(true);
    });
    expect(await screen.findByText(/correction was sent to the catalog team/i)).toBeInTheDocument();
  });

  it('lets signed-in users directly propose structured catalog edits', async () => {
    localStorage.setItem('lesola_token', 'demo-token');
    const user = userEvent.setup();
    render(<App />);

    await screen.findByText(/signed in as lesola demo/i);
    await user.click(await screen.findByRole('link', { name: /japanese gl example/i }));
    await user.click(await screen.findByRole('link', { name: /^edit item$/i }));
    expect(screen.getByRole('heading', { name: /edit japanese gl example/i })).toBeInTheDocument();

    const country = screen.getByRole('textbox', { name: /^country$/i });
    await user.clear(country);
    await user.type(country, 'United States');
    await user.click(screen.getByRole('button', { name: /submit edit/i }));

    await waitFor(() => {
      const requestCall = fetchMock.mock.calls.find(([input, init]) => (
        String(input).endsWith('/api/media/media-tv/edit-proposals') && init?.method === 'POST'
      ));
      expect(requestCall).toBeDefined();
      expect(JSON.parse(String(requestCall?.[1]?.body))).toMatchObject({
        title: 'Japanese GL Example',
        country: 'United States',
      });
    });
    expect(await screen.findByText(/structured edit is waiting for catalog review/i)).toBeInTheDocument();
  });

  it('shows Anime season totals, producer, cast, and gallery', async () => {
    render(<App />);

    await userEvent.click(await screen.findByRole('link', { name: /anime detail example/i }));

    expect(await screen.findByText('2025 · Japan · 1 season · 12 episodes · Produced by Example Animation Studio')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /cast & crew/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /aoi example.*aya/i })).toHaveClass('castCard');
    expect(screen.getByRole('heading', { name: /^gallery$/i })).toBeInTheDocument();
  });
});
