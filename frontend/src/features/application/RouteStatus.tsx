import { RefreshCw, Search } from 'lucide-react';
import { Link } from 'react-router';
import { EmptyState } from '../../components/ui';
import { usePageMetadata, usePageNoIndex } from './seo';

export function RouteStatusPage({ kind, label }: { kind: 'not-found' | 'unavailable'; label: string }) {
  const missing = kind === 'not-found';
  usePageNoIndex(true, true);
  usePageMetadata(
    missing ? 'Page Not Found' : 'Page Temporarily Unavailable',
    missing ? 'The requested Sapphic Lists page could not be found.' : 'This Sapphic Lists page is temporarily unavailable. Please try again shortly.',
  );
  return <RouteStatusContent kind={kind} label={label} />;
}

export function RouteStatusContent({ kind, label }: { kind: 'not-found' | 'unavailable'; label: string }) {
  const missing = kind === 'not-found';
  return (
    <div className="stackPage routeStatusPage">
      <EmptyState icon={missing ? <Search /> : <RefreshCw />} title={missing ? `${label} not found` : `${label} temporarily unavailable`} />
      <Link className="secondaryButton backButton" to="/">Back to the catalog</Link>
    </div>
  );
}
