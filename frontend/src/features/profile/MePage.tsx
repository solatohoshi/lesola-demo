import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Bell, ChevronLeft, ChevronRight, Eye, Heart, ListPlus, LogIn, LogOut, Menu, Plus, Settings, ShieldCheck, User, X } from 'lucide-react';
import type { AuthUser, BookmarkRecord, MediaItem, UserActivity } from '../../types/domain';
import { CoverFrame } from '../../components/media-display';
import { Avatar } from '../../components/avatars';
import { Panel, Stat } from '../../components/ui';
import { ProfileInterestChips } from './ProfileInterests';
import { openRoutedLink, publicListPath } from '../application/navigation';
import { statusLabels } from '../media/catalog-config';
import type { SettingsSection } from '../settings/types';
import { formatDate, mediaDetailPath, mediaTypeLabel, toneIndex } from '../../utils/media';
import { useMePageData } from './useMePageData';

export function MePage({
  user,
  token,
  bio,
  profileBackgroundUrl,
  bookmarks,
  activity,
  onSelectItem,
  onOpenSettings,
  onLogout,
  onRemoveBookmark,
}: {
  user: AuthUser | null;
  token: string;
  bio: string;
  profileBackgroundUrl: string | null;
  bookmarks: BookmarkRecord[];
  activity: UserActivity;
  onSelectItem: (item: MediaItem) => void;
  onOpenSettings: (section?: SettingsSection) => void;
  onLogout: () => void;
  onRemoveBookmark: (mediaItemId: string) => void;
}) {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const {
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
  } = useMePageData({ bookmarks, activity, token });

  function renderBookmarkCard(bookmark: BookmarkRecord) {
    const bookmarkMediaPath = mediaDetailPath(bookmark.mediaItem);
    return (
      <div className="shelfCard" key={bookmark.id}>
        <Link className="shelfCoverBtn" to={bookmarkMediaPath} onClick={(event) => openRoutedLink(event, () => onSelectItem(bookmark.mediaItem))} aria-label={`View ${bookmark.mediaItem.title}`}>
          <CoverFrame className={`shelfCover tone${toneIndex(bookmark.mediaItem)}`} item={bookmark.mediaItem} />
        </Link>
        <div className="shelfCardBody">
          <Link className="shelfTitleBtn" to={bookmarkMediaPath} onClick={(event) => openRoutedLink(event, () => onSelectItem(bookmark.mediaItem))}>{bookmark.mediaItem.title}</Link>
          <small className="muted">{bookmark.mediaItem.creator ?? ''}</small>
          <span className="shelfStatusBadge" style={statusBadgeStyle[bookmark.status]}>{statusLabels[bookmark.status]}</span>
          <small className="muted">{formatDate(bookmark.updatedAt)}</small>
          <button className="shelfRemoveBtn" type="button" onClick={() => onRemoveBookmark(bookmark.mediaItemId)} aria-label={`Remove ${bookmark.mediaItem.title} from shelf`}>Remove</button>
        </div>
      </div>
    );
  }

  if (showFullShelf) {
    return (
      <div className="stackPage mePage fullShelfPage">
        <button className="secondaryButton backButton" type="button" onClick={() => setShowFullShelf(false)}><ArrowLeft size={16} /> Back to Profile</button>
        <header className="pageHeader compact rowHeader">
          <div><p className="eyebrow">Profile</p><h2>My Shelf</h2><p>Browse everything you have marked.</p></div>
          <strong>{visibleBookmarks.length} items</strong>
        </header>
        <div className="shelfFilters">
          <div className="segmented" aria-label="Filter shelf by media type">
            <button className={shelfType === 'ALL' ? 'segment active' : 'segment'} type="button" onClick={() => filterShelfByType('ALL')}>All categories</button>
            {allTypes.map((type) => <button className={shelfType === type.value ? 'segment active' : 'segment'} key={type.value} type="button" onClick={() => filterShelfByType(type.value)}>{type.label}</button>)}
          </div>
          <div className="segmented" aria-label="Filter shelf by status">
            {([['ALL', 'All statuses'], ['WANT_TO_START', 'Planning'], ['IN_PROGRESS', 'In progress'], ['COMPLETED', 'Completed'], ['DROPPED', 'Dropped']] as const).map(([value, label]) => (
              <button className={shelfStatus === value ? 'segment active' : 'segment'} key={value} type="button" onClick={() => filterShelfByStatus(value)}>{label}</button>
            ))}
          </div>
        </div>
        {visibleBookmarks.length === 0
          ? <p className="muted shelfEmpty">No items match these filters.</p>
          : <div className="shelfGrid fullShelfGrid">{paginatedBookmarks.map(renderBookmarkCard)}</div>}
        {shelfPageCount > 1 && (
          <nav className="shelfPagination" aria-label="Shelf pages">
            <button className="secondaryButton" type="button" onClick={() => setShelfPage(Math.max(1, effectiveShelfPage - 1))} disabled={effectiveShelfPage === 1}><ChevronLeft size={16} /> Previous</button>
            <span>Page {effectiveShelfPage} of {shelfPageCount}</span>
            <button className="secondaryButton" type="button" onClick={() => setShelfPage(Math.min(shelfPageCount, effectiveShelfPage + 1))} disabled={effectiveShelfPage === shelfPageCount}>Next <ChevronRight size={16} /></button>
          </nav>
        )}
      </div>
    );
  }

  return (
    <div className="stackPage mePage">
      <header
        className={profileBackgroundUrl ? 'profileHero hasBackgroundImage' : 'profileHero'}
        style={profileBackgroundUrl ? {
          backgroundImage: `linear-gradient(90deg, rgb(20 25 23 / 88%), rgb(20 25 23 / 58%)), url(${JSON.stringify(profileBackgroundUrl)})`,
        } : undefined}
      >
        <button
          className="profileMenuButton"
          type="button"
          onClick={() => setProfileMenuOpen(true)}
          aria-label="Open profile menu"
          aria-expanded={profileMenuOpen}
          aria-controls="profile-mobile-menu"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <div className="profileHeroMain">
          {user ? <Avatar user={user} size={74} /> : <span className="avatar">L</span>}
          <div>
            <p className="eyebrow">Profile</p>
            <h2>{user?.displayName ?? 'Your LESOLA profile'}</h2>
            <p>{user ? bio : 'Sign in to keep marked media, ratings, reviews, and personal lists together.'}</p>
            <ProfileInterestChips interests={user?.interests ?? []} />
          </div>
        </div>
        <div className="profileHeroActions">
          {user && (
            <button className="profileLogoutButton" type="button" onClick={onLogout}>
              <LogOut size={17} /> Logout
            </button>
          )}
          <button className="profileSettingsButton" type="button" onClick={() => onOpenSettings('profile')} aria-label="Open settings">
            <Settings size={19} />
          </button>
        </div>
      </header>

      {profileMenuOpen && (
        <>
          <button className="profileMenuBackdrop" type="button" onClick={() => setProfileMenuOpen(false)} aria-label="Close profile menu" />
          <aside className="profileMobileMenu" id="profile-mobile-menu" role="dialog" aria-modal="true" aria-label="Profile menu">
            <div className="profileMobileMenuHeader">
              <strong>Settings</strong>
              <button className="iconButton" type="button" onClick={() => setProfileMenuOpen(false)} aria-label="Close profile menu">
                <X size={20} />
              </button>
            </div>
            <nav className="profileMobileMenuNav" aria-label="Profile settings">
              {user ? (
                <>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenSettings('profile'); }}><User size={18} /> Profile</button>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenSettings('account'); }}><ShieldCheck size={18} /> Account</button>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenSettings('privacy'); }}><Eye size={18} /> Privacy</button>
                  <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenSettings('notifications'); }}><Bell size={18} /> Notifications</button>
                </>
              ) : (
                <button type="button" onClick={() => { setProfileMenuOpen(false); onOpenSettings('profile'); }}><LogIn size={18} /> Sign in</button>
              )}
            </nav>
            {user && (
              <button className="profileMobileMenuLogout" type="button" onClick={() => { setProfileMenuOpen(false); onLogout(); }}>
                <LogOut size={18} /> Logout
              </button>
            )}
          </aside>
        </>
      )}

      <div className="statsGrid profileStatsGrid">
        <Stat value={bookmarks.length} label="Total marked" onClick={() => openShelf('ALL')} />
        <Stat value={bookmarks.filter((b) => b.status === 'COMPLETED').length} label="Completed" onClick={() => openShelf('COMPLETED')} />
        <Stat value={bookmarks.filter((b) => b.status === 'IN_PROGRESS').length} label="In progress" onClick={() => openShelf('IN_PROGRESS')} />
        <Stat value={bookmarks.filter((b) => b.status === 'WANT_TO_START').length} label="Planning" onClick={() => openShelf('WANT_TO_START')} />
      </div>

      <section className="profileShelfPreview">
        <div className="profileShelfToolbar">
          <div className="segmented" aria-label="Filter by media type">
            <button className={shelfType === 'ALL' ? 'segment active' : 'segment'} type="button" onClick={() => filterShelfByType('ALL')}>All</button>
            {allTypes.map((type) => (
              <button className={shelfType === type.value ? 'segment active' : 'segment'} key={type.value} type="button" onClick={() => filterShelfByType(type.value)}>{type.label}</button>
            ))}
          </div>
          <button className="shelfArrowButton" type="button" onClick={() => { setShelfStatus('ALL'); setShelfPage(1); setShowFullShelf(true); }} aria-label="View full shelf"><span>View all</span><ChevronRight size={20} /></button>
        </div>
        {previewBookmarks.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center', padding: '2rem 0' }}>
            {token ? 'Nothing here yet — browse and mark some media.' : 'Sign in to start your shelf.'}
          </p>
        ) : (
          <div className="profileShelfRow">{previewBookmarks.map(renderBookmarkCard)}</div>
        )}
      </section>

      {token && (
        <Panel title="My Lists" icon={<ListPlus size={18} />}>
          <div className="profileListsOverview">
            <div className="profileListCollection">
              {lists.map((list) => (
                <Link
                  key={list.id}
                  className="listCard"
                  to={publicListPath(list.id)}
                >
                  <span className="listCardCopy">
                    <strong>{list.name}</strong>
                    <small>{list._count.items} {list._count.items === 1 ? 'item' : 'items'}</small>
                  </span>
                  <span className={list.isPublic ? 'listVisibility public' : 'listVisibility'}>{list.isPublic ? 'Public' : 'Private'}</span>
                  <ChevronRight size={18} aria-hidden="true" />
                </Link>
              ))}
              {lists.length === 0 && (
                <div className="profileListsEmpty">
                  <ListPlus size={24} aria-hidden="true" />
                  <p>No lists yet. Create one to collect your favourites.</p>
                </div>
              )}
            </div>

            <form className="profileListCreateForm" onSubmit={(event) => { event.preventDefault(); void createList(); }}>
              <div className="profileListCreateIntro">
                <strong>Create a new list</strong>
                <small>Give your collection a memorable name.</small>
              </div>
              <label className="profileListNameField">
                <span>List name</span>
                <input
                  className="profileListNameInput"
                  type="text"
                  value={newListName}
                  onChange={(event) => setNewListName(event.target.value)}
                  placeholder="e.g. Comfort reads"
                  maxLength={80}
                  autoComplete="off"
                />
              </label>
              <label className="profileListPrivacy">
                <input type="checkbox" checked={newListPrivate} onChange={(event) => setNewListPrivate(event.target.checked)} />
                <span className="profileListCheckbox" aria-hidden="true" />
                <span>
                  <strong>Make list private</strong>
                  <small>Only you can open it</small>
                </span>
              </label>
              <button className="profileListCreateButton" type="submit" disabled={listsBusy || !newListName.trim()}>
                <Plus size={18} />
                {listsBusy ? 'Creating…' : 'Create list'}
              </button>
            </form>
          </div>
        </Panel>
      )}

      {token && (
        <Panel title="My Submissions" icon={<Plus size={18} />}>
          {mySubmissions.length === 0 && <p className="muted">You haven't submitted any media yet.</p>}
          <div className="adminList">
            {mySubmissions.map((submission) => (
              <div className="adminListRow" key={submission.id}>
                <span>
                  <strong>{submission.title}</strong>
                  <small className="muted">{mediaTypeLabel(submission.type)} · {submission.pending ? 'Pending review' : 'Approved'}</small>
                </span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <Panel title="Recent ratings and reviews" icon={<Heart size={18} />}>
        <div className="activityList">
          {recentActivity.map((activityItem) => (
            <Link
              className="activityRow"
              key={activityItem.id}
              to={mediaDetailPath(activityItem.mediaItem)}
              onClick={(event) => openRoutedLink(event, () => onSelectItem(activityItem.mediaItem))}
            >
              <CoverFrame className={`thumb tone${toneIndex(activityItem.mediaItem)}`} item={activityItem.mediaItem} />
              <span>
                <strong>{activityItem.mediaItem.title}</strong>
                <small>
                  {activityItem.score ? `${activityItem.score}/5 hearts` : 'Review'} · {formatDate(activityItem.createdAt)}
                </small>
                {activityItem.body && <em>{activityItem.body}</em>}
              </span>
            </Link>
          ))}
          {recentActivity.length === 0 && (
            <p className="muted">{token ? 'Your latest ratings and reviews will show here.' : 'Sign in to rate and review media.'}</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
