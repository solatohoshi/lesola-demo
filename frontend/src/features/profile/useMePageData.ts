import { useEffect, useEffectEvent, useState, type CSSProperties } from 'react';
import type { BookmarkRecord, ListSummary, MediaFilterType, MediaItem, ProgressStatus, UserActivity } from '../../types/domain';
import { API_BASE } from '../application/api';
import { acgMediaTypes, mediaTypes } from '../media/catalog-config';
import { isRecord } from '../../utils/media';
import { trackAnalyticsEvent } from '../../utils/analytics';

export function useMePageData({ bookmarks, activity, token }: {
  bookmarks: BookmarkRecord[];
  activity: UserActivity;
  token: string;
}) {
  const allTypes = mediaTypes.filter((type) => Boolean(type.value)) as Array<{ value: Exclude<MediaFilterType, ''>; label: string }>;
  const [shelfType, setShelfType] = useState<Exclude<MediaFilterType, ''> | 'ALL'>('ALL');
  const [shelfStatus, setShelfStatus] = useState<ProgressStatus | 'ALL'>('ALL');
  const [showFullShelf, setShowFullShelf] = useState(false);
  const [shelfPage, setShelfPage] = useState(1);
  const [lists, setLists] = useState<ListSummary[]>([]);
  const [newListName, setNewListName] = useState('');
  const [newListPrivate, setNewListPrivate] = useState(false);
  const [listsBusy, setListsBusy] = useState(false);
  const [mySubmissions, setMySubmissions] = useState<MediaItem[]>([]);

  const recentActivityByItem = new Map<string, {
    id: string;
    createdAt: string;
    mediaItem: MediaItem;
    score: number | null;
    body: string;
  }>();
  activity.ratings.forEach((rating) => {
    recentActivityByItem.set(rating.mediaItem.id, {
      id: rating.mediaItem.id,
      createdAt: rating.updatedAt,
      mediaItem: rating.mediaItem,
      score: rating.score,
      body: '',
    });
  });
  activity.reviews.forEach((review) => {
    const existing = recentActivityByItem.get(review.mediaItem.id);
    recentActivityByItem.set(review.mediaItem.id, {
      id: review.mediaItem.id,
      createdAt: existing && new Date(existing.createdAt) > new Date(review.createdAt) ? existing.createdAt : review.createdAt,
      mediaItem: review.mediaItem,
      score: existing?.score ?? null,
      body: review.body,
    });
  });
  const recentActivity = [...recentActivityByItem.values()]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);

  const visibleBookmarks = bookmarks
    .filter((bookmark) => shelfType === 'ALL' || (shelfType === 'ACG' ? acgMediaTypes.has(bookmark.mediaItem.type) : bookmark.mediaItem.type === shelfType))
    .filter((bookmark) => shelfStatus === 'ALL' || bookmark.status === shelfStatus)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  const shelfPageCount = Math.max(1, Math.ceil(visibleBookmarks.length / 12));
  const effectiveShelfPage = Math.min(shelfPage, shelfPageCount);
  const paginatedBookmarks = visibleBookmarks.slice((effectiveShelfPage - 1) * 12, effectiveShelfPage * 12);
  const previewBookmarks = bookmarks
    .filter((bookmark) => shelfType === 'ALL' || (shelfType === 'ACG' ? acgMediaTypes.has(bookmark.mediaItem.type) : bookmark.mediaItem.type === shelfType))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 6);

  const statusBadgeStyle: Record<ProgressStatus, CSSProperties> = {
    WANT_TO_START: { background: '#e8f4fd', color: '#1a6fa6' },
    IN_PROGRESS: { background: '#fff3cd', color: '#7a5800' },
    COMPLETED: { background: '#d4edda', color: '#1a5c2e' },
    DROPPED: { background: '#f5f5f5', color: '#666' },
  };

  async function meFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const message = isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed';
      throw new Error(message);
    }
    return data as T;
  }

  async function loadLists() {
    try {
      const data = await meFetch<{ lists: ListSummary[] }>('/api/lists/me');
      setLists(data.lists);
    } catch {
      setLists([]);
    }
  }

  const loadListsEffect = useEffectEvent(async () => {
    if (!token) {
      setLists([]);
      return;
    }
    await loadLists();
  });

  const loadMySubmissionsEffect = useEffectEvent(async () => {
    if (!token) {
      setMySubmissions([]);
      return;
    }
    try {
      const data = await meFetch<{ submissions: MediaItem[] }>('/api/users/me/submissions');
      setMySubmissions(data.submissions);
    } catch {
      setMySubmissions([]);
    }
  });

  useEffect(() => {
    void Promise.resolve().then(() => loadListsEffect());
    void Promise.resolve().then(() => loadMySubmissionsEffect());
  }, [token]);

  async function createList() {
    if (!newListName.trim()) return;
    setListsBusy(true);
    try {
      await meFetch('/api/lists', {
        method: 'POST',
        body: JSON.stringify({ name: newListName.trim(), isPublic: !newListPrivate }),
      });
      trackAnalyticsEvent('create_list', { is_private: newListPrivate, source: 'profile' });
      setNewListName('');
      setNewListPrivate(false);
      await loadLists();
    } catch {
      // Keep the form populated so the member can retry.
    } finally {
      setListsBusy(false);
    }
  }

  function openShelf(status: ProgressStatus | 'ALL' = 'ALL') {
    setShelfStatus(status);
    setShelfType('ALL');
    setShelfPage(1);
    setShowFullShelf(true);
  }

  function filterShelfByType(type: Exclude<MediaFilterType, ''> | 'ALL') {
    setShelfType(type);
    setShelfPage(1);
  }

  function filterShelfByStatus(status: ProgressStatus | 'ALL') {
    setShelfStatus(status);
    setShelfPage(1);
  }

  return {
    allTypes,
    createList,
    effectiveShelfPage,
    filterShelfByStatus,
    filterShelfByType,
    lists,
    listsBusy,
    mySubmissions,
    newListName,
    newListPrivate,
    openShelf,
    paginatedBookmarks,
    previewBookmarks,
    recentActivity,
    setNewListName,
    setNewListPrivate,
    setShelfPage,
    setShelfStatus,
    setShowFullShelf,
    shelfPageCount,
    shelfStatus,
    shelfType,
    showFullShelf,
    statusBadgeStyle,
    visibleBookmarks,
  };
}
