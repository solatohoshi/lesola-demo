import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ChevronRight, EyeOff, Heart, ListPlus, User } from 'lucide-react';
import type { MediaItem, PublicUserProfile } from '../../types/domain';
import { requestApi } from '../../api/client';
import { Avatar } from '../../components/avatars';
import { CoverFrame } from '../../components/media-display';
import { EmptyState, Panel, Stat } from '../../components/ui';
import { ProfileInterestChips } from './ProfileInterests';
import { API_BASE } from '../application/api';
import { openRoutedLink, publicListPath } from '../application/navigation';
import { seoDescription, usePageMetadata, usePageNoIndex } from '../application/seo';
import { statusLabels } from '../media/catalog-config';
import { formatDate, mediaDetailPath, toneIndex } from '../../utils/media';

export function PublicUserProfilePage({ userId, onSelectItem }: { userId: string; onSelectItem: (item: MediaItem) => void }) {
  const [profile, setProfile] = useState<PublicUserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  usePageNoIndex(Boolean(error) || profile?.isPrivate === true, Boolean(error));
  usePageMetadata(
    profile ? `${profile.displayName}'s Sapphic Lists Profile` : 'Community Member Profile',
    profile
      ? seoDescription(profile.bio ?? '', `Explore ${profile.displayName}'s public sapphic media lists, ratings, reviews, and recently marked titles.`)
      : 'Explore public sapphic media lists, ratings, reviews, and recommendations from a Sapphic Lists community member.',
    profile?.avatarUrl,
  );

  useEffect(() => {
    const controller = new AbortController();
    requestApi<{ profile: PublicUserProfile }>(API_BASE, `/api/users/${encodeURIComponent(userId)}`, {}, { signal: controller.signal })
      .then((data) => setProfile(data.profile))
      .catch((reason) => { if (!controller.signal.aborted) setError(String(reason).replace(/^Error:\s*/, '')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [userId]);

  if (loading) return <div className="stackPage"><p className="muted">Loading profile…</p></div>;
  if (error || !profile) return <div className="stackPage"><EmptyState icon={<User />} title={error || 'Profile unavailable'} /></div>;

  const bookmarks = profile.bookmarks ?? [];
  const counts = profile.bookmarkCounts ?? { total: 0, completed: 0, inProgress: 0, planning: 0 };
  const activityByItem = new Map<string, { id: string; createdAt: string; mediaItem: MediaItem; score: number | null; body: string }>();
  profile.activity?.ratings.forEach((rating) => activityByItem.set(rating.mediaItem.id, { id: rating.mediaItem.id, createdAt: rating.updatedAt, mediaItem: rating.mediaItem, score: rating.score, body: '' }));
  profile.activity?.reviews.forEach((review) => {
    const existing = activityByItem.get(review.mediaItem.id);
    activityByItem.set(review.mediaItem.id, { id: review.mediaItem.id, createdAt: existing && new Date(existing.createdAt) > new Date(review.createdAt) ? existing.createdAt : review.createdAt, mediaItem: review.mediaItem, score: existing?.score ?? null, body: review.body });
  });
  const recentActivity = [...activityByItem.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10);

  return (
    <div className="stackPage mePage publicProfilePage">
      <header className={profile.profileBackgroundUrl ? 'profileHero hasBackgroundImage' : 'profileHero'} style={profile.profileBackgroundUrl ? { backgroundImage: `linear-gradient(90deg, rgb(20 25 23 / 88%), rgb(20 25 23 / 58%)), url(${JSON.stringify(profile.profileBackgroundUrl)})` } : undefined}>
        <div className="profileHeroMain">
          <Avatar user={profile} size={74} />
          <div><p className="eyebrow">Profile</p><h1>{profile.displayName}</h1>{!profile.isPrivate && <p>{profile.bio || 'No bio yet.'}</p>}{!profile.isPrivate && <ProfileInterestChips interests={profile.interests ?? []} />}</div>
        </div>
      </header>

      {profile.isPrivate ? <EmptyState icon={<EyeOff />} title="This person keeps their profile and activity private." /> : <>
        {profile.bookmarkCounts && <div className="statsGrid profileStatsGrid">
          <Stat value={counts.total} label="Total marked" />
          <Stat value={counts.completed} label="Completed" />
          <Stat value={counts.inProgress} label="In progress" />
          <Stat value={counts.planning} label="Planning" />
        </div>}

        {profile.bookmarks && <section className="profileShelfPreview">
          <div className="profileShelfToolbar publicProfileShelfHeading"><div><p className="eyebrow">Library</p><h2>Shelf</h2></div><span className="muted">Recently marked</span></div>
          {bookmarks.length === 0 ? <p className="muted publicProfileEmpty">Nothing marked yet.</p> : <div className="profileShelfRow">{bookmarks.map((bookmark) => <div className="shelfCard" key={bookmark.id}>
            <Link className="shelfCoverBtn" to={mediaDetailPath(bookmark.mediaItem)} onClick={(event) => openRoutedLink(event, () => onSelectItem(bookmark.mediaItem))} aria-label={`View ${bookmark.mediaItem.title}`}><CoverFrame className={`shelfCover tone${toneIndex(bookmark.mediaItem)}`} item={bookmark.mediaItem} /></Link>
            <div className="shelfCardBody"><Link className="shelfTitleBtn" to={mediaDetailPath(bookmark.mediaItem)} onClick={(event) => openRoutedLink(event, () => onSelectItem(bookmark.mediaItem))}>{bookmark.mediaItem.title}</Link><small className="muted">{bookmark.mediaItem.creator ?? ''}</small><span className="shelfStatusBadge">{statusLabels[bookmark.status]}</span><small className="muted">{formatDate(bookmark.updatedAt)}</small></div>
          </div>)}</div>}
        </section>}

        <Panel title="Public lists" icon={<ListPlus size={18} />}>
          <div className="profileListCollection">
            {(profile.lists ?? []).map((list) => <Link className="listCard" key={list.id} to={publicListPath(list.id)}><span className="listCardCopy"><strong>{list.name}</strong><small>{list.description || `${list._count.items} ${list._count.items === 1 ? 'item' : 'items'}`}</small></span><span className="listVisibility public">Public</span><ChevronRight size={18} aria-hidden="true" /></Link>)}
            {(profile.lists?.length ?? 0) === 0 && <div className="profileListsEmpty"><ListPlus size={24} /><p>No public lists yet.</p></div>}
          </div>
        </Panel>

        {profile.activity && <Panel title="Recent ratings and reviews" icon={<Heart size={18} />}><div className="activityList">
          {recentActivity.map((item) => <Link className="activityRow" key={item.id} to={mediaDetailPath(item.mediaItem)} onClick={(event) => openRoutedLink(event, () => onSelectItem(item.mediaItem))}><CoverFrame className={`thumb tone${toneIndex(item.mediaItem)}`} item={item.mediaItem} /><span><strong>{item.mediaItem.title}</strong><small>{item.score ? `${item.score}/5 hearts` : 'Review'} · {formatDate(item.createdAt)}</small>{item.body && <em>{item.body}</em>}</span></Link>)}
          {recentActivity.length === 0 && <p className="muted">No recent public activity.</p>}
        </div></Panel>}
      </>}
    </div>
  );
}
