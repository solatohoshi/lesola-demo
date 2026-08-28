import { useEffect, useRef } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import type { MediaFilterType, MediaItem, MediaType } from '../../types/domain';
import { CatalogFilterSelect } from '../../components/CatalogFilterSelect';
import { EmptyState } from '../../components/ui';
import { MediaCard } from '../../components/media-display';
import { MediaSubmissionPanel } from '../media/MediaSubmissionPanel';
import { trackAnalyticsEvent } from '../../utils/analytics';
import { usePageMetadata } from '../application/seo';
import {
  acgMediaTypes,
  catalogLandingMeta,
  genreFallbacks,
  genreGroupLabels,
  mediaTypes,
  type MediaSort,
} from '../media/catalog-config';

export function BrowsePage({
  busy,
  mediaItems,
  mediaPage,
  mediaTotal,
  mediaError,
  mediaTotalPages,
  mediaSearch,
  mediaType,
  genreFilter,
  countryFilter,
  yearFilter,
  mediaSort,
  catalogFilters,
  personNameFilter,
  selectedItem,
  isSignedIn,
  token,
  onSearch,
  onPageChange,
  onRetry,
  onTypeChange,
  onGenreFilter,
  onCountryFilter,
  onYearFilter,
  onSort,
  onPersonNameFilter,
  onSelectItem,
  onOpenSignIn,
}: {
  busy: string;
  mediaItems: MediaItem[];
  mediaPage: number;
  mediaTotal: number;
  mediaError: string;
  mediaTotalPages: number;
  mediaSearch: string;
  mediaType: MediaFilterType;
  genreFilter: string;
  countryFilter: string;
  yearFilter: string;
  mediaSort: MediaSort;
  catalogFilters: { genres: string[]; tones: string[]; countries: string[] };
  personNameFilter: string;
  selectedItem: MediaItem | null;
  isSignedIn: boolean;
  token: string;
  onSearch: (value: string) => void;
  onPageChange: (value: number) => void;
  onRetry: () => void;
  onTypeChange: (value: MediaFilterType) => void;
  onGenreFilter: (value: string) => void;
  onCountryFilter: (value: string) => void;
  onYearFilter: (value: string) => void;
  onSort: (value: MediaSort) => void;
  onPersonNameFilter: (value: string) => void;
  onSelectItem: (item: MediaItem) => void;
  onOpenSignIn: () => void;
}) {
  const landingMeta = mediaType ? catalogLandingMeta[mediaType] : catalogLandingMeta.ALL;
  const taxonomyLabel = mediaType === 'MUSIC' ? 'Style' : 'Genre';
  const lastTrackedSearch = useRef('');
  const genreFallback = genreFallbacks[mediaType]
    ?? ['romance', 'drama', 'comedy', 'literature', 'documentary', 'fantasy', 'science-fiction', 'mystery-crime', 'horror', 'historical', 'coming-of-age', 'nonfiction', 'action-adventure'];
  const availableGenres = catalogFilters.genres.length ? catalogFilters.genres : genreFallback;
  usePageMetadata(
    landingMeta.title,
    landingMeta.description,
  );

  useEffect(() => {
    const normalizedSearch = mediaSearch.trim();
    if (normalizedSearch.length < 2) return;
    const searchKey = `${mediaType || 'ALL'}:${normalizedSearch.toLocaleLowerCase()}`;
    if (lastTrackedSearch.current === searchKey) return;

    const timeout = window.setTimeout(() => {
      trackAnalyticsEvent('search', {
        search_length: normalizedSearch.length,
        media_type: mediaType || 'ALL',
        result_count: mediaTotal,
        has_genre_filter: Boolean(genreFilter),
        has_country_filter: Boolean(countryFilter),
        has_year_filter: Boolean(yearFilter),
      });
      lastTrackedSearch.current = searchKey;
    }, 1_000);

    return () => window.clearTimeout(timeout);
  }, [countryFilter, genreFilter, mediaSearch, mediaTotal, mediaType, yearFilter]);

  return (
    <div className="stackPage">
      <section className="mainColumn">
        <header className="pageHeader browsePageHeader">
          <h1>{landingMeta.heading}</h1>
          <p>
            {landingMeta.copy} <a href="#submissionBand">Suggest a title</a> if you couldn't find it in the catalog.
          </p>
        </header>

        <div className="searchPanel">
          <div className="searchBox">
            <Search size={22} aria-hidden="true" />
            <input
              value={mediaSearch}
              onChange={(event) => onSearch(event.target.value)}
              placeholder="Search title, creator, or tag"
              aria-label="Search title, creator, or tag"
            />
            {mediaSearch && (
              <button
                className="searchClearButton"
                type="button"
                onClick={() => onSearch('')}
                aria-label="Clear search"
                title="Clear search"
              >
                <X size={20} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="segmented" aria-label="Media type">
            {mediaTypes.map((type) => (
              <button
                className={mediaType === type.value || (type.value === 'ACG' && acgMediaTypes.has(mediaType as MediaType)) ? 'segment active' : 'segment'}
                key={type.label}
                type="button"
                onClick={() => onTypeChange(type.value)}
              >
                {type.label}
              </button>
            ))}
          </div>
          <div className="filterGrid browseFilterRow">
            <CatalogFilterSelect label="Sort" value={mediaSort} emptyLabel="Recently added" options={[
              { value: 'rating', label: 'Highest rated' },
              { value: 'recently_marked', label: 'Recently marked' },
              { value: 'title', label: 'Title A–Z' },
            ]} onChange={(value) => onSort((value || 'recently_added') as MediaSort)} />
            <CatalogFilterSelect label={taxonomyLabel} value={genreFilter} emptyLabel={`Any ${taxonomyLabel.toLowerCase()}`} options={availableGenres.map((genre) => ({ value: genre, label: genreGroupLabels[genre] ?? genre }))} onChange={onGenreFilter} />
            <CatalogFilterSelect label="Country" value={countryFilter} emptyLabel="Any country" options={catalogFilters.countries.map((country) => ({ value: country, label: country }))} onChange={onCountryFilter} />
            <label className="field">
              <span>Year</span>
              <input type="number" inputMode="numeric" value={yearFilter} onChange={(event) => onYearFilter(event.target.value)} placeholder="e.g. 2024" min="0" max={new Date().getFullYear() + 5} />
            </label>
          </div>
        </div>

        {personNameFilter && (
          <div className="activeFilterPill">
            <span>Works by <strong>{personNameFilter}</strong></span>
            <button type="button" onClick={() => onPersonNameFilter('')} aria-label="Clear person filter">×</button>
          </div>
        )}

        {mediaError && (
          <div className="catalogLoadError" role="alert">
            <span><strong>Catalog unavailable.</strong> {mediaError}</span>
            <button className="secondaryButton" type="button" onClick={onRetry}>Try again</button>
          </div>
        )}

        <section className="mediaGrid" aria-label="Media results">
          {mediaItems.map((item, index) => (
            <MediaCard
              item={item}
              index={index}
              key={item.id}
              onClick={() => onSelectItem(item)}
              selected={selectedItem?.id === item.id}
              analyticsContext="catalog_results"
            />
          ))}
          {busy === 'loadMedia' && <EmptyState icon={<RefreshCw className="spin" />} title="Loading catalog" />}
          {!busy && mediaItems.length === 0 && <EmptyState icon={<Search />} title="No matching media yet" />}
        </section>

        <div className="paginationBar">
          <span>
            {mediaTotal ? `Page ${mediaPage} of ${mediaTotalPages} · ${mediaTotal} items` : 'No items'}
          </span>
          <div className="buttonRow">
            <button
              className="secondaryButton"
              type="button"
              onClick={() => onPageChange(Math.max(1, mediaPage - 1))}
              disabled={mediaPage <= 1}
            >
              Previous
            </button>
            <button
              className="secondaryButton"
              type="button"
              onClick={() => onPageChange(Math.min(mediaTotalPages, mediaPage + 1))}
              disabled={mediaPage >= mediaTotalPages}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <MediaSubmissionPanel isSignedIn={isSignedIn} token={token} onOpenSignIn={onOpenSignIn} />
    </div>
  );
}
