import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import type { DiscoverData, MediaItem } from '../../types/domain';
import { usePageMetadata } from '../application/seo';
import { EditorialCollectionPanel } from './DiscoverPage';

export function CollectionsPage({
  collections,
  onSelectItem,
}: {
  collections: DiscoverData['collections'];
  onSelectItem: (item: MediaItem) => void;
}) {
  usePageMetadata(
    'Curated Sapphic Media Collections',
    'Explore curated collections of sapphic and lesbian books, movies, TV, anime, manga, games, and music selected by Sapphic Lists.',
  );

  return (
    <div className="stackPage collectionsPage">
      <header className="pageHeader compact rowHeader">
        <div>
          <p className="eyebrow">Discover</p>
          <h1>Curated sapphic media collections</h1>
          <p className="muted">Explore every collection curated by the LESOLA team.</p>
        </div>
        <Link className="secondaryButton collectionsBackLink" to="/discover"><ArrowLeft size={16} /> Back to Discover</Link>
      </header>
      {collections.map((collection) => (
        <EditorialCollectionPanel collection={collection} onSelectItem={onSelectItem} key={collection.id} />
      ))}
      {collections.length === 0 && <p className="muted">No published collections are available yet.</p>}
    </div>
  );
}
