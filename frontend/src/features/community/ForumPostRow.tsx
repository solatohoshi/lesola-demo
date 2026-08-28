import type { MouseEvent as ReactMouseEvent } from 'react';
import { Link } from 'react-router';
import type { ForumPost } from '../../types/domain';
import { openRoutedLink } from '../application/navigation';
import { richContentText } from '../../utils/rich-content';
import { UserProfileLink } from '../profile/UserProfileLink';

export function ForumPostRow({ post, busy, excerptLength, onOpen }: { post: ForumPost; busy: boolean; excerptLength: number; onOpen: () => void }) {
  const excerpt = richContentText(post.body);
  const postPath = `/posts/${encodeURIComponent(post.id)}`;
  const handleOpen = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    if (busy) {
      event.preventDefault();
      return;
    }
    openRoutedLink(event, onOpen);
  };
  return (
    <article className="threadRow forumPostRow">
      <Link className="forumPostOpen" to={postPath} aria-disabled={busy || undefined} onClick={handleOpen}>
        <h3>{post.title}</h3>
        <p>{excerpt.slice(0, excerptLength)}{excerpt.length > excerptLength ? '…' : ''}</p>
      </Link>
      <small className="muted forumPostByline">
        <UserProfileLink user={post.author} /> · {new Date(post.createdAt).toLocaleDateString()}
      </small>
      <Link className="forumReplyCount" to={postPath} aria-disabled={busy || undefined} onClick={handleOpen}>{post._count?.replies ?? 0} replies</Link>
    </article>
  );
}
