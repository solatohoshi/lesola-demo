import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ListPlus } from 'lucide-react';
import type { ListDetail, MediaItem } from '../../types/domain';
import { requestApi } from '../../api/client';
import { MediaCard } from '../../components/media-display';
import { EmptyState } from '../../components/ui';
import { API_BASE } from '../application/api';
import { UserProfileLink } from './UserProfileLink';
import { seoDescription, usePageMetadata, usePageNoIndex } from '../application/seo';

export function PublicListPage({
  listId,
  legacyOwnerId,
  legacyListName,
  token,
  viewerUserId,
  onSelectItem,
}: {
  listId?: string;
  legacyOwnerId?: string;
  legacyListName?: string;
  token: string;
  viewerUserId?: string;
  onSelectItem: (item: MediaItem) => void;
}) {
  const [list, setList] = useState<ListDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const totalPages = Math.max(1, Math.ceil((list?.items.length ?? 0) / pageSize));
  const effectivePage = Math.min(page, totalPages);
  const visibleItems = list?.items.slice((effectivePage - 1) * pageSize, effectivePage * pageSize) ?? [];
  usePageNoIndex(Boolean(error) || list?.isPublic === false, Boolean(error));
  const fallbackName = legacyListName || 'Public list';
  usePageMetadata(
    list ? `${list.name} by ${list.user?.displayName ?? 'a community member'}` : `${fallbackName} — Public List`,
    list
      ? seoDescription(list.description ?? '', `Browse all ${list._count.items} sapphic media picks in ${list.name}, a public list by ${list.user?.displayName ?? 'a Sapphic Lists member'}.`)
      : `Browse ${legacyListName ? `the public sapphic media list ${legacyListName}` : 'a public sapphic media list'} on Sapphic Lists.`,
  );

  useEffect(() => {
    const controller = new AbortController();
    const requestPath = listId
      ? `/api/lists/${encodeURIComponent(listId)}`
      : `/api/lists/user/${encodeURIComponent(legacyOwnerId ?? '')}/${encodeURIComponent(legacyListName ?? '')}`;
    requestApi<{ list: ListDetail }>(
      API_BASE,
      requestPath,
      token ? { Authorization: `Bearer ${token}` } : {},
      { signal: controller.signal },
    )
      .then((data) => setList(data.list))
      .catch((reason) => { if (!controller.signal.aborted) setError(String(reason).replace(/^Error:\s*/, '')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [legacyListName, legacyOwnerId, listId, token]);

  if (loading) return <div className="stackPage publicListPage"><p className="muted">Loading list…</p></div>;
  if (error || !list) return <div className="stackPage publicListPage"><EmptyState icon={<ListPlus />} title={error || 'List unavailable'} /></div>;

  return (
    <div className="stackPage publicListPage">
      <Link className="secondaryButton backButton" to={list.user?.id === viewerUserId ? '/me' : list.user ? `/users/${encodeURIComponent(list.user.id)}` : '/'}><ArrowLeft size={16} /> Back to profile</Link>
      <header className="pageHeader compact publicListHeader">
        <p className="eyebrow">{list.isPublic ? 'Public list' : 'Private list'}</p>
        <h1>{list.name}</h1>
        <p className="muted">
          Curated by {list.user ? <UserProfileLink user={list.user} /> : 'a community member'} · {list._count.items} {list._count.items === 1 ? 'item' : 'items'}
        </p>
        {list.description && <p>{list.description}</p>}
      </header>
      {list.items.length > 0 ? (
        <>
          <div className="mediaGrid publicListGrid">
            {visibleItems.map((entry, index) => (
              <div className="publicListItem" key={entry.id}>
                <MediaCard item={entry.mediaItem} index={(effectivePage - 1) * pageSize + index} selected={false} onClick={() => onSelectItem(entry.mediaItem)} analyticsContext="public_list" />
                {entry.note && <p className="publicListNote">{entry.note}</p>}
              </div>
            ))}
          </div>
          <nav className="paginationBar" aria-label="List pages">
            <span>Page {effectivePage} of {totalPages} · {list._count.items} {list._count.items === 1 ? 'item' : 'items'}</span>
            <div className="buttonRow">
              <button className="secondaryButton" type="button" onClick={() => setPage(Math.max(1, effectivePage - 1))} disabled={effectivePage === 1}>Previous</button>
              <button className="secondaryButton" type="button" onClick={() => setPage(Math.min(totalPages, effectivePage + 1))} disabled={effectivePage === totalPages}>Next</button>
            </div>
          </nav>
        </>
      ) : <p className="muted">This list does not contain any items yet.</p>}
    </div>
  );
}
