import { BookOpen, ChevronLeft, ChevronRight, Clapperboard, Disc3, Gamepad2, Heart, Tv } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router';
import type { MediaItem, MediaPhoto, MediaType } from '../types/domain';
import { trackAnalyticsEvent } from '../utils/analytics';
import { mediaDetailPath, mediaTypeLabel, primaryTagLabel, screenMeta } from '../utils/media';

export function MediaCard({ item, index, selected, onClick, analyticsContext = 'media_card' }: {
  item: MediaItem;
  index: number;
  selected: boolean;
  onClick: () => void;
  analyticsContext?: string;
}) {
  const averageScore = item.ratings?.length
    ? item.ratings.reduce((sum, rating) => sum + rating.score, 0) / item.ratings.length
    : null;
  const filledHearts = averageScore === null ? 0 : Math.round(averageScore);

  function openInApp(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    trackAnalyticsEvent('select_content', {
      content_type: 'media',
      media_id: item.id,
      media_type: item.type,
      source_shelf: analyticsContext,
    });
    onClick();
  }

  return (
    <Link className={selected ? 'mediaCard selected' : 'mediaCard'} to={mediaDetailPath(item)} onClick={openInApp}>
      <CoverFrame className={`coverArt tone${index % 6}`} item={item} />
      <span className="mediaCardBody">
        <strong>{item.title}</strong>
        <small>{item.type === 'MOVIE' || item.type === 'TV' || item.type === 'ANIME'
          ? (screenMeta(item) || mediaTypeLabel(item.type))
          : (item.creator ?? mediaTypeLabel(item.type))}</small>
        <span className="mediaCardStats">
          {averageScore === null
            ? <span>{item._count?.ratings ? `${item._count.ratings} ratings` : 'New'}</span>
            : (
              <span className="cardHeartRating" aria-label={`${averageScore.toFixed(1)} out of 5 hearts`} title={`${averageScore.toFixed(1)} out of 5 hearts`}>
                {[1, 2, 3, 4, 5].map((heart) => (
                  <Heart key={heart} size={13} className={heart <= filledHearts ? 'filled' : undefined} aria-hidden="true" />
                ))}
                <span className="cardRatingScore" aria-hidden="true">{averageScore.toFixed(1)}</span>
              </span>
            )}
        </span>
        <em>{primaryTagLabel(item)}</em>
      </span>
    </Link>
  );
}

export function GallerySlider({ photos }: { photos: MediaPhoto[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const items = useMemo(() => {
    const backdrops = photos.filter((photo) => photo.photoType === 'backdrop');
    const base = backdrops.length ? backdrops : photos;
    const seen = new Set<string>();
    return base
      .filter((photo) => (seen.has(photo.url) ? false : (seen.add(photo.url), true)))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [photos]);

  const updateEdges = () => {
    const element = trackRef.current;
    if (!element) return;
    setAtStart(element.scrollLeft <= 1);
    setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 1);
  };
  useEffect(() => { updateEdges(); }, [items]);

  const slide = (direction: 1 | -1) => {
    const element = trackRef.current;
    if (!element) return;
    element.scrollBy({ left: direction * Math.max(element.clientWidth * 0.85, 240), behavior: 'smooth' });
  };

  const scrollWithWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    const element = trackRef.current;
    if (!element) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (!delta) return;
    const maxScroll = element.scrollWidth - element.clientWidth;
    const next = Math.max(0, Math.min(maxScroll, element.scrollLeft + delta));
    if (Math.abs(next - element.scrollLeft) < 1) return;
    event.preventDefault();
    element.scrollLeft = next;
    updateEdges();
  };

  if (!items.length) return null;
  return (
    <div className="gallerySlider">
      <button type="button" className="galleryNav prev" aria-label="Previous images" onClick={() => slide(-1)} disabled={atStart}>
        <ChevronLeft size={18} />
      </button>
      <div
        className="galleryStrip"
        ref={trackRef}
        onScroll={updateEdges}
        onWheel={scrollWithWheel}
        aria-label="Image gallery. Swipe or scroll horizontally to see more images."
      >
        {items.map((photo) => (
          <a key={photo.id} href={photo.url} target="_blank" rel="noreferrer noopener" className={`galleryItem ${photo.photoType === 'poster' ? 'isPoster' : 'isBackdrop'}`}>
            <img src={photo.url} alt={photo.caption ?? ''} loading="lazy" />
          </a>
        ))}
      </div>
      <button type="button" className="galleryNav next" aria-label="More images" onClick={() => slide(1)} disabled={atEnd}>
        <ChevronRight size={18} />
      </button>
    </div>
  );
}

export function CoverFrame({ item, className }: { item: Pick<MediaItem, 'type' | 'title' | 'coverImageUrl'>; className: string }) {
  if (item.coverImageUrl) {
    return <span className={`${className} imageCover`}><img src={item.coverImageUrl} alt={`${item.title} cover`} loading="lazy" /></span>;
  }
  return <span className={className}>{mediaIcon(item.type)}</span>;
}

const SAPPHIC_INDEX_SCORES: Record<string, number> = {
  Protagonist: 5,
  Main: 4,
  Ensemble: 3,
  Several: 3,
  Supporting: 2,
  Occasional: 2,
  Minor: 1,
};

export function SapphicIndex({ prominence, size = 14 }: { prominence?: string | null; size?: number }) {
  if (!prominence) return null;
  const filled = SAPPHIC_INDEX_SCORES[prominence] ?? 0;
  if (!filled) return null;
  return (
    <span className="sapphicIndex" style={{ fontSize: size }} title={`Sapphic index: ${prominence}`} aria-label={`Sapphic index: ${prominence} (${filled} of 5)`}>
      {[1, 2, 3, 4, 5].map((number) => (
        <span key={number} className={number <= filled ? 'femaleSymbol filled' : 'femaleSymbol'} aria-hidden="true">♀</span>
      ))}
    </span>
  );
}

function mediaIcon(type: MediaType) {
  const icons: Record<MediaType, React.ReactNode> = {
    BOOK: <BookOpen size={22} />,
    MANGA: <BookOpen size={22} />,
    ANIME: <Clapperboard size={22} />,
    GAME: <Gamepad2 size={22} />,
    MUSIC: <Disc3 size={22} />,
    MOVIE: <Clapperboard size={22} />,
    TV: <Tv size={22} />,
    MANHWA: <BookOpen size={22} />,
  };
  return icons[type];
}
