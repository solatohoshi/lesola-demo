import { useEffect, useEffectEvent, useState } from 'react';
import { Star } from 'lucide-react';
import type { MediaItem } from '../../../types/domain';
import { CoverFrame } from '../../../components/media-display';
import { Panel } from '../../../components/ui';
import { authenticatedApi } from '../../application/api';
import { formatDate } from '../../../utils/media';

type AdminReviewRecord = {
  id: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  user: { id: string; displayName: string; email: string };
  mediaItem: Pick<MediaItem, 'id' | 'title' | 'type' | 'coverImageUrl'>;
};

export function AdminReviewsManager({ token, onChanged }: { token: string; onChanged: () => void }) {
  const [reviews, setReviews] = useState<AdminReviewRecord[]>([]);
  const [editing, setEditing] = useState<AdminReviewRecord | null>(null);
  const [body, setBody] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const loadReviewsEffect = useEffectEvent(loadReviews);

  useEffect(() => { void loadReviewsEffect(); }, []);

  async function loadReviews() {
    setBusy('reviews');
    try {
      const data = await authenticatedApi<{ reviews: AdminReviewRecord[] }>(token, '/api/admin/reviews');
      setReviews(data.reviews);
    } catch (error) { setMessage(String(error)); } finally { setBusy(''); }
  }

  function startEditing(review: AdminReviewRecord) {
    setEditing(review);
    setBody(review.body);
    setMessage('');
  }

  async function saveReview() {
    if (!editing || !body.trim()) return;
    setBusy(`review-${editing.id}`);
    try {
      await authenticatedApi(token, `/api/admin/reviews/${editing.id}`, { method: 'PATCH', body: JSON.stringify({ body: body.trim() }) });
      setEditing(null);
      setBody('');
      await loadReviews();
      onChanged();
      setMessage('Review updated.');
    } catch (error) { setMessage(String(error)); } finally { setBusy(''); }
  }

  async function deleteReview(review: AdminReviewRecord) {
    if (!confirm(`Delete ${review.user.displayName}'s review of “${review.mediaItem.title}”?`)) return;
    setBusy(`review-${review.id}`);
    try {
      await authenticatedApi(token, `/api/admin/reviews/${review.id}`, { method: 'DELETE' });
      if (editing?.id === review.id) { setEditing(null); setBody(''); }
      await loadReviews();
      onChanged();
      setMessage('Review deleted.');
    } catch (error) { setMessage(String(error)); } finally { setBusy(''); }
  }

  return (
    <Panel title={`Reviews (${reviews.length})`} icon={<Star size={18} />}>
      <p className="hint">View and moderate the newest 200 catalog reviews.</p>
      {message && <p className="hint">{message}</p>}
      {editing && (
        <div className="adminFormGrid">
          <label className="field wideField">
            <span>Edit review by {editing.user.displayName} for {editing.mediaItem.title}</span>
            <textarea value={body} onChange={(event) => setBody(event.target.value)} />
          </label>
          <div className="buttonRow wideField">
            <button type="button" onClick={() => void saveReview()} disabled={!body.trim() || busy === `review-${editing.id}`}>Save review</button>
            <button className="secondaryButton" type="button" onClick={() => { setEditing(null); setBody(''); }}>Cancel</button>
          </div>
        </div>
      )}
      <div className="adminList">
        {reviews.map((review, index) => (
          <div className="adminListRow" key={review.id}>
            <CoverFrame className={`thumb tone${index % 6}`} item={review.mediaItem} />
            <span>
              <strong>{review.mediaItem.title}</strong>
              <small>{review.user.displayName} · {formatDate(review.createdAt)}</small>
              <small className="muted">{review.body}</small>
            </span>
            <div className="buttonRow">
              <button className="secondaryButton" type="button" onClick={() => startEditing(review)}>Edit</button>
              <button className="dangerButton" type="button" onClick={() => void deleteReview(review)} disabled={busy === `review-${review.id}`}>Delete</button>
            </div>
          </div>
        ))}
        {busy === 'reviews' && <p className="muted">Loading…</p>}
        {!busy && reviews.length === 0 && <p className="muted">No reviews yet.</p>}
      </div>
    </Panel>
  );
}
