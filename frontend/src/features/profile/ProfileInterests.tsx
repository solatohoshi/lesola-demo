import { Plus } from 'lucide-react';
import { useState } from 'react';

const SUGGESTED_INTERESTS = [
  'Books',
  'Movies',
  'TV',
  'Anime & Manga',
  'Music',
  'Games',
  'Romance',
  'Comedy',
  'Drama',
];

export function ProfileInterestChips({ interests }: { interests: string[] }) {
  if (interests.length === 0) return null;
  return (
    <div className="profileInterests" aria-label="Interests">
      {interests.map((interest) => <span key={interest}>{interest}</span>)}
    </div>
  );
}

export function ProfileInterestsEditor({ interests, onChange, onError }: {
  interests: string[];
  onChange: (interests: string[]) => void;
  onError: (message: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  function toggle(interest: string) {
    onChange(interests.includes(interest)
      ? interests.filter((value) => value !== interest)
      : [...interests, interest]);
  }

  function addCustomInterest() {
    const nextInterest = draft.trim();
    if (!nextInterest) return;
    if (interests.some((interest) => interest.toLowerCase() === nextInterest.toLowerCase())) {
      onError('That interest is already selected.');
      return;
    }
    if (interests.length >= 20) {
      onError('You can add up to 20 interests.');
      return;
    }
    onChange([...interests, nextInterest]);
    setDraft('');
    setAdding(false);
    onError('');
  }

  return (
    <div className="field">
      <span>Interests</span>
      <div className="chipToggleGroup">
        {SUGGESTED_INTERESTS.map((interest) => (
          <button
            key={interest}
            type="button"
            className={interests.includes(interest) ? 'chipToggle active' : 'chipToggle'}
            aria-pressed={interests.includes(interest)}
            onClick={() => toggle(interest)}
          >
            {interest}
          </button>
        ))}
        {interests.filter((interest) => !SUGGESTED_INTERESTS.includes(interest)).map((interest) => (
          <button key={interest} type="button" className="chipToggle active" aria-pressed="true" onClick={() => toggle(interest)} title="Remove interest">
            {interest} ×
          </button>
        ))}
      </div>
      {adding ? (
        <div className="addInterestRow">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addCustomInterest(); } }}
            placeholder="Add another interest"
            aria-label="Add another interest"
            maxLength={40}
            autoFocus
          />
          <button type="button" onClick={addCustomInterest} disabled={!draft.trim()}>Add</button>
          <button type="button" className="secondaryButton" onClick={() => { setAdding(false); setDraft(''); }}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="addInterestButton secondaryButton" onClick={() => setAdding(true)} disabled={interests.length >= 20}>
          <Plus size={15} /> Add more
        </button>
      )}
      <small className="hint">Choose categories and genres you enjoy. These appear on your profile.</small>
    </div>
  );
}
