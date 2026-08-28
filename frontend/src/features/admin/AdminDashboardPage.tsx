import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import type { AdminOverview } from '../../types/domain';
import { Panel, Stat } from '../../components/ui';
import { authenticatedApi } from '../application/api';
import { AdminMediaManager } from './catalog/AdminMediaManager';
import { AdminGroupsManager } from './community/AdminGroupsManager';
import { AdminEditorialManager } from './editorial/AdminEditorialManager';
import { AdminNewsManager } from './editorial/AdminNewsManager';
import { AdminPeopleManager } from './people/AdminPeopleManager';
import { AdminReviewsManager } from './reviews/AdminReviewsManager';

export function AdminDashboardPage({
  token,
  onPublicDataChanged,
  onMediaChanged,
}: {
  token: string;
  onPublicDataChanged: () => void;
  onMediaChanged: () => void;
}) {
  type AdminSection = 'overview' | 'media' | 'content' | 'groups' | 'reviews' | 'people';
  const [section, setSection] = useState<AdminSection>('overview');
  const [mediaFocus, setMediaFocus] = useState<'all' | 'pending'>('all');

  function openAdminSection(next: AdminSection, focus: 'all' | 'pending' = 'all') {
    setMediaFocus(focus);
    setSection(next);
  }

  return (
    <div className="stackPage adminPage">
      <header className="pageHeader compact rowHeader">
        <div>
          <p className="eyebrow">Admin</p>
          <h2>Operate catalog, content, groups, and moderation from one place.</h2>
        </div>
      </header>

      <div className="segmented" aria-label="Admin sections">
        {(['overview', 'media', 'content', 'groups', 'reviews', 'people'] as const).map((value) => (
          <button
            className={section === value ? 'segment active' : 'segment'}
            key={value}
            type="button"
            onClick={() => openAdminSection(value)}
          >
            {value === 'people' ? 'Creators' : value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>

      {section === 'overview' && <AdminOverviewPanel token={token} onNavigate={openAdminSection} />}
      {section === 'media' && (
        <AdminMediaManager
          token={token}
          onMediaChanged={onMediaChanged}
          initialFocus={mediaFocus}
        />
      )}
      {section === 'content' && (
        <div className="stackPage">
          <AdminNewsManager token={token} onChanged={onPublicDataChanged} />
          <AdminEditorialManager token={token} onChanged={onPublicDataChanged} onOpenMedia={() => setSection('media')} />
        </div>
      )}
      {section === 'groups' && (
        <AdminGroupsManager token={token} onChanged={onPublicDataChanged} />
      )}
      {section === 'reviews' && <AdminReviewsManager token={token} onChanged={onPublicDataChanged} />}
      {section === 'people' && <AdminPeopleManager token={token} />}
    </div>
  );
}

export function AdminOverviewPanel({ token, onNavigate }: { token: string; onNavigate: (section: 'overview' | 'media' | 'content' | 'groups' | 'reviews' | 'people', focus?: 'all' | 'pending') => void }) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const loadOverview = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await authenticatedApi<{ overview: AdminOverview }>(token, '/api/admin/overview', { cache: 'no-store' });
      setOverview(data.overview);
      setMessage('');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    void Promise.resolve().then(loadOverview);
    const interval = window.setInterval(() => void loadOverview(), 30_000);
    const refreshWhenVisible = () => { if (document.visibilityState === 'visible') void loadOverview(); };
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, [loadOverview]);

  return (
    <Panel title="Operations overview" icon={<ShieldCheck size={18} />}>
      {message && <p className="hint">{message}</p>}
      <div className="rowBetween adminOverviewToolbar">
        <p className="hint" aria-live="polite">
          {overview ? `Updated ${new Date(overview.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · refreshes every 30 seconds` : 'Loading current totals…'}
        </p>
        <button className="secondaryButton" type="button" onClick={() => void loadOverview()} disabled={refreshing}>
          <RefreshCw className={refreshing ? 'spin' : ''} size={16} />
          {refreshing ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {overview && (
        <div className="statsGrid">
          <Stat value={overview.totalMedia} label="Total media" onClick={() => onNavigate('media', 'all')} />
          <Stat value={overview.pendingSubmissions} label="Pending submissions" onClick={() => onNavigate('media', 'pending')} />
          <Stat value={overview.totalUsers} label="Total users" />
          <Stat value={overview.newUsers7d} label="New users (7d)" />
          <Stat value={overview.visitorsToday} label="Visitors today" />
          <Stat value={overview.newsPosts} label="News posts" onClick={() => onNavigate('content')} />
          <Stat value={overview.forumPosts} label="Forum threads" onClick={() => onNavigate('groups')} />
          <Stat value={overview.forumReplies} label="Forum replies" onClick={() => onNavigate('groups')} />
          <Stat value={overview.recentReviews} label="Reviews (7d)" onClick={() => onNavigate('reviews')} />
        </div>
      )}
    </Panel>
  );
}
