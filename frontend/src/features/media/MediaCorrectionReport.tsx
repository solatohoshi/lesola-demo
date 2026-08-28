import { Flag } from 'lucide-react';
import { useState } from 'react';
import { requestApi, ApiError } from '../../api/client';
import { ModalDialog } from '../../components/ui';
import type { MediaItem } from '../../types/domain';
import { trackAnalyticsEvent } from '../../utils/analytics';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

export function MediaCorrectionReport({ item, token, isSignedIn, onOpenSignIn }: {
  item: MediaItem;
  token: string;
  isSignedIn: boolean;
  onOpenSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState('Wrong title, creator, date, or country');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  function openForm() {
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }
    setMessage('');
    setOpen(true);
  }

  async function submit() {
    if (details.trim().length < 3 || busy) return;
    setBusy(true);
    setMessage('');
    try {
      await requestApi(API_BASE, '/api/reports', { Authorization: `Bearer ${token}` }, {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'MEDIA_ITEM',
          targetId: item.id,
          reason: `${category}: ${details.trim()}`,
        }),
      });
      trackAnalyticsEvent('correction_submitted', {
        media_id: item.id,
        media_type: item.type,
        correction_category: category,
      });
      setDetails('');
      setOpen(false);
      setMessage('Thanks—your correction was sent to the catalog team.');
    } catch (error) {
      setMessage(error instanceof ApiError && error.status === 409
        ? 'You already submitted feedback for this item.'
        : error instanceof Error ? error.message : 'Could not submit feedback.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mediaCorrection">
      <a
        href="#report-incorrect-information"
        className="mediaCorrectionLink"
        onClick={(event) => {
          event.preventDefault();
          openForm();
        }}
      >
        <Flag size={13} aria-hidden="true" />
        Report another issue
      </a>
      {message && <small className="mediaCorrectionMessage" role="status">{message}</small>}
      {open && (
        <ModalDialog open onClose={() => setOpen(false)} labelledBy="media-correction-title" className="feedbackModal">
          <div className="rowBetween">
            <div>
              <p className="eyebrow">Catalog feedback</p>
              <h2 id="media-correction-title">Report an issue with {item.title}</h2>
            </div>
          </div>
          <p className="muted">Tell us what is inaccurate or missing. An admin will review your note and update the item when appropriate.</p>
          <label className="field">
            <span>What needs correcting?</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option>Wrong title, creator, date, or country</option>
              <option>Wrong description or tags</option>
              <option>Wrong cover or other image</option>
              <option>Wrong cast, episodes, chapters, or tracks</option>
              <option>Broken or incorrect external link</option>
              <option>Duplicate item</option>
              <option>Other issue</option>
            </select>
          </label>
          <label className="field">
            <span>Correction details</span>
            <textarea rows={5} maxLength={1000 - category.length - 2} value={details} onChange={(event) => setDetails(event.target.value)} placeholder="What is wrong, and what should it say instead? Include a source link if you have one." />
          </label>
          {message && <p className="hint" role="alert">{message}</p>}
          <div className="buttonRow">
            <button type="button" onClick={() => void submit()} disabled={busy || details.trim().length < 3}>{busy ? 'Sending…' : 'Send feedback'}</button>
            <button type="button" className="secondaryButton" onClick={() => setOpen(false)} disabled={busy}>Cancel</button>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
