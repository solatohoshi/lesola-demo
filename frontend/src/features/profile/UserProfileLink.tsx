import { Link } from 'react-router';

export function UserProfileLink({ user, fallback = 'Unknown' }: { user?: { id: string; displayName: string }; fallback?: string }) {
  if (!user) return <span>{fallback}</span>;
  return <Link className="userProfileLink" to={`/users/${encodeURIComponent(user.id)}`}>{user.displayName}</Link>;
}
