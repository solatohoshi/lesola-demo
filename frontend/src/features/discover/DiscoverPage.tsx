import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { BookOpenText, ChevronLeft, ChevronRight, LibraryBig, Sparkles, Star } from 'lucide-react';
import type { DiscoverCollection, DiscoverData, MediaItem, NewsPost } from '../../types/domain';
import { ArticleRow, Panel } from '../../components/ui';
import { MediaCard } from '../../components/media-display';
import { formatDate, mediaDetailPath, mediaTypeLabel } from '../../utils/media';
import { openRoutedLink } from '../application/navigation';
import { usePageMetadata } from '../application/seo';

export function DiscoverPage({
  discoverData,
  onOpenArticle,
  onSelectItem,
}: {
  discoverData: DiscoverData;
  onOpenArticle: (article: NewsPost) => void;
  onSelectItem: (item: MediaItem) => void;
}) {
  const [articleIndex, setArticleIndex] = useState(0);
  const [showMoreArticles, setShowMoreArticles] = useState(false);
  const recentArticles = useMemo(
    () => [
      ...discoverData.newsPosts.map((post) => ({
        kind: 'news' as const,
        id: post.id,
        title: post.title,
        summary: post.summary ?? '',
        imageUrl: post.imageUrl ?? null,
        publishedAt: post.publishedAt,
        path: `/articles/${encodeURIComponent(post.slug ?? post.id)}`,
        post,
      })),
      ...discoverData.collections.map((collection) => ({
        kind: 'collection' as const,
        id: collection.id,
        title: collection.title,
        summary: collection.description ?? '',
        imageUrl: collection.items[0]?.mediaItem.coverImageUrl ?? null,
        publishedAt: collection.updatedAt ?? collection.createdAt ?? '',
        path: `/collections/${encodeURIComponent(collection.slug)}`,
        collection,
      })),
    ].sort((a, b) => articleTime(b.publishedAt) - articleTime(a.publishedAt)),
    [discoverData.collections, discoverData.newsPosts],
  );
  const featuredArticle = recentArticles.length ? recentArticles[articleIndex % recentArticles.length] : undefined;
  usePageMetadata(
    'Discover Sapphic Media Reviews & Recommendations',
    'Discover recent sapphic media reviews, new catalog finds, curated collections, articles, and community recommendations.',
  );

  function moveArticle(direction: -1 | 1) {
    if (recentArticles.length < 2) return;
    setArticleIndex((current) => (current + direction + recentArticles.length) % recentArticles.length);
  }

  return (
    <div className="stackPage">
      <header className="pageHeader compact">
        <p className="eyebrow">Discover</p>
        <h1>Reviews, recommendations, and conversations around the catalog.</h1>
      </header>

      <section
        className={`discoverHero articleCarousel${featuredArticle ? ' clickable' : ''}${featuredArticle?.imageUrl ? ' hasImage' : ''}`}
        style={featuredArticle?.imageUrl ? { backgroundImage: `url(${featuredArticle.imageUrl})` } : undefined}
      >
        {featuredArticle ? (
          <>
            <Link
              className="articleCarouselOpen"
              to={featuredArticle.path}
              onClick={featuredArticle.kind === 'news'
                ? (event) => openRoutedLink(event, () => onOpenArticle(featuredArticle.post))
                : undefined}
              aria-label={`Read article: ${featuredArticle.title}`}
            />
            <div className="articleCarouselContent">
              <p className="eyebrow">Latest article{featuredArticle.kind === 'collection' ? ' · Collection' : ''}</p>
              <h3>{featuredArticle.title}</h3>
              {featuredArticle.summary && <p className="articleCarouselSummary">{featuredArticle.summary}</p>}
            </div>
          </>
        ) : (
          <div className="articleCarouselContent">
            <p className="eyebrow">Latest article</p>
            <h3>Culture stories are coming soon.</h3>
          </div>
        )}
        {recentArticles.length > 1 && (
          <div className="articleCarouselControls" aria-label="Article carousel controls">
            <button type="button" onClick={() => moveArticle(-1)} aria-label="Previous article"><ChevronLeft size={20} /></button>
            <span>{articleIndex + 1} / {recentArticles.length}</span>
            <button type="button" onClick={() => moveArticle(1)} aria-label="Next article"><ChevronRight size={20} /></button>
          </div>
        )}
      </section>

      {recentArticles.length > 1 && (
        <div className="moreArticlesBlock">
          <button className="discoverMoreLink" type="button" onClick={() => setShowMoreArticles((shown) => !shown)}>
            {showMoreArticles ? 'Hide articles' : 'More articles'}
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {showMoreArticles && (
            <div className="moreArticlesList">
              {recentArticles.slice(1).map((article) => (
                article.kind === 'news' ? (
                  <ArticleRow key={`news-${article.id}`} post={article.post} onClick={() => onOpenArticle(article.post)} />
                ) : (
                  <CollectionArticleRow key={`collection-${article.id}`} collection={article.collection} />
                )
              ))}
            </div>
          )}
        </div>
      )}

      <Panel title="Recent reviews" icon={<Star size={18} />}>
        <div className="recentReviewList" aria-label="Newest community reviews">
          {discoverData.trendingReviews.slice(0, 5).map((review) => (
            <Link
              className="recentReviewRow"
              key={review.id}
              to={mediaDetailPath(review.mediaItem)}
              onClick={(event) => openRoutedLink(event, () => onSelectItem(review.mediaItem))}
            >
              <div className="recentReviewCover">
                {review.mediaItem.coverImageUrl ? <img src={review.mediaItem.coverImageUrl} alt="" /> : <span>{review.mediaItem.title.slice(0, 1)}</span>}
              </div>
              <div>
                <strong>{review.mediaItem.title}</strong>
                <p>“{review.body}”</p>
                <small>{review.user?.displayName ?? 'LESOLA user'} · {formatDate(review.createdAt)} · {mediaTypeLabel(review.mediaItem.type)} · {review.likeCount ?? 0} likes</small>
              </div>
              <ChevronRight size={18} aria-hidden="true" />
            </Link>
          ))}
          {discoverData.trendingReviews.length === 0 && <p className="muted">Recent reviews will show here.</p>}
        </div>
      </Panel>

      <Panel title="New finds" icon={<Sparkles size={18} />}>
        <div
          className="recommendationGrid discoverShelf"
          role="region"
          aria-label="New finds. Swipe or scroll horizontally to see more."
          tabIndex={0}
        >
          {discoverData.newFinds.slice(0, 10).map((item, index) => (
            <MediaCard
              item={item}
              index={index}
              key={item.id}
              onClick={() => onSelectItem(item)}
              selected={false}
              analyticsContext="discover_new_finds"
            />
          ))}
          {discoverData.newFinds.length === 0 && <p className="muted">Approved catalog additions will show here.</p>}
        </div>
      </Panel>

      {discoverData.collections.slice(0, 1).map((collection) => (
        <EditorialCollectionPanel collection={collection} onSelectItem={onSelectItem} key={collection.id} />
      ))}

      {discoverData.collections.length > 0 && (
        <Link className="discoverMoreLink collectionsDirectoryLink" to="/collections">
          View all collections
          <ChevronRight size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function articleTime(value?: string) {
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function CollectionArticleRow({ collection }: { collection: DiscoverCollection }) {
  return (
    <Link className="articleRow" to={`/collections/${encodeURIComponent(collection.slug)}`}>
      <span>{collection.title}</span>
      {collection.description && <p>{collection.description}</p>}
      <small>LESOLA collection{collection.updatedAt ? ` · ${formatDate(collection.updatedAt)}` : ''}</small>
    </Link>
  );
}

export function EditorialCollectionPanel({
  collection,
  onSelectItem,
}: {
  collection: DiscoverData['collections'][number];
  onSelectItem: (item: MediaItem) => void;
}) {
  return (
    <Panel title={collection.title} icon={<LibraryBig size={18} />}>
      {collection.description && <p className="muted">{collection.description}</p>}
      <Link className="collectionArticleLink" to={`/collections/${encodeURIComponent(collection.slug)}`}>
        <BookOpenText size={16} /> Read collection article <ChevronRight size={16} aria-hidden="true" />
      </Link>
      <div
        className="recommendationGrid discoverShelf"
        role="region"
        aria-label={`${collection.title}. Swipe or scroll horizontally to see more.`}
        tabIndex={0}
      >
        {collection.items.map((item, index) => (
          <MediaCard
            item={item.mediaItem}
            index={index}
            key={item.id}
            onClick={() => onSelectItem(item.mediaItem)}
            selected={false}
            analyticsContext="editorial_collection"
          />
        ))}
        {collection.items.length === 0 && <p className="muted">No titles have been added to this collection yet.</p>}
      </div>
    </Panel>
  );
}
