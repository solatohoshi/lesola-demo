import type { MediaItem, MediaType } from '../types/domain';

export function formatMs(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  return `${Math.floor(totalSeconds / 60)}:${(totalSeconds % 60).toString().padStart(2, '0')}`;
}

export function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours > 0 ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

export function screenMeta(item: MediaItem): string {
  const episodic = item.type === 'TV' || item.type === 'ANIME';
  const seasons = item.seasons ?? [];
  const episodeCount = episodic ? seasons.reduce((total, season) => total + (season.episodeCount ?? season.episodes.length), 0) : 0;
  const episodeMeta = episodic && episodeCount > 0
    ? `${episodeCount} ${episodeCount === 1 ? 'episode' : 'episodes'}`
    : item.type === 'ANIME' && seasons.length > 0 ? 'episodes TBA' : null;
  return [item.releaseYear, item.country, item.type === 'MOVIE' && item.runtimeMinutes ? formatRuntime(item.runtimeMinutes) : null, episodic && item.completedSeasons != null ? `${item.completedSeasons} ${item.completedSeasons === 1 ? 'season' : 'seasons'}` : null, episodeMeta].filter(Boolean).join(' · ');
}

export function mediaTypeLabel(type: MediaType) {
  return ({ BOOK: 'Book', MANGA: 'Manga', MANHWA: 'Manhwa', ANIME: 'Anime', GAME: 'Game', MUSIC: 'Music', MOVIE: 'Movie', TV: 'TV' } as const)[type];
}

export function mediaDetailPath(item: Pick<MediaItem, 'id' | 'slug'>) {
  return `/media/${encodeURIComponent(item.slug || item.id)}`;
}

export function primaryTagLabel(item: MediaItem) {
  return (item.tags[0] ?? item.toneTags[0] ?? mediaTypeLabel(item.type)).split(/[_-]/).filter(Boolean).map((part) => part[0]?.toUpperCase() + part.slice(1)).join(' ');
}

export function toneIndex(item: MediaItem) {
  return ({ BOOK: 0, MANGA: 0, MANHWA: 0, ANIME: 3, GAME: 2, MUSIC: 2, MOVIE: 3, TV: 4 } satisfies Record<MediaType, number>)[item.type];
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(value));
}

export function slugify(value: string) {
  return value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export function splitTags(value: string) {
  return value.split(/[|,;]/).map((tag) => tag.trim()).filter(Boolean);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
