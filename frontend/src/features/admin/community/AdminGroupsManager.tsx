import { useEffect, useEffectEvent, useState } from 'react';
import { ArrowLeft, Flag, MessageCircle, Plus, Users } from 'lucide-react';
import type { ForumCategory, ForumPost, ForumReply, ReportRecord } from '../../../types/domain';
import { GroupAvatar } from '../../../components/avatars';
import { Field, Panel } from '../../../components/ui';
import { API_BASE, authenticatedApi } from '../../application/api';
import { formatDate } from '../../../utils/media';

export function AdminGroupsManager({ token, onChanged }: { token: string; onChanged: () => void }) {
  const [groups, setGroups] = useState<ForumCategory[]>([]);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [selectedAdminGroupId, setSelectedAdminGroupId] = useState('');
  const [editGroupName, setEditGroupName] = useState('');
  const [editGroupDescription, setEditGroupDescription] = useState('');
  const [editGroupAvatarUrl, setEditGroupAvatarUrl] = useState('');
  const [editGroupStatus, setEditGroupStatus] = useState<'approved' | 'pending' | 'rejected'>('approved');
  const loadModerationEffect = useEffectEvent(async () => {
    await Promise.all([loadGroupsData(), loadReports()]);
  });

  useEffect(() => {
    void loadModerationEffect();
  }, []);

  async function loadGroupsData() {
    setBusy('groups');
    try {
      const [groupData, postData, replyData] = await Promise.all([
        authenticatedApi<{ groups: ForumCategory[] }>(token, '/api/admin/groups'),
        authenticatedApi<{ posts: ForumPost[] }>(token, '/api/admin/groups/posts'),
        authenticatedApi<{ replies: ForumReply[] }>(token, '/api/admin/groups/replies'),
      ]);
      setGroups(groupData.groups);
      setPosts(postData.posts);
      setReplies(replyData.replies);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function createGroup() {
    if (!groupName.trim()) return;
    setBusy('create-group');
    try {
      await authenticatedApi(token, '/api/admin/groups', {
        method: 'POST',
        body: JSON.stringify({ name: groupName.trim(), description: groupDescription.trim() || null, status: 'approved' }),
      });
      setGroupName('');
      setGroupDescription('');
      await loadGroupsData();
      onChanged();
      setMessage('Group created.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function updateGroupStatus(id: string, status: 'approved' | 'rejected') {
    setBusy(`group-${id}`);
    try {
      await authenticatedApi(token, `/api/admin/groups/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      await loadGroupsData();
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  function openGroupManagement(group: ForumCategory) {
    setSelectedAdminGroupId(group.id);
    setEditGroupName(group.name);
    setEditGroupDescription(group.description ?? '');
    setEditGroupAvatarUrl(group.avatarUrl ?? '');
    setEditGroupStatus(group.status ?? 'approved');
    setMessage('');
  }

  function closeGroupManagement() {
    setSelectedAdminGroupId('');
    setMessage('');
  }

  async function saveGroupDetails() {
    if (!selectedAdminGroupId || !editGroupName.trim()) return;
    setBusy('group-details');
    setMessage('');
    try {
      await authenticatedApi(token, `/api/admin/groups/${selectedAdminGroupId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editGroupName.trim(),
          description: editGroupDescription.trim() || null,
          avatarUrl: editGroupAvatarUrl.trim() || null,
          status: editGroupStatus,
        }),
      });
      await loadGroupsData();
      onChanged();
      setMessage('Group details updated.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function uploadGroupAvatar(file?: File) {
    if (!file || !selectedAdminGroupId) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setMessage('Upload a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage('Group avatars must be 5 MB or smaller.');
      return;
    }
    setBusy('group-avatar');
    setMessage('');
    try {
      const response = await fetch(`${API_BASE}/api/forum/assets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': file.type },
        body: file,
      });
      const data = await response.json() as { url?: string; error?: string };
      if (!response.ok || !data.url) throw new Error(data.error ?? 'Avatar upload failed');
      await authenticatedApi(token, `/api/admin/groups/${selectedAdminGroupId}`, {
        method: 'PATCH',
        body: JSON.stringify({ avatarUrl: data.url }),
      });
      setEditGroupAvatarUrl(data.url);
      await loadGroupsData();
      onChanged();
      setMessage('Group avatar updated.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function removeGroupAvatar() {
    if (!selectedAdminGroupId) return;
    setBusy('group-avatar');
    try {
      await authenticatedApi(token, `/api/admin/groups/${selectedAdminGroupId}`, { method: 'PATCH', body: JSON.stringify({ avatarUrl: null }) });
      setEditGroupAvatarUrl('');
      await loadGroupsData();
      onChanged();
      setMessage('Group avatar removed.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function loadReports() {
    try {
      const data = await authenticatedApi<{ reports: ReportRecord[] }>(token, '/api/reports');
      setReports(data.reports.filter((report) => report.targetType !== 'MEDIA_ITEM'));
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function resolveReport(id: string, status: 'REVIEWED' | 'DISMISSED') {
    setBusy(`report-${id}`);
    try {
      await authenticatedApi(token, `/api/reports/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadReports();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function updateModeration(kind: 'posts' | 'replies', id: string, moderationStatus: 'active' | 'hidden' | 'removed') {
    setBusy(`${kind}-${id}`);
    try {
      await authenticatedApi(token, `/api/admin/groups/${kind}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ moderationStatus }),
      });
      await loadGroupsData();
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  const selectedAdminGroup = groups.find((group) => group.id === selectedAdminGroupId) ?? null;
  const managedPosts = selectedAdminGroupId ? posts.filter((post) => post.category?.id === selectedAdminGroupId) : [];
  const managedReplies = selectedAdminGroupId ? replies.filter((reply) => reply.post?.categoryId === selectedAdminGroupId) : [];

  if (selectedAdminGroup) {
    return (
      <div className="stackPage adminGroupDetailPage">
        <button className="secondaryButton backButton" type="button" onClick={closeGroupManagement}><ArrowLeft size={16} /> All groups</button>
        <header className="adminGroupHeader">
          <GroupAvatar group={selectedAdminGroup} size={82} />
          <div>
            <p className="eyebrow">Manage group</p>
            <h2>{selectedAdminGroup.name}</h2>
            <p>{selectedAdminGroup.description ?? 'Group discussion space.'}</p>
            <small>{selectedAdminGroup._count?.posts ?? 0} threads · {selectedAdminGroup._count?.replies ?? 0} replies · {selectedAdminGroup._count?.followers ?? 0} followers</small>
          </div>
        </header>

        {message && <p className="hint">{message}</p>}

        <Panel title="Group identity" icon={<Users size={18} />}>
          <div className="groupAvatarEditor">
            <GroupAvatar group={{ ...selectedAdminGroup, avatarUrl: editGroupAvatarUrl || null }} size={96} />
            <div className="buttonRow">
              <label className="secondaryButton fileButton">
                {busy === 'group-avatar' ? 'Uploading…' : editGroupAvatarUrl ? 'Replace avatar' : 'Upload avatar'}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy === 'group-avatar'} onChange={(event) => void uploadGroupAvatar(event.target.files?.[0])} />
              </label>
              {editGroupAvatarUrl && <button className="secondaryButton" type="button" onClick={() => void removeGroupAvatar()} disabled={busy === 'group-avatar'}>Remove avatar</button>}
            </div>
            <small className="hint">JPEG, PNG, WebP, or GIF. Maximum 5 MB; server-side dimension and storage quotas also apply.</small>
          </div>
          <div className="adminFormGrid">
            <Field label="Group name" value={editGroupName} onChange={setEditGroupName} />
            <label className="field"><span>Status</span><select value={editGroupStatus} onChange={(event) => setEditGroupStatus(event.target.value as typeof editGroupStatus)}><option value="approved">Approved</option><option value="pending">Pending</option><option value="rejected">Rejected</option></select></label>
            <label className="field wideField"><span>Description</span><textarea value={editGroupDescription} onChange={(event) => setEditGroupDescription(event.target.value)} maxLength={500} /></label>
            <Field label="Avatar URL" value={editGroupAvatarUrl} onChange={setEditGroupAvatarUrl} />
          </div>
          <div className="buttonRow"><button type="button" onClick={() => void saveGroupDetails()} disabled={busy === 'group-details' || !editGroupName.trim()}>{busy === 'group-details' ? 'Saving…' : 'Save group details'}</button></div>
        </Panel>

        <Panel title={`Followers (${selectedAdminGroup.followers?.length ?? 0})`} icon={<Users size={18} />}>
          <div className="followersList adminFollowersList">
            {(selectedAdminGroup.followers ?? []).map(({ user: follower }) => <div key={follower.id}><span className="avatar miniAvatar">{follower.displayName.slice(0, 1).toUpperCase()}</span><strong>{follower.displayName}</strong></div>)}
            {(selectedAdminGroup.followers?.length ?? 0) === 0 && <p className="muted">No followers yet.</p>}
          </div>
        </Panel>

        <Panel title={`Threads (${managedPosts.length})`} icon={<MessageCircle size={18} />}>
          <div className="adminList">
            {managedPosts.map((post) => <div className="adminListRow" key={post.id}><span><strong>{post.title}</strong><small>{post.author?.displayName ?? 'Unknown'} · {post.moderationStatus ?? 'active'}</small></span><div className="buttonRow"><button type="button" onClick={() => void updateModeration('posts', post.id, 'active')}>Active</button><button className="secondaryButton" type="button" onClick={() => void updateModeration('posts', post.id, 'hidden')}>Hide</button><button className="secondaryButton" type="button" onClick={() => void updateModeration('posts', post.id, 'removed')}>Remove</button></div></div>)}
            {managedPosts.length === 0 && <p className="muted">No threads in this group.</p>}
          </div>
        </Panel>

        <Panel title={`Replies (${managedReplies.length})`} icon={<MessageCircle size={18} />}>
          <div className="adminList">
            {managedReplies.map((reply) => <div className="adminListRow" key={reply.id}><span><strong>{reply.body}</strong><small>{reply.author?.displayName ?? 'Unknown'} · {reply.post?.title ?? 'Thread'} · {reply.moderationStatus}</small></span><div className="buttonRow"><button type="button" onClick={() => void updateModeration('replies', reply.id, 'active')}>Active</button><button className="secondaryButton" type="button" onClick={() => void updateModeration('replies', reply.id, 'hidden')}>Hide</button><button className="secondaryButton" type="button" onClick={() => void updateModeration('replies', reply.id, 'removed')}>Remove</button></div></div>)}
            {managedReplies.length === 0 && <p className="muted">No replies in this group.</p>}
          </div>
        </Panel>
      </div>
    );
  }

  return (
    <div className="stackPage">
      <Panel title="Groups" icon={<Users size={18} />}>
        {message && <p className="hint">{message}</p>}
        <div className="adminFormGrid">
          <Field label="Group name" value={groupName} onChange={setGroupName} />
          <Field label="Description" value={groupDescription} onChange={setGroupDescription} />
        </div>
        <div className="buttonRow"><button type="button" onClick={() => void createGroup()} disabled={!groupName.trim() || busy === 'create-group'}><Plus size={15} /> Create group</button></div>
        <div className="adminList">
          {groups.map((group) => (
            <div className="adminListRow" key={group.id}>
              <GroupAvatar group={group} size={42} />
              <span><strong>{group.name}</strong><small>{group.status} · {group._count?.posts ?? 0} threads · {group._count?.replies ?? 0} replies · {group._count?.followers ?? 0} followers{group.suggestedBy ? ` · suggested by ${group.suggestedBy.displayName}` : ''}</small></span>
              <div className="buttonRow">
                <button className="secondaryButton" type="button" onClick={() => openGroupManagement(group)}>Manage</button>
                {group.status !== 'approved' && <button type="button" onClick={() => void updateGroupStatus(group.id, 'approved')}>Approve</button>}
                {group.status === 'pending' && <button className="secondaryButton" type="button" onClick={() => void updateGroupStatus(group.id, 'rejected')}>Reject</button>}
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <Panel title={`Reports queue (${reports.length} open)`} icon={<Flag size={18} />}>
        <div className="adminList">
          {reports.map((report) => (
            <div className="adminListRow" key={report.id}>
              <span>
                <strong>{report.targetType} · {report.targetId}</strong>
                <small>{report.reason} — reported by {report.reporter?.displayName ?? 'Unknown'} · {formatDate(report.createdAt)}</small>
              </span>
              <div className="buttonRow">
                <button type="button" onClick={() => void resolveReport(report.id, 'REVIEWED')} disabled={busy === `report-${report.id}`}>
                  Mark reviewed
                </button>
                <button className="secondaryButton" type="button" onClick={() => void resolveReport(report.id, 'DISMISSED')} disabled={busy === `report-${report.id}`}>
                  Dismiss
                </button>
              </div>
            </div>
          ))}
          {reports.length === 0 && <p className="muted">No open reports.</p>}
        </div>
      </Panel>
    </div>
  );
}
