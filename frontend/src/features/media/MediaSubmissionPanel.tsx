import { Plus } from 'lucide-react';
import { useState } from 'react';
import { requestApi } from '../../api/client';
import { Field } from '../../components/ui';
import type { AdminEpisodeDraft, AdminSeasonDraft, ExtractedMediaDraft, MediaType } from '../../types/domain';
import { splitTags } from '../../utils/media';

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000';

function memberApi<T>(token: string, path: string, options: RequestInit = {}) {
  return requestApi<T>(API_BASE, path, { Authorization: `Bearer ${token}` }, options);
}

export function CatalogSeasonEditor({
  seasons,
  onAddSeason,
  onUpdateSeason,
  onRemoveSeason,
  onAddEpisode,
  onUpdateEpisode,
  onRemoveEpisode,
}: {
  seasons: AdminSeasonDraft[];
  onAddSeason: () => void;
  onUpdateSeason: (key: string, patch: Partial<Omit<AdminSeasonDraft, 'key' | 'episodes'>>) => void;
  onRemoveSeason: (key: string) => void;
  onAddEpisode: (seasonKey: string) => void;
  onUpdateEpisode: (seasonKey: string, episodeKey: string, patch: Partial<Omit<AdminEpisodeDraft, 'key'>>) => void;
  onRemoveEpisode: (seasonKey: string, episodeKey: string) => void;
}) {
  return (
    <section className="wideField adminSeasonEditor">
      <div className="rowBetween">
        <span>
          <strong>Seasons and episodes</strong>
          <small className="muted">These records power the season and episode totals on the detail page.</small>
        </span>
        <button className="secondaryButton" type="button" onClick={onAddSeason}>
          <Plus size={15} /> Add season
        </button>
      </div>
      {seasons.length === 0 && <p className="hint">No episode structure yet. Add a season to begin.</p>}
      {seasons.map((season) => (
        <div className="adminSeasonCard" key={season.key}>
          <div className="adminSeasonHeader">
            <Field label="Season number" value={season.seasonNumber} onChange={(value) => onUpdateSeason(season.key, { seasonNumber: value })} />
            <Field label="Season title" value={season.title} onChange={(value) => onUpdateSeason(season.key, { title: value })} />
            <Field label="Air year" value={season.airYear} onChange={(value) => onUpdateSeason(season.key, { airYear: value })} />
            <Field label="Episode count" value={season.episodeCount} onChange={(value) => onUpdateSeason(season.key, { episodeCount: value })} />
            <button className="dangerButton compactButton" type="button" onClick={() => onRemoveSeason(season.key)}>Remove season</button>
          </div>
          <div className="adminEpisodeEditor">
            {season.episodes.map((episode) => (
              <div className="adminEpisodeRow" key={episode.key}>
                <Field label="Episode" value={episode.episodeNumber} onChange={(value) => onUpdateEpisode(season.key, episode.key, { episodeNumber: value })} />
                <Field label="Title" value={episode.title} onChange={(value) => onUpdateEpisode(season.key, episode.key, { title: value })} />
                <Field label="Air date" value={episode.airDate} onChange={(value) => onUpdateEpisode(season.key, episode.key, { airDate: value })} />
                <label className="field episodeSynopsisField">
                  <span>Synopsis</span>
                  <textarea value={episode.synopsis} onChange={(event) => onUpdateEpisode(season.key, episode.key, { synopsis: event.target.value })} />
                </label>
                <button className="dangerButton compactButton" type="button" onClick={() => onRemoveEpisode(season.key, episode.key)}>Remove</button>
              </div>
            ))}
            <button className="secondaryButton" type="button" onClick={() => onAddEpisode(season.key)}>
              <Plus size={15} /> Add episode
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}

export function MediaSubmissionPanel({
  isSignedIn,
  token,
  onOpenSignIn,
}: {
  isSignedIn: boolean;
  token: string;
  onOpenSignIn: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<MediaType>('BOOK');
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [creator, setCreator] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [description, setDescription] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [runtimeMinutes, setRuntimeMinutes] = useState('');
  const [completedSeasons, setCompletedSeasons] = useState('');
  const [country, setCountry] = useState('');
  const [tags, setTags] = useState('');
  const [representationTags, setRepresentationTags] = useState('');
  const [toneTags, setToneTags] = useState('');
  const [whereToWatch, setWhereToWatch] = useState('');
  const [tracksText, setTracksText] = useState('');
  const [chaptersText, setChaptersText] = useState('');
  const [creditsText, setCreditsText] = useState('');
  const [photosText, setPhotosText] = useState('');
  const [seasons, setSeasons] = useState<AdminSeasonDraft[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  function clearDraft() {
    setType('BOOK');
    setTitle('');
    setOriginalTitle('');
    setCreator('');
    setReleaseYear('');
    setDescription('');
    setCoverImageUrl('');
    setExternalUrl('');
    setRuntimeMinutes('');
    setCompletedSeasons('');
    setCountry('');
    setTags('');
    setRepresentationTags('');
    setToneTags('');
    setWhereToWatch('');
    setTracksText('');
    setChaptersText('');
    setCreditsText('');
    setPhotosText('');
    setSeasons([]);
  }

  function addSeason() {
    const nextNumber = Math.max(0, ...seasons.map((season) => Number(season.seasonNumber) || 0)) + 1;
    setSeasons((current) => [...current, {
      key: `submission-season-${Date.now()}-${nextNumber}`,
      seasonNumber: String(nextNumber),
      title: '',
      airYear: '',
      episodeCount: '',
      episodes: [],
    }]);
  }

  function updateSeason(key: string, patch: Partial<Omit<AdminSeasonDraft, 'key' | 'episodes'>>) {
    setSeasons((current) => current.map((season) => season.key === key ? { ...season, ...patch } : season));
  }

  function removeSeason(key: string) {
    setSeasons((current) => current.filter((season) => season.key !== key));
  }

  function addEpisode(seasonKey: string) {
    setSeasons((current) => current.map((season) => {
      if (season.key !== seasonKey) return season;
      const nextNumber = Math.max(0, ...season.episodes.map((episode) => Number(episode.episodeNumber) || 0)) + 1;
      return {
        ...season,
        episodes: [...season.episodes, {
          key: `submission-episode-${Date.now()}-${nextNumber}`,
          episodeNumber: String(nextNumber),
          title: '',
          synopsis: '',
          airDate: '',
        }],
      };
    }));
  }

  function updateEpisode(seasonKey: string, episodeKey: string, patch: Partial<Omit<AdminEpisodeDraft, 'key'>>) {
    setSeasons((current) => current.map((season) => season.key === seasonKey
      ? { ...season, episodes: season.episodes.map((episode) => episode.key === episodeKey ? { ...episode, ...patch } : episode) }
      : season));
  }

  function removeEpisode(seasonKey: string, episodeKey: string) {
    setSeasons((current) => current.map((season) => season.key === seasonKey
      ? { ...season, episodes: season.episodes.filter((episode) => episode.key !== episodeKey) }
      : season));
  }

  function draftPayload() {
    return {
      type,
      title: title.trim(),
      originalTitle: originalTitle.trim() || null,
      creator: creator.trim() || null,
      releaseYear: releaseYear ? Number(releaseYear) : null,
      description: description.trim() || null,
      coverImageUrl: coverImageUrl.trim() || null,
      externalUrl: externalUrl.trim() || null,
      runtimeMinutes: type === 'MOVIE' && runtimeMinutes ? Number(runtimeMinutes) : null,
      completedSeasons: (type === 'TV' || type === 'ANIME') && completedSeasons ? Number(completedSeasons) : null,
      country: country.trim() || null,
      tags: splitTags(tags),
      representationTags: splitTags(representationTags),
      toneTags: splitTags(toneTags),
      whereToWatch: splitTags(whereToWatch),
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
        const [url, rawPhotoType = 'backdrop', caption] = line.split('|').map((part) => part.trim());
        const photoType = rawPhotoType === 'poster' || rawPhotoType === 'still' ? rawPhotoType : 'backdrop';
        return { url, photoType, caption: caption || null, sortOrder: index };
      }) : [],
      seasons: (type === 'TV' || type === 'ANIME') ? seasons.map((season) => ({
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
      })) : [],
    };
  }

  async function extractFromLink() {
    if (!externalUrl.trim()) { setMessage('Paste a TMDB, MusicBrainz, Open Library, or Google Books link first.'); return; }
    setBusy(true);
    setMessage('');
    try {
      const { item } = await memberApi<{ item: ExtractedMediaDraft }>(token, '/api/media/submissions/extract-link', {
        method: 'POST',
        body: JSON.stringify({ url: externalUrl.trim() }),
      });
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
      setRepresentationTags((item.representationTags ?? []).join(', '));
      setToneTags((item.toneTags ?? []).join(', '));
      setWhereToWatch((item.whereToWatch ?? []).join(', '));
      setTracksText((item.tracks ?? []).map((track) => `${track.title} | ${track.durationMs != null ? Math.round(track.durationMs / 1000) : ''}`).join('\n'));
      setChaptersText((item.chapters ?? []).map((chapter) => chapter.title).join('\n'));
      setCreditsText((item.credits ?? []).map((credit) => `${credit.name} | ${credit.role} | ${credit.character ?? ''} | ${credit.photoUrl ?? ''}`).join('\n'));
      setPhotosText((item.mediaPhotos ?? []).map((photo) => `${photo.url} | ${photo.photoType} | ${photo.caption ?? ''}`).join('\n'));
      setSeasons((item.seasons ?? []).map((season, seasonIndex) => ({
        key: `submission-extracted-season-${seasonIndex}`,
        seasonNumber: String(season.seasonNumber),
        title: season.title ?? '',
        airYear: season.airYear != null ? String(season.airYear) : '',
        episodeCount: season.episodeCount != null ? String(season.episodeCount) : String(season.episodes.length),
        episodes: season.episodes.map((episode, episodeIndex) => ({
          key: `submission-extracted-episode-${seasonIndex}-${episodeIndex}`,
          episodeNumber: String(episode.episodeNumber),
          title: episode.title ?? '',
          synopsis: episode.synopsis ?? '',
          airDate: episode.airDate ?? '',
        })),
      })));
      setMessage('Metadata extracted. Review every field before submitting.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit() {
    if (!title.trim()) { setMessage('Title is required.'); return; }
    setBusy(true);
    setMessage('');
    try {
      await memberApi(token, '/api/media/submissions', { method: 'POST', body: JSON.stringify(draftPayload()) });
      setMessage('Submitted! An admin will review your suggestion.');
      clearDraft();
      setOpen(false);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="submissionBand" className="mainColumn submissionBand">
      <p className="eyebrow">Missing something?</p>
      <h3>Suggest a media item</h3>
      <p className="muted">Know a book, comic, anime, game, album, film, or show we should add? Submit it for review.</p>
      {!isSignedIn ? (
        <div className="buttonRow">
          <button type="button" onClick={onOpenSignIn}>Sign in to suggest</button>
        </div>
      ) : open ? (
        <div className="adminFormGrid">
          {message && <p className="hint" style={{ gridColumn: '1 / -1' }}>{message}</p>}
          <label className="field">
            <span>Type</span>
            <select value={type} onChange={(event) => setType(event.target.value as MediaType)}>
              <option value="BOOK">Book</option><option value="MANGA">Manga</option><option value="MANHWA">Manhwa</option>
              <option value="ANIME">Anime</option><option value="GAME">Game</option><option value="MUSIC">Music</option>
              <option value="MOVIE">Movie</option><option value="TV">TV</option>
            </select>
          </label>
          <Field label="Title" value={title} onChange={setTitle} />
          {(type === 'MOVIE' || type === 'TV' || type === 'ANIME' || type === 'MANGA' || type === 'MANHWA' || type === 'GAME') && <Field label="Original title" value={originalTitle} onChange={setOriginalTitle} />}
          <Field label="Creator / artist / director" value={creator} onChange={setCreator} />
          <Field label="Release year" value={releaseYear} onChange={setReleaseYear} />
          <Field label="Source link" value={externalUrl} onChange={setExternalUrl} />
          <div className="buttonRow wideField">
            <button className="secondaryButton" type="button" onClick={() => void extractFromLink()} disabled={busy || !externalUrl.trim()}>Extract metadata</button>
            <small className="muted">TMDB movie/TV, MusicBrainz release, Open Library work/edition, or Google Books volume</small>
          </div>
          <Field label="Cover / poster URL" value={coverImageUrl} onChange={setCoverImageUrl} />
          <Field label="Country" value={country} onChange={setCountry} />
          {type === 'MOVIE' && <Field label="Runtime (minutes)" value={runtimeMinutes} onChange={setRuntimeMinutes} />}
          {(type === 'TV' || type === 'ANIME') && <Field label="Completed seasons" value={completedSeasons} onChange={setCompletedSeasons} />}
          <Field label="Genres / tags (comma separated)" value={tags} onChange={setTags} />
          <Field label="Representation tags" value={representationTags} onChange={setRepresentationTags} />
          <Field label="Tone tags" value={toneTags} onChange={setToneTags} />
          <Field label="Where to watch (provider::URL)" value={whereToWatch} onChange={setWhereToWatch} />
          <label className="field wideField"><span>Description</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} /></label>
          {type === 'MUSIC' && <label className="field wideField"><span>Tracks <small className="muted">one per line: title | seconds</small></span><textarea value={tracksText} onChange={(event) => setTracksText(event.target.value)} /></label>}
          {(type === 'BOOK' || type === 'MANGA' || type === 'MANHWA') && <label className="field wideField"><span>Table of contents <small className="muted">one chapter title per line</small></span><textarea value={chaptersText} onChange={(event) => setChaptersText(event.target.value)} /></label>}
          {(type === 'MOVIE' || type === 'TV' || type === 'ANIME') && <>
            <label className="field wideField"><span>Cast &amp; crew <small className="muted">one per line: name | role | character | photo URL</small></span><textarea value={creditsText} onChange={(event) => setCreditsText(event.target.value)} /></label>
            <label className="field wideField"><span>Gallery <small className="muted">one per line: URL | backdrop/poster/still | caption</small></span><textarea value={photosText} onChange={(event) => setPhotosText(event.target.value)} /></label>
          </>}
          {(type === 'TV' || type === 'ANIME') && <CatalogSeasonEditor seasons={seasons} onAddSeason={addSeason} onUpdateSeason={updateSeason} onRemoveSeason={removeSeason} onAddEpisode={addEpisode} onUpdateEpisode={updateEpisode} onRemoveEpisode={removeEpisode} />}
          <div className="buttonRow" style={{ gridColumn: '1 / -1' }}>
            <button type="button" onClick={() => void handleSubmit()} disabled={busy}>{busy ? 'Submitting…' : 'Submit suggestion'}</button>
            <button className="secondaryButton" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </div>
      ) : <div className="buttonRow"><button type="button" onClick={() => setOpen(true)}>Suggest a title</button></div>}
      {message && !open && <p className="hint">{message}</p>}
    </section>
  );
}
