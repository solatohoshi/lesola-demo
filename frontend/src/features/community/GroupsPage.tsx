import { useEffect, useEffectEvent, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ChevronRight, LogIn, MessageCircle, Plus, RefreshCw, Send, Users, X } from 'lucide-react';
import type { ForumCategory, ForumPost, ForumReply } from '../../types/domain';
import { ApiError } from '../../api/client';
import { Field, ModalDialog, Panel } from '../../components/ui';
import { Avatar, GroupAvatar } from '../../components/avatars';
import { API_BASE } from '../application/api';
import { openRoutedLink } from '../application/navigation';
import { RouteStatusContent } from '../application/RouteStatus';
import { UserProfileLink } from '../profile/UserProfileLink';
import { ContentBlockEditor } from '../admin/editorial/ContentBlockEditor';
import { ForumPostRow } from './ForumPostRow';
import { ReportButton } from './ReportButton';
import { isRecord } from '../../utils/media';
import { parseRichContent, richContentText, serializeRichContent } from '../../utils/rich-content';
import { trackAnalyticsEvent } from '../../utils/analytics';
import { seoDescription, usePageMetadata, usePageNoIndex } from '../application/seo';

export function GroupsPage({
  categories,
  forumPosts,
  publicDataLoaded,
  publicDataError,
  onRefresh,
  busy,
  token,
  isSignedIn,
  userId,
  routedGroupId,
  routedPostId,
  showAllGroups,
  showFollowedGroups,
  onOpenGroup,
  onOpenPost,
  onOpenGroups,
}: {
  categories: ForumCategory[];
  forumPosts: ForumPost[];
  publicDataLoaded: boolean;
  publicDataError: boolean;
  onRefresh: () => void;
  busy: boolean;
  token: string;
  isSignedIn: boolean;
  userId: string;
  routedGroupId: string;
  routedPostId: string;
  showAllGroups: boolean;
  showFollowedGroups: boolean;
  onOpenGroup: (groupId: string) => void;
  onOpenPost: (postId: string) => void;
  onOpenGroups: () => void;
}) {
  const [selectedPost, setSelectedPost] = useState<ForumPost | null>(null);
  const [threadBusy, setThreadBusy] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newBody, setNewBody] = useState('<p><br></p>');
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [replyBody, setReplyBody] = useState('');
  const [localError, setLocalError] = useState('');
  const [followedGroupIds, setFollowedGroupIds] = useState<string[]>([]);
  const selectedGroupId = routedGroupId;
  const [showSuggestForm, setShowSuggestForm] = useState(false);
  const [suggestedName, setSuggestedName] = useState('');
  const [suggestedDescription, setSuggestedDescription] = useState('');
  const [followersGroup, setFollowersGroup] = useState<ForumCategory | null>(null);
  const [groupFollowers, setGroupFollowers] = useState<Array<{ user: { id: string; displayName: string } }>>([]);
  const [editingThread, setEditingThread] = useState(false);
  const [editThreadTitle, setEditThreadTitle] = useState('');
  const [editThreadBody, setEditThreadBody] = useState('<p><br></p>');
  const [editThreadMode, setEditThreadMode] = useState<'write' | 'preview'>('write');
  const [editingReplyId, setEditingReplyId] = useState('');
  const [editingReplyBody, setEditingReplyBody] = useState('');
  const [routedPostStatus, setRoutedPostStatus] = useState<'idle' | 'loading' | 'found' | 'not-found' | 'error'>('idle');

  const loadFollowedGroupsEffect = useEffectEvent(async () => {
    if (!token) {
      setFollowedGroupIds([]);
      return;
    }
    const data = await groupFetch<{ groupIds: string[] }>('/api/forum/groups/follows');
    setFollowedGroupIds(data.groupIds);
  });
  const loadInitialThreadEffect = useEffectEvent(async (postId: string) => {
    setThreadBusy(true);
    setRoutedPostStatus('loading');
    try {
      const data = await groupFetch<{ post: ForumPost }>(`/api/forum/posts/${postId}`);
      setSelectedPost(data.post);
      setRoutedPostStatus('found');
    } catch (error) {
      setSelectedPost(null);
      setRoutedPostStatus(error instanceof ApiError && error.status === 404 ? 'not-found' : 'error');
      if (!(error instanceof ApiError && error.status === 404)) setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  });

  useEffect(() => {
    void Promise.resolve().then(() => loadFollowedGroupsEffect())
      .catch(() => setFollowedGroupIds([]));
  }, [token]);

  async function groupFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const msg = isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed';
      throw new ApiError(msg, response.status, response.headers.get('X-Request-Id'));
    }
    return data as T;
  }

  useEffect(() => {
    if (!routedPostId) {
      void Promise.resolve().then(() => {
        setRoutedPostStatus('idle');
        setSelectedPost(null);
      });
      return;
    }
    void Promise.resolve().then(() => loadInitialThreadEffect(routedPostId));
  }, [routedPostId]);

  async function openThread(post: ForumPost) {
    onOpenPost(post.id);
  }

  async function submitThread() {
    if (!newCategoryId) { setLocalError('Select a category.'); return; }
    if (!newTitle.trim()) { setLocalError('Title is required.'); return; }
    if (!richContentText(serializeRichContent(newBody))) { setLocalError('Post body is required.'); return; }
    setLocalError('');
    setThreadBusy(true);
    try {
      const data = await groupFetch<{ post: ForumPost }>('/api/forum/posts', {
        method: 'POST',
        body: JSON.stringify({ categoryId: newCategoryId, title: newTitle.trim(), body: serializeRichContent(newBody) }),
      });
      setNewTitle('');
      setNewBody('<p><br></p>');
      setNewCategoryId('');
      setShowCreateForm(false);
      onRefresh();
      onOpenPost(data.post.id);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to create thread.');
    } finally {
      setThreadBusy(false);
    }
  }

  async function toggleGroupFollow(groupId: string) {
    const followed = followedGroupIds.includes(groupId);
    try {
      await groupFetch(`/api/forum/groups/${groupId}/follow`, { method: followed ? 'DELETE' : 'PUT' });
      setFollowedGroupIds((current) => followed ? current.filter((id) => id !== groupId) : [...current, groupId]);
      if (!followed) trackAnalyticsEvent('join_group', { group_id: groupId });
      onRefresh();
      if (followed && newCategoryId === groupId) {
        setShowCreateForm(false);
        setNewCategoryId('');
      }
    } catch (error) {
      setLocalError(String(error));
    }
  }

  async function suggestGroup() {
    if (!suggestedName.trim()) return;
    setThreadBusy(true);
    try {
      await groupFetch('/api/forum/groups/suggestions', {
        method: 'POST',
        body: JSON.stringify({ name: suggestedName.trim(), description: suggestedDescription.trim() || null }),
      });
      setSuggestedName('');
      setSuggestedDescription('');
      setShowSuggestForm(false);
      setLocalError('Group suggestion sent for admin approval.');
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  }

  function prepareGroupNavigation() {
    setShowCreateForm(false);
    setLocalError('');
  }

  async function showGroupFollowers(category: ForumCategory) {
    setFollowersGroup(category);
    setGroupFollowers([]);
    try {
      const data = await groupFetch<{ group: ForumCategory }>(`/api/forum/groups/${category.id}/followers`);
      setGroupFollowers(data.group.followers ?? []);
    } catch (error) {
      setLocalError(String(error));
    }
  }

  async function submitReply() {
    if (!selectedPost) return;
    if (!replyBody.trim()) { setLocalError('Reply cannot be empty.'); return; }
    setLocalError('');
    setThreadBusy(true);
    try {
      await groupFetch(`/api/forum/posts/${selectedPost.id}/replies`, {
        method: 'POST',
        body: JSON.stringify({ body: replyBody.trim() }),
      });
      setReplyBody('');
      const data = await groupFetch<{ post: ForumPost }>(`/api/forum/posts/${selectedPost.id}`);
      setSelectedPost(data.post);
      onRefresh();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Failed to post reply.');
    } finally {
      setThreadBusy(false);
    }
  }

  function startEditingThread() {
    if (!selectedPost) return;
    setEditThreadTitle(selectedPost.title);
    setEditThreadBody(parseRichContent(selectedPost.body));
    setEditThreadMode('write');
    setEditingThread(true);
    setLocalError('');
  }

  async function saveThreadChanges() {
    if (!selectedPost || !editThreadTitle.trim() || !richContentText(serializeRichContent(editThreadBody))) return;
    setThreadBusy(true);
    try {
      await groupFetch(`/api/forum/posts/${selectedPost.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ title: editThreadTitle.trim(), body: serializeRichContent(editThreadBody) }),
      });
      const data = await groupFetch<{ post: ForumPost }>(`/api/forum/posts/${selectedPost.id}`);
      setSelectedPost(data.post);
      setEditingThread(false);
      onRefresh();
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  }

  async function deleteOwnThread() {
    if (!selectedPost || !confirm(`Delete "${selectedPost.title}" and all its replies?`)) return;
    setThreadBusy(true);
    try {
      await groupFetch(`/api/forum/posts/${selectedPost.id}`, { method: 'DELETE' });
      setSelectedPost(null);
      setEditingThread(false);
      onRefresh();
      if (selectedPost.category?.id) onOpenGroup(selectedPost.category.id);
      else onOpenGroups();
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  }

  async function saveReplyChanges() {
    if (!editingReplyId || !editingReplyBody.trim() || !selectedPost) return;
    setThreadBusy(true);
    try {
      await groupFetch(`/api/forum/replies/${editingReplyId}`, { method: 'PATCH', body: JSON.stringify({ body: editingReplyBody.trim() }) });
      const data = await groupFetch<{ post: ForumPost }>(`/api/forum/posts/${selectedPost.id}`);
      setSelectedPost(data.post);
      setEditingReplyId('');
      setEditingReplyBody('');
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  }

  async function deleteOwnReply(reply: ForumReply) {
    if (!selectedPost || !confirm('Delete this reply?')) return;
    setThreadBusy(true);
    try {
      await groupFetch(`/api/forum/replies/${reply.id}`, { method: 'DELETE' });
      const data = await groupFetch<{ post: ForumPost }>(`/api/forum/posts/${selectedPost.id}`);
      setSelectedPost(data.post);
      onRefresh();
    } catch (error) {
      setLocalError(String(error));
    } finally {
      setThreadBusy(false);
    }
  }

  function renderGroupCard(category: ForumCategory) {
    const followed = followedGroupIds.includes(category.id);
    return (
      <article className={selectedGroupId === category.id ? 'categoryCard selected' : 'categoryCard'} key={category.id}>
        <Link className="groupCardLink" to={`/groups/${encodeURIComponent(category.id)}`} onClick={prepareGroupNavigation}>
          <GroupAvatar group={category} size={42} />
          <h3>{category.name}</h3>
          <p>{category.description ?? 'Group discussion space.'}</p>
          <small>{category._count?.posts ?? 0} threads · {category._count?.replies ?? 0} replies · {category._count?.followers ?? 0} followers</small>
        </Link>
        {isSignedIn && (
          <div className="groupCardActions">
            <button className={followed ? 'secondaryButton' : ''} type="button" onClick={() => { void toggleGroupFollow(category.id); }}>{followed ? 'Following' : 'Follow'}</button>
            {followed && (
              <button type="button" onClick={() => {
                onOpenGroup(category.id);
                setNewCategoryId(category.id);
                setShowCreateForm(true);
                setLocalError('');
              }}><Plus size={14} /> New thread</button>
            )}
          </div>
        )}
        <button className="groupFollowersButton" type="button" onClick={() => { void showGroupFollowers(category); }}>View followers</button>
      </article>
    );
  }

  const visibleForumPosts = forumPosts.filter((post) => !selectedGroupId || post.category?.id === selectedGroupId);
  const selectedGroup = categories.find((group) => group.id === selectedGroupId) ?? null;
  const followedGroups = categories.filter((group) => followedGroupIds.includes(group.id));
  const discoverGroups = categories.filter((group) => !followedGroupIds.includes(group.id));
  const groupRouteMissing = Boolean(routedGroupId && publicDataLoaded && !publicDataError && !selectedGroup);
  const groupRouteUnavailable = Boolean(routedGroupId && publicDataLoaded && publicDataError);
  const postRouteMissing = Boolean(routedPostId && routedPostStatus === 'not-found');
  const postRouteUnavailable = Boolean(routedPostId && routedPostStatus === 'error');
  const routeMissing = groupRouteMissing || postRouteMissing;
  const routeUnavailable = groupRouteUnavailable || postRouteUnavailable;
  const groupPageTitle = routeMissing
    ? 'Page Not Found'
    : routeUnavailable
      ? 'Page Temporarily Unavailable'
      : (selectedPost?.title ?? (selectedGroup
        ? `${selectedGroup.name} Community Group`
        : showFollowedGroups
          ? 'Groups You Follow'
          : showAllGroups
            ? 'All Sapphic Community Groups'
            : 'Sapphic Community Groups & Discussions'));
  const groupPageDescription = routeMissing
    ? 'The requested Sapphic Lists page could not be found.'
    : routeUnavailable
      ? 'This Sapphic Lists page is temporarily unavailable. Please try again shortly.'
      : selectedPost
        ? seoDescription(selectedPost.body, `Join the discussion about ${selectedPost.title} in the Sapphic Lists community.`)
        : selectedGroup
          ? seoDescription(selectedGroup.description ?? '', `Join ${selectedGroup.name} to share sapphic media recommendations and take part in community discussions.`)
          : showFollowedGroups
            ? 'See every Sapphic Lists community group you follow in one place.'
            : showAllGroups
              ? 'Browse every Sapphic Lists community group, follow your interests, and join discussions about sapphic books, screen media, ACG, and music.'
              : 'Find sapphic community groups, share recommendations, and join discussions about books, movies, TV, ACG, games, and music.';
  usePageMetadata(groupPageTitle, groupPageDescription);
  usePageNoIndex(routeMissing || routeUnavailable, routeMissing || routeUnavailable);

  if (routeMissing) return <RouteStatusContent kind="not-found" label={routedPostId ? 'Post' : 'Group'} />;
  if (routeUnavailable) return <RouteStatusContent kind="unavailable" label={routedPostId ? 'Post' : 'Group'} />;
  if (routedPostId && (routedPostStatus === 'idle' || routedPostStatus === 'loading')) {
    return <div className="stackPage"><p className="muted">Loading post…</p></div>;
  }

  const threadComposer = showCreateForm && (
    <Panel title={`Start a thread in ${selectedGroup?.name ?? 'group'}`} icon={<Plus size={18} />}>
      {localError && <p className="hint" style={{ color: '#a92840' }}>{localError}</p>}
      <div className="adminFormGrid">
        <label className="field wideField">
          <span>Title</span>
          <input type="text" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder="What's this thread about?" maxLength={120} disabled={threadBusy} />
        </label>
        <ContentBlockEditor token={token} html={newBody} onChange={setNewBody} mode={editorMode} onModeChange={setEditorMode} onMessage={setLocalError} uploadPath="/api/forum/assets" editorLabel="Thread body" />
        <div className="buttonRow">
          <button type="button" onClick={() => void submitThread()} disabled={threadBusy || !newTitle.trim()}><Send size={15} />{threadBusy ? 'Posting…' : 'Post thread'}</button>
          <button className="secondaryButton" type="button" onClick={() => { setShowCreateForm(false); setNewTitle(''); setNewBody('<p><br></p>'); }}>Cancel</button>
        </div>
      </div>
    </Panel>
  );

  const followersDialog = followersGroup && (
    <ModalDialog open onClose={() => setFollowersGroup(null)} labelledBy="followers-dialog-title" className="followersDialog">
        <div className="rowBetween">
          <div><p className="eyebrow">Group followers</p><h2 id="followers-dialog-title">{followersGroup.name}</h2></div>
          <button className="iconButton" type="button" onClick={() => setFollowersGroup(null)} aria-label="Close followers"><X size={16} /></button>
        </div>
        <div className="followersList">
          {groupFollowers.map(({ user: follower }) => <div key={follower.id}><Avatar user={follower} size={32} /><UserProfileLink user={follower} /></div>)}
          {groupFollowers.length === 0 && <p className="muted">No followers yet.</p>}
        </div>
    </ModalDialog>
  );

  if (routedPostId && selectedPost) {
    return (
      <div className="stackPage">
        <header className="pageHeader compact rowHeader">
          <div>
            <p className="eyebrow">Groups · {selectedPost.category?.name ?? 'Thread'}</p>
            <h1>{selectedPost.title}</h1>
          </div>
          <div className="buttonRow">
            <Link
              className="secondaryButton"
              to={selectedPost.category?.id ? `/groups/${encodeURIComponent(selectedPost.category.id)}` : '/groups'}
              onClick={(event) => openRoutedLink(event, () => { setSelectedPost(null); setEditingThread(false); setLocalError(''); if (selectedPost.category?.id) onOpenGroup(selectedPost.category.id); else onOpenGroups(); })}
            ><ArrowLeft size={16} /> Back to group</Link>
            {selectedPost.author?.id === userId && !editingThread && <button className="secondaryButton" type="button" onClick={startEditingThread}>Edit thread</button>}
            {selectedPost.author?.id === userId && <button className="dangerButton" type="button" onClick={() => void deleteOwnThread()} disabled={threadBusy}>Delete thread</button>}
          </div>
        </header>

        <Panel title={editingThread ? 'Edit thread' : 'Original post'} icon={<MessageCircle size={18} />}>
          {editingThread ? (
            <div className="stackPage compactEditorStack">
              {localError && <p className="hint">{localError}</p>}
              <Field label="Title" value={editThreadTitle} onChange={setEditThreadTitle} />
              <ContentBlockEditor token={token} html={editThreadBody} onChange={setEditThreadBody} mode={editThreadMode} onModeChange={setEditThreadMode} onMessage={setLocalError} uploadPath="/api/forum/assets" editorLabel="Thread body" />
              <div className="buttonRow">
                <button type="button" onClick={() => void saveThreadChanges()} disabled={threadBusy || !editThreadTitle.trim()}>Save changes</button>
                <button className="secondaryButton" type="button" onClick={() => setEditingThread(false)}>Cancel</button>
              </div>
            </div>
          ) : <div className="threadRow" style={{ borderBottom: 0 }}>
            <div>
              <div className="articleBody threadRichBody" dangerouslySetInnerHTML={{ __html: parseRichContent(selectedPost.body) }} />
              <small className="muted">
                <UserProfileLink user={selectedPost.author} /> · {new Date(selectedPost.createdAt).toLocaleDateString()}
                {isSignedIn && (
                  <> · <ReportButton token={token} targetType="FORUM_POST" targetId={selectedPost.id} /></>
                )}
              </small>
            </div>
          </div>}
        </Panel>

        <Panel title={`Replies (${selectedPost.replies?.length ?? 0})`} icon={<Users size={18} />}>
          {(selectedPost.replies ?? []).map((reply) => (
            <div className="threadRow" key={reply.id}>
              <div>
                {editingReplyId === reply.id ? (
                  <div className="inlineReplyEditor">
                    <textarea value={editingReplyBody} onChange={(event) => setEditingReplyBody(event.target.value)} />
                    <div className="buttonRow"><button type="button" onClick={() => void saveReplyChanges()} disabled={threadBusy || !editingReplyBody.trim()}>Save</button><button className="secondaryButton" type="button" onClick={() => setEditingReplyId('')}>Cancel</button></div>
                  </div>
                ) : <p style={{ whiteSpace: 'pre-wrap' }}>{reply.body}</p>}
                <small className="muted">
                  <UserProfileLink user={reply.author} /> · {new Date(reply.createdAt).toLocaleDateString()}
                  {isSignedIn && (
                    <> · <ReportButton token={token} targetType="FORUM_REPLY" targetId={reply.id} /></>
                  )}
                </small>
                {reply.author?.id === userId && editingReplyId !== reply.id && (
                  <div className="buttonRow replyOwnerActions">
                    <button className="secondaryButton" type="button" onClick={() => { setEditingReplyId(reply.id); setEditingReplyBody(reply.body); }}>Edit</button>
                    <button className="dangerButton" type="button" onClick={() => void deleteOwnReply(reply)} disabled={threadBusy}>Delete</button>
                  </div>
                )}
              </div>
            </div>
          ))}
          {(selectedPost.replies?.length ?? 0) === 0 && (
            <p className="muted">No replies yet. Be the first to respond.</p>
          )}
        </Panel>

        {isSignedIn ? (
          <Panel title="Leave a reply" icon={<Send size={18} />}>
            {localError && <p className="hint" style={{ color: '#a92840' }}>{localError}</p>}
            <label className="field">
              <span>Your reply</span>
              <textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Share your thoughts…"
                disabled={threadBusy}
              />
            </label>
            <div className="buttonRow" style={{ marginTop: 10 }}>
              <button type="button" onClick={() => void submitReply()} disabled={threadBusy || !replyBody.trim()}>
                <Send size={15} />
                {threadBusy ? 'Posting…' : 'Post reply'}
              </button>
            </div>
          </Panel>
        ) : (
          <Panel title="Join the conversation" icon={<LogIn size={18} />}>
            <p className="muted">Sign in to reply to this thread.</p>
          </Panel>
        )}
      </div>
    );
  }

  if (selectedGroup) {
    const followed = followedGroupIds.includes(selectedGroup.id);
    return (
      <div className="stackPage groupDetailPage">
        {followersDialog}
        <header className="pageHeader compact rowHeader">
          <div className="groupPublicHeading">
            <GroupAvatar group={selectedGroup} size={68} />
            <div>
            <p className="eyebrow">Group</p>
            <h1>{selectedGroup.name}</h1>
            <p className="muted">{selectedGroup.description ?? 'Group discussion space.'}</p>
            <small>{selectedGroup._count?.posts ?? 0} threads · {selectedGroup._count?.replies ?? 0} replies · {selectedGroup._count?.followers ?? 0} followers</small>
            </div>
          </div>
          <div className="buttonRow">
            <Link className="secondaryButton" to="/groups" onClick={(event) => openRoutedLink(event, () => { setShowCreateForm(false); onOpenGroups(); })}><ArrowLeft size={16} /> All groups</Link>
            <button className="secondaryButton" type="button" onClick={() => void showGroupFollowers(selectedGroup)}>View followers</button>
            {isSignedIn && <button className="secondaryButton" type="button" onClick={() => void toggleGroupFollow(selectedGroup.id)}>{followed ? 'Following' : 'Follow'}</button>}
            {followed && <button type="button" onClick={() => { setNewCategoryId(selectedGroup.id); setShowCreateForm(true); setLocalError(''); }}><Plus size={15} /> New thread</button>}
          </div>
        </header>
        {localError && !showCreateForm && <p className="hint">{localError}</p>}
        {threadComposer}
        <Panel title="All threads" icon={<MessageCircle size={18} />}>
          {visibleForumPosts.map((post) => <ForumPostRow key={post.id} post={post} busy={threadBusy} excerptLength={180} onOpen={() => void openThread(post)} />)}
          {visibleForumPosts.length === 0 && <p className="muted">No threads yet. {followed ? 'Start the first thread in this group.' : 'Follow this group to start its first thread.'}</p>}
        </Panel>
      </div>
    );
  }

  if (showAllGroups) {
    return (
      <div className="stackPage allGroupsPage">
        {followersDialog}
        <header className="pageHeader compact rowHeader">
          <div>
            <p className="eyebrow">Groups</p>
            <h1>All sapphic community groups</h1>
            <p className="muted">Browse every community group and find conversations to follow.</p>
          </div>
          <Link className="secondaryButton allGroupsBackLink" to="/groups"><ArrowLeft size={16} /> Back to groups</Link>
        </header>
        <div className="categoryGrid allGroupsGrid">
          {categories.map(renderGroupCard)}
        </div>
        {categories.length === 0 && <p className="muted">No groups are available yet.</p>}
      </div>
    );
  }

  if (showFollowedGroups) {
    return (
      <div className="stackPage allGroupsPage followedGroupsPage">
        {followersDialog}
        <header className="pageHeader compact rowHeader">
          <div>
            <p className="eyebrow">Your groups</p>
            <h1>Groups you follow</h1>
            <p className="muted">All the community groups you currently follow.</p>
          </div>
          <Link className="secondaryButton allGroupsBackLink" to="/groups"><ArrowLeft size={16} /> Back to groups</Link>
        </header>
        {!isSignedIn ? (
          <p className="muted">Sign in to see the groups you follow.</p>
        ) : (
          <>
            <div className="categoryGrid allGroupsGrid">
              {followedGroups.map(renderGroupCard)}
            </div>
            {followedGroups.length === 0 && <p className="muted">You are not following any groups yet.</p>}
          </>
        )}
      </div>
    );
  }

  function renderGroupShelf(groups: ForumCategory[], label: string, moreHref: string, moreLabel: string) {
    return (
      <div className="groupShelf" role="region" aria-label={`${label}. Swipe or scroll horizontally to see more.`} tabIndex={0}>
        {groups.slice(0, 10).map(renderGroupCard)}
        <Link className="groupShelfMore" to={moreHref} aria-label={moreLabel}>
          <ChevronRight size={24} aria-hidden="true" />
          <span>{moreLabel}</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="stackPage">
      <header className="pageHeader compact rowHeader">
        <div>
          <p className="eyebrow">Groups</p>
          <h1>Follow groups, share recommendations, and join recent threads.</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {isSignedIn && (
            <button className="secondaryButton" type="button" onClick={() => { setShowSuggestForm((value) => !value); setLocalError(''); }}>
              <Users size={16} /> Suggest group
            </button>
          )}
          <button className="secondaryButton" type="button" onClick={onRefresh}>
            {busy ? <RefreshCw className="spin" size={16} /> : <RefreshCw size={16} />}
            Refresh
          </button>
        </div>
      </header>
      {localError && !showCreateForm && <p className="hint">{localError}</p>}

      {followersDialog}

      {showSuggestForm && (
        <Panel title="Suggest a group" icon={<Users size={18} />}>
          <p className="hint">Suggestions are reviewed by an admin before appearing publicly.</p>
          <div className="adminFormGrid">
            <Field label="Group name" value={suggestedName} onChange={setSuggestedName} />
            <label className="field wideField"><span>Description</span><textarea value={suggestedDescription} onChange={(event) => setSuggestedDescription(event.target.value)} /></label>
          </div>
          <div className="buttonRow"><button type="button" disabled={!suggestedName.trim() || threadBusy} onClick={() => void suggestGroup()}>Submit suggestion</button></div>
        </Panel>
      )}

      {isSignedIn && (
        <section className="groupSection">
          <div className="rowBetween"><h2>Groups you follow</h2><small>{followedGroupIds.length}</small></div>
          {renderGroupShelf(followedGroups, 'Groups you follow', '/group/following', 'View all followed groups')}
          {followedGroupIds.length === 0 && <p className="muted">Follow a group to keep it at the top of this page.</p>}
        </section>
      )}
      <section className="groupSection">
        <h2>{isSignedIn ? 'Discover groups' : 'Groups'}</h2>
        {renderGroupShelf(discoverGroups, isSignedIn ? 'Discover groups' : 'Groups', '/group/allgroups', 'View all groups')}
      </section>

      <div id="group-thread-rows">
      <Panel title={selectedGroupId ? `Recent threads · ${categories.find((group) => group.id === selectedGroupId)?.name ?? 'Group'}` : 'Recent threads'} icon={<MessageCircle size={18} />}>
        {visibleForumPosts.map((post) => <ForumPostRow key={post.id} post={post} busy={threadBusy} excerptLength={140} onOpen={() => void openThread(post)} />)}
        {visibleForumPosts.length === 0 && (
          <p className="muted">No threads yet. {isSignedIn && selectedGroupId && followedGroupIds.includes(selectedGroupId) ? 'Use New thread on the group card to start one.' : isSignedIn ? 'Follow this group to start its first thread.' : 'Sign in and follow the group to start the first discussion.'}</p>
        )}
      </Panel>
      </div>

      {!isSignedIn && (
        <p className="muted" style={{ textAlign: 'center', padding: '8px 0' }}>
          Sign in to start threads and join discussions.
        </p>
      )}
    </div>
  );
}
