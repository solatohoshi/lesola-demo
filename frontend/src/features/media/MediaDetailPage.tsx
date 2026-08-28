import { useEffect } from 'react';
import { Link } from 'react-router';
import { Sparkles } from 'lucide-react';
import type { BookmarkRecord, MediaItem, ProgressStatus } from '../../types/domain';
import { MediaCard } from '../../components/media-display';
import { Panel } from '../../components/ui';
import { openRoutedLink } from '../application/navigation';
import { seoDescription, usePageMetadata } from '../application/seo';
import { mediaTypeLabel } from '../../utils/media';
import { trackAnalyticsEvent } from '../../utils/analytics';
import { IncludedListsPanel } from './IncludedListsPanel';
import { MediaDetail } from './MediaDetail';

export function DetailPage({
  item,
  recommendations,
  markedSelected,
  rating,
  reviewBody,
  ratingPromptOpen,
  busy,
  isAdmin,
  token,
  isSignedIn,
  viewerUserId,
  onBack,
  onOpenSignIn,
  onSelectItem,
  onRating,
  onReviewBody,
  onRatingPromptHandled,
  onMark,
  onRate,
  onListChanged,
  onUpdateImage,
  onReviewDeleted,
  onPersonFilter,
}: {
  item: MediaItem;
  recommendations: MediaItem[];
  markedSelected?: BookmarkRecord;
  rating: number;
  reviewBody: string;
  ratingPromptOpen: boolean;
  busy: string;
  isAdmin: boolean;
  token: string;
  isSignedIn: boolean;
  viewerUserId: string;
  onBack: () => void;
  onOpenSignIn: () => void;
  onSelectItem: (item: MediaItem) => void;
  onRating: (value: number) => void;
  onReviewBody: (value: string) => void;
  onRatingPromptHandled: () => void;
  onMark: (status: ProgressStatus) => Promise<void>;
  onRate: () => void;
  onListChanged: () => Promise<void>;
  onUpdateImage: (url: string) => void;
  onReviewDeleted: (reviewId: string) => void;
  onPersonFilter: (name: string) => void;
}) {
  usePageMetadata(
    `${item.title} — ${mediaTypeLabel(item.type)}`,
    seoDescription(
      item.description ?? '',
      `Explore ${item.title}${item.creator ? ` by ${item.creator}` : ''}, including ratings, reviews, related recommendations, and where to watch or find it.`,
    ),
    item.coverImageUrl,
  );

  useEffect(() => {
    trackAnalyticsEvent('view_item', {
      content_type: 'media',
      media_id: item.id,
      media_type: item.type,
    });
  }, [item.id, item.type]);

  return (
    <div className="stackPage detailPage">
      <Link className="secondaryButton backButton" to="/" onClick={(event) => openRoutedLink(event, onBack)}>
        Back to Browse
      </Link>

      <MediaDetail
        key={item.id}
        item={item}
        markedSelected={markedSelected}
        rating={rating}
        reviewBody={reviewBody}
        ratingPromptOpen={ratingPromptOpen}
        busy={busy}
        onRating={onRating}
        onReviewBody={onReviewBody}
        onRatingPromptHandled={onRatingPromptHandled}
        onMark={onMark}
        onRate={onRate}
        onListChanged={onListChanged}
        isAdmin={isAdmin}
        token={token}
        isSignedIn={isSignedIn}
        viewerUserId={viewerUserId}
        onOpenSignIn={onOpenSignIn}
        onUpdateImage={onUpdateImage}
        onReviewDeleted={onReviewDeleted}
        onPersonFilter={onPersonFilter}
      />

      {item.includedInLists && <IncludedListsPanel lists={item.includedInLists} />}

      <Panel title="Similar picks" icon={<Sparkles size={18} />}>
        <div
          className="recommendationGrid similarPicksGrid"
          role="region"
          aria-label="Similar picks. Swipe or scroll horizontally to see more."
          tabIndex={0}
        >
          {recommendations.map((recommendation, index) => (
            <MediaCard
              item={recommendation}
              index={index}
              key={recommendation.id}
              onClick={() => onSelectItem(recommendation)}
              selected={false}
              analyticsContext="similar_picks"
            />
          ))}
          {recommendations.length === 0 && (
            <p className="muted">No similar items yet. More tags will make recommendations sharper.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}
