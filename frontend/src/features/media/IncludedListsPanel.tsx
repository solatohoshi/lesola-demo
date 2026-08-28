import { Link } from 'react-router';
import { ListPlus } from 'lucide-react';
import type { IncludedList } from '../../types/domain';
import { CoverFrame } from '../../components/media-display';
import { Panel } from '../../components/ui';
import { publicListPath } from '../application/navigation';
import { toneIndex } from '../../utils/media';

export function IncludedListsPanel({ lists }: { lists: IncludedList[] }) {
  return (
    <Panel title="Included in Lists" icon={<ListPlus size={18} />}>
      <div className="includedListsGrid">
        {lists.map((list, index) => {
          const firstItem = list.items?.[0]?.mediaItem;
          return (
            <Link className="mediaCard includedListCard" key={list.id} to={publicListPath(list.id)}>
              {firstItem
                ? <CoverFrame className={`coverArt tone${toneIndex(firstItem)}`} item={firstItem} />
                : <span className={`coverArt tone${index % 6}`}><ListPlus size={34} aria-hidden="true" /></span>}
              <span className="mediaCardBody">
                <strong>{list.name}</strong>
                <small>by {list.user.displayName}</small>
                <span className="includedListMeta">{list._count.items} {list._count.items === 1 ? 'item' : 'items'}</span>
                <em>View list</em>
              </span>
            </Link>
          );
        })}
        {lists.length === 0 && <p className="muted">Not included in any public user lists yet.</p>}
      </div>
    </Panel>
  );
}
