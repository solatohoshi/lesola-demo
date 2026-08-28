import { useState } from 'react';
import { Heart } from 'lucide-react';
import type { Review } from '../../types/domain';
import { Avatar } from '../../components/avatars';
import { authenticatedApi } from '../application/api';
import { UserProfileLink } from '../profile/UserProfileLink';

export function ReviewAuthorMeta({ review, fallbackName = 'LESOLA user' }: { review: Review; fallbackName?: string }) {
  const displayName = review.user?.displayName ?? fallbackName;
  const date = new Date(review.createdAt);
  const timestamp = Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);

  return (
    <div className="reviewAuthorMeta">
      <Avatar user={{ displayName, avatarUrl: review.user?.avatarUrl }} size={38} />
      <span>
        {review.user ? <UserProfileLink user={review.user} /> : <strong>{displayName}</strong>}
        {timestamp && <time dateTime={review.createdAt}>{timestamp}</time>}
      </span>
    </div>
  );
}

export function ReviewLikeButton({ review, token, isSignedIn, isOwnReview }: { review: Review; token: string; isSignedIn: boolean; isOwnReview: boolean }) {
  const [liked, setLiked] = useState(Boolean(review.viewerLiked));
  const [count, setCount] = useState(review.likeCount ?? 0);
  const [busy, setBusy] = useState(false);

  async function toggleLike() {
    if (!isSignedIn || isOwnReview || busy) return;
    setBusy(true);
    try {
      const data = await authenticatedApi<{ liked: boolean; likeCount: number }>(token, `/api/ratings/reviews/${review.id}/like`, { method: liked ? 'DELETE' : 'PUT' });
      setLiked(data.liked);
      setCount(data.likeCount);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      className={liked ? 'reviewLikeButton active' : 'reviewLikeButton'}
      type="button"
      onClick={() => void toggleLike()}
      disabled={!isSignedIn || isOwnReview || busy}
      aria-pressed={liked}
      title={!isSignedIn ? 'Sign in to like reviews' : isOwnReview ? 'This is your review' : liked ? 'Unlike review' : 'Like review'}
    >
      <Heart size={15} fill={liked ? 'currentColor' : 'none'} />
      <span>{count}</span>
      <span className="reviewLikeLabel">{count === 1 ? 'like' : 'likes'}</span>
    </button>
  );
}
