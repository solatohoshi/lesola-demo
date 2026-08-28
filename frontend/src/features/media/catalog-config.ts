import type { MediaFilterType, MediaType, ProgressStatus } from '../../types/domain';

export const mediaTypes: Array<{ value: MediaFilterType; label: string }> = [
  { value: '', label: 'All' },
  { value: 'BOOK', label: 'Books' },
  { value: 'ACG', label: 'ACG' },
  { value: 'MUSIC', label: 'Music' },
  { value: 'MOVIE', label: 'Movies' },
  { value: 'TV', label: 'TV' },
];

export const acgMediaTypes = new Set<MediaType>(['MANGA', 'MANHWA', 'ANIME', 'GAME']);

export const catalogLandingMeta: Record<Exclude<MediaFilterType, ''> | 'ALL', { title: string; description: string; heading: string; copy: string }> = {
  ALL: {
    title: 'Sapphic Books, Movies, TV & More',
    description: 'Browse and review sapphic and lesbian books, movies, TV series, anime, manga, games, and music in the Sapphic Lists catalog.',
    heading: 'Find sapphic books, ACG, music, movies, and TV.',
    copy: 'Mark your favorite media, rate and review, and discover new creations.',
  },
  BOOK: {
    title: 'Sapphic & Lesbian Books',
    description: 'Browse sapphic and lesbian books, novels, memoirs, poetry, ratings, reviews, and community recommendations.',
    heading: 'Browse sapphic and lesbian books.',
    copy: 'Find fiction, nonfiction, poetry, memoirs, and new books recommended by the community.',
  },
  ACG: {
    title: 'Sapphic Anime, Manga & Games',
    description: 'Browse sapphic anime, manga, manhwa, and games with ratings, reviews, and community recommendations.',
    heading: 'Browse sapphic anime, comics, and games.',
    copy: 'Explore anime, manga, manhwa, and games featuring sapphic stories and characters.',
  },
  MANGA: {
    title: 'Sapphic & Yuri Manga',
    description: 'Browse sapphic and yuri manga with ratings, reviews, and community recommendations.',
    heading: 'Browse sapphic and yuri manga.',
    copy: 'Find manga centered on sapphic relationships, characters, and stories.',
  },
  MANHWA: {
    title: 'Sapphic & GL Manhwa',
    description: 'Browse sapphic and girls love manhwa with ratings, reviews, and community recommendations.',
    heading: 'Browse sapphic and GL manhwa.',
    copy: 'Find Korean comics featuring sapphic relationships, characters, and stories.',
  },
  ANIME: {
    title: 'Sapphic & Yuri Anime',
    description: 'Browse sapphic and yuri anime series and films with ratings, reviews, and community recommendations.',
    heading: 'Browse sapphic and yuri anime.',
    copy: 'Find anime featuring sapphic relationships, characters, and stories.',
  },
  GAME: {
    title: 'Sapphic & Lesbian Games',
    description: 'Browse games with sapphic and lesbian characters, romances, stories, ratings, and reviews.',
    heading: 'Browse sapphic and lesbian games.',
    copy: 'Find interactive stories and games featuring sapphic characters and romance options.',
  },
  MUSIC: {
    title: 'Sapphic & Lesbian Music',
    description: 'Discover sapphic and lesbian musicians, albums, songs, ratings, reviews, and community recommendations.',
    heading: 'Discover sapphic and lesbian music.',
    copy: 'Explore artists, albums, and songs recommended by the community.',
  },
  MOVIE: {
    title: 'Sapphic & Lesbian Movies',
    description: 'Browse sapphic and lesbian movies, films, documentaries, ratings, reviews, and where-to-watch information.',
    heading: 'Browse sapphic and lesbian movies.',
    copy: 'Find films and documentaries featuring sapphic stories and characters.',
  },
  TV: {
    title: 'Sapphic & Lesbian TV Shows',
    description: 'Browse sapphic and lesbian TV shows and series with ratings, reviews, episode information, and where-to-watch links.',
    heading: 'Browse sapphic and lesbian TV shows.',
    copy: 'Find series featuring sapphic stories, relationships, and characters.',
  },
};

export type MediaSort = 'recently_added' | 'rating' | 'recently_marked' | 'title';

export const genreGroupLabels: Record<string, string> = {
  romance: 'Romance', drama: 'Drama', comedy: 'Comedy', fantasy: 'Fantasy',
  'science-fiction': 'Science Fiction', 'mystery-crime': 'Mystery & Crime', horror: 'Horror',
  historical: 'Historical', 'coming-of-age': 'Coming of Age', nonfiction: 'Nonfiction',
  'action-adventure': 'Action & Adventure', 'slice-of-life': 'Slice of Life', pop: 'Pop', rock: 'Rock',
  'indie-alternative': 'Indie & Alternative', 'folk-country': 'Folk & Country',
  'r-and-b-soul': 'R&B & Soul', 'electronic-dance': 'Electronic & Dance',
  'hip-hop-rap': 'Hip-Hop & Rap', 'punk-metal': 'Punk & Metal',
  literature: 'Literature', poetry: 'Poetry', 'memoir-essays': 'Memoir & Essays',
  documentary: 'Documentary', musical: 'Musical', animation: 'Animation', reality: 'Reality',
  sports: 'Sports', 'games-interactive': 'Games & Interactive',
};

export const genreFallbacks: Partial<Record<MediaFilterType, string[]>> = {
  BOOK: ['romance', 'literature', 'poetry', 'memoir-essays', 'fantasy', 'science-fiction', 'mystery-crime', 'horror', 'historical', 'coming-of-age', 'nonfiction'],
  MUSIC: ['pop', 'rock', 'indie-alternative', 'folk-country', 'r-and-b-soul', 'electronic-dance', 'hip-hop-rap', 'punk-metal'],
  MOVIE: ['romance', 'drama', 'comedy', 'documentary', 'fantasy', 'science-fiction', 'mystery-crime', 'horror', 'historical', 'coming-of-age', 'action-adventure', 'musical', 'animation', 'sports'],
  TV: ['romance', 'drama', 'comedy', 'documentary', 'reality', 'fantasy', 'science-fiction', 'mystery-crime', 'horror', 'historical', 'coming-of-age', 'action-adventure', 'musical', 'animation', 'sports'],
  ACG: ['romance', 'drama', 'comedy', 'fantasy', 'science-fiction', 'mystery-crime', 'horror', 'historical', 'coming-of-age', 'action-adventure', 'slice-of-life', 'sports', 'animation', 'games-interactive'],
};

export const statusLabels: Record<ProgressStatus, string> = {
  WANT_TO_START: 'Planning',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
};
