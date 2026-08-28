import { useEffect, useState } from 'react';
import { ArrowLeft, LibraryBig } from 'lucide-react';
import { Link, useNavigate } from 'react-router';
import { requestApi } from '../../api/client';
import { CoverFrame, MediaCard } from '../../components/media-display';
import type { DiscoverCollection, MediaItem } from '../../types/domain';
import { mediaDetailPath, mediaTypeLabel, toneIndex } from '../../utils/media';
import { API_BASE } from '../application/api';
import { openRoutedLink } from '../application/navigation';
import { seoDescription, usePageMetadata, usePageNoIndex, useResolvedCanonical } from '../application/seo';

export function CollectionArticlePage({
  identifier,
  onSelectItem,
}: {
  identifier: string;
  onSelectItem: (item: MediaItem) => void;
}) {
  const navigate = useNavigate();
  const [state, setState] = useState<{ identifier: string; collection: DiscoverCollection | null; error: string }>({
    identifier: '',
    collection: null,
    error: '',
  });
  const collection = state.identifier === identifier ? state.collection : null;
  const error = state.identifier === identifier ? state.error : '';
  const description = seoDescription(
    collection?.description ?? '',
    'Read this curated guide to sapphic books, screen stories, games, music, and more from Sapphic Lists.',
  );

  usePageMetadata(collection?.title ?? 'Curated Sapphic Media Collection', description, undefined, 'article');
  usePageNoIndex(Boolean(error), Boolean(error));
  useResolvedCanonical(collection ? `/collections/${encodeURIComponent(collection.slug)}` : '');

  useEffect(() => {
    const controller = new AbortController();
    requestApi<{ collection: DiscoverCollection }>(
      API_BASE,
      `/api/discover/collections/${encodeURIComponent(identifier)}`,
      {},
      { signal: controller.signal },
    )
      .then(({ collection: loadedCollection }) => {
        setState({ identifier, collection: loadedCollection, error: '' });
        if (identifier !== loadedCollection.slug) {
          navigate(`/collections/${encodeURIComponent(loadedCollection.slug)}`, { replace: true });
        }
      })
      .catch((loadError) => {
        if (!controller.signal.aborted) {
          setState({
            identifier,
            collection: null,
            error: loadError instanceof Error ? loadError.message : 'Unable to load this collection.',
          });
        }
      });
    return () => controller.abort();
  }, [identifier, navigate]);

  return (
    <div className="stackPage articlePageLayout collectionArticleLayout">
      <Link className="secondaryButton articleBackButton" to="/collections">
        <ArrowLeft size={16} /> Back to Collections
      </Link>
      {error ? (
        <section className="articlePage articlePageStatus">
          <h1>Collection unavailable</h1>
          <p className="muted">{error}</p>
        </section>
      ) : collection ? (
        <article className="articlePage collectionArticlePage">
          <header className="articlePageHeader">
            <p className="eyebrow"><LibraryBig size={15} /> LESOLA collection</p>
            <h1>{collection.title}</h1>
            {collection.description && <p className="articleDek">{collection.description}</p>}
          </header>

          <div
            className="recommendationGrid discoverShelf collectionArticleCarousel"
            role="region"
            aria-label={`${collection.title}. Swipe or scroll horizontally to browse the collection.`}
            tabIndex={0}
          >
            {collection.items.map((entry, index) => (
              <MediaCard
                item={entry.mediaItem}
                index={index}
                key={entry.id}
                onClick={() => onSelectItem(entry.mediaItem)}
                selected={false}
                analyticsContext="collection_article_carousel"
              />
            ))}
          </div>

          <div className="collectionArticleBody">
            {collection.items.map((entry, index) => (
              <section className="collectionArticleItem" key={entry.id}>
                <Link
                  className="collectionArticleItemLink"
                  to={mediaDetailPath(entry.mediaItem)}
                  onClick={(event) => openRoutedLink(event, () => onSelectItem(entry.mediaItem))}
                  aria-label={`View ${entry.mediaItem.title}`}
                >
                  <CoverFrame className={`collectionArticleCover tone${toneIndex(entry.mediaItem)}`} item={entry.mediaItem} />
                  <span>
                    <small>{index + 1} · {mediaTypeLabel(entry.mediaItem.type)}</small>
                    <h2>{entry.mediaItem.title}</h2>
                    {entry.mediaItem.creator && <span className="muted">{entry.mediaItem.creator}</span>}
                  </span>
                </Link>
                <p>{entry.note || entry.mediaItem.description || `Explore ${entry.mediaItem.title} on Sapphic Lists.`}</p>
              </section>
            ))}
            {collection.items.length === 0 && <p className="muted">No titles have been added to this collection yet.</p>}
          </div>
        </article>
      ) : (
        <section className="articlePage articlePageStatus" aria-live="polite">
          <p className="muted">Loading collection…</p>
        </section>
      )}
    </div>
  );
}
