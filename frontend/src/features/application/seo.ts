import { useEffect } from 'react';
import { richContentText } from '../../utils/rich-content';

const SITE_NAME = 'Sapphic Lists';
const CANONICAL_SITE_ORIGIN = 'https://sapphiclist.com';

export function seoDescription(value: string, fallback: string): string {
  const normalized = richContentText(value).replace(/\s+/g, ' ').trim() || fallback;
  return normalized.length > 160 ? `${normalized.slice(0, 157).trimEnd()}…` : normalized;
}

function setNamedMeta(name: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.name = name;
    document.head.append(tag);
  }
  tag.content = content;
}

function setPropertyMeta(property: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[property="${property}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute('property', property);
    document.head.append(tag);
  }
  tag.content = content;
}

export function usePageMetadata(title: string, description: string, imageUrl?: string | null, openGraphType: 'website' | 'article' = 'website') {
  useEffect(() => {
    const fullTitle = title === SITE_NAME ? SITE_NAME : `${title} | ${SITE_NAME}`;
    const fullDescription = seoDescription(description, 'Discover sapphic books, movies, TV, ACG, music, reviews, lists, and community recommendations.');
    document.title = fullTitle;
    let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionTag) {
      descriptionTag = document.createElement('meta');
      descriptionTag.name = 'description';
      document.head.append(descriptionTag);
    }
    descriptionTag.content = fullDescription;
    setPropertyMeta('og:site_name', SITE_NAME);
    setPropertyMeta('og:type', openGraphType);
    setPropertyMeta('og:title', fullTitle);
    setPropertyMeta('og:description', fullDescription);
    setNamedMeta('twitter:title', fullTitle);
    setNamedMeta('twitter:description', fullDescription);
    setNamedMeta('twitter:card', imageUrl ? 'summary_large_image' : 'summary');
    for (const selector of ['meta[property="og:image"]', 'meta[name="twitter:image"]']) {
      document.querySelector(selector)?.remove();
    }
    if (imageUrl) {
      setPropertyMeta('og:image', imageUrl);
      setNamedMeta('twitter:image', imageUrl);
    }
  }, [description, imageUrl, openGraphType, title]);
}

function setRobotsMetadata(noIndex: boolean) {
  let robotsTag = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
  if (!robotsTag) {
    robotsTag = document.createElement('meta');
    robotsTag.name = 'robots';
    document.head.append(robotsTag);
  }
  robotsTag.content = noIndex ? 'noindex, nofollow' : 'index, follow';
}

export function useRouteSearchMetadata(pathname: string) {
  useEffect(() => {
    const noIndex = [
      '/admin',
      '/login',
      '/register',
      '/me',
      '/settings',
      '/notifications',
      '/reset-password',
      '/verify-email',
      '/groups',
      '/group',
      '/posts',
      '/users',
      '/terms',
      '/privacy',
    ].some((privatePath) => pathname === privatePath || pathname.startsWith(`${privatePath}/`));
    setRobotsMetadata(noIndex);

    if (noIndex) {
      document.querySelector('link[rel="canonical"]')?.remove();
      document.querySelector('meta[property="og:url"]')?.remove();
      return;
    }

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    canonical.href = `${CANONICAL_SITE_ORIGIN}${pathname === '/' ? '/' : pathname.replace(/\/$/, '')}`;
    setPropertyMeta('og:url', canonical.href);
  }, [pathname]);
}

export function usePageNoIndex(noIndex: boolean, removeCanonical = false) {
  useEffect(() => {
    if (!noIndex) return;
    queueMicrotask(() => {
      setRobotsMetadata(true);
      if (removeCanonical) {
        document.querySelector('link[rel="canonical"]')?.remove();
        document.querySelector('meta[property="og:url"]')?.remove();
      }
    });
  }, [noIndex, removeCanonical]);
}

export function useResolvedCanonical(pathname: string) {
  useEffect(() => {
    if (!pathname) return;
    queueMicrotask(() => {
      let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.append(canonical);
      }
      canonical.href = `${CANONICAL_SITE_ORIGIN}${pathname}`;
      setPropertyMeta('og:url', canonical.href);
    });
  }, [pathname]);
}
