import { expect, test, type Page } from '@playwright/test';

const media = {
  id: 'smoke-media',
  type: 'BOOK',
  title: 'Smoke Test Book',
  creator: 'LESOLA',
  description: 'A browser-level routing fixture.',
  coverImageUrl: 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyMDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iMjAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2E5Mjg0MCIvPjwvc3ZnPg==',
  releaseYear: 2026,
  tags: ['sapphic'],
  representationTags: ['sapphic'],
  toneTags: ['hopeful'],
  whereToWatch: [],
  country: 'Canada',
  _count: { ratings: 0, reviews: 0, bookmarks: 0 },
};

const collection = {
  id: 'smoke-collection',
  slug: 'browser-collection',
  title: 'Browser Collection',
  description: 'A browser-level collection article fixture.',
  items: [{ id: 'smoke-collection-item', note: 'This paragraph follows the clickable collection item.', mediaItem: media }],
};

async function mockApi(page: Page) {
  // Match the API origin exactly so Vite's `/src/api/client.ts` module is not
  // accidentally intercepted as an API response.
  await page.route('http://localhost:4000/api/**', async (route) => {
    const url = new URL(route.request().url());
    const json = (body: unknown, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

    if (url.pathname === '/api/discover') return json({ topDiscussions: [], trendingReviews: [], newFinds: [media], newsPosts: [], collections: [collection] });
    if (url.pathname === `/api/discover/collections/${collection.slug}`) return json({ collection });
    if (url.pathname === '/api/forum/categories') return json({ categories: [] });
    if (url.pathname === '/api/forum/posts') return json({ posts: [], nextCursor: null });
    if (url.pathname === '/api/media') return json({ items: [media], filters: { genres: ['romance'], tones: ['hopeful'], countries: ['Canada'] }, pagination: { page: 1, limit: 21, total: 1, totalPages: 1 } });
    if (url.pathname === `/api/media/${media.id}`) return json({ item: { ...media, ratings: [], reviews: [], chapters: [], credits: [], mediaPhotos: [], includedInLists: [] }, recommendations: [] });
    if (url.pathname === '/api/auth/me') return json({ user: { id: 'admin-smoke', email: 'admin@example.test', displayName: 'Admin Smoke', role: 'ADMIN' } });
    if (url.pathname === '/api/bookmarks/me') return json({ bookmarks: [] });
    if (url.pathname === '/api/users/me/activity') return json({ ratings: [], reviews: [] });
    if (url.pathname === '/api/notifications/me') return json({ notifications: [], unreadCount: 0, nextCursor: null });
    return json({ error: 'Not found in E2E fixture' }, 404);
  });
}

test.beforeEach(async ({ page }) => {
  const runtimeErrors: string[] = [];
  page.on('pageerror', (error) => runtimeErrors.push(error.message));
  await mockApi(page);
  await page.exposeFunction('assertNoRuntimeErrors', () => runtimeErrors);
});

async function expectNoRuntimeErrors(page: Page) {
  const errors = await page.evaluate(async () => (window as unknown as { assertNoRuntimeErrors: () => Promise<string[]> }).assertNoRuntimeErrors());
  expect(errors).toEqual([]);
}

test('primary pages have stable URLs and browser history', async ({ page }) => {
  await page.goto('/');
  await expectNoRuntimeErrors(page);
  await expect(page.getByRole('heading', { name: /find sapphic books/i })).toBeVisible();

  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Discover' }).click();
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole('heading', { name: /reviews, recommendations/i })).toBeVisible();
  await expect(page.getByRole('link', { name: `Read article: ${collection.title}` })).toHaveAttribute('href', `/collections/${collection.slug}`);
  expect(await page.locator('.articleCarousel').evaluate((element) => (element as HTMLElement).style.backgroundImage)).toContain('data:image/svg+xml');

  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Groups' }).click();
  await expect(page).toHaveURL(/\/groups$/);
  await expect(page.getByRole('heading', { name: 'Groups', exact: true })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/discover$/);

  await page.goto(`/media/${media.id}`);
  await expect(page).toHaveURL(new RegExp(`/media/${media.id}$`));
  await expect(page.getByRole('heading', { name: media.title })).toBeVisible();
});

test('mobile keeps submission and every signed-in navigation destination reachable', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.addInitScript(() => localStorage.setItem('lesola_token', 'e2e-admin-token'));
  await page.goto('/');
  await expectNoRuntimeErrors(page);

  await expect(page.getByRole('heading', { name: 'Suggest a media item' })).toBeVisible();
  const navigation = page.getByRole('navigation', { name: 'Primary' });
  for (const name of ['Home', 'Discover', 'Groups', 'Profile', 'Admin']) {
    await expect(navigation.getByRole('link', { name })).toBeVisible();
  }
  const mobileHome = page.getByRole('link', { name: 'Go to LESOLA home' });
  await expect(mobileHome).toBeVisible();
  const mobileNotifications = page.locator('button.mobileNotificationButton');
  await expect(mobileNotifications).toBeVisible();
  await expect(mobileNotifications).toHaveAccessibleName('Notifications');
  await mobileNotifications.click();
  await expect(page).toHaveURL(/\/notifications$/);
  await mobileHome.click();
  await expect(page).toHaveURL(/\/$/);
});

test('collection article keeps its carousel, paragraphs, and media links usable on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto(`/collections/${collection.slug}`);
  await expectNoRuntimeErrors(page);

  await expect(page.getByRole('heading', { level: 1, name: collection.title })).toBeVisible();
  await expect(page.getByRole('region', { name: new RegExp(collection.title) })).toBeVisible();
  await expect(page.getByText(collection.items[0].note)).toBeVisible();
  const itemLink = page.getByRole('link', { name: `View ${media.title}` });
  await expect(itemLink).toHaveAttribute('href', `/media/${media.id}`);
  await itemLink.click();
  await expect(page).toHaveURL(new RegExp(`/media/${media.id}$`));
  await expect(page.getByRole('heading', { level: 1, name: media.title })).toBeVisible();
});

test('mobile keeps avatar and background crop actions inside the viewport', async ({ page }) => {
  const viewport = { width: 320, height: 568 };
  await page.setViewportSize(viewport);
  await page.addInitScript(() => localStorage.setItem('lesola_token', 'e2e-admin-token'));
  await page.goto('/settings');

  const expectCropActionsInView = async () => {
    const dialogBounds = await page.getByRole('dialog').boundingBox();
    const applyBounds = await page.getByRole('button', { name: 'Apply crop' }).boundingBox();
    expect(dialogBounds).not.toBeNull();
    expect(applyBounds).not.toBeNull();
    expect(dialogBounds!.width).toBeLessThanOrEqual(viewport.width);
    expect(dialogBounds!.height).toBeLessThanOrEqual(viewport.height);
    expect(applyBounds!.y + applyBounds!.height).toBeLessThanOrEqual(viewport.height);
  };

  await page.locator('.avatarUploader input[type="file"]').setInputFiles('src/assets/logo.png');
  await expect(page.getByRole('heading', { name: 'Crop profile photo' })).toBeVisible();
  await expectCropActionsInView();
  await page.getByRole('button', { name: 'Apply crop' }).click();
  await expect(page.getByRole('heading', { name: 'Crop profile photo' })).not.toBeVisible();

  await page.locator('.profileBackgroundUploader input[type="file"]').setInputFiles('src/assets/logo.png');
  await expect(page.getByRole('heading', { name: 'Crop profile background' })).toBeVisible();
  await expectCropActionsInView();
});

test('mobile item editor keeps its final actions above the bottom navigation', async ({ page }) => {
  const viewport = { width: 320, height: 568 };
  await page.setViewportSize(viewport);
  await page.addInitScript(() => localStorage.setItem('lesola_token', 'e2e-admin-token'));
  await page.goto(`/media/${media.id}`);

  await page.getByRole('link', { name: 'Edit item' }).click();
  const dialog = page.getByRole('dialog', { name: `Edit ${media.title}` });
  const submit = page.getByRole('button', { name: 'Submit edit' });
  await expect(dialog).toBeVisible();
  await submit.scrollIntoViewIfNeeded();
  await expect(submit).toBeInViewport();

  const dialogBounds = await dialog.boundingBox();
  expect(dialogBounds).not.toBeNull();
  expect(dialogBounds!.height).toBeLessThanOrEqual(viewport.height);
  expect(await submit.evaluate((button) => {
    const bounds = button.getBoundingClientRect();
    const topmost = document.elementFromPoint(bounds.left + bounds.width / 2, bounds.top + bounds.height / 2);
    return topmost === button || button.contains(topmost);
  })).toBe(true);
});
