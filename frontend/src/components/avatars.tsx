import { Users } from 'lucide-react';
import type { ForumCategory } from '../types/domain';

export function GroupAvatar({ group, size = 44 }: { group: Pick<ForumCategory, 'name' | 'avatarUrl'>; size?: number }) {
  return (
    <span className="groupAvatar" style={{ width: size, height: size, minWidth: size }} aria-hidden="true">
      {group.avatarUrl
        ? <img src={group.avatarUrl} alt="" />
        : <span>{group.name.trim().slice(0, 1).toUpperCase() || <Users size={Math.round(size * 0.44)} />}</span>}
    </span>
  );
}

export function Avatar({ user, size = 40 }: { user: { displayName: string; avatarUrl?: string | null }; size?: number }) {
  const initial = user.displayName?.trim()?.[0]?.toUpperCase() ?? '?';
  return (
    <span className="avatar" style={{ width: size, height: size, borderRadius: size, fontSize: size * 0.42 }}>
      {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initial}
    </span>
  );
}
