import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Link, useLocation, useNavigate } from 'react-router';
import {
  ArrowUp,
  Bell,
  Compass,
  LibraryBig,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import type {
  AuthUser,
  BookmarkRecord,
  DiscoverData,
  ForumCategory,
  ForumPost,
  MediaItem,
  NotificationItem,
  ProgressStatus,
  Tab,
  UserActivity,
} from '../../types/domain';
import { mediaDetailPath } from '../../utils/media';
import { ApiError, requestApi } from '../../api/client';
import { NavButton } from '../../components/ui';
import { NotificationsPage } from '../notifications/NotificationsPage';
import { LegalPage } from '../legal/LegalPage';
import { trackAnalyticsEvent } from '../../utils/analytics';
import { useRouteSearchMetadata } from './seo';
import { API_BASE } from './api';
import { catalogPathForType, catalogTypeFromPath, consumeOneTimeToken, decodeRouteSegment, tabFromPath } from './navigation';
import { RouteStatusPage } from './RouteStatus';
import { BrowsePage } from '../browse/BrowsePage';
import { ArticlePage } from '../discover/ArticlePage';
import { CollectionsPage } from '../discover/CollectionsPage';
import { CollectionArticlePage } from '../discover/CollectionArticlePage';
import { DiscoverPage } from '../discover/DiscoverPage';
import { GroupsPage } from '../community/GroupsPage';
import { DetailPage } from '../media/MediaDetailPage';
import { MePage } from '../profile/MePage';
import { PublicListPage } from '../profile/PublicListPage';
import { PublicUserProfilePage } from '../profile/PublicUserProfilePage';
import { SettingsPage } from '../settings/SettingsPage';
import type { RegistrationResult, SettingsSection } from '../settings/types';
import { EmailVerificationPage, ResetPasswordPage } from '../auth/AuthPage';
import { AdminDashboardPage } from '../admin/AdminDashboardPage';
import { Avatar } from '../../components/avatars';
import type { MediaSort } from '../media/catalog-config';
import logo from '../../assets/logo.png';
import '../../App.css';
import '../../styles/mobile.css';


const VISITOR_ID_KEY = 'lesola_visitor_id';

function getOrCreateVisitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_ID_KEY);
    if (existing && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(existing)) return existing;
    const visitorId = crypto.randomUUID();
    localStorage.setItem(VISITOR_ID_KEY, visitorId);
    return visitorId;
  } catch {
    return null;
  }
}

const tabPaths: Record<Tab, string> = {
  browse: '/',
  discover: '/discover',
  groups: '/groups',
  me: '/me',
  user: '/users',
  notifications: '/notifications',
  detail: '/media',
  settings: '/settings',
  legal: '/terms',
  admin: '/admin',
  'not-found': '/',
};


function AppContent() {
  const location = useLocation();
  const navigate = useNavigate();
  useRouteSearchMetadata(location.pathname);
  const activeTab = tabFromPath(location.pathname);
  const setActiveTab = useCallback((tab: Tab) => navigate(tabPaths[tab]), [navigate]);
  const openLogin = useCallback(() => navigate('/login'), [navigate]);
  const [token, setToken] = useState(() => localStorage.getItem('lesola_token') ?? '');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [routedMediaStatus, setRoutedMediaStatus] = useState<'idle' | 'loading' | 'found' | 'not-found' | 'error'>('idle');
  const [recommendations, setRecommendations] = useState<MediaItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>([]);
  const [userActivity, setUserActivity] = useState<UserActivity>({ ratings: [], reviews: [] });
  const [discoverData, setDiscoverData] = useState<DiscoverData>({
    topDiscussions: [],
    trendingReviews: [],
    newFinds: [],
    newsPosts: [],
    collections: [],
  });
  const [categories, setCategories] = useState<ForumCategory[]>([]);
  const [forumPosts, setForumPosts] = useState<ForumPost[]>([]);
  const [publicDataLoaded, setPublicDataLoaded] = useState(false);
  const [publicDataError, setPublicDataError] = useState(false);
  const [mediaPage, setMediaPage] = useState(1);
  const [mediaPageSize, setMediaPageSize] = useState(() => window.innerWidth <= 760 ? 18 : 20);
  const [mediaTotalPages, setMediaTotalPages] = useState(1);
  const [mediaTotal, setMediaTotal] = useState(0);
  const [mediaError, setMediaError] = useState('');
  const [mediaSearch, setMediaSearch] = useState('');
  const mediaType = catalogTypeFromPath(location.pathname);
  const [genreFilter, setGenreFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [mediaSort, setMediaSort] = useState<MediaSort>('recently_added');
  const [catalogFilters, setCatalogFilters] = useState({ genres: [] as string[], tones: [] as string[], countries: [] as string[] });
  const [personNameFilter, setPersonNameFilter] = useState(() => new URLSearchParams(location.search).get('personName') ?? '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [profileBackgroundUrl, setProfileBackgroundUrl] = useState<string | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const [resetToken, setResetToken] = useState<string>(() => consumeOneTimeToken('reset-password'));
  const [verificationToken, setVerificationToken] = useState<string>(() => consumeOneTimeToken('verify-email'));
  const [rating, setRating] = useState(0);
  const [ratingPromptItemId, setRatingPromptItemId] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [busy, setBusy] = useState('');
  const [, setMessage] = useState('');
  const [settingsSection, setSettingsSection] = useState<SettingsSection>('profile');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(() => window.scrollY > 480);
  const detailFetchController = useRef<AbortController | null>(null);

  useEffect(() => {
    const handleScroll = () => setShowBackToTop(window.scrollY > 480);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!token && location.pathname === '/me') {
      navigate('/login', { replace: true });
    }
  }, [location.pathname, navigate, token]);

  const loadPublicDataEffect = useEffectEvent(loadPublicData);
  const loadMediaEffect = useEffectEvent(loadMedia);
  const loadPrivateDataEffect = useEffectEvent(async () => {
    await Promise.all([loadSession(), loadBookmarks(), loadUserActivity()]);
  });
  const loadNotificationsEffect = useEffectEvent(loadNotifications);
  const loadRoutedMediaEffect = useEffectEvent(async (mediaId: string, signal: AbortSignal) => {
    const data = await api<{ item: MediaItem; recommendations: MediaItem[] }>(`/api/media/${encodeURIComponent(mediaId)}`, { signal });
    const canonicalPath = mediaDetailPath(data.item);
    if (location.pathname !== canonicalPath) navigate(canonicalPath, { replace: true });
    setSelectedItem(data.item);
    setRating(data.item.viewerRating?.score ?? 0);
    setRecommendations(data.recommendations ?? []);
    setRoutedMediaStatus('found');
  });

  const authHeader = useMemo((): Record<string, string> => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  useEffect(() => {
    if (token) {
      localStorage.setItem('lesola_token', token);
    } else {
      localStorage.removeItem('lesola_token');
    }
  }, [token]);

  useEffect(() => {
    void loadPublicDataEffect();
  }, []);

  useEffect(() => {
    const visitorId = getOrCreateVisitorId();
    if (!visitorId) return;
    const controller = new AbortController();
    void requestApi(API_BASE, '/api/analytics/visit', {}, {
      method: 'POST',
      body: JSON.stringify({ visitorId }),
      signal: controller.signal,
    }).catch(() => {
      // Analytics must never interfere with using the application.
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const updatePageSize = () => {
      const nextPageSize = window.innerWidth <= 760 ? 18 : 20;
      setMediaPageSize((currentPageSize) => {
        if (currentPageSize !== nextPageSize) setMediaPage(1);
        return nextPageSize;
      });
    };
    window.addEventListener('resize', updatePageSize);
    return () => window.removeEventListener('resize', updatePageSize);
  }, []);

  const routedMediaId = location.pathname.match(/^\/media\/([^/]+)$/)?.[1] ?? '';
  const selectedMediaRouteMatches = (selectedItem?.slug || selectedItem?.id) === routedMediaId;
  useEffect(() => {
    if (!routedMediaId) {
      void Promise.resolve().then(() => setRoutedMediaStatus('idle'));
      return;
    }
    if ((selectedItem?.slug || selectedItem?.id) === routedMediaId) {
      void Promise.resolve().then(() => setRoutedMediaStatus('found'));
      return;
    }
    const controller = new AbortController();
    void Promise.resolve().then(() => {
      setRoutedMediaStatus('loading');
      return loadRoutedMediaEffect(routedMediaId, controller.signal);
    })
      .catch((error) => {
        if (controller.signal.aborted) return;
        setSelectedItem(null);
        setRecommendations([]);
        setRoutedMediaStatus(error instanceof ApiError && error.status === 404 ? 'not-found' : 'error');
      });
    return () => controller.abort();
  }, [routedMediaId, selectedItem?.id, selectedItem?.slug]);

  useEffect(() => {
    void loadMediaEffect();
  }, [mediaSearch, mediaType, genreFilter, countryFilter, yearFilter, mediaSort, personNameFilter, mediaPage, mediaPageSize]);

  useEffect(() => {
    if (!token) return;
    void loadPrivateDataEffect();
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void loadNotificationsEffect();
    const interval = setInterval(() => void loadNotificationsEffect(), 60000);
    return () => clearInterval(interval);
  }, [token]);

  async function loadNotifications() {
    try {
      const data = await api<{ notifications: NotificationItem[]; unreadCount: number }>('/api/notifications/me');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // silent — background polling, don't surface toast noise
    }
  }

  async function markAllNotificationsRead() {
    if (unreadCount === 0) return;
    try {
      await api('/api/notifications/read-all', { method: 'PATCH' });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
    } catch {
      // ignore — will retry on next poll
    }
  }

  async function openNotification(notification: NotificationItem) {
    if (!notification.readAt) {
      try {
        await api(`/api/notifications/${notification.id}/read`, { method: 'PATCH' });
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch {
        // Navigation remains useful even if marking the row read fails.
      }
    }
    if (notification.linkMediaItemId) {
      try {
        const data = await api<{ item: MediaItem }>(`/api/media/${notification.linkMediaItemId}`);
        await selectItem(data.item);
        return;
      } catch {
        setActiveTab('browse');
        return;
      }
    }
    if (notification.linkForumPostId) {
      navigate(`/posts/${encodeURIComponent(notification.linkForumPostId)}`);
      return;
    }
    if (notification.linkNewsPostId) {
      navigate(`/articles/${encodeURIComponent(notification.linkNewsPostId)}`);
      return;
    }
  }

  async function api<T>(path: string, options: RequestInit = {}) {
    return requestApi<T>(API_BASE, path, authHeader, options);
  }

  async function loadPublicData() {
    setBusy('load');
    setPublicDataError(false);
    try {
      const [discover, forumCategories, posts] = await Promise.all([
        api<DiscoverData>('/api/discover'),
        api<{ categories: ForumCategory[] }>('/api/forum/categories'),
        api<{ posts: ForumPost[] }>('/api/forum/posts'),
      ]);
      setDiscoverData(discover);
      setCategories(forumCategories.categories);
      setForumPosts(posts.posts);
    } catch (error) {
      setPublicDataError(true);
      setMessage(String(error));
    } finally {
      setPublicDataLoaded(true);
      setBusy('');
    }
  }

  async function loadMedia() {
    const query = new URLSearchParams();
    if (mediaSearch) query.set('search', mediaSearch);
    if (mediaType) query.set('type', mediaType);
    if (genreFilter) query.set('tag', genreFilter);
    if (countryFilter) query.set('country', countryFilter);
    if (yearFilter) query.set('year', yearFilter);
    query.set('sort', mediaSort);
    if (personNameFilter) query.set('personName', personNameFilter);
    query.set('page', String(mediaPage));
    query.set('limit', String(mediaPageSize));

    setBusy('loadMedia');
    setMediaError('');
    try {
      const data = await api<{
        items: MediaItem[];
        filters?: { genres: string[]; tones: string[]; countries: string[] };
        pagination: { page: number; total: number; totalPages: number };
      }>(`/api/media?${query.toString()}`);
      setMediaItems(data.items);
      if (data.filters) setCatalogFilters(data.filters);
      setMediaTotal(data.pagination.total);
      setMediaTotalPages(data.pagination.totalPages);
      setSelectedItem((current) => {
        if (routedMediaId) return (current?.slug || current?.id) === routedMediaId ? current : null;
        if (current && data.items.some((item) => item.id === current.id)) return current;
        return data.items[0] ?? null;
      });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      setMediaError(errorMessage || 'The catalog could not be loaded.');
    } finally {
      setBusy('');
    }
  }


  async function loadSession() {
    try {
      const data = await api<{ user: AuthUser }>('/api/auth/me');
      setUser(data.user);
      syncProfileForm(data.user);
    } catch {
      setUser(null);
      setBookmarks([]);
      setUserActivity({ ratings: [], reviews: [] });
      setToken('');
    }
  }

  async function loadBookmarks() {
    try {
      const data = await api<{ bookmarks: BookmarkRecord[] }>('/api/bookmarks/me');
      setBookmarks(data.bookmarks);
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function loadUserActivity() {
    try {
      const data = await api<UserActivity>('/api/users/me/activity');
      setUserActivity(data);
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function selectItem(item: MediaItem) {
    detailFetchController.current?.abort();
    const controller = new AbortController();
    detailFetchController.current = controller;
    setSelectedItem(item);
    setRoutedMediaStatus('found');
    setRating(item.viewerRating?.score ?? 0);
    const detailPath = mediaDetailPath(item);
    if (location.pathname !== detailPath) navigate(detailPath);
    setBusy(`item-${item.id}`);
    try {
      const data = await api<{ item: MediaItem | null; recommendations: MediaItem[] }>(`/api/media/${item.id}`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || detailFetchController.current !== controller) return;
      setSelectedItem(data.item ?? item);
      setRating(data.item?.viewerRating?.score ?? item.viewerRating?.score ?? 0);
      setRecommendations(data.recommendations ?? []);
    } catch {
      if (controller.signal.aborted) return;
      setSelectedItem(item);
      setRecommendations([]);
    } finally {
      if (detailFetchController.current === controller) {
        setBusy('');
        detailFetchController.current = null;
      }
    }
  }

  // Returns null on success, or an error message for the auth screen to show inline.
  async function register(acceptedTerms: boolean): Promise<RegistrationResult> {
    setBusy('register');
    try {
      const data = await api<{
        ok: true;
        status: 'verification_sent' | 'verification_required';
        message: string;
        verificationUrl?: string;
        emailDeliveryFailed?: boolean;
      }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName, acceptedTerms }),
      });
      trackAnalyticsEvent('sign_up', {
        method: 'email',
        registration_status: data.status,
        email_delivery_failed: Boolean(data.emailDeliveryFailed),
      });
      setPassword('');
      return {
        status: data.status,
        verificationUrl: data.verificationUrl,
        message: data.message,
        emailDeliveryFailed: data.emailDeliveryFailed,
      };
    } catch (error) {
      return { error: String(error).replace(/^Error:\s*/, '') };
    } finally {
      setBusy('');
    }
  }

  async function login(): Promise<string | null> {
    setBusy('login');
    try {
      const data = await api<{ user: AuthUser; token: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setUser(data.user);
      setToken(data.token);
      setPassword('');
      syncProfileForm(data.user);
      setActiveTab('browse');
      setMessage('Signed in.');
      trackAnalyticsEvent('login', { method: 'email' });
      return null;
    } catch (error) {
      return String(error).replace(/^Error:\s*/, '');
    } finally {
      setBusy('');
    }
  }

  // Saves the given subset of profile fields; each settings section passes only
  // what it edits, so a section's Save doesn't clobber another's unsaved input.
  async function saveProfile(patch?: Partial<{
    displayName: string;
    bio: string;
    avatarUrl: string | null;
    profileBackgroundUrl: string | null;
    interests: string[];
    isProfilePrivate: boolean;
  }>): Promise<string | null> {
    setBusy('profile');
    try {
      const body = patch ?? { displayName, bio };
      const data = await api<{ user: AuthUser }>('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      setUser(data.user);
      syncProfileForm(data.user);
      setMessage('Saved.');
      return null;
    } catch (error) {
      return String(error).replace(/^Error:\s*/, '');
    } finally {
      setBusy('');
    }
  }

  async function changePassword(currentPassword: string, newPassword: string): Promise<{ verificationUrl?: string; error?: string }> {
    setBusy('password');
    try {
      const data = await api<{ ok: true; verificationUrl?: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      return { verificationUrl: data.verificationUrl };
    } catch (error) {
      return { error: String(error).replace(/^Error:\s*/, '') };
    } finally {
      setBusy('');
    }
  }

  async function requestPasswordReset(resetEmail: string): Promise<{ resetUrl?: string; error?: string }> {
    setBusy('forgot');
    try {
      const data = await api<{ ok: true; resetUrl?: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail }),
      });
      return { resetUrl: data.resetUrl };
    } catch (error) {
      return { error: String(error).replace(/^Error:\s*/, '') };
    } finally {
      setBusy('');
    }
  }

  async function resendEmailVerification(address: string): Promise<{ verificationUrl?: string; error?: string }> {
    setBusy('resend-verification');
    try {
      const data = await api<{ ok: true; verificationUrl?: string }>('/api/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email: address }),
      });
      return { verificationUrl: data.verificationUrl };
    } catch (error) {
      return { error: String(error).replace(/^Error:\s*/, '') };
    } finally {
      setBusy('');
    }
  }

  async function submitPasswordReset(token: string, newPassword: string): Promise<string | null> {
    setBusy('reset');
    try {
      await api('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password: newPassword }),
      });
      return null;
    } catch (error) {
      return String(error).replace(/^Error:\s*/, '');
    } finally {
      setBusy('');
    }
  }

  function clearResetRoute() {
    setResetToken('');
    navigate('/', { replace: true });
  }

  async function submitEmailVerification(token: string): Promise<string | null> {
    setBusy('verify-email');
    try {
      const data = await api<{ ok: true; purpose: 'REGISTRATION' | 'PASSWORD_CHANGE' }>('/api/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
      });
      setMessage(data.purpose === 'PASSWORD_CHANGE' ? 'Password change confirmed. You can keep using LESOLA.' : 'Email verified. You can now sign in.');
      return null;
    } catch (error) {
      return String(error).replace(/^Error:\s*/, '');
    } finally {
      setBusy('');
    }
  }

  function clearVerificationRoute() {
    setVerificationToken('');
    navigate('/login', { replace: true });
  }

  async function markSelectedItem(status: ProgressStatus) {
    if (!selectedItem) return;
    if (!token) {
      setMessage('Sign in to mark media.');
      openLogin();
      return;
    }

    setBusy('mark');
    try {
      await api('/api/bookmarks', {
        method: 'PUT',
        body: JSON.stringify({ mediaItemId: selectedItem.id, status }),
      });
      trackAnalyticsEvent('bookmark_status_updated', {
        media_id: selectedItem.id,
        media_type: selectedItem.type,
        status: status.toLowerCase(),
      });
      await loadBookmarks();
      if (status === 'IN_PROGRESS' || status === 'COMPLETED') {
        setRatingPromptItemId(selectedItem.id);
      } else {
        setRatingPromptItemId('');
      }
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function removeBookmark(mediaItemId: string) {
    try {
      await api(`/api/bookmarks/${mediaItemId}`, { method: 'DELETE' });
      await loadBookmarks();
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function rateSelectedItem() {
    if (!selectedItem) return;
    if (!token) {
      setMessage('Sign in to rate and review media.');
      openLogin();
      return;
    }

    setBusy('rate');
    try {
      await api('/api/ratings', {
        method: 'PUT',
        body: JSON.stringify({
          mediaItemId: selectedItem.id,
          score: rating,
          reviewBody: reviewBody.trim() || undefined,
        }),
      });
      trackAnalyticsEvent('rating_submitted', {
        media_id: selectedItem.id,
        media_type: selectedItem.type,
        rating_score: rating,
        includes_review: Boolean(reviewBody.trim()),
      });
      setReviewBody('');
      await selectItem(selectedItem);
      await loadUserActivity();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function updateSelectedImage(coverImageUrl: string) {
    if (!selectedItem || user?.role !== 'ADMIN') return;

    setBusy('image');
    try {
      const data = await api<{ item: MediaItem }>(`/api/admin/catalog/items/${selectedItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ coverImageUrl: coverImageUrl.trim() || null }),
      });
      setSelectedItem(data.item);
      await loadMedia();
      setMessage('Image saved.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  function removeSelectedReview(reviewId: string) {
    setSelectedItem((current) => current ? {
      ...current,
      viewerReview: current.viewerReview?.id === reviewId ? null : current.viewerReview,
      reviews: current.reviews?.filter((review) => review.id !== reviewId),
      _count: current._count ? { ...current._count, reviews: Math.max(0, current._count.reviews - 1) } : current._count,
    } : current);
    setUserActivity((current) => ({
      ...current,
      reviews: current.reviews.filter((review) => review.id !== reviewId),
    }));
  }

  function logout() {
    setUser(null);
    setBookmarks([]);
    setUserActivity({ ratings: [], reviews: [] });
    setNotifications([]);
    setUnreadCount(0);
    setToken('');
    setPassword('');
    setEmail('');
    setMessage('Signed out.');
  }

  function syncProfileForm(account: AuthUser) {
    setEmail(account.email);
    setDisplayName(account.displayName);
    if (account.bio !== undefined) {
      setBio(account.bio ?? '');
    }
    setAvatarUrl(account.avatarUrl ?? null);
    setProfileBackgroundUrl(account.profileBackgroundUrl ?? null);
    setInterests(account.interests ?? []);
  }

  const markedSelected = selectedItem
    ? bookmarks.find((bookmark) => bookmark.mediaItemId === selectedItem.id)
    : undefined;
  const routedArticleIdentifier = location.pathname.match(/^\/articles\/([^/]+)$/)?.[1] ?? '';
  const showCollectionsDirectory = location.pathname.replace(/\/$/, '') === '/collections';
  const routedCollectionIdentifier = location.pathname.match(/^\/collections\/([^/]+)$/)?.[1] ?? '';
  const routedListId = decodeRouteSegment(location.pathname.match(/^\/lists\/([^/]+)$/)?.[1] ?? '');
  const legacyListMatch = location.pathname.match(/^\/users\/([^/]+)\/lists\/([^/]+)$/);
  const routedUserId = location.pathname.match(/^\/users\/([^/]+)$/)?.[1] ?? legacyListMatch?.[1] ?? '';
  const legacyListName = legacyListMatch ? decodeRouteSegment(legacyListMatch[2]) : '';
  const routedGroupId = location.pathname.match(/^\/groups\/([^/]+)$/)?.[1] ?? '';
  const showAllGroups = location.pathname === '/group/allgroups';
  const showFollowedGroups = location.pathname === '/group/following';
  const routedPostId = location.pathname.match(/^\/posts\/([^/]+)$/)?.[1]
    ?? location.pathname.match(/^\/groups\/threads\/([^/]+)$/)?.[1]
    ?? '';

  useEffect(() => {
    const legacyPostId = location.pathname.match(/^\/groups\/threads\/([^/]+)$/)?.[1];
    if (legacyPostId) navigate(`/posts/${encodeURIComponent(legacyPostId)}`, { replace: true });
  }, [location.pathname, navigate]);

  if (resetToken) {
    return (
      <ResetPasswordPage
        token={resetToken}
        busy={busy}
        onSubmit={submitPasswordReset}
        onDone={clearResetRoute}
      />
    );
  }

  if (verificationToken) {
    return <EmailVerificationPage token={verificationToken} busy={busy} onSubmit={submitEmailVerification} onDone={clearVerificationRoute} />;
  }

  return (
    <main className="appShell">
      <aside className="sidebar">
        <Link className="brandBlock brandHomeLink" to="/" aria-label="Go to Sapphic Lists home">
          <img className="siteLogo" src={logo} alt="LESOLA" />
          <div>
            <p className="eyebrow">LESOLA</p>
            <p className="siteName">Sapphic Lists</p>
          </div>
        </Link>
        <nav className="mainNav" aria-label="Primary">
          <NavButton tab="browse" activeTab={activeTab} icon={<LibraryBig size={18} />} onClick={setActiveTab} to="/">
            Home
          </NavButton>
          <NavButton tab="discover" activeTab={activeTab} icon={<Compass size={18} />} onClick={setActiveTab} to="/discover">
            Discover
          </NavButton>
          <NavButton tab="groups" activeTab={activeTab} icon={<Users size={18} />} onClick={setActiveTab} to="/groups">
            Groups
          </NavButton>
          <NavButton tab="me" activeTab={activeTab} icon={<User size={18} />} onClick={(tab) => user ? setActiveTab(tab) : openLogin()} to={user ? '/me' : '/login'}>
            Profile
          </NavButton>
          {user && (
            <NavButton
              tab="notifications"
              activeTab={activeTab}
              className="notificationsNavButton"
              to="/notifications"
              icon={<span className="navNotifIcon"><Bell size={18} />{unreadCount > 0 && <span className="notifBadge">{unreadCount}</span>}</span>}
              onClick={setActiveTab}
            >
              Notifications
            </NavButton>
          )}
          {user?.role === 'ADMIN' && (
            <NavButton tab="admin" activeTab={activeTab} icon={<ShieldCheck size={18} />} onClick={setActiveTab} to="/admin">
              Admin
            </NavButton>
          )}
        </nav>
        <div className="sessionCard">
          {user ? (
            <Link className="sessionCardHead sessionCardProfileLink" to="/me" aria-label={`Open ${user.displayName}'s profile`}>
              <Avatar user={user} size={36} />
              <p>Signed in as {user.displayName}</p>
            </Link>
          ) : (
            <div className="sessionCardHead">
              <p>Browse freely. Sign in to mark, rate, and post.</p>
            </div>
          )}
          <div className="buttonRow">
            <button className="secondaryButton" type="button" onClick={() => user ? logout() : openLogin()}>
              {user ? 'Sign out' : 'Sign in'}
            </button>
            {user && (
              <button
                className="iconButton settingsGear"
                type="button"
                onClick={() => setActiveTab('settings')}
                aria-label="Settings"
                title="Settings"
              >
                <Settings size={22} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>
      </aside>

      <header className="mobileTopBar">
        <Link className="mobileHeaderHome" to="/" aria-label="Go to LESOLA home">
          <img src={logo} alt="" aria-hidden="true" />
          <span>LESOLA</span>
        </Link>
        <button
          className={`mobileNotificationButton${activeTab === 'notifications' ? ' active' : ''}`}
          type="button"
          onClick={() => user ? setActiveTab('notifications') : openLogin()}
          aria-label={user
            ? unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
            : 'Sign in to view notifications'}
          title={user ? 'Notifications' : 'Sign in to view notifications'}
        >
          <Bell size={22} aria-hidden="true" />
          {user && unreadCount > 0 && <span className="notifBadge" aria-live="polite">{unreadCount}</span>}
        </button>
      </header>

      <section className="content">
        {activeTab === 'browse' && (
          <BrowsePage
            busy={busy}
            mediaItems={mediaItems}
            mediaPage={mediaPage}
            mediaTotal={mediaTotal}
            mediaError={mediaError}
            mediaTotalPages={mediaTotalPages}
            mediaSearch={mediaSearch}
            mediaType={mediaType}
            genreFilter={genreFilter}
            countryFilter={countryFilter}
            yearFilter={yearFilter}
            mediaSort={mediaSort}
            catalogFilters={catalogFilters}
            personNameFilter={personNameFilter}
            selectedItem={selectedItem}
            isSignedIn={!!user}
            token={token}
            onSearch={(value) => { setMediaSearch(value); setMediaPage(1); }}
            onPageChange={setMediaPage}
            onRetry={() => void loadMedia()}
            onTypeChange={(value) => {
              setGenreFilter('');
              setCountryFilter('');
              setYearFilter('');
              setMediaPage(1);
              navigate(catalogPathForType(value));
            }}
            onGenreFilter={(value) => { setGenreFilter(value); setMediaPage(1); }}
            onCountryFilter={(value) => { setCountryFilter(value); setMediaPage(1); }}
            onYearFilter={(value) => { setYearFilter(value); setMediaPage(1); }}
            onSort={(value) => { setMediaSort(value); setMediaPage(1); }}
            onPersonNameFilter={(value) => {
              setPersonNameFilter(value);
              setMediaPage(1);
              navigate(value ? `/?personName=${encodeURIComponent(value)}` : '/');
            }}
            onSelectItem={(item) => void selectItem(item)}
            onOpenSignIn={openLogin}
          />
        )}

        {activeTab === 'detail' && selectedItem && selectedMediaRouteMatches && (
          <DetailPage
            item={selectedItem}
            recommendations={recommendations}
            markedSelected={markedSelected}
            rating={rating}
            reviewBody={reviewBody}
            ratingPromptOpen={ratingPromptItemId === selectedItem.id}
            busy={busy}
            isAdmin={user?.role === 'ADMIN'}
            token={token}
            isSignedIn={!!user}
            viewerUserId={user?.id ?? ''}
            onBack={() => setActiveTab('browse')}
            onOpenSignIn={openLogin}
            onSelectItem={(item) => void selectItem(item)}
            onRating={setRating}
            onReviewBody={setReviewBody}
            onRatingPromptHandled={() => setRatingPromptItemId('')}
            onMark={markSelectedItem}
            onRate={() => void rateSelectedItem()}
            onListChanged={() => selectItem(selectedItem)}
            onUpdateImage={(url) => void updateSelectedImage(url)}
            onReviewDeleted={removeSelectedReview}
            onPersonFilter={(name) => {
              setPersonNameFilter(name);
              setMediaPage(1);
              navigate(`/?personName=${encodeURIComponent(name)}`);
            }}
          />
        )}

        {activeTab === 'detail' && !selectedMediaRouteMatches && routedMediaStatus === 'not-found' && (
          <RouteStatusPage kind="not-found" label="Media item" />
        )}

        {activeTab === 'detail' && !selectedMediaRouteMatches && routedMediaStatus === 'error' && (
          <RouteStatusPage kind="unavailable" label="Media item" />
        )}

        {activeTab === 'detail' && !selectedMediaRouteMatches && (routedMediaStatus === 'idle' || routedMediaStatus === 'loading') && (
          <div className="stackPage"><p className="muted">Loading media…</p></div>
        )}

        {activeTab === 'discover' && (
          routedArticleIdentifier ? (
            <ArticlePage
              identifier={routedArticleIdentifier}
              onBack={() => navigate('/discover')}
            />
          ) : routedCollectionIdentifier ? (
            <CollectionArticlePage
              identifier={routedCollectionIdentifier}
              onSelectItem={(item) => void selectItem(item)}
            />
          ) : showCollectionsDirectory ? (
            <CollectionsPage
              collections={discoverData.collections}
              onSelectItem={(item) => void selectItem(item)}
            />
          ) : (
            <DiscoverPage
              discoverData={discoverData}
              onOpenArticle={(article) => navigate(`/articles/${encodeURIComponent(article.slug ?? article.id)}`)}
              onSelectItem={(item) => void selectItem(item)}
            />
          )
        )}

        {activeTab === 'groups' && (
          <GroupsPage
            categories={categories}
            forumPosts={forumPosts}
            publicDataLoaded={publicDataLoaded}
            publicDataError={publicDataError}
            onRefresh={() => void loadPublicData()}
            busy={busy === 'load'}
            token={token}
            isSignedIn={!!user}
            userId={user?.id ?? ''}
            routedGroupId={routedGroupId}
            routedPostId={routedPostId}
            showAllGroups={showAllGroups}
            showFollowedGroups={showFollowedGroups}
            onOpenGroup={(groupId) => navigate(`/groups/${encodeURIComponent(groupId)}`)}
            onOpenPost={(postId) => navigate(`/posts/${encodeURIComponent(postId)}`)}
            onOpenGroups={() => navigate('/groups')}
          />
        )}

        {activeTab === 'me' && (
          <MePage
            user={user}
            token={token}
            bio={bio}
            profileBackgroundUrl={profileBackgroundUrl}
            bookmarks={bookmarks}
            activity={userActivity}
            onSelectItem={(item) => void selectItem(item)}
            onOpenSettings={(section = 'profile') => {
              if (!user) {
                openLogin();
                return;
              }
              setSettingsSection(section);
              setActiveTab('settings');
            }}
            onLogout={logout}
            onRemoveBookmark={(id) => void removeBookmark(id)}
          />
        )}

        {activeTab === 'user' && (routedListId || routedUserId) && (
          routedListId ? (
            <PublicListPage key={routedListId} listId={routedListId} token={token} viewerUserId={user?.id} onSelectItem={(item) => void selectItem(item)} />
          ) : legacyListName ? (
            <PublicListPage key={`${routedUserId}:${legacyListName}`} legacyOwnerId={routedUserId} legacyListName={legacyListName} token={token} viewerUserId={user?.id} onSelectItem={(item) => void selectItem(item)} />
          ) : (
            <PublicUserProfilePage key={routedUserId} userId={routedUserId} onSelectItem={(item) => void selectItem(item)} />
          )
        )}

        {activeTab === 'notifications' && user && (
          <NotificationsPage
            notifications={notifications}
            unreadCount={unreadCount}
            onOpen={(notification) => void openNotification(notification)}
            onMarkAllRead={() => void markAllNotificationsRead()}
            onRefresh={() => void loadNotifications()}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPage
            user={user}
            token={token}
            email={email}
            password={password}
            displayName={displayName}
            bio={bio}
            avatarUrl={avatarUrl}
            profileBackgroundUrl={profileBackgroundUrl}
            initialSection={settingsSection}
            interests={interests}
            busy={busy}
            initialAuthMode={location.pathname === '/register' ? 'register' : 'login'}
            onAuthModeChange={(mode) => navigate(`/${mode}`)}
            onBack={() => setActiveTab('me')}
            onEmail={setEmail}
            onPassword={setPassword}
            onDisplayName={setDisplayName}
            onBio={setBio}
            onAvatarUrl={setAvatarUrl}
            onProfileBackgroundUrl={setProfileBackgroundUrl}
            onInterests={setInterests}
            onRegister={register}
            onLogin={login}
            onSaveProfile={saveProfile}
            onChangePassword={changePassword}
            onRequestReset={requestPasswordReset}
            onResendVerification={resendEmailVerification}
            onLogout={logout}
          />
        )}

        {activeTab === 'legal' && (
          <LegalPage document={location.pathname === '/privacy' ? 'privacy' : 'terms'} />
        )}

        {activeTab === 'admin' && user?.role === 'ADMIN' && (
          <AdminDashboardPage
            token={token}
            onPublicDataChanged={() => void loadPublicData()}
            onMediaChanged={() => void loadMedia()}
          />
        )}

        {activeTab === 'not-found' && <RouteStatusPage kind="not-found" label="Page" />}

        <footer className="siteLegalFooter">
          <span>© {new Date().getFullYear()} Sapphic Lists</span>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
        </footer>
      </section>
      {showBackToTop && (
        <button
          className="backToTopButton"
          type="button"
          onClick={() => window.scrollTo({
            top: 0,
            behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          })}
          aria-label="Back to top"
          title="Back to top"
        >
          <ArrowUp size={22} aria-hidden="true" />
        </button>
      )}
    </main>
  );
}


export default function Application() {
  return <BrowserRouter><AppContent /></BrowserRouter>;
}
