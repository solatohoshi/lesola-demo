export type CatalogSourceIdentity = { sourceProvider: string; sourceId: string };

export function googleBooksVolumeId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  const googleHost = "google\\.(?:[a-z]{2,3}|(?:com|co)\\.[a-z]{2})";
  const isBooksSite = new RegExp(`^(?:books|www)\\.${googleHost}$`).test(host) && url.pathname.startsWith("/books");
  const isPlayBooks = new RegExp(`^play\\.${googleHost}$`).test(host) && url.pathname.startsWith("/store/books/");
  if (!isBooksSite && !isPlayBooks) return null;

  const queryId = url.searchParams.get("id");
  const editionId = url.pathname.match(/^\/books\/edition\/[^/]+\/([A-Za-z0-9_-]+)(?:\/|$)/)?.[1];
  const volumeId = queryId || editionId;
  return volumeId && /^[A-Za-z0-9_-]+$/.test(volumeId) ? volumeId : null;
}

export function catalogSourceIdentity(rawUrl?: string | null): CatalogSourceIdentity | null {
  if (!rawUrl) return null;
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  if (host === "themoviedb.org" && ["movie", "tv"].includes(parts[0] ?? "") && /^\d+$/.test(parts[1] ?? "")) {
    return { sourceProvider: `tmdb_${parts[0]}`, sourceId: parts[1]! };
  }
  if (host === "musicbrainz.org" && parts[0] === "release" && /^[0-9a-f-]{36}$/i.test(parts[1] ?? "")) {
    return { sourceProvider: "musicbrainz_release", sourceId: parts[1]!.toLowerCase() };
  }
  if (host === "openlibrary.org" && ["works", "books"].includes(parts[0] ?? "") && parts[1]) {
    return { sourceProvider: parts[0] === "works" ? "openlibrary_work" : "openlibrary_book", sourceId: parts[1].toUpperCase() };
  }
  const googleBooksId = googleBooksVolumeId(url);
  if (googleBooksId) {
    return { sourceProvider: "google_books_volume", sourceId: googleBooksId };
  }
  if (host === "myanimelist.net" && ["anime", "manga"].includes(parts[0] ?? "") && /^\d+$/.test(parts[1] ?? "")) {
    return { sourceProvider: `myanimelist_${parts[0]}`, sourceId: parts[1]! };
  }
  if (host === "mydramalist.com" && /^\d+-/.test(parts[0] ?? "")) {
    return { sourceProvider: "mydramalist_title", sourceId: parts[0]!.match(/^\d+/)![0] };
  }
  return null;
}
