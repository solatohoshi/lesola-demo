import { HttpError } from "../../utils/http.js";
import { googleBooksVolumeId } from "../../utils/catalog-source.js";

// External catalog responses are validated by the narrow field mapping below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;

async function getJson(url: string, headers?: Record<string, string>): Promise<Json> {
  let response: Response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timed out" : "could not be reached";
    throw new HttpError(502, `Metadata source ${reason}. Please try again.`);
  }
  if (!response.ok) throw new HttpError(502, `Metadata source returned ${response.status}`);
  return response.json() as Promise<Json>;
}

export async function extractCatalogLink(rawUrl: string) {
  const url = new URL(rawUrl);
  const tmdb = url.hostname === "www.themoviedb.org" || url.hostname === "themoviedb.org";
  if (tmdb) return extractTmdb(url, rawUrl);
  if (url.hostname === "musicbrainz.org") return extractMusicBrainz(url, rawUrl);
  if (url.hostname === "openlibrary.org" || url.hostname === "www.openlibrary.org") return extractOpenLibrary(url, rawUrl);
  const googleBooksId = googleBooksVolumeId(url);
  if (googleBooksId) return extractGoogleBooks(googleBooksId, rawUrl);
  throw new HttpError(400, "Supported links are TMDB movie/TV pages, MusicBrainz release pages, Open Library book pages, and Google Books volume pages");
}

async function extractTmdb(url: URL, externalUrl: string) {
  const match = url.pathname.match(/^\/(movie|tv)\/(\d+)/);
  if (!match) throw new HttpError(400, "Use a TMDB movie or TV title link");
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new HttpError(503, "TMDB_API_KEY is not configured on the server");
  const [, kind, id] = match;
  const data = await getJson(`https://api.themoviedb.org/3/${kind}/${id}?api_key=${encodeURIComponent(apiKey)}&append_to_response=credits,images`);
  const image = (path?: string | null, size = "original") => path ? `https://image.tmdb.org/t/p/${size}${path}` : null;
  const cast = (data.credits?.cast ?? []).slice(0, 15).map((person: Json, index: number) => ({ name: person.name, role: "actor", character: person.character || null, billingOrder: index, photoUrl: image(person.profile_path, "w185") }));
  const crew = (data.credits?.crew ?? []).filter((person: Json) => ["Director", "Creator"].includes(person.job)).slice(0, 5).map((person: Json, index: number) => ({ name: person.name, role: person.job.toLowerCase(), character: null, billingOrder: cast.length + index, photoUrl: image(person.profile_path, "w185") }));
  const photos = [...(data.images?.backdrops ?? []).slice(0, 6).map((photo: Json) => ({ url: image(photo.file_path)!, photoType: "backdrop", sortOrder: 0 })), ...(data.images?.posters ?? []).slice(0, 4).map((photo: Json) => ({ url: image(photo.file_path)!, photoType: "poster", sortOrder: 0 }))].map((photo, index) => ({ ...photo, sortOrder: index }));
  const date = data.release_date || data.first_air_date;
  const title = String(data.title || data.name || "Untitled");
  const originalTitle = String(data.original_title || data.original_name || "").trim();
  const originalLanguage = String(data.original_language || "").toLowerCase();
  return { type: kind === "movie" ? "MOVIE" : "TV", title, originalTitle: originalTitle && originalLanguage !== "en" && originalTitle !== title ? originalTitle : null, description: data.overview || null, coverImageUrl: image(data.poster_path, "w500"), externalUrl, releaseYear: date ? Number(date.slice(0, 4)) : null, runtimeMinutes: kind === "movie" ? data.runtime ?? null : null, completedSeasons: kind === "tv" ? data.number_of_seasons ?? null : null, country: data.production_countries?.[0]?.name || data.origin_country?.[0] || null, tags: (data.genres ?? []).map((genre: Json) => String(genre.name).toLowerCase()), credits: [...cast, ...crew], mediaPhotos: photos };
}

async function extractMusicBrainz(url: URL, externalUrl: string) {
  const match = url.pathname.match(/^\/release\/([0-9a-f-]{36})/i);
  if (!match) throw new HttpError(400, "Use a MusicBrainz release link (not a search or artist link)");
  const data = await getJson(`https://musicbrainz.org/ws/2/release/${match[1]}?inc=artists+recordings&fmt=json`, { "User-Agent": "LESOLA/1.0 (catalog admin)" });
  const tracks = (data.media ?? []).flatMap((medium: Json) => medium.tracks ?? []).map((track: Json, index: number) => ({ position: index + 1, title: track.title, durationMs: track.length ?? null }));
  const artist = (data["artist-credit"] ?? []).map((entry: Json) => entry.name).filter(Boolean).join(" & ");
  return { type: "MUSIC", title: data.title, creator: artist || null, externalUrl, releaseYear: data.date ? Number(data.date.slice(0, 4)) : null, country: data.country || null, coverImageUrl: `https://coverartarchive.org/release/${match[1]}/front-500`, tracks };
}

async function extractOpenLibrary(url: URL, externalUrl: string) {
  const match = url.pathname.match(/^\/(works\/OL\d+W|books\/OL\d+M)(?:\/|$)/i);
  if (!match) throw new HttpError(400, "Use an Open Library work or edition title link");

  const sourceKey = `/${match[1]}`;
  const source = await getJson(`https://openlibrary.org${sourceKey}.json`);
  const edition = sourceKey.startsWith("/books/") ? source : null;
  const workKey = edition && Array.isArray(edition.works) && edition.works[0]?.key
    ? String(edition.works[0].key)
    : sourceKey;
  const work = edition ? await getJson(`https://openlibrary.org${workKey}.json`) : source;

  const authorRefs = Array.isArray(work.authors) ? work.authors : [];
  const authors = await Promise.all(authorRefs.slice(0, 8).map(async (entry: Json) => {
    const key = entry.author?.key ?? entry.key;
    if (!key) return null;
    const author = await getJson(`https://openlibrary.org${key}.json`);
    return typeof author.name === "string" ? author.name : null;
  }));
  const covers = (edition?.covers ?? work.covers) as unknown;
  const coverId = Array.isArray(covers) && covers.length ? Number(covers[0]) : null;
  const rawDescription = work.description;
  const description = typeof rawDescription === "string"
    ? rawDescription
    : rawDescription && typeof rawDescription === "object" && typeof rawDescription.value === "string"
      ? rawDescription.value
      : null;
  const publishText = String(edition?.publish_date ?? work.first_publish_date ?? "");
  const yearMatch = publishText.match(/\b(1[0-9]{3}|20[0-9]{2}|21[0-9]{2})\b/);
  const subjects = Array.isArray(work.subjects) ? work.subjects : [];

  return {
    type: "BOOK",
    title: String(edition?.title ?? work.title ?? "Untitled"),
    creator: authors.filter((name): name is string => Boolean(name)).join(", ") || null,
    description: description?.slice(0, 4000) ?? null,
    coverImageUrl: coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null,
    externalUrl,
    releaseYear: yearMatch ? Number(yearMatch[1]) : null,
    tags: subjects.slice(0, 12).map((subject: unknown) => String(subject).trim().toLowerCase()).filter(Boolean)
  };
}

async function extractGoogleBooks(volumeId: string, externalUrl: string) {
  const data = await getJson(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(volumeId)}`);
  const volume = data.volumeInfo ?? {};
  const publishedText = String(volume.publishedDate ?? "");
  const yearMatch = publishedText.match(/\b(1[0-9]{3}|20[0-9]{2}|21[0-9]{2})\b/);
  const authors = Array.isArray(volume.authors) ? volume.authors : [];
  const categories = Array.isArray(volume.categories) ? volume.categories : [];
  const imageLinks = volume.imageLinks ?? {};
  const rawCover = imageLinks.extraLarge ?? imageLinks.large ?? imageLinks.medium ?? imageLinks.thumbnail ?? imageLinks.smallThumbnail;
  const coverImageUrl = typeof rawCover === "string" ? rawCover.replace(/^http:\/\//i, "https://") : null;
  const description = typeof volume.description === "string" ? volume.description.slice(0, 4000) : null;

  return {
    type: "BOOK",
    title: String(volume.title ?? "Untitled"),
    creator: authors.map((author: unknown) => String(author).trim()).filter(Boolean).join(", ") || null,
    description,
    coverImageUrl,
    externalUrl,
    releaseYear: yearMatch ? Number(yearMatch[1]) : null,
    tags: categories.slice(0, 12).map((category: unknown) => String(category).trim().toLowerCase()).filter(Boolean)
  };
}
