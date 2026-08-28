import { useEffect, useEffectEvent, useState } from 'react';
import { Bookmark, LibraryBig, Plus, Search, Sparkles, X } from 'lucide-react';
import type { AdminCollection, MediaItem } from '../../../types/domain';
import { CoverFrame } from '../../../components/media-display';
import { Field, Panel } from '../../../components/ui';
import { API_BASE } from '../../application/api';
import { isRecord, mediaTypeLabel, toneIndex } from '../../../utils/media';

export function AdminEditorialManager({ token, onChanged, onOpenMedia }: { token: string; onChanged: () => void; onOpenMedia: () => void }) {
  const [collections, setCollections] = useState<AdminCollection[]>([]);
  const [collectionTitle, setCollectionTitle] = useState('');
  const [collectionDescription, setCollectionDescription] = useState('');
  const [collectionStatus, setCollectionStatus] = useState<'draft' | 'published'>('draft');
  const [selectedCollectionId, setSelectedCollectionId] = useState('');
  const [mediaSearchDraft, setMediaSearchDraft] = useState('');
  const [mediaResults, setMediaResults] = useState<MediaItem[]>([]);
  const [selectedMediaId, setSelectedMediaId] = useState('');
  const [collectionItemNote, setCollectionItemNote] = useState('');
  const [itemNoteDrafts, setItemNoteDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');

  const selectedCollection = collections.find((collection) => collection.id === selectedCollectionId) ?? collections[0];
  const loadEditorialEffect = useEffectEvent(loadEditorial);

  useEffect(() => {
    void loadEditorialEffect();
  }, []);

  async function adminRequest<T>(path: string, options: RequestInit = {}) {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : null;
    if (!response.ok) {
      const errorMessage = isRecord(data) && typeof data.error === 'string' ? data.error : 'Request failed';
      throw new Error(errorMessage);
    }
    return data as T;
  }

  async function loadEditorial() {
    setBusy('loadEditorial');
    try {
      const collectionData = await adminRequest<{ collections: AdminCollection[] }>('/api/admin/editorial/collections');
      setCollections(collectionData.collections);
      setItemNoteDrafts(Object.fromEntries(
        collectionData.collections.flatMap((collection) => collection.items.map((item) => [item.id, item.note ?? ''])),
      ));
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function createCollection() {
    if (!collectionTitle.trim()) {
      setMessage('Collection title is required.');
      return;
    }

    setBusy('createCollection');
    setMessage('');
    try {
      const data = await adminRequest<{ collection: AdminCollection }>('/api/admin/editorial/collections', {
        method: 'POST',
        body: JSON.stringify({
          title: collectionTitle.trim(),
          description: collectionDescription.trim() || null,
          status: collectionStatus,
          sortOrder: collections.length,
        }),
      });
      setSelectedCollectionId(data.collection.id);
      setCollectionTitle('');
      setCollectionDescription('');
      setCollectionStatus('draft');
      await loadEditorial();
      setMessage(collectionStatus === 'published' ? 'Collection created and published.' : 'Collection created.');
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function toggleCollectionStatus(collection: AdminCollection) {
    setBusy(`collection-${collection.id}`);
    try {
      await adminRequest(`/api/admin/editorial/collections/${collection.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: collection.status === 'published' ? 'draft' : 'published' }),
      });
      await loadEditorial();
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function deleteCollection(collection: AdminCollection) {
    if (!confirm(`Delete "${collection.title}" and remove its curated item list?`)) return;
    setBusy(`delete-collection-${collection.id}`);
    try {
      await adminRequest(`/api/admin/editorial/collections/${collection.id}`, { method: 'DELETE' });
      if (selectedCollectionId === collection.id) setSelectedCollectionId('');
      await loadEditorial();
      onChanged();
      setMessage('Collection deleted.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function searchMediaForCollection() {
    setBusy('searchMedia');
    setMessage('');
    try {
      const query = new URLSearchParams();
      if (mediaSearchDraft.trim()) query.set('search', mediaSearchDraft.trim());
      query.set('limit', '21');
      const data = await adminRequest<{ items: MediaItem[] }>(`/api/media?${query.toString()}`);
      setMediaResults(data.items);
      setSelectedMediaId(data.items[0]?.id ?? '');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function addMediaToCollection() {
    if (!selectedCollection || !selectedMediaId) {
      setMessage('Choose a collection and media item first.');
      return;
    }
    if (!collectionItemNote.trim()) {
      setMessage('Write the item paragraph before adding this title.');
      return;
    }

    setBusy('addMedia');
    setMessage('');
    try {
      await adminRequest(`/api/admin/editorial/collections/${selectedCollection.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          mediaItemId: selectedMediaId,
          note: collectionItemNote.trim(),
          sortOrder: selectedCollection.items.length,
        }),
      });
      await loadEditorial();
      setCollectionItemNote('');
      setMessage('Media added to collection.');
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function saveCollectionItemNote(collection: AdminCollection, item: AdminCollection['items'][number]) {
    const note = itemNoteDrafts[item.id]?.trim() ?? '';
    if (!note) {
      setMessage('Each collection item needs an article paragraph.');
      return;
    }

    setBusy(`note-${item.id}`);
    setMessage('');
    try {
      await adminRequest(`/api/admin/editorial/collections/${collection.id}/items`, {
        method: 'POST',
        body: JSON.stringify({
          mediaItemId: item.mediaItemId,
          note,
          sortOrder: item.sortOrder,
        }),
      });
      await loadEditorial();
      onChanged();
      setMessage(`Paragraph saved for ${item.mediaItem.title}.`);
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function removeMediaFromCollection(collection: AdminCollection, mediaItemId: string) {
    setBusy(`remove-${mediaItemId}`);
    setMessage('');
    try {
      await adminRequest(`/api/admin/editorial/collections/${collection.id}/items/${mediaItemId}`, {
        method: 'DELETE',
      });
      await loadEditorial();
      onChanged();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  return (
    <Panel title="Collections" icon={<LibraryBig size={18} />}>
      <p className="hint">Create a collection, choose it, then search the existing catalog and add titles. Published collections appear on Discover.</p>
      {message && <p className="hint">{message}</p>}

      <div className="editorialAdminGrid">
        <section className="editorialBox">
          <div className="rowHeader">
            <div>
              <h3>Create collection</h3>
              <p className="hint">Start as a draft; publish when its title list is ready.</p>
            </div>
          </div>
          <Field label="Title" value={collectionTitle} onChange={setCollectionTitle} />
          <label className="field">
            <span>Description</span>
            <textarea value={collectionDescription} onChange={(event) => setCollectionDescription(event.target.value)} />
          </label>
          <label className="field">
            <span>Status</span>
            <select value={collectionStatus} onChange={(event) => setCollectionStatus(event.target.value as 'draft' | 'published')}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </label>
          <button type="button" onClick={() => void createCollection()} disabled={busy === 'createCollection'}>
            <Sparkles size={16} />
            Create collection
          </button>
        </section>

        <section className="editorialBox">
          <div className="rowBetween">
            <div>
              <h3>Add titles to a collection</h3>
              <p className="hint">Choose catalog media and write the paragraph that follows it in the collection article.</p>
            </div>
            <button className="secondaryButton" type="button" onClick={onOpenMedia}><Plus size={15} /> New catalog item</button>
          </div>
          <label className="field">
            <span>Collection</span>
            <select value={selectedCollection?.id ?? ''} onChange={(event) => setSelectedCollectionId(event.target.value)}>
              {collections.map((collection) => (
                <option key={collection.id} value={collection.id}>
                  {collection.title}
                </option>
              ))}
            </select>
          </label>
          <div className="catalogSearchControls">
            <Field label="Search media" value={mediaSearchDraft} onChange={setMediaSearchDraft} />
            <button type="button" onClick={() => void searchMediaForCollection()} disabled={busy === 'searchMedia'}>
              <Search size={16} />
              Search
            </button>
          </div>
          {mediaResults.length > 0 ? (
            <div className="collectionMediaResults" role="listbox" aria-label="Media search results">
              {mediaResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={selectedMediaId === item.id ? 'collectionMediaResult selected' : 'collectionMediaResult'}
                  onClick={() => setSelectedMediaId(item.id)}
                  aria-selected={selectedMediaId === item.id}
                >
                  <CoverFrame className={`thumb tone${toneIndex(item)}`} item={item} />
                  <span><strong>{item.title}</strong><small>{mediaTypeLabel(item.type)}{item.releaseYear ? ` · ${item.releaseYear}` : ''}</small></span>
                </button>
              ))}
            </div>
          ) : <p className="muted">Search by title or creator to choose a catalog item.</p>}
          <label className="field">
            <span>Item paragraph</span>
            <textarea
              value={collectionItemNote}
              onChange={(event) => setCollectionItemNote(event.target.value)}
              maxLength={2000}
              placeholder="Explain why this title belongs in the collection. This appears directly after the clickable item in article view."
            />
            <small aria-hidden="true">{collectionItemNote.length}/2000</small>
          </label>
          <button type="button" onClick={() => void addMediaToCollection()} disabled={busy === 'addMedia' || !selectedCollection || !collectionItemNote.trim()}>
            <Bookmark size={16} />
            Add to collection
          </button>
        </section>
      </div>

      <div className="editorialList">
        {collections.map((collection) => (
          <article className="editorialCollectionCard" key={collection.id}>
            <div className="rowHeader">
              <div>
                <h3>{collection.title}</h3>
                <p className="hint">{collection.status} · {collection.items.length} items</p>
              </div>
              <div className="buttonRow">
                <button className="secondaryButton" type="button" onClick={() => { setSelectedCollectionId(collection.id); document.querySelector('.editorialAdminGrid')?.scrollIntoView({ behavior: 'smooth' }); }}>Add titles</button>
                <button className="secondaryButton" type="button" onClick={() => void toggleCollectionStatus(collection)} disabled={busy === `collection-${collection.id}`}>
                  {collection.status === 'published' ? 'Unpublish' : 'Publish'}
                </button>
                <button className="dangerButton" type="button" onClick={() => void deleteCollection(collection)} disabled={busy === `delete-collection-${collection.id}`}>Delete</button>
              </div>
            </div>
            {collection.description && <p>{collection.description}</p>}
            <div className="bookmarkList">
              {collection.items.map((item) => (
                <div className="editorialItemEditor" key={item.id}>
                  <div className="editorialItemRow">
                    <CoverFrame className={`thumb tone${toneIndex(item.mediaItem)}`} item={item.mediaItem} />
                    <span>
                      <strong>{item.mediaItem.title}</strong>
                      <small>{mediaTypeLabel(item.mediaItem.type)}</small>
                    </span>
                    <button
                      className="iconButton"
                      type="button"
                      onClick={() => void removeMediaFromCollection(collection, item.mediaItemId)}
                      aria-label={`Remove ${item.mediaItem.title}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                  <label className="field editorialItemNoteField">
                    <span>Article paragraph</span>
                    <textarea
                      value={itemNoteDrafts[item.id] ?? ''}
                      onChange={(event) => setItemNoteDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                      maxLength={2000}
                      aria-label={`Article paragraph for ${item.mediaItem.title}`}
                    />
                  </label>
                  <button
                    className="secondaryButton editorialItemSaveButton"
                    type="button"
                    onClick={() => void saveCollectionItemNote(collection, item)}
                    disabled={busy === `note-${item.id}` || !(itemNoteDrafts[item.id] ?? '').trim()}
                  >
                    Save paragraph
                  </button>
                </div>
              ))}
              {collection.items.length === 0 && <p className="muted">No media added yet.</p>}
            </div>
          </article>
        ))}
        {collections.length === 0 && <p className="muted">No editorial collections yet.</p>}
      </div>

    </Panel>
  );
}
