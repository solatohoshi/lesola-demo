import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ArrowLeft, Flag, LibraryBig, Plus, RefreshCw, Search, Sparkles } from 'lucide-react';
import type {
  AdminEpisodeDraft,
  AdminSeasonDraft,
  ExtractedMediaDraft,
  MediaEditProposal,
  MediaFilterType,
  MediaItem,
  MediaType,
  ReportRecord,
} from '../../../types/domain';
import { CoverFrame } from '../../../components/media-display';
import { Field, Panel } from '../../../components/ui';
import { CatalogSeasonEditor } from '../../media/MediaSubmissionPanel';
import { authenticatedApi } from '../../application/api';
import { catalogEditFieldLabels, proposedValue } from './catalog-edit-display';
import { formatDate, mediaTypeLabel, splitTags, toneIndex } from '../../../utils/media';

export function AdminMediaManager({
  token,
  onMediaChanged,
  initialFocus,
}: {
  token: string;
  onMediaChanged: () => void;
  initialFocus: 'all' | 'pending';
}) {
  const [type, setType] = useState<MediaType>('BOOK');
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [completedSeasons, setCompletedSeasons] = useState('');
  const [prominence, setProminence] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [runtimeMinutes, setRuntimeMinutes] = useState('');
  const [tracksText, setTracksText] = useState('');
  const [chaptersText, setChaptersText] = useState('');
  const [creditsText, setCreditsText] = useState('');
  const [photosText, setPhotosText] = useState('');
  const [tags, setTags] = useState('');
  const [representationTags, setRepresentationTags] = useState('');
  const [toneTags, setToneTags] = useState('');
  const [whereToWatch, setWhereToWatch] = useState('');
  const [country, setCountry] = useState('');
  const [seasons, setSeasons] = useState<AdminSeasonDraft[]>([]);
  const [seasonsDirty, setSeasonsDirty] = useState(false);
  const [editingItem, setEditingItem] = useState<MediaItem | null>(null);
  const [allItems, setAllItems] = useState<MediaItem[]>([]);
  const [allItemsPage, setAllItemsPage] = useState(1);
  const [allItemsTotal, setAllItemsTotal] = useState(0);
  const [listSearch, setListSearch] = useState('');
  const [listTypeFilter, setListTypeFilter] = useState<MediaFilterType>('');
  const [pendingItems, setPendingItems] = useState<MediaItem[]>([]);
  const [correctionReports, setCorrectionReports] = useState<ReportRecord[]>([]);
  const [editProposals, setEditProposals] = useState<MediaEditProposal[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const allMediaRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = initialFocus === 'pending' ? pendingRef.current : allMediaRef.current;
    requestAnimationFrame(() => target?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, [initialFocus, pendingItems.length]);

  function resetForm() {
    setType('BOOK');
    setTitle('');
    setOriginalTitle('');
    setCreator('');
    setReleaseYear('');
    setCompletedSeasons('');
    setProminence('');
    setDescription('');
    setCoverImageUrl('');
    setExternalUrl('');
    setRuntimeMinutes('');
    setTracksText('');
    setChaptersText('');
    setCreditsText('');
    setPhotosText('');
    setTags('');
    setRepresentationTags('');
    setToneTags('');
    setWhereToWatch('');
    setCountry('');
    setSeasons([]);
    setSeasonsDirty(false);
  }

  async function startEditing(item: Pick<MediaItem, 'id'>) {
    setBusy(`edit-load-${item.id}`);
    setMessage('');
    try {
      const data = await authenticatedApi<{ item: MediaItem }>(token, `/api/admin/catalog/items/${item.id}`);
      const detail = data.item;
      setEditingItem(detail);
      setType(detail.type);
      setTitle(detail.title);
      setOriginalTitle(detail.originalTitle ?? '');
      setCreator(detail.creator ?? '');
      setReleaseYear(detail.releaseYear ? String(detail.releaseYear) : '');
      setCompletedSeasons(detail.completedSeasons != null ? String(detail.completedSeasons) : '');
      setProminence(detail.prominence ?? '');
      setDescription(detail.description ?? '');
      setCoverImageUrl(detail.coverImageUrl ?? '');
      setExternalUrl(detail.externalUrl ?? '');
      setRuntimeMinutes(detail.runtimeMinutes != null ? String(detail.runtimeMinutes) : '');
      setTracksText((detail.tracks ?? []).map((track) => `${track.title} | ${track.durationMs != null ? Math.round(track.durationMs / 1000) : ''}`).join('\n'));
      setChaptersText((detail.chapters ?? []).map((chapter) => chapter.title).join('\n'));
      setCreditsText((detail.credits ?? []).map((credit) => `${credit.person.name} | ${credit.role} | ${credit.character ?? ''} | ${credit.person.photoUrl ?? ''}`).join('\n'));
      setPhotosText((detail.mediaPhotos ?? []).map((photo) => `${photo.url} | ${photo.photoType} | ${photo.caption ?? ''}`).join('\n'));
      setTags(detail.tags.join(', '));
      setRepresentationTags(detail.representationTags.join(', '));
      setToneTags(detail.toneTags.join(', '));
      setWhereToWatch(detail.whereToWatch.join(', '));
      setCountry(detail.country ?? '');
      setSeasons((detail.seasons ?? []).map((season) => ({
        key: `season-${season.id}`,
        seasonNumber: String(season.seasonNumber),
        title: season.title ?? '',
        airYear: season.airYear != null ? String(season.airYear) : '',
        episodeCount: season.episodeCount != null ? String(season.episodeCount) : String(season.episodes.length),
        episodes: season.episodes.map((episode) => ({
          key: `episode-${episode.id}`,
          episodeNumber: String(episode.episodeNumber),
          title: episode.title ?? '',
          synopsis: episode.synopsis ?? '',
          airDate: episode.airDate ?? '',
        })),
      })));
      setSeasonsDirty(false);
      setFormOpen(true);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  function startAdding() {
    setEditingItem(null);
    resetForm();
    setMessage('');
    setFormOpen(true);
  }

  function cancelEditing() {
    setEditingItem(null);
    resetForm();
    setMessage('');
    setFormOpen(false);
  }

  const loadCatalogAdminEffect = useEffectEvent(async () => {
    await Promise.all([loadAllItems(), loadSubmissions(), loadCorrectionReports(), loadEditProposals()]);
  });

  useEffect(() => {
    void loadCatalogAdminEffect();
  }, [allItemsPage, listSearch, listTypeFilter]);

  async function loadAllItems() {
    setBusy('list');
    try {
      const query = new URLSearchParams({ page: String(allItemsPage), limit: '20' });
      if (listSearch.trim()) query.set('search', listSearch.trim());
      if (listTypeFilter) query.set('type', listTypeFilter);
      const data = await authenticatedApi<{ items: MediaItem[]; pagination: { total: number } }>(token, `/api/admin/catalog/items?${query}`);
      setAllItems(data.items);
      setAllItemsTotal(data.pagination.total);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function loadSubmissions() {
    try {
      const data = await authenticatedApi<{ items: MediaItem[] }>(token, '/api/admin/catalog/submissions');
      setPendingItems(data.items);
    } catch {
      // non-fatal
    }
  }

  async function loadCorrectionReports() {
    try {
      const data = await authenticatedApi<{ reports: ReportRecord[] }>(token, '/api/reports');
      setCorrectionReports(data.reports.filter((report) => report.targetType === 'MEDIA_ITEM'));
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function loadEditProposals() {
    try {
      const data = await authenticatedApi<{ proposals: MediaEditProposal[] }>(token, '/api/admin/catalog/edit-proposals');
      setEditProposals(data.proposals ?? []);
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function reviewEditProposal(id: string, status: 'APPROVED' | 'REJECTED') {
    setBusy(`edit-proposal-${id}`);
    try {
      await authenticatedApi(token, `/api/admin/catalog/edit-proposals/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setMessage(status === 'APPROVED' ? 'Community edit approved.' : 'Community edit rejected.');
      await loadEditProposals();
      if (status === 'APPROVED') {
        void loadAllItems();
        onMediaChanged();
      }
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function resolveCorrectionReport(id: string, status: 'REVIEWED' | 'DISMISSED') {
    setBusy(`correction-${id}`);
    try {
      await authenticatedApi(token, `/api/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await loadCorrectionReports();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function approveItem(item: MediaItem) {
    setBusy(`approve-${item.id}`);
    try {
      await authenticatedApi(token, `/api/admin/catalog/items/${item.id}/approve`, { method: 'POST' });
      setMessage(`Approved "${item.title}".`);
      void loadSubmissions();
      void loadAllItems();
      onMediaChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  function addSeason() {
    const nextNumber = Math.max(0, ...seasons.map((season) => Number(season.seasonNumber) || 0)) + 1;
    setSeasons((current) => [...current, {
      key: `season-new-${Date.now()}-${nextNumber}`,
      seasonNumber: String(nextNumber),
      title: '',
      airYear: '',
      episodeCount: '',
      episodes: [],
    }]);
    setSeasonsDirty(true);
  }

  function updateSeason(key: string, patch: Partial<Omit<AdminSeasonDraft, 'key' | 'episodes'>>) {
    setSeasons((current) => current.map((season) => season.key === key ? { ...season, ...patch } : season));
    setSeasonsDirty(true);
  }

  function removeSeason(key: string) {
    setSeasons((current) => current.filter((season) => season.key !== key));
    setSeasonsDirty(true);
  }

  function addEpisode(seasonKey: string) {
    setSeasons((current) => current.map((season) => {
      if (season.key !== seasonKey) return season;
      const nextNumber = Math.max(0, ...season.episodes.map((episode) => Number(episode.episodeNumber) || 0)) + 1;
      return {
        ...season,
        episodes: [...season.episodes, {
          key: `episode-new-${Date.now()}-${nextNumber}`,
          episodeNumber: String(nextNumber),
          title: '',
          synopsis: '',
          airDate: '',
        }],
      };
    }));
    setSeasonsDirty(true);
  }

  function updateEpisode(seasonKey: string, episodeKey: string, patch: Partial<Omit<AdminEpisodeDraft, 'key'>>) {
    setSeasons((current) => current.map((season) => season.key === seasonKey
      ? { ...season, episodes: season.episodes.map((episode) => episode.key === episodeKey ? { ...episode, ...patch } : episode) }
      : season));
    setSeasonsDirty(true);
  }

  function removeEpisode(seasonKey: string, episodeKey: string) {
    setSeasons((current) => current.map((season) => season.key === seasonKey
      ? { ...season, episodes: season.episodes.filter((episode) => episode.key !== episodeKey) }
      : season));
    setSeasonsDirty(true);
  }

  const mediaPayload = () => ({
    type,
    title: title.trim(),
    originalTitle: originalTitle.trim() || null,
    creator: creator.trim() || null,
    releaseYear: releaseYear ? Number(releaseYear) : null,
    runtimeMinutes: type === 'MOVIE' && runtimeMinutes ? Number(runtimeMinutes) : null,
    completedSeasons: (type === 'TV' || type === 'ANIME') && completedSeasons ? Number(completedSeasons) : null,
    prominence: prominence || null,
    description: description.trim() || null,
    coverImageUrl: coverImageUrl.trim() || null,
    externalUrl: externalUrl.trim() || null,
    tags: splitTags(tags),
    representationTags: splitTags(representationTags),
    toneTags: splitTags(toneTags),
    whereToWatch: splitTags(whereToWatch),
    country: country.trim() || null,
    tracks: type === 'MUSIC' ? tracksText.split('\n').map((line) => line.trim()).filter(Boolean).map((line, index) => {
      const [trackTitle, seconds] = line.split('|').map((part) => part.trim());
      return { position: index + 1, title: trackTitle, durationMs: seconds ? Math.round(Number(seconds) * 1000) : null };
    }) : [],
    chapters: (type === 'BOOK' || type === 'MANGA' || type === 'MANHWA') ? chaptersText.split('\n').map((line) => line.trim()).filter(Boolean).map((chapterTitle, index) => ({
      position: index + 1,
      title: chapterTitle,
    })) : [],
    credits: (type === 'MOVIE' || type === 'TV' || type === 'ANIME') ? creditsText.split('\n').map((line) => line.trim()).filter(Boolean).map((line, index) => {
      const [name, role = 'actor', character, photoUrl] = line.split('|').map((part) => part.trim());
      return { name, role, character: character || null, photoUrl: photoUrl || null, billingOrder: index };
    }) : [],
    mediaPhotos: (type === 'MOVIE' || type === 'TV' || type === 'ANIME') ? photosText.split('\n').map((line) => line.trim()).filter(Boolean).map((line, index) => {
      const [url, photoType = 'backdrop', caption] = line.split('|').map((part) => part.trim());
      return { url, photoType, caption: caption || null, sortOrder: index };
    }) : [],
    seasons: type === 'TV' || type === 'ANIME' ? (seasonsDirty ? seasons.map((season) => ({
      seasonNumber: Number(season.seasonNumber),
      title: season.title.trim() || null,
      airYear: season.airYear ? Number(season.airYear) : null,
      episodeCount: season.episodeCount ? Number(season.episodeCount) : season.episodes.length,
      episodes: season.episodes.map((episode) => ({
        episodeNumber: Number(episode.episodeNumber),
        title: episode.title.trim() || null,
        synopsis: episode.synopsis.trim() || null,
        airDate: episode.airDate.trim() || null,
      })),
    })) : undefined) : [],
  });

  async function extractFromLink() {
    if (!externalUrl.trim()) { setMessage('Paste a TMDB, MusicBrainz, Open Library, or Google Books link first.'); return; }
    setBusy('extractLink');
    setMessage('');
    try {
      const { item } = await authenticatedApi<{ item: ExtractedMediaDraft }>(token, '/api/admin/catalog/extract-link', { method: 'POST', body: JSON.stringify({ url: externalUrl.trim() }) });
      if (item.type) setType(item.type);
      if (item.title) setTitle(item.title);
      setOriginalTitle(item.originalTitle ?? '');
      setCreator(item.creator ?? '');
      setDescription(item.description ?? '');
      setCoverImageUrl(item.coverImageUrl ?? '');
      setReleaseYear(item.releaseYear != null ? String(item.releaseYear) : '');
      setRuntimeMinutes(item.runtimeMinutes != null ? String(item.runtimeMinutes) : '');
      setCompletedSeasons(item.completedSeasons != null ? String(item.completedSeasons) : '');
      setCountry(item.country ?? '');
      setTags((item.tags ?? []).join(', '));
      setTracksText((item.tracks ?? []).map((track) => `${track.title} | ${track.durationMs != null ? Math.round(track.durationMs / 1000) : ''}`).join('\n'));
      setChaptersText((item.chapters ?? []).map((chapter) => chapter.title).join('\n'));
      setCreditsText((item.credits ?? []).map((credit) => `${credit.name} | ${credit.role} | ${credit.character ?? ''} | ${credit.photoUrl ?? ''}`).join('\n'));
      setPhotosText((item.mediaPhotos ?? []).map((photo) => `${photo.url} | ${photo.photoType} | ${photo.caption ?? ''}`).join('\n'));
      setMessage('Metadata extracted. Review and edit it before saving.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function createMediaItem() {
    if (!title.trim()) { setMessage('Title is required.'); return; }
    setBusy('createMedia');
    setMessage('');
    try {
      await authenticatedApi(token, '/api/admin/catalog/items', { method: 'POST', body: JSON.stringify(mediaPayload()) });
      cancelEditing();
      setMessage('Media item created.');
      void loadAllItems();
      onMediaChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function saveEditedItem() {
    if (!editingItem || !title.trim()) { setMessage('Title is required.'); return; }
    setBusy('editMedia');
    setMessage('');
    try {
      await authenticatedApi(token, `/api/admin/catalog/items/${editingItem.id}`, {
        method: 'PATCH',
        body: JSON.stringify(mediaPayload()),
      });
      cancelEditing();
      setMessage('Media item updated.');
      void loadAllItems();
      onMediaChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function deleteItem(item: MediaItem) {
    if (!confirm(`Delete "${item.title}"? This cannot be undone.`)) return;
    setBusy(`delete-${item.id}`);
    try {
      await authenticatedApi(token, `/api/admin/catalog/items/${item.id}`, { method: 'DELETE' });
      setMessage(`Deleted "${item.title}".`);
      void loadAllItems();
      void loadSubmissions();
      onMediaChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  const listTotalPages = Math.max(1, Math.ceil(allItemsTotal / 20));

  if (formOpen) {
    return (
      <div className="stackPage">
        <div className="buttonRow">
          <button className="secondaryButton" type="button" onClick={cancelEditing}>
            <ArrowLeft size={16} />
            Back to all media
          </button>
        </div>
        <Panel title={editingItem ? `Edit: ${editingItem.title}` : 'Add media item'} icon={<LibraryBig size={18} />}>
          {message && <p className="hint">{message}</p>}
          <div className="adminFormGrid">
            <label className="field">
              <span>Type</span>
              <select value={type} onChange={(event) => setType(event.target.value as MediaType)}>
                <option value="BOOK">Book</option>
                <option value="MANGA">Manga</option>
                <option value="MANHWA">Manhwa</option>
                <option value="ANIME">Anime</option>
                <option value="GAME">Game</option>
                <option value="MUSIC">Music</option>
                <option value="MOVIE">Movie</option>
                <option value="TV">TV</option>
              </select>
            </label>
            <Field label="Title" value={title} onChange={setTitle} />
            {(type === 'MOVIE' || type === 'TV' || type === 'ANIME' || type === 'MANGA' || type === 'MANHWA' || type === 'GAME') && (
              <Field label="Original title" value={originalTitle} onChange={setOriginalTitle} />
            )}
            <Field label="Creator" value={creator} onChange={setCreator} />
            <Field label="Release year" value={releaseYear} onChange={setReleaseYear} />
            <Field label="Country" value={country} onChange={setCountry} />
            {(type === 'TV' || type === 'ANIME') && <Field label="Number of seasons" value={completedSeasons} onChange={setCompletedSeasons} />}
            {type === 'TV' && (
              <label className="field">
                <span>Queer women prominence</span>
                <select value={prominence} onChange={(event) => setProminence(event.target.value)}>
                  <option value="">Not rated</option>
                  <option value="Protagonist">Protagonist · 5 stars</option>
                  <option value="Main">Main · 4 stars</option>
                  <option value="Ensemble">Ensemble · 3 stars</option>
                  <option value="Several">Several · 3 stars</option>
                  <option value="Supporting">Supporting · 2 stars</option>
                  <option value="Occasional">Occasional · 2 stars</option>
                  <option value="Minor">Minor · 1 star</option>
                </select>
              </label>
            )}
            <Field label="Cover URL" value={coverImageUrl} onChange={setCoverImageUrl} />
            <div className="field">
              <Field label="Source URL" value={externalUrl} onChange={setExternalUrl} />
              <button className="secondaryButton" type="button" onClick={() => void extractFromLink()} disabled={busy === 'extractLink'}>
                <Sparkles size={15} /> {busy === 'extractLink' ? 'Extracting…' : 'Extract metadata'}
              </button>
              <small className="muted">Supports TMDB movie/TV, MusicBrainz release, Open Library work/edition, and Google Books volume links.</small>
            </div>
            {type === 'MOVIE' && <Field label="Runtime (minutes)" value={runtimeMinutes} onChange={setRuntimeMinutes} />}
            <Field label="Tags" value={tags} onChange={setTags} />
            <Field label="Representation tags" value={representationTags} onChange={setRepresentationTags} />
            <Field label="Tone tags" value={toneTags} onChange={setToneTags} />
            <Field label={`${type === 'GAME' ? 'Where to play' : 'Where to watch'} (provider::title URL)`} value={whereToWatch} onChange={setWhereToWatch} />
            <label className="field wideField">
              <span>Description</span>
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} />
            </label>
            {type === 'MUSIC' && (
              <label className="field wideField">
                <span>Sound tracks <small className="muted">one per line: title | duration in seconds</small></span>
                <textarea value={tracksText} onChange={(event) => setTracksText(event.target.value)} placeholder={'Track title | 214\nSecond track | 188'} />
              </label>
            )}
            {(type === 'BOOK' || type === 'MANGA' || type === 'MANHWA') && (
              <label className="field wideField">
                <span>Table of contents <small className="muted">one chapter title per line</small></span>
                <textarea value={chaptersText} onChange={(event) => setChaptersText(event.target.value)} />
              </label>
            )}
            {(type === 'MOVIE' || type === 'TV' || type === 'ANIME') && (
              <>
                <label className="field wideField">
                  <span>Cast &amp; crew <small className="muted">one per line: name | role | character | photo URL</small></span>
                  <textarea value={creditsText} onChange={(event) => setCreditsText(event.target.value)} placeholder="Actor name | actor | Character | https://…" />
                </label>
                <label className="field wideField">
                  <span>Gallery <small className="muted">one per line: image URL | backdrop, poster, or still | caption</small></span>
                  <textarea value={photosText} onChange={(event) => setPhotosText(event.target.value)} placeholder="https://… | backdrop | Optional caption" />
                </label>
              </>
            )}
            {(type === 'TV' || type === 'ANIME') && (
              <CatalogSeasonEditor
                seasons={seasons}
                onAddSeason={addSeason}
                onUpdateSeason={updateSeason}
                onRemoveSeason={removeSeason}
                onAddEpisode={addEpisode}
                onUpdateEpisode={updateEpisode}
                onRemoveEpisode={removeEpisode}
              />
            )}
          </div>
          <div className="buttonRow">
            {editingItem ? (
              <>
                <button type="button" onClick={() => void saveEditedItem()} disabled={busy === 'editMedia'}>
                  <Sparkles size={16} />
                  {busy === 'editMedia' ? 'Saving…' : 'Save changes'}
                </button>
                <button className="secondaryButton" type="button" onClick={cancelEditing}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => void createMediaItem()} disabled={busy === 'createMedia'}>
                  <Sparkles size={16} />
                  {busy === 'createMedia' ? 'Adding…' : 'Add item'}
                </button>
                <button className="secondaryButton" type="button" onClick={cancelEditing}>
                  Cancel
                </button>
              </>
            )}
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="stackPage" ref={allMediaRef}>
      {message && <p className="hint">{message}</p>}

      <Panel title={`Structured item edits (${editProposals.length} pending)`} icon={<Sparkles size={18} />}>
        <div className="adminList">
          {editProposals.map((proposal) => (
            <div className="adminListRow communityEditProposal" key={proposal.id}>
              <CoverFrame className="thumb tone0" item={proposal.mediaItem} />
              <span>
                <strong>{proposal.mediaItem.title}</strong>
                <small>Submitted by {proposal.submitter.displayName} · {formatDate(proposal.createdAt)}</small>
                <span className="proposalChanges">
                  {Object.entries(proposal.proposedData).map(([field, value]) => (
                    <small key={field}><b>{catalogEditFieldLabels[field] ?? field}:</b> {proposedValue(value)}</small>
                  ))}
                </span>
              </span>
              <div className="buttonRow">
                <button type="button" onClick={() => void reviewEditProposal(proposal.id, 'APPROVED')} disabled={busy === `edit-proposal-${proposal.id}`}>Approve edit</button>
                <button className="secondaryButton" type="button" onClick={() => void reviewEditProposal(proposal.id, 'REJECTED')} disabled={busy === `edit-proposal-${proposal.id}`}>Reject</button>
              </div>
            </div>
          ))}
          {editProposals.length === 0 && <p className="muted">No structured edits waiting for review.</p>}
        </div>
      </Panel>

      <Panel title={`Item corrections (${correctionReports.length} open)`} icon={<Flag size={18} />}>
        <div className="adminList">
          {correctionReports.map((report) => (
            <div className="adminListRow correctionReportRow" key={report.id}>
              <span>
                <strong>{report.target?.title ?? `Media item ${report.targetId}`}</strong>
                <small>{report.reason}</small>
                <small>Submitted by {report.reporter?.displayName ?? 'Unknown'} · {formatDate(report.createdAt)}</small>
              </span>
              <div className="buttonRow">
                <button type="button" onClick={() => void startEditing({ id: report.targetId })} disabled={busy === `edit-load-${report.targetId}`}>Correct item</button>
                <button className="secondaryButton" type="button" onClick={() => void resolveCorrectionReport(report.id, 'REVIEWED')} disabled={busy === `correction-${report.id}`}>Mark corrected</button>
                <button className="secondaryButton" type="button" onClick={() => void resolveCorrectionReport(report.id, 'DISMISSED')} disabled={busy === `correction-${report.id}`}>Dismiss</button>
              </div>
            </div>
          ))}
          {correctionReports.length === 0 && <p className="muted">No item corrections waiting for review.</p>}
        </div>
      </Panel>

      <Panel title={`All media (${allItemsTotal})`} icon={<Search size={18} />}>
        <div className="rowBetween" style={{ marginBottom: 12 }}>
          <div className="segmented" aria-label="Filter by type">
            {([['', 'All'], ['BOOK', 'Books'], ['ACG', 'ACG'], ['MUSIC', 'Music'], ['MOVIE', 'Movies'], ['TV', 'TV']] as [MediaFilterType, string][]).map(([val, label]) => (
              <button
                key={val}
                type="button"
                className={listTypeFilter === val ? 'segment active' : 'segment'}
                onClick={() => { setListTypeFilter(val); setAllItemsPage(1); }}
              >
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={startAdding}>
            <Plus size={16} />
            Add item
          </button>
        </div>
        <div className="buttonRow">
          <label className="searchBox" style={{ flex: 1 }}>
            <Search size={16} />
            <input
              value={listSearch}
              onChange={(e) => { setListSearch(e.target.value); setAllItemsPage(1); }}
              placeholder="Search catalog…"
            />
          </label>
          <button className="secondaryButton" type="button" onClick={() => void loadAllItems()} disabled={busy === 'list'}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
        <div className="adminList">
          {allItems.map((item) => (
            <div className="adminListRow" key={item.id}>
              <CoverFrame className={`thumb tone${toneIndex(item)}`} item={item} />
              <span>
                <strong>{item.title}</strong>
                <small>{mediaTypeLabel(item.type)}{item.creator ? ` · ${item.creator}` : ''}{item.releaseYear ? ` · ${item.releaseYear}` : ''}{item.country ? ` · ${item.country}` : ''}</small>
              </span>
              <div className="buttonRow">
                <button className="secondaryButton" type="button" onClick={() => void startEditing(item)} disabled={busy === `edit-load-${item.id}`}>
                  {busy === `edit-load-${item.id}` ? 'Loading…' : 'Edit'}
                </button>
                <button
                  className="dangerButton"
                  type="button"
                  onClick={() => void deleteItem(item)}
                  disabled={busy === `delete-${item.id}`}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {busy === 'list' && <p className="muted">Loading…</p>}
          {!busy && allItems.length === 0 && <p className="muted">No items found.</p>}
        </div>
        <div className="paginationBar">
          <span>{allItemsTotal} items · page {allItemsPage} of {listTotalPages}</span>
          <div className="buttonRow">
            <button className="secondaryButton" type="button" onClick={() => setAllItemsPage((p) => Math.max(1, p - 1))} disabled={allItemsPage <= 1}>Previous</button>
            <button className="secondaryButton" type="button" onClick={() => setAllItemsPage((p) => Math.min(listTotalPages, p + 1))} disabled={allItemsPage >= listTotalPages}>Next</button>
          </div>
        </div>
      </Panel>

      <div ref={pendingRef} className="adminFocusTarget">
      <Panel title={`User submissions (${pendingItems.length})`} icon={<Sparkles size={18} />}>
        {pendingItems.length === 0 ? (
          <p className="muted">No pending submissions.</p>
        ) : (
          <div className="adminList">
            {pendingItems.map((item) => (
              <div className="adminListRow" key={item.id}>
                <CoverFrame className={`thumb tone${toneIndex(item)}`} item={item} />
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {mediaTypeLabel(item.type)}
                    {item.creator ? ` · ${item.creator}` : ''}
                    {item.releaseYear ? ` · ${item.releaseYear}` : ''}
                    {item.submittedBy ? ` · by ${item.submittedBy}` : ''}
                  </small>
                  {item.description && <small className="muted">{item.description.slice(0, 100)}{item.description.length > 100 ? '…' : ''}</small>}
                </span>
                <div className="buttonRow">
                  <button
                    className="secondaryButton"
                    type="button"
                    onClick={() => void approveItem(item)}
                    disabled={busy === `approve-${item.id}`}
                  >
                    {busy === `approve-${item.id}` ? 'Approving…' : 'Approve'}
                  </button>
                  <button
                    className="dangerButton"
                    type="button"
                    onClick={() => void deleteItem(item)}
                    disabled={busy === `delete-${item.id}`}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
      </div>
    </div>
  );
}
