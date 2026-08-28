import type { MouseEvent as ReactMouseEvent } from 'react';
import type { MediaFilterType, Tab } from '../../types/domain';

export function publicListPath(listId: string): string {
  return `/lists/${encodeURIComponent(listId)}`;
}

export function decodeRouteSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return '';
  }
}

export function openRoutedLink(event: ReactMouseEvent<HTMLAnchorElement>, onOpen: () => void) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  onOpen();
}

const catalogTypeByPath: Record<string, MediaFilterType> = {
  '/books': 'BOOK',
  '/acg': 'ACG',
  '/manga': 'MANGA',
  '/manhwa': 'MANHWA',
  '/anime': 'ANIME',
  '/games': 'GAME',
  '/music': 'MUSIC',
  '/movies': 'MOVIE',
  '/tv': 'TV',
};

const catalogPathByType = Object.fromEntries(
  Object.entries(catalogTypeByPath).map(([path, type]) => [type, path]),
) as Partial<Record<MediaFilterType, string>>;

export function catalogTypeFromPath(pathname: string): MediaFilterType {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return catalogTypeByPath[normalized] ?? '';
}

export function catalogPathForType(type: MediaFilterType) {
  return catalogPathByType[type] ?? '/';
}

function isKnownPublicOrAppPath(pathname: string) {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (['/', ...Object.keys(catalogTypeByPath), '/discover', '/collections', '/groups', '/group/allgroups', '/group/following', '/terms', '/privacy', '/login', '/register', '/me', '/settings', '/notifications', '/admin', '/reset-password', '/verify-email'].includes(normalized)) return true;
  return [
    /^\/media\/[^/]+$/,
    /^\/articles\/[^/]+$/,
    /^\/collections\/[^/]+$/,
    /^\/groups\/[^/]+$/,
    /^\/groups\/threads\/[^/]+$/,
    /^\/posts\/[^/]+$/,
    /^\/users\/[^/]+$/,
    /^\/users\/[^/]+\/lists\/[^/]+$/,
    /^\/lists\/[^/]+$/,
    /^\/settings\/[^/]+$/,
    /^\/admin\/[^/]+$/,
  ].some((pattern) => pattern.test(normalized));
}

export function tabFromPath(pathname: string): Tab {
  if (!isKnownPublicOrAppPath(pathname)) return 'not-found';
  if (pathname.startsWith('/media/')) return 'detail';
  if (pathname.startsWith('/discover') || pathname.startsWith('/articles/') || pathname.startsWith('/collections')) return 'discover';
  if (pathname.startsWith('/groups') || pathname.startsWith('/group/') || pathname.startsWith('/posts/')) return 'groups';
  if (pathname.startsWith('/notifications')) return 'notifications';
  if (pathname === '/terms' || pathname === '/privacy') return 'legal';
  if (pathname.startsWith('/settings') || pathname === '/login' || pathname === '/register') return 'settings';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/users/') || pathname.startsWith('/lists/')) return 'user';
  if (pathname.startsWith('/me')) return 'me';
  return 'browse';
}

export function consumeOneTimeToken(routeName: 'reset-password' | 'verify-email') {
  if (typeof window === 'undefined') return '';
  const onExpectedRoute = window.location.pathname.replace(/\/$/, '').endsWith(`/${routeName}`);
  const token = onExpectedRoute ? new URLSearchParams(window.location.search).get('token') : null;
  if (!token) return '';
  window.history.replaceState(window.history.state, '', window.location.pathname);
  return token;
}
