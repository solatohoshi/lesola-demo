import { useEffect, useEffectEvent, useState } from 'react';
import { Newspaper, Sparkles } from 'lucide-react';
import type { NewsPost } from '../../../types/domain';
import { Field, Panel } from '../../../components/ui';
import { authenticatedApi } from '../../application/api';
import { parseRichContent, serializeRichContent } from '../../../utils/rich-content';
import { slugify } from '../../../utils/media';
import { ContentBlockEditor } from './ContentBlockEditor';

export function AdminNewsManager({ token, onChanged }: { token: string; onChanged: () => void }) {
  const [posts, setPosts] = useState<NewsPost[]>([]);
  const [editingPost, setEditingPost] = useState<NewsPost | null>(null);
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [contentHtml, setContentHtml] = useState('<p><br></p>');
  const [sourceName, setSourceName] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [status, setStatus] = useState<'draft' | 'published'>('draft');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');
  const loadPostsEffect = useEffectEvent(loadPosts);

  useEffect(() => {
    void loadPostsEffect();
  }, []);

  async function loadPosts() {
    try {
      const data = await authenticatedApi<{ posts: NewsPost[] }>(token, '/api/admin/news');
      setPosts(data.posts);
    } catch (error) {
      setMessage(String(error));
    }
  }

  function resetPostEditor() {
    setEditingPost(null);
    setTitle('');
    setSlug('');
    setSummary('');
    setContentHtml('<p><br></p>');
    setSourceName('');
    setSourceUrl('');
    setImageUrl('');
    setStatus('draft');
    setEditorMode('write');
  }

  function editPost(post: NewsPost) {
    setEditingPost(post);
    setTitle(post.title);
    setSlug(post.slug ?? slugify(post.title));
    setSummary(post.summary ?? '');
    setContentHtml(parseRichContent(post.body));
    setSourceName(post.sourceName ?? '');
    setSourceUrl(post.sourceUrl ?? '');
    setImageUrl(post.imageUrl ?? '');
    setStatus(post.status ?? 'draft');
    setEditorMode('write');
    setMessage('');
  }

  async function savePost(nextStatus: 'draft' | 'published') {
    if (!title.trim()) {
      setMessage('Title is required.');
      return;
    }
    if (slug.trim() && slug.trim().length < 2) {
      setMessage('The URL slug must be at least 2 characters, or leave it blank to generate it from the title.');
      return;
    }

    setBusy('news');
    setMessage('');
    try {
      await authenticatedApi(token, editingPost ? `/api/admin/news/${editingPost.id}` : '/api/admin/news', {
        method: editingPost ? 'PATCH' : 'POST',
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim() || slugify(title),
          summary: summary.trim() || null,
          body: serializeRichContent(contentHtml),
          sourceName: sourceName.trim() || null,
          sourceUrl: sourceUrl.trim() || null,
          imageUrl: imageUrl.trim() || null,
          status: nextStatus,
        }),
      });
      const wasEditing = Boolean(editingPost);
      resetPostEditor();
      await loadPosts();
      onChanged();
      setMessage(wasEditing ? 'Post updated.' : 'Post created.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function deletePost(post: NewsPost) {
    if (!confirm(`Delete "${post.title}"? This cannot be undone.`)) return;
    setBusy(`delete-news-${post.id}`);
    try {
      await authenticatedApi(token, `/api/admin/news/${post.id}`, { method: 'DELETE' });
      if (editingPost?.id === post.id) resetPostEditor();
      await loadPosts();
      onChanged();
      setMessage('Post deleted.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function togglePost(post: NewsPost) {
    setBusy(`news-${post.id}`);
    try {
      await authenticatedApi(token, `/api/admin/news/${post.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: post.status === 'published' ? 'draft' : 'published' }),
      });
      await loadPosts();
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  return (
    <Panel title="Content editor" icon={<Newspaper size={18} />}>
      <p className="hint">Write and format the article directly in the canvas.</p>
      {message && <p className="hint">{message}</p>}
      <div className="contentComposer">
        <label className="field contentTitleField">
          <span>Title</span>
          <input value={title} onChange={(event) => { setTitle(event.target.value); if (!slug) setSlug(slugify(event.target.value)); }} placeholder="Article title" />
        </label>
        <label className="field wideField">
          <span>Summary</span>
          <textarea value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="A short introduction shown in Discover…" rows={3} />
        </label>
        <ContentBlockEditor
          token={token}
          html={contentHtml}
          onChange={setContentHtml}
          mode={editorMode}
          onModeChange={setEditorMode}
          onMessage={setMessage}
        />
        <details className="contentSettings">
          <summary>Post settings</summary>
          <div className="adminFormGrid">
            <Field label="URL slug" value={slug} onChange={setSlug} />
            <Field label="Source name" value={sourceName} onChange={setSourceName} />
            <Field label="Source URL" value={sourceUrl} onChange={setSourceUrl} />
            <Field label="Cover image URL" value={imageUrl} onChange={setImageUrl} />
          </div>
        </details>
      </div>
      <div className="contentSaveBar buttonRow">
        <button className="secondaryButton" type="button" onClick={() => void savePost('draft')} disabled={busy === 'news'}>
          {busy === 'news' ? 'Saving…' : editingPost ? 'Save as draft' : 'Save draft'}
        </button>
        <button type="button" onClick={() => void savePost('published')} disabled={busy === 'news'}>
          <Sparkles size={16} />
          {busy === 'news' ? 'Publishing…' : editingPost && status === 'published' ? 'Update published post' : 'Publish'}
        </button>
        {editingPost && <button className="secondaryButton" type="button" onClick={resetPostEditor}>Cancel editing</button>}
      </div>
      <div className="adminList contentPostList">
        {posts.map((post) => (
          <div className="adminListRow" key={post.id}>
            <span>
              <strong>{post.title}</strong>
              <small>{post.slug} · {post.status ?? 'published'}</small>
            </span>
            <div className="buttonRow">
              <button className="secondaryButton" type="button" onClick={() => editPost(post)}>Edit</button>
              <button className="secondaryButton" type="button" onClick={() => void togglePost(post)} disabled={busy === `news-${post.id}`}>
                {post.status === 'published' ? 'Unpublish' : 'Publish'}
              </button>
              <button className="dangerButton" type="button" onClick={() => void deletePost(post)} disabled={busy === `delete-news-${post.id}`}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
