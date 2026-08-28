import { useEffect, useEffectEvent, useState } from 'react';
import { BookOpen, Bookmark, Disc3, Heart, Image, ListPlus, LogIn, Sparkles, Users } from 'lucide-react';
import type { BookmarkRecord, ListSummary, MediaItem, ProgressStatus, Review } from '../../types/domain';
import { CatalogFilterSelect } from '../../components/CatalogFilterSelect';
import { CoverFrame, GallerySlider, SapphicIndex } from '../../components/media-display';
import { ModalDialog, Panel } from '../../components/ui';
import { MediaCorrectionReport } from './MediaCorrectionReport';
import { MediaItemEditor } from './MediaItemEditor';
import { ReportButton } from '../community/ReportButton';
import { ReviewAuthorMeta, ReviewLikeButton } from './ReviewComponents';
import { API_BASE } from '../application/api';
import { statusLabels } from './catalog-config';
import { providerDomain, providerInfo, type ProviderInfo } from './provider-links';
import { formatMs, isRecord, mediaTypeLabel, screenMeta, toneIndex } from '../../utils/media';
import { trackAnalyticsEvent } from '../../utils/analytics';

export function MediaDetail({
  item,
  markedSelected,
  rating,
  reviewBody,
  ratingPromptOpen,
  busy,
  onRating,
  onReviewBody,
  onRatingPromptHandled,
  onMark,
  onRate,
  onListChanged,
  isAdmin,
  token,
  isSignedIn,
  viewerUserId,
  onOpenSignIn,
  onUpdateImage,
  onReviewDeleted,
  onPersonFilter,
}: {
  item: MediaItem;
  markedSelected?: BookmarkRecord;
  rating: number;
  reviewBody: string;
  ratingPromptOpen: boolean;
  busy: string;
  onRating: (value: number) => void;
  onReviewBody: (value: string) => void;
  onRatingPromptHandled: () => void;
  onMark: (status: ProgressStatus) => Promise<void>;
  onRate: () => void;
  onListChanged: () => Promise<void>;
  isAdmin: boolean;
  token: string;
  isSignedIn: boolean;
  viewerUserId: string;
  onOpenSignIn: () => void;
  onUpdateImage: (url: string) => void;
  onReviewDeleted: (reviewId: string) => void;
  onPersonFilter: (name: string) => void;
}) {
  const [coverDraft, setCoverDraft] = useState(item.coverImageUrl ?? '');
  const [ratingOpen, setRatingOpen] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const handleRatingPromptEffect = useEffectEvent(() => {
    trackAnalyticsEvent('review_started', {
      media_id: item.id,
      media_type: item.type,
      source: 'bookmark_prompt',
    });
    setRatingOpen(true);
    onRatingPromptHandled();
  });

  useEffect(() => {
    if (!ratingPromptOpen) return;
    void Promise.resolve().then(() => handleRatingPromptEffect());
  }, [ratingPromptOpen]);

  const [reviewOverride, setReviewOverride] = useState<Review | null | undefined>(undefined);
  const [reviewEditOpen, setReviewEditOpen] = useState(false);
  const [reviewDraft, setReviewDraft] = useState('');
  const [reviewBusy, setReviewBusy] = useState(false);
  const [deletedReviewId, setDeletedReviewId] = useState('');
  const displayedReview = reviewOverride !== undefined ? reviewOverride : item.viewerReview;
  const visibleReviews = (item.reviews ?? []).filter((review) => review.id !== deletedReviewId);
  const redundantDetailTags = new Set(['sapphic', 'lesbian']);
  const detailRepresentationTags = item.representationTags.filter((tag) => !redundantDetailTags.has(tag.trim().toLowerCase()));
  const detailTags = item.tags.filter((tag) => !redundantDetailTags.has(tag.trim().toLowerCase()));

  const [myLists, setMyLists] = useState<ListSummary[]>([]);
  const [selectedListId, setSelectedListId] = useState('');
  const [newListName, setNewListName] = useState('');
  const [listAddStatus, setListAddStatus] = useState('');

  async function chooseMarkStatus(status: ProgressStatus) {
    await onMark(status);
    setChangingStatus(false);
  }

  function startEditReview() {
    setReviewDraft(displayedReview?.body ?? '');
    setReviewEditOpen(true);
  }

  async function saveReviewEdit() {
    if (!reviewDraft.trim()) return;
    setReviewBusy(true);
    try {
      const data = await detailFetch<{ review: Review }>(`/api/ratings/${item.id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ body: reviewDraft.trim() }),
      });
      setReviewOverride({ ...(displayedReview ?? {}), ...data.review, user: data.review.user ?? displayedReview?.user });
      setReviewEditOpen(false);
    } finally {
      setReviewBusy(false);
    }
  }

  async function deleteReview() {
    if (!displayedReview) return;
    const deletedId = displayedReview.id;
    setReviewBusy(true);
    try {
      await detailFetch(`/api/ratings/${item.id}/review`, { method: 'DELETE' });
      setReviewOverride(null);
      setDeletedReviewId(deletedId);
      setReviewEditOpen(false);
      onReviewDeleted(deletedId);
    } finally {
      setReviewBusy(false);
    }
  }

  async function detailFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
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
      const msg = isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed';
      throw new Error(msg);
    }
    return data as T;
  }

  const loadMyListsEffect = useEffectEvent(async () => {
    if (!isSignedIn) {
      setMyLists([]);
      return;
    }
    try {
      const data = await detailFetch<{ lists: ListSummary[] }>('/api/lists/me');
      setMyLists(data.lists);
    } catch {
      setMyLists([]);
    }
  });

  useEffect(() => {
    void Promise.resolve().then(() => loadMyListsEffect());
  }, [isSignedIn, token]);

  async function addToSelectedList() {
    if (!selectedListId) return;
    if (selectedListId === '__new__' && !newListName.trim()) return;
    setListAddStatus('saving');
    try {
      let listId = selectedListId;
      if (selectedListId === '__new__') {
        const created = await detailFetch<{ list: ListSummary }>('/api/lists', {
          method: 'POST',
          body: JSON.stringify({ name: newListName.trim(), isPublic: true }),
        });
        listId = created.list.id;
        setMyLists((prev) => [{ ...created.list, _count: { items: 0 } }, ...prev]);
        setSelectedListId(listId);
        setNewListName('');
      }
      await detailFetch(`/api/lists/${listId}/items`, {
        method: 'POST',
        body: JSON.stringify({ mediaItemId: item.id }),
      });
      trackAnalyticsEvent('add_to_list', {
        media_id: item.id,
        media_type: item.type,
        created_new_list: selectedListId === '__new__',
      });
      await onListChanged();
      setListAddStatus('added');
    } catch {
      setListAddStatus('');
    }
  }

  return (
    <article className="detailCard">
      <CoverFrame className={`detailCover tone${toneIndex(item)}`} item={item} />
      <div className="detailHeader">
        <div className="detailHeaderText">
          <p className="eyebrow">{mediaTypeLabel(item.type)}</p>
          <h1>{item.title}</h1>
          {item.originalTitle && item.originalTitle.trim().toLocaleLowerCase() !== item.title.trim().toLocaleLowerCase() && (
            <p className="originalTitle" lang="und">{item.originalTitle}</p>
          )}
          <p className="muted">
            {item.type === 'MOVIE' || item.type === 'TV'
              // Movies/TV: no creator line — just year · country (· runtime) under the title.
              ? (screenMeta(item) || 'LESOLA catalog')
              : item.type === 'ANIME'
                ? <>
                    {screenMeta(item) || 'LESOLA catalog'}
                    {item.creator ? ` · Produced by ${item.creator}` : ''}
                  </>
                : <>
                  {item.creator
                    ? (
                      <a
                        className="creatorLink"
                        href={`/?personName=${encodeURIComponent(item.creator)}`}
                        onClick={(event) => {
                          event.preventDefault();
                          onPersonFilter(item.creator!);
                        }}
                      >
                        {item.creator}
                      </a>
                    )
                    : 'LESOLA catalog'}
                  {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                  {item.country ? ` · ${item.country}` : ''}
                </>}
          </p>
          <div className="mediaEditActions">
            <MediaItemEditor item={item} token={token} isSignedIn={isSignedIn} onOpenSignIn={onOpenSignIn} />
            <MediaCorrectionReport item={item} token={token} isSignedIn={isSignedIn} onOpenSignIn={onOpenSignIn} />
          </div>
          {item.prominence && (
            <p className="muted prominenceRow">
              <span className="prominenceLabel">Sapphic index</span>
              <SapphicIndex prominence={item.prominence} size={17} />
              <span className="prominenceTier">{item.prominence}</span>
            </p>
          )}
        </div>
        <div className="detailActions">
          {isSignedIn ? (
            <>
              <div className="markBox">
                {(!markedSelected || changingStatus) ? (
                  <CatalogFilterSelect
                    value=""
                    emptyLabel={busy === 'mark' ? 'Saving…' : markedSelected ? 'Select a new status…' : 'Mark as…'}
                    options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))}
                    onChange={(status) => { if (status && busy !== 'mark') void chooseMarkStatus(status as ProgressStatus); }}
                  />
                ) : (
                  <>
                    <button className="markedStatusButton" type="button" disabled><Bookmark size={16} />{statusLabels[markedSelected.status]}</button>
                    <button className="changeStatusButton secondaryButton" type="button" onClick={() => setChangingStatus(true)}>Change Status</button>
                  </>
                )}
              </div>
              <div className="listAddBox">
                <CatalogFilterSelect
                  value={selectedListId}
                  emptyLabel="Add to a list…"
                  options={[...myLists.map((list) => ({ value: list.id, label: list.name })), { value: '__new__', label: '+ Create new list…' }]}
                  onChange={(value) => { setSelectedListId(value); setListAddStatus(''); }}
                />
                {selectedListId === '__new__' && (
                  <input
                    className="newListInput"
                    value={newListName}
                    onChange={(event) => { setNewListName(event.target.value); setListAddStatus(''); }}
                    placeholder="New list name"
                    aria-label="New list name"
                  />
                )}
                <button
                  type="button"
                  onClick={() => void addToSelectedList()}
                  disabled={
                    !selectedListId ||
                    listAddStatus === 'saving' ||
                    (selectedListId === '__new__' && !newListName.trim())
                  }
                >
                  <ListPlus size={16} />
                  {listAddStatus === 'added'
                    ? 'Added'
                    : listAddStatus === 'saving'
                      ? 'Saving…'
                      : selectedListId === '__new__'
                        ? 'Create & add'
                        : 'Add'}
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="secondaryButton" onClick={onOpenSignIn}>
              <LogIn size={16} />
              Sign in to mark, rate, or add to a list
            </button>
          )}
        </div>
      </div>
      <div className="tagRow">
        {detailRepresentationTags.map((tag) => <span key={tag} style={{ background: '#f8e2e3', color: '#a92840' }}>{tag}</span>)}
        {detailTags.map((tag) => <span key={tag}>{tag}</span>)}
        {detailTags.length === 0 && detailRepresentationTags.length === 0 && <span>needs curation</span>}
      </div>
      <p style={{ whiteSpace: 'pre-wrap', lineHeight: '1.75' }}>
        {item.description ?? 'A catalog item ready for sapphic relevance notes, group reviews, and legal links.'}
      </p>
      {(() => {
        const seen = new Set<string>();
        const providers = (item.whereToWatch ?? [])
          .map(providerInfo)
          .filter((p): p is ProviderInfo => p !== null && !seen.has(p.slug) && (seen.add(p.slug), true));
        if (providers.length === 0) return null;
        return (
          <div className="watchRow">
            <span className="watchLabel">{item.type === 'GAME' ? 'Where to play' : 'Where to watch'}</span>
            <div className="watchProviders">
              {providers.map((p) => {
                const domain = providerDomain(p.url);
                const inner = <>
                  {domain
                    ? <img
                        className="watchLogo"
                        src={`https://icons.duckduckgo.com/ip3/${domain}.ico`}
                        alt=""
                        loading="lazy"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    : <span className="watchDot" />}
                  <span>{p.name}</span>
                </>;
                return p.url
                  ? <a
                      key={p.slug}
                      className="watchProvider"
                      href={p.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      style={{ borderLeftColor: p.color }}
                      onClick={() => trackAnalyticsEvent('where_to_watch_click', {
                        media_id: item.id,
                        media_type: item.type,
                        provider: p.slug,
                      })}
                    >{inner}</a>
                  : <span key={p.slug} className="watchProvider" style={{ borderLeftColor: p.color }}>{inner}</span>;
              })}
            </div>
          </div>
        );
      })()}
      {item.type !== 'TV' && item.externalUrl && (
        <a
          href={item.externalUrl}
          className="wheretofind"
          target="_blank"
          rel="noreferrer noopener"
          onClick={() => trackAnalyticsEvent('where_to_find_click', {
            media_id: item.id,
            media_type: item.type,
          })}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.875rem', color: '#a92840', fontWeight: 700 }}
        >
          {item.type === 'GAME' ? 'Official game page ↗' : 'Where to find it ↗'}
        </a>
      )}
      {item.tracks && item.tracks.length > 0 && (
        <Panel title="Tracklist" icon={<Disc3 size={18} />}>
          <ol className="tracklist">
            {item.tracks.map((t) => (
              <li key={t.id}>
                <span className="trackNum">{t.position}</span>
                <span className="trackTitle">{t.title}</span>
                {t.durationMs != null && <span className="trackDuration">{formatMs(t.durationMs)}</span>}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      {item.chapters && item.chapters.length > 0 && (
        <Panel title="Table of Contents" icon={<BookOpen size={18} />}>
          <ol className="chapterList">
            {item.chapters.map((c) => (
              <li key={c.id}>{c.position}. {c.title}</li>
            ))}
          </ol>
        </Panel>
      )}

      {item.credits && item.credits.length > 0 && (
        <Panel title="Cast & Crew" icon={<Users size={18} />} className="castPanel">
          <div
            className="castGrid"
            role="region"
            aria-label="Cast and crew. Swipe or scroll horizontally to see more people."
            tabIndex={0}
          >
            {item.credits.map((credit) => (
              <button
                key={credit.id}
                type="button"
                className="castCard"
                onClick={() => onPersonFilter(credit.person.name)}
              >
                {credit.person.photoUrl
                  ? <img src={credit.person.photoUrl} alt={credit.person.name} className="castPhoto" />
                  : <span className="castAvatar">{credit.person.name[0]}</span>}
                <span className="castName" title={credit.person.name}>{credit.person.name}</span>
                <small className="castRole">{credit.character ?? credit.role}</small>
              </button>
            ))}
          </div>
        </Panel>
      )}

      {item.mediaPhotos && item.mediaPhotos.length > 0 && (
        <Panel title="Gallery" icon={<Image size={18} />} className="galleryPanel">
          <GallerySlider photos={item.mediaPhotos} />
        </Panel>
      )}

      {isAdmin && (
        <div className="curationNote">
          <label className="field">
            <span>Image URL</span>
            <input
              value={coverDraft}
              onChange={(event) => setCoverDraft(event.target.value)}
              placeholder="https://..."
            />
          </label>
          <button type="button" onClick={() => onUpdateImage(coverDraft)} disabled={busy === 'image'}>
            <Sparkles size={16} />
            Save image
          </button>
        </div>
      )}

      {(item.viewerRating || displayedReview) && (
        <section className="viewerReview">
          <h3>Your rating and review</h3>
          {item.viewerRating && (
            <div className="staticHeartScale" aria-label={`${item.viewerRating.score} out of 5 hearts`}>
              {[1, 2, 3, 4, 5].map((value) => (
                <Heart
                  className={item.viewerRating && item.viewerRating.score >= value ? 'staticHeart active' : 'staticHeart'}
                  key={value}
                  size={22}
                />
              ))}
            </div>
          )}
          {reviewEditOpen ? (
            <div className="reviewEditForm">
              <textarea aria-label="Edit your review" value={reviewDraft} onChange={(event) => setReviewDraft(event.target.value)} />
              <div className="buttonRow">
                <button type="button" onClick={() => void saveReviewEdit()} disabled={reviewBusy || !reviewDraft.trim()}>
                  Save
                </button>
                <button className="secondaryButton" type="button" onClick={() => setReviewEditOpen(false)} disabled={reviewBusy}>
                  Cancel
                </button>
              </div>
            </div>
          ) : displayedReview ? (
            <article className="reviewCard viewerReviewCard">
              <ReviewAuthorMeta review={displayedReview} fallbackName="You" />
              <p className="reviewCardBody">{displayedReview.body}</p>
              <div className="buttonRow reviewOwnerActions">
                <button className="secondaryButton" type="button" onClick={startEditReview} disabled={reviewBusy}>
                  Edit review
                </button>
                <button className="secondaryButton" type="button" onClick={() => void deleteReview()} disabled={reviewBusy}>
                  Delete review
                </button>
              </div>
            </article>
          ) : (
            <p className="muted">No review text yet.</p>
          )}
        </section>
      )}

      {ratingOpen && (
        <ModalDialog open onClose={() => setRatingOpen(false)} labelledBy="rating-title" className="ratingModal">
            <div className="rowHeader">
              <div>
                <p className="eyebrow">Rate</p>
                <h3 id="rating-title">{item.title}</h3>
              </div>
            </div>
            <div className="heartScale" aria-label="Rating out of five hearts">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  className={rating >= value ? 'heartButton active' : 'heartButton'}
                  key={value}
                  type="button"
                  onClick={() => onRating(value)}
                  aria-label={`${value} heart${value === 1 ? '' : 's'}`}
                >
                  <Heart size={50} />
                </button>
              ))}
            </div>
            <label className="field">
              <span>Comment</span>
              <textarea
                value={reviewBody}
                onChange={(event) => onReviewBody(event.target.value)}
                placeholder="What should groups know?"
              />
            </label>
            <div className="buttonRow">
              <button
                type="button"
                onClick={() => {
                  onRate();
                  setRatingOpen(false);
                }}
                disabled={busy === 'rate' || rating === 0}
              >
                <Heart size={16} />
                Save rating
              </button>
              <button className="secondaryButton" type="button" onClick={() => setRatingOpen(false)}>
                Cancel
              </button>
            </div>
        </ModalDialog>
      )}

      <section className="reviews">
        <h3>Community reviews</h3>
        <div className="reviewList">
          {visibleReviews.slice(0, 5).map((review) => (
            <article className="reviewCard" key={review.id}>
              <ReviewAuthorMeta review={review} />
              <p className="reviewCardBody">{review.body}</p>
              <div className="reviewCardFooter">
                <ReviewLikeButton review={review} token={token} isSignedIn={isSignedIn} isOwnReview={review.user?.id === viewerUserId} />
                {isSignedIn && <ReportButton token={token} targetType="REVIEW" targetId={review.id} />}
              </div>
            </article>
          ))}
          {visibleReviews.length === 0 && <p className="muted reviewEmpty">No reviews yet.</p>}
        </div>
      </section>
    </article>
  );
}
