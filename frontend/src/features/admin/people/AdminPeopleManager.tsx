import { useEffect, useEffectEvent, useState } from 'react';
import { Sparkles, UserPlus, Users } from 'lucide-react';
import type { MediaItem, Person } from '../../../types/domain';
import { Field, Panel } from '../../../components/ui';
import { authenticatedApi } from '../../application/api';
import { mediaTypeLabel } from '../../../utils/media';

export function AdminPeopleManager({ token }: { token: string }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [country, setCountry] = useState('');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  const [mediaQuery, setMediaQuery] = useState('');
  const [mediaResults, setMediaResults] = useState<MediaItem[]>([]);
  const [creditMediaItemId, setCreditMediaItemId] = useState('');
  const [creditPersonId, setCreditPersonId] = useState('');
  const [creditRole, setCreditRole] = useState('');
  const [creditCharacter, setCreditCharacter] = useState('');
  const loadPeopleEffect = useEffectEvent(loadPeople);

  useEffect(() => {
    void loadPeopleEffect();
  }, []);

  async function loadPeople() {
    try {
      const data = await authenticatedApi<{ people: Person[] }>(token, '/api/admin/people');
      setPeople(data.people);
    } catch (error) {
      setMessage(String(error));
    }
  }

  function resetForm() {
    setEditingId(null);
    setName('');
    setBio('');
    setPhotoUrl('');
    setCountry('');
    setBirthYear('');
    setDeathYear('');
  }

  function editPerson(person: Person) {
    setEditingId(person.id);
    setName(person.name);
    setBio(person.bio ?? '');
    setPhotoUrl(person.photoUrl ?? '');
    setCountry(person.country ?? '');
    setBirthYear(person.birthYear ? String(person.birthYear) : '');
    setDeathYear(person.deathYear ? String(person.deathYear) : '');
  }

  async function savePerson() {
    if (!name.trim()) {
      setMessage('Name is required.');
      return;
    }
    setBusy('person');
    setMessage('');
    try {
      const payload = {
        name: name.trim(),
        bio: bio.trim() || null,
        photoUrl: photoUrl.trim() || null,
        country: country.trim() || null,
        birthYear: birthYear ? Number(birthYear) : null,
        deathYear: deathYear ? Number(deathYear) : null,
      };
      if (editingId) {
        await authenticatedApi(token, `/api/admin/people/${editingId}`, { method: 'PATCH', body: JSON.stringify(payload) });
      } else {
        await authenticatedApi(token, '/api/admin/people', { method: 'POST', body: JSON.stringify(payload) });
      }
      resetForm();
      await loadPeople();
      setMessage(editingId ? 'Creator updated.' : 'Creator created.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function deletePerson(person: Person) {
    setBusy(`delete-${person.id}`);
    try {
      await authenticatedApi(token, `/api/admin/people/${person.id}`, { method: 'DELETE' });
      if (editingId === person.id) resetForm();
      await loadPeople();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  async function searchMedia() {
    if (!mediaQuery.trim()) return;
    try {
      const data = await authenticatedApi<{ items: MediaItem[] }>(token, `/api/media?search=${encodeURIComponent(mediaQuery.trim())}`);
      setMediaResults(data.items);
    } catch (error) {
      setMessage(String(error));
    }
  }

  async function addCredit() {
    if (!creditMediaItemId || !creditPersonId || !creditRole.trim()) {
      setMessage('Pick a media item, a creator, and a role to add a credit.');
      return;
    }
    setBusy('credit');
    setMessage('');
    try {
      await authenticatedApi(token, `/api/admin/people/credits/${creditMediaItemId}`, {
        method: 'POST',
        body: JSON.stringify({
          personId: creditPersonId,
          role: creditRole.trim(),
          character: creditCharacter.trim() || null,
        }),
      });
      setCreditRole('');
      setCreditCharacter('');
      setMessage('Credit added.');
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy('');
    }
  }

  const visiblePeople = people.filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="stackPage">
      <Panel title={editingId ? 'Edit creator' : 'Add a creator'} icon={<Users size={18} />}>
        {message && <p className="hint">{message}</p>}
        <div className="adminFormGrid">
          <Field label="Name" value={name} onChange={setName} />
          <Field label="Country" value={country} onChange={setCountry} />
          <Field label="Birth year" value={birthYear} onChange={setBirthYear} type="number" />
          <Field label="Death year" value={deathYear} onChange={setDeathYear} type="number" />
          <Field label="Photo URL" value={photoUrl} onChange={setPhotoUrl} />
          <label className="field wideField">
            <span>Bio</span>
            <textarea value={bio} onChange={(event) => setBio(event.target.value)} />
          </label>
        </div>
        <div className="buttonRow">
          <button type="button" onClick={() => void savePerson()} disabled={busy === 'person'}>
            <Sparkles size={16} />
            {editingId ? 'Save changes' : 'Create creator'}
          </button>
          {editingId && (
            <button className="secondaryButton" type="button" onClick={resetForm}>
              Cancel edit
            </button>
          )}
        </div>
      </Panel>

      <Panel title={`Creators (${people.length})`} icon={<Users size={18} />}>
        <label className="field">
          <span>Search</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter by name…" />
        </label>
        <div className="adminList">
          {visiblePeople.map((person) => (
            <div className="adminListRow" key={person.id}>
              <span>
                <strong>{person.name}</strong>
                <small>{person.country ?? 'Unknown country'} · {person._count?.credits ?? 0} credits</small>
              </span>
              <div className="buttonRow">
                <button className="secondaryButton" type="button" onClick={() => editPerson(person)}>Edit</button>
                <button className="secondaryButton" type="button" onClick={() => void deletePerson(person)} disabled={busy === `delete-${person.id}`}>
                  Delete
                </button>
              </div>
            </div>
          ))}
          {visiblePeople.length === 0 && <p className="muted">No creators match.</p>}
        </div>
      </Panel>

      <Panel title="Add credit to a media item" icon={<UserPlus size={18} />}>
        <div className="adminFormGrid">
          <label className="field wideField">
            <span>Find media item</span>
            <div className="buttonRow">
              <input value={mediaQuery} onChange={(event) => setMediaQuery(event.target.value)} placeholder="Search by title…" />
              <button className="secondaryButton" type="button" onClick={() => void searchMedia()}>Search</button>
            </div>
          </label>
          <label className="field wideField">
            <span>Media item</span>
            <select value={creditMediaItemId} onChange={(event) => setCreditMediaItemId(event.target.value)}>
              <option value="">Select a result…</option>
              {mediaResults.map((item) => (
                <option key={item.id} value={item.id}>{item.title} ({mediaTypeLabel(item.type)}{item.releaseYear ? `, ${item.releaseYear}` : ''})</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Creator</span>
            <select value={creditPersonId} onChange={(event) => setCreditPersonId(event.target.value)}>
              <option value="">Select a creator…</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>{person.name}</option>
              ))}
            </select>
          </label>
          <Field label="Role" value={creditRole} onChange={setCreditRole} />
          <Field label="Character (optional)" value={creditCharacter} onChange={setCreditCharacter} />
        </div>
        <div className="buttonRow">
          <button type="button" onClick={() => void addCredit()} disabled={busy === 'credit'}>
            <Sparkles size={16} />
            Add credit
          </button>
        </div>
      </Panel>
    </div>
  );
}
