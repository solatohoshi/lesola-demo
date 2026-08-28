export const catalogEditFieldLabels: Record<string, string> = {
  title: 'Title', originalTitle: 'Original title', creator: 'Creator', description: 'Description',
  coverImageUrl: 'Cover URL', externalUrl: 'Source URL', releaseYear: 'Release year',
  runtimeMinutes: 'Runtime', completedSeasons: 'Completed seasons', prominence: 'Sapphic index',
  tags: 'Tags', country: 'Country', representationTags: 'Representation tags',
  toneTags: 'Tone tags', whereToWatch: 'Where to watch / play',
};

export function proposedValue(value: unknown) {
  if (value === null || value === '') return 'Remove current value';
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'Remove all';
  return String(value);
}
