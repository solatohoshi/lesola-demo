import { Bell, ChevronRight, Heart, MessageCircle, Newspaper, RefreshCw } from 'lucide-react';
import { EmptyState, Panel } from '../../components/ui';
import type { NotificationItem } from '../../types/domain';
import { formatDate } from '../../utils/media';

export function NotificationsPage({ notifications, unreadCount, onOpen, onMarkAllRead, onRefresh }: {
  notifications: NotificationItem[];
  unreadCount: number;
  onOpen: (notification: NotificationItem) => void;
  onMarkAllRead: () => void;
  onRefresh: () => void;
}) {
  const iconFor = (type: NotificationItem['type']) => {
    if (type === 'REVIEW_LIKED') return <Heart size={18} />;
    if (type === 'THREAD_REPLIED') return <MessageCircle size={18} />;
    return <Newspaper size={18} />;
  };

  return (
    <div className="stackPage notificationPage">
      <header className="pageHeader compact rowHeader">
        <div>
          <p className="eyebrow">Inbox</p>
          <h2>Notifications</h2>
          <p>{unreadCount ? `${unreadCount} unread reminder${unreadCount === 1 ? '' : 's'}.` : 'You are all caught up.'}</p>
        </div>
        <div className="buttonRow">
          <button className="secondaryButton" type="button" onClick={onRefresh}><RefreshCw size={16} /> Refresh</button>
          <button type="button" onClick={onMarkAllRead} disabled={unreadCount === 0}>Mark all read</button>
        </div>
      </header>
      <Panel title="Recent reminders" icon={<Bell size={18} />}>
        <div className="notificationList">
          {notifications.map((notification) => (
            <button
              className={notification.readAt ? 'notificationRow' : 'notificationRow unread'}
              key={notification.id}
              type="button"
              onClick={() => onOpen(notification)}
            >
              <span className="notificationIcon">{iconFor(notification.type)}</span>
              <span className="notificationCopy">
                <strong>{notification.message}</strong>
                <small>{formatDate(notification.createdAt)}</small>
              </span>
              {!notification.readAt && <span className="unreadDot" aria-label="Unread" />}
              <ChevronRight size={17} aria-hidden="true" />
            </button>
          ))}
          {notifications.length === 0 && <EmptyState icon={<Bell size={24} />} title="No notifications yet." />}
        </div>
      </Panel>
    </div>
  );
}
