import { Pencil, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ApiError, requestApi } from '../../api/client';
import { Field, ModalDialog } from '../../components/ui';
import type { ExtractedMediaDraft, MediaItem } from '../../types/domain';
import { mediaTypeLabel, splitTags } from '../../utils/media';
import { trackAnalyticsEvent } from '../../utils/analytics';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

type EditDraft = {
  title: string;
  originalTitle: string;
  creator: string;
  description: string;
  coverImageUrl: string;
  externalUrl: string;
  releaseYear: string;
  runtimeMinutes: string;
  completedSeasons: string;
  prominence: string;
  tags: string;
  country: string;
  representationTags: string;
  toneTags: string;
  whereToWatch: string;
};

function itemDraft(item: MediaItem): EditDraft {
  return {
    title: item.title,
    originalTitle: item.originalTitle ?? '',
    creator: item.creator ?? '',
    description: item.description ?? '',
    coverImageUrl: item.coverImageUrl ?? '',
    externalUrl: item.externalUrl ?? '',
    releaseYear: item.releaseYear != null ? String(item.releaseYear) : '',
    runtimeMinutes: item.runtimeMinutes != null ? String(item.runtimeMinutes) : '',
    completedSeasons: item.completedSeasons != null ? String(item.completedSeasons) : '',
    prominence: item.prominence ?? '',
    tags: (item.tags ?? []).join(', '),
    country: item.country ?? '',
    representationTags: (item.representationTags ?? []).join(', '),
    toneTags: (item.toneTags ?? []).join(', '),
    whereToWatch: (item.whereToWatch ?? []).join(', '),
  };
}

export function MediaItemEditor({ item, token, isSignedIn, onOpenSignIn }: {
  item: MediaItem;
  token: string;
  isSignedIn: boolean;
  onOpenSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<EditDraft>(() => itemDraft(item));
  const [busy, setBusy] = useState<'extract' | 'submit' | ''>('');
  const [message, setMessage] = useState('');

  function update(field: keyof EditDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function openForm() {
    if (!isSignedIn) {
      onOpenSignIn();
      return;
    }
    setDraft(itemDraft(item));
    setMessage('');
    setOpen(true);
  }

  async function extractMetadata() {
    if (!draft.externalUrl.trim() || busy) return;
    setBusy('extract');
    setMessage('');
    try {
      const { item: extracted } = await requestApi<{ item: ExtractedMediaDraft }>(
        API_BASE,
        '/api/media/submissions/extract-link',
        { Authorization: `Bearer ${token}` },
        { method: 'POST', body: JSON.stringify({ url: draft.externalUrl.trim() }) },
      );
      if (extracted.type && extracted.type !== item.type) {
        setMessage(`That link describes a ${mediaTypeLabel(extracted.type).toLowerCase()}, not a ${mediaTypeLabel(item.type).toLowerCase()}.`);
        return;
      }
      setDraft((current) => ({
        ...current,
        title: extracted.title ?? current.title,
        originalTitle: extracted.originalTitle !== undefined ? extracted.originalTitle ?? '' : current.originalTitle,
        creator: extracted.creator !== undefined ? extracted.creator ?? '' : current.creator,
        description: extracted.description !== undefined ? extracted.description ?? '' : current.description,
        coverImageUrl: extracted.coverImageUrl !== undefined ? extracted.coverImageUrl ?? '' : current.coverImageUrl,
        releaseYear: extracted.releaseYear !== undefined ? extracted.releaseYear != null ? String(extracted.releaseYear) : '' : current.releaseYear,
        runtimeMinutes: extracted.runtimeMinutes != null ? String(extracted.runtimeMinutes) : current.runtimeMinutes,
        completedSeasons: extracted.completedSeasons != null ? String(extracted.completedSeasons) : current.completedSeasons,
        country: extracted.country !== undefined ? extracted.country ?? '' : current.country,
        tags: extracted.tags ? extracted.tags.join(', ') : current.tags,
      }));
      setMessage('Metadata extracted. Review every change before submitting.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not extract metadata.');
    } finally {
      setBusy('');
    }
  }

  async function submit() {
    if (!draft.title.trim() || busy) return;
    setBusy('submit');
    setMessage('');
    try {
      await requestApi(API_BASE, `/api/media/${encodeURIComponent(item.id)}/edit-proposals`, { Authorization: `Bearer ${token}` }, {
        method: 'POST',
        body: JSON.stringify({
          title: draft.title.trim(),
          originalTitle: draft.originalTitle.trim() || null,
          creator: draft.creator.trim() || null,
          description: draft.description.trim() || null,
          coverImageUrl: draft.coverImageUrl.trim() || null,
          externalUrl: draft.externalUrl.trim() || null,
          releaseYear: draft.releaseYear ? Number(draft.releaseYear) : null,
          runtimeMinutes: item.type === 'MOVIE' && draft.runtimeMinutes ? Number(draft.runtimeMinutes) : null,
          completedSeasons: (item.type === 'TV' || item.type === 'ANIME') && draft.completedSeasons ? Number(draft.completedSeasons) : null,
          prominence: draft.prominence || null,
          tags: splitTags(draft.tags),
          country: draft.country.trim() || null,
          representationTags: splitTags(draft.representationTags),
          toneTags: splitTags(draft.toneTags),
          whereToWatch: splitTags(draft.whereToWatch),
        }),
      });
      trackAnalyticsEvent('catalog_edit_submitted', { media_id: item.id, media_type: item.type });
      setOpen(false);
      setMessage('Thanks—your structured edit is waiting for catalog review.');
    } catch (error) {
      setMessage(error instanceof ApiError && error.status === 400
        ? error.message
        : error instanceof Error ? error.message : 'Could not submit this edit.');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="mediaCorrection">
      <a
        href="#edit-item"
        className="mediaCorrectionLink"
        onClick={(event) => {
          event.preventDefault();
          openForm();
        }}
      >
        <Pencil size={13} aria-hidden="true" />
        Edit item
      </a>
      {message && !open && <small className="mediaCorrectionMessage" role="status">{message}</small>}
      {open && (
        <ModalDialog open onClose={() => setOpen(false)} labelledBy="media-item-editor-title" className="catalogEditModal">
          <div>
            <p className="eyebrow">Community catalog edit</p>
            <h2 id="media-item-editor-title">Edit {item.title}</h2>
            <p className="muted">Update the fields you know are wrong or incomplete. Changes are reviewed before they appear publicly.</p>
          </div>
          <div className="adminFormGrid">
            <Field label="Title" value={draft.title} onChange={(value) => update('title', value)} />
            <Field label="Original title" value={draft.originalTitle} onChange={(value) => update('originalTitle', value)} />
            <Field label="Creator / artist / studio" value={draft.creator} onChange={(value) => update('creator', value)} />
            <Field label="Release year" type="number" value={draft.releaseYear} onChange={(value) => update('releaseYear', value)} />
            <Field label="Country" value={draft.country} onChange={(value) => update('country', value)} />
            {item.type === 'MOVIE' && <Field label="Runtime (minutes)" type="number" value={draft.runtimeMinutes} onChange={(value) => update('runtimeMinutes', value)} />}
            {(item.type === 'TV' || item.type === 'ANIME') && <Field label="Completed seasons" type="number" value={draft.completedSeasons} onChange={(value) => update('completedSeasons', value)} />}
            <Field label="Cover / poster URL" value={draft.coverImageUrl} onChange={(value) => update('coverImageUrl', value)} />
            <div className="field">
              <Field label="Source URL" value={draft.externalUrl} onChange={(value) => update('externalUrl', value)} />
              <button className="secondaryButton" type="button" onClick={() => void extractMetadata()} disabled={Boolean(busy) || !draft.externalUrl.trim()}>
                <Sparkles size={15} /> {busy === 'extract' ? 'Extracting…' : 'Extract metadata'}
              </button>
            </div>
            <Field label="Genres / tags" value={draft.tags} onChange={(value) => update('tags', value)} />
            <Field label="Representation tags" value={draft.representationTags} onChange={(value) => update('representationTags', value)} />
            <Field label="Tone tags" value={draft.toneTags} onChange={(value) => update('toneTags', value)} />
            <Field label={`${item.type === 'GAME' ? 'Where to play' : 'Where to watch'} (provider::URL)`} value={draft.whereToWatch} onChange={(value) => update('whereToWatch', value)} />
            <label className="field wideField">
              <span>Description</span>
              <textarea rows={6} value={draft.description} onChange={(event) => update('description', event.target.value)} />
            </label>
          </div>
          <p className="muted">For duplicates or changes to cast, chapters, tracks, galleries, seasons, or episodes, use “Report another issue.”</p>
          {message && <p className="hint" role="alert">{message}</p>}
          <div className="buttonRow">
            <button type="button" onClick={() => void submit()} disabled={Boolean(busy) || !draft.title.trim()}>{busy === 'submit' ? 'Submitting…' : 'Submit edit'}</button>
            <button type="button" className="secondaryButton" onClick={() => setOpen(false)} disabled={Boolean(busy)}>Cancel</button>
          </div>
        </ModalDialog>
      )}
    </div>
  );
}
